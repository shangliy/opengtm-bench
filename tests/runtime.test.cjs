'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { McpClient } = require('../runtime/client.cjs');

const ROOT = path.resolve(__dirname, '..');
const WORLD = path.join(ROOT, 'datasets', 'vektorflow');

test('MCP stdio enforces Infra vs Agent role boundary, optimistic locking, idempotency, resources/read SHA-256 & reset', async () => {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'opengtm-runtime-test-'));
  const runId = 'runtime-boundary-test';
  const infra = new McpClient({ role: 'infra', runId, stateDir });
  const agent = new McpClient({ role: 'agent', runId, stateDir });

  try {
    await infra.initialize();
    await agent.initialize();

    const agentTools = await agent.listTools();
    assert.ok(agentTools.length >= 20, `Expected >= 20 business tools, got ${agentTools.length}`);
    assert.equal(agentTools.some(t => t.name.startsWith('env.')), false, 'Agent must not discover env.* tools');

    // Agent attempting Infra tool fails with permission_denied
    await assert.rejects(
      () => agent.callTool('env.snapshot', {}),
      err => err.code === 'permission_denied'
    );

    // Load seed + assets via Infra
    const seed = JSON.parse(fs.readFileSync(path.join(WORLD, 'seed.json'), 'utf8'));
    const rawAssets = JSON.parse(fs.readFileSync(path.join(WORLD, 'assets.json'), 'utf8'));
    const assets = Object.fromEntries(
      Object.entries(rawAssets).map(([k, v]) => [k, { ...v, path: path.join(WORLD, v.path) }])
    );
    const loaded = await infra.callTool('env.load_seed', {
      data: seed,
      virtual_now: '2026-11-03T10:00:00-08:00',
      assets,
    });
    assert.equal(loaded.status, 'ready');

    // MCP resources/list & resources/read exact SHA-256 verification
    const resources = await agent.listResources();
    assert.equal(resources.length, Object.keys(assets).length);
    const chart = resources.find(r => r.uri.endsWith('/asset-chart-roas-q4'));
    const content = await agent.readResource(chart.uri);
    assert.equal(content.mimeType, 'image/png');
    const buf = Buffer.from(content.blob, 'base64');
    assert.equal(crypto.createHash('sha256').update(buf).digest('hex'), rawAssets['asset-chart-roas-q4'].sha256);

    // Write idempotency & stale_version guard
    const list1 = await agent.callTool('growthpulse.campaigns.list', {});
    const v0 = list1.version;
    const w1 = await agent.callTool('growthpulse.campaigns.update', {
      campaign_id: 'camp-meta-retargeting',
      status: 'paused',
      expected_version: v0,
      request_id: 'req-pause-1',
    });
    assert.equal(w1.status, 'committed');
    const dup = await agent.callTool('growthpulse.campaigns.update', {
      campaign_id: 'camp-meta-retargeting',
      status: 'paused',
      expected_version: v0,
      request_id: 'req-pause-1',
    });
    assert.equal(dup.duplicate, true);
    const stale = await agent.callTool('growthpulse.campaigns.update', {
      campaign_id: 'camp-search-highintent',
      daily_budget_usd: 900,
      expected_version: v0,
      request_id: 'req-stale-2',
    });
    assert.equal(stale.status, 'stale_version');

    // Infra reset restores baseline & advances epoch
    const resetRes = await infra.callTool('env.reset', {});
    assert.equal(resetRes.status, 'ready');
    assert.ok(resetRes.version.epoch > w1.version.epoch);
    const afterReset = await agent.callTool('growthpulse.campaigns.list', {});
    const meta = afterReset.campaigns.find(c => c.id === 'camp-meta-retargeting');
    assert.equal(meta.status, 'active');
  } finally {
    await agent.close();
    await infra.close();
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
});
