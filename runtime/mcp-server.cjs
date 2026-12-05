#!/usr/bin/env node
'use strict';
const readline = require('node:readline');
const path = require('node:path');
const { RunStore } = require('./store.cjs');

const INFRA_TOOLS = [
  { name: 'env.load_seed', description: 'Load multi-app seed state, virtual clock, and local assets.', inputSchema: { type: 'object' } },
  { name: 'env.apply_event', description: 'Apply a scripted external event to an App.', inputSchema: { type: 'object' } },
  { name: 'env.advance_time', description: 'Advance run virtual_now clock monotonically.', inputSchema: { type: 'object' } },
  { name: 'env.snapshot', description: 'Read full authoritative multi-app state snapshot.', inputSchema: { type: 'object' } },
  { name: 'env.reset', description: 'Reset run state back to baseline seed and advance epoch.', inputSchema: { type: 'object' } },
];

function parseArgs(argv) {
  const out = { role: 'agent', run: 'default', stateDir: path.resolve(process.cwd(), '.tmp/runs') };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--role' && argv[i + 1]) out.role = argv[++i];
    else if (argv[i] === '--run' && argv[i + 1]) out.run = argv[++i];
    else if (argv[i] === '--state-dir' && argv[i + 1]) out.stateDir = path.resolve(argv[++i]);
  }
  return out;
}

const cfg = parseArgs(process.argv.slice(2));
const store = new RunStore({ stateDir: cfg.stateDir, runId: cfg.run });

function send(obj) {
  process.stdout.write(JSON.stringify(obj) + '\n');
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', line => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let req;
  try {
    req = JSON.parse(trimmed);
  } catch (err) {
    send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error: ' + err.message } });
    return;
  }
  const { id, method, params = {} } = req;
  if (method === 'notifications/initialized') return;

  try {
    if (method === 'initialize') {
      send({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2024-11-05',
          serverInfo: { name: `opengtm-bench-${cfg.role}`, version: '0.5.0' },
          capabilities: { tools: {}, resources: {} },
        },
      });
      return;
    }

    if (method === 'tools/list') {
      const tools = cfg.role === 'infra'
        ? INFRA_TOOLS
        : store.registry.allTools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema }));
      send({ jsonrpc: '2.0', id, result: { tools } });
      return;
    }

    if (method === 'resources/list') {
      send({ jsonrpc: '2.0', id, result: { resources: store.listResources() } });
      return;
    }

    if (method === 'resources/read') {
      const content = store.readResource(params.uri);
      send({ jsonrpc: '2.0', id, result: { contents: [content] } });
      return;
    }

    if (method === 'tools/call') {
      const toolName = params.name;
      const toolArgs = params.arguments || {};
      const out = cfg.role === 'infra'
        ? store.callInfra(toolName, toolArgs)
        : store.callAgent(toolName, toolArgs);
      send({
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(out) }],
          structuredContent: out,
        },
      });
      return;
    }

    send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
  } catch (err) {
    const code = err.code || 'internal_error';
    if (method === 'tools/call' && ['permission_denied', 'invalid_arguments', 'not_found', 'invalid_state', 'invalid_event', 'idempotency_conflict'].includes(code)) {
      send({
        jsonrpc: '2.0',
        id,
        result: {
          isError: true,
          content: [{ type: 'text', text: JSON.stringify({ status: code, message: err.message }) }],
          structuredContent: { status: code, message: err.message },
        },
      });
    } else {
      send({ jsonrpc: '2.0', id, error: { code: -32000, message: `${code}: ${err.message}` } });
    }
  }
});
