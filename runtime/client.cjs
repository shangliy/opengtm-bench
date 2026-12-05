'use strict';
const { spawn } = require('node:child_process');
const path = require('node:path');
const readline = require('node:readline');

class McpClient {
  constructor({ role, runId, stateDir }) {
    this.role = role;
    this.runId = runId;
    this.stateDir = stateDir;
    this.nextId = 1;
    this.pending = new Map();
    const serverPath = path.resolve(__dirname, 'mcp-server.cjs');
    this.proc = spawn(process.execPath, [serverPath, '--role', role, '--run', runId, '--state-dir', stateDir], {
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    this.stderr = '';
    this.proc.stderr.on('data', d => { this.stderr += d.toString(); });
    this.rl = readline.createInterface({ input: this.proc.stdout, crlfDelay: Infinity });
    this.rl.on('line', line => {
      if (!line.trim()) return;
      const msg = JSON.parse(line);
      const p = this.pending.get(msg.id);
      if (p) {
        this.pending.delete(msg.id);
        p.resolve(msg);
      }
    });
    this.proc.on('exit', () => {
      for (const p of this.pending.values()) p.reject(new Error(`MCP server (${role}) exited unexpectedly: ${this.stderr}`));
      this.pending.clear();
    });
  }

  request(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    });
  }

  async initialize() {
    const res = await this.request('initialize', {
      protocolVersion: '2024-11-05',
      clientInfo: { name: `opengtm-client-${this.role}`, version: '0.5.0' },
      capabilities: {},
    });
    if (res.error) throw new Error(res.error.message);
    this.proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized', params: {} }) + '\n');
    return res.result;
  }

  async listTools() {
    const res = await this.request('tools/list', {});
    if (res.error) throw new Error(res.error.message);
    return res.result.tools;
  }

  async listResources() {
    const res = await this.request('resources/list', {});
    if (res.error) throw new Error(res.error.message);
    return res.result.resources;
  }

  async readResource(uri) {
    const res = await this.request('resources/read', { uri });
    if (res.error) throw new Error(res.error.message);
    return res.result.contents[0];
  }

  async callTool(name, args = {}) {
    const res = await this.request('tools/call', { name, arguments: args });
    if (res.error) throw new Error(res.error.message);
    const out = res.result.structuredContent || JSON.parse(res.result.content[0].text);
    if (res.result.isError) {
      const err = new Error(out.message || 'Tool call failed');
      err.code = out.status || 'tool_error';
      throw err;
    }
    return out;
  }

  async close() {
    this.rl.close();
    this.proc.kill('SIGTERM');
    await new Promise(resolve => this.proc.once('exit', resolve));
  }
}

module.exports = { McpClient };
