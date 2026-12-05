'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { loadApps } = require('./registry.cjs');

function fail(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

function clone(v) {
  return structuredClone(v);
}

class RunStore {
  constructor({ stateDir, runId, appsRoot }) {
    this.stateDir = stateDir;
    this.runId = runId;
    this.stateFile = path.join(stateDir, `${runId}.state.json`);
    this.registry = loadApps(appsRoot);
    fs.mkdirSync(stateDir, { recursive: true });
  }

  _readDisk() {
    if (!fs.existsSync(this.stateFile)) {
      return {
        run_id: this.runId,
        version: { epoch: 1, revision: 0 },
        virtual_now: '2026-11-01T09:00:00-08:00',
        data: {},
        baseline: null,
        assets: {}, // asset_id -> { app_id, path, mime_type, alt_text, sha256, bytes }
        idempotency: {}, // request_id -> { sig, response }
        applied_events: {}, // event_id -> { sig, at }
        audit_log: [],
      };
    }
    return JSON.parse(fs.readFileSync(this.stateFile, 'utf8'));
  }

  _writeDisk(state) {
    const tmp = `${this.stateFile}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
    fs.renameSync(tmp, this.stateFile);
  }

  _assetReader(state) {
    return {
      list: () =>
        Object.entries(state.assets || {}).map(([asset_id, meta]) => ({
          uri: `gtm://${this.runId}/${meta.app_id}/assets/${asset_id}`,
          asset_id,
          app_id: meta.app_id,
          name: path.basename(meta.path),
          mimeType: meta.mime_type,
          description: meta.alt_text || asset_id,
        })),
      read: assetId => {
        const meta = (state.assets || {})[assetId];
        if (!meta) throw fail('not_found', `Asset not found: ${assetId}`);
        const buf = fs.readFileSync(meta.path);
        return {
          asset_id: assetId,
          app_id: meta.app_id,
          filename: path.basename(meta.path),
          mime_type: meta.mime_type,
          bytes: buf.length,
          sha256: crypto.createHash('sha256').update(buf).digest('hex'),
          base64: buf.toString('base64'),
        };
      },
    };
  }

  listResources() {
    const state = this._readDisk();
    return this._assetReader(state).list();
  }

  readResource(uri) {
    const m = String(uri || '').match(/^gtm:\/\/([^/]+)\/([^/]+)\/assets\/([^/]+)$/);
    if (!m) throw fail('invalid_arguments', `Invalid resource URI: ${uri}`);
    const [, run, appId, assetId] = m;
    if (run !== this.runId) throw fail('not_found', `Run mismatch in resource URI: ${uri}`);
    const state = this._readDisk();
    const meta = (state.assets || {})[assetId];
    if (!meta || meta.app_id !== appId) throw fail('not_found', `Asset not found: ${uri}`);
    const file = this._assetReader(state).read(assetId);
    return {
      uri,
      mimeType: file.mime_type,
      blob: file.base64,
    };
  }

  callInfra(name, args = {}) {
    const state = this._readDisk();

    if (name === 'env.snapshot') {
      return {
        status: 'ok',
        version: clone(state.version),
        virtual_now: state.virtual_now,
        snapshot: {
          run_id: state.run_id,
          virtual_now: state.virtual_now,
          data: clone(state.data),
          audit_log: clone(state.audit_log),
        },
      };
    }

    if (name === 'env.load_seed') {
      if (!args.data || typeof args.data !== 'object') {
        throw fail('invalid_arguments', 'env.load_seed requires data object.');
      }
      const nextData = clone(args.data);
      const nextNow = args.virtual_now || state.virtual_now;
      const nextAssets = {};
      if (args.assets && typeof args.assets === 'object') {
        for (const [aid, meta] of Object.entries(args.assets)) {
          if (!fs.existsSync(meta.path)) throw fail('invalid_seed', `Missing asset file: ${meta.path}`);
          const buf = fs.readFileSync(meta.path);
          nextAssets[aid] = {
            app_id: meta.app_id,
            path: meta.path,
            mime_type: meta.mime_type || 'image/png',
            alt_text: meta.alt_text || aid,
            bytes: buf.length,
            sha256: crypto.createHash('sha256').update(buf).digest('hex'),
          };
        }
      }
      // Validate each loaded app slice if the app exports validateSeed
      for (const [appId, mod] of Object.entries(this.registry.apps)) {
        if (!nextData[appId]) nextData[appId] = mod.emptyState ? mod.emptyState() : {};
        if (typeof mod.validateSeed === 'function') {
          mod.validateSeed({ virtual_now: nextNow, run_id: this.runId }, nextData[appId]);
        }
      }
      state.data = nextData;
      state.virtual_now = nextNow;
      state.assets = nextAssets;
      state.baseline = { data: clone(nextData), virtual_now: nextNow, assets: clone(nextAssets) };
      state.version = { epoch: state.version.epoch + 1, revision: 0 };
      state.idempotency = {};
      state.applied_events = {};
      state.audit_log = [];
      this._writeDisk(state);
      return { status: 'ready', version: clone(state.version), virtual_now: state.virtual_now };
    }

    if (name === 'env.reset') {
      if (!state.baseline) throw fail('invalid_state', 'No baseline seed loaded to reset.');
      state.data = clone(state.baseline.data);
      state.virtual_now = state.baseline.virtual_now;
      state.assets = clone(state.baseline.assets);
      state.version = { epoch: state.version.epoch + 1, revision: 0 };
      state.idempotency = {};
      state.applied_events = {};
      state.audit_log = [];
      this._writeDisk(state);
      return { status: 'ready', version: clone(state.version), virtual_now: state.virtual_now };
    }

    if (name === 'env.advance_time') {
      const target = args.to || args.virtual_now;
      if (!target || !Number.isFinite(Date.parse(target))) {
        throw fail('invalid_arguments', 'env.advance_time requires a valid ISO-8601 timestamp.');
      }
      if (Date.parse(target) < Date.parse(state.virtual_now)) {
        throw fail('invalid_arguments', `Cannot move virtual_now backwards (${target} < ${state.virtual_now}).`);
      }
      state.virtual_now = target;
      state.version.revision += 1;
      state.audit_log.push({ kind: 'clock', at: target, role: 'infra' });
      this._writeDisk(state);
      return { status: 'ok', version: clone(state.version), virtual_now: state.virtual_now };
    }

    if (name === 'env.apply_event') {
      const ev = args.event;
      if (!ev || !ev.event_id || !ev.operation) {
        throw fail('invalid_event', 'Event must include event_id and operation.');
      }
      const sig = JSON.stringify({ operation: ev.operation, at: ev.at, payload: ev.payload });
      if (state.applied_events[ev.event_id]) {
        if (state.applied_events[ev.event_id].sig === sig) {
          return { status: 'committed', duplicate: true, version: clone(state.version) };
        }
        throw fail('idempotency_conflict', `Event ID ${ev.event_id} reused with different payload.`);
      }
      const appId = this.registry.eventOwner.get(ev.operation);
      if (!appId) throw fail('invalid_event', `Unknown event operation: ${ev.operation}`);
      const mod = this.registry.apps[appId];
      const working = clone(state.data[appId]);
      const evAt = ev.at || state.virtual_now;
      if (Date.parse(evAt) > Date.parse(state.virtual_now)) {
        state.virtual_now = evAt;
      }
      const out = mod.applyEvent({ virtual_now: evAt, run_id: this.runId, allData: state.data }, working, ev);
      state.data[appId] = out.data || working;
      state.version.revision += 1;
      state.applied_events[ev.event_id] = { sig, at: evAt };
      state.audit_log.push({ kind: 'event', event_id: ev.event_id, operation: ev.operation, at: evAt, role: 'infra' });
      this._writeDisk(state);
      return { status: 'committed', version: clone(state.version), virtual_now: state.virtual_now, result: out.result || {} };
    }

    throw fail('unknown_tool', `Unknown infra tool: ${name}`);
  }

  callAgent(name, args = {}) {
    if (String(name).startsWith('env.')) {
      throw fail('permission_denied', `Agent role cannot call administrative tool: ${name}`);
    }
    const entry = this.registry.toolOwner.get(name);
    if (!entry) throw fail('unknown_tool', `Unknown tool: ${name}`);

    const state = this._readDisk();
    const { appId, tool } = entry;
    const isWrite = tool.effect === 'write';

    if (isWrite) {
      if (args.request_id) {
        const sig = JSON.stringify({ name, args: { ...args, expected_version: undefined } });
        const prev = state.idempotency[args.request_id];
        if (prev) {
          if (prev.sig === sig) return { ...clone(prev.response), duplicate: true };
          throw fail('idempotency_conflict', `request_id ${args.request_id} reused with changed arguments.`);
        }
      }
      if (args.expected_version) {
        if (
          args.expected_version.epoch !== state.version.epoch ||
          args.expected_version.revision !== state.version.revision
        ) {
          return {
            status: 'stale_version',
            version: clone(state.version),
            message: 'State changed since expected_version; refresh and retry.',
          };
        }
      }
    }

    const mod = this.registry.apps[appId];
    const working = clone(state.data[appId]);
    const ctx = {
      run_id: this.runId,
      app_id: appId,
      virtual_now: state.virtual_now,
      assets: this._assetReader(state),
      allData: state.data,
    };

    const out = mod.handleTool(ctx, working, name, args);
    if (isWrite) {
      state.data[appId] = out.data || working;
      state.version.revision += 1;
      const resp = {
        status: 'committed',
        version: clone(state.version),
        virtual_now: state.virtual_now,
        ...(out.result || {}),
      };
      if (args.request_id) {
        const sig = JSON.stringify({ name, args: { ...args, expected_version: undefined } });
        state.idempotency[args.request_id] = { sig, response: clone(resp) };
      }
      state.audit_log.push({ kind: 'tool_write', tool: name, at: state.virtual_now, role: 'agent' });
      this._writeDisk(state);
      return resp;
    }

    return {
      status: 'ok',
      version: clone(state.version),
      virtual_now: state.virtual_now,
      ...(out.result || {}),
    };
  }
}

module.exports = { RunStore, fail };
