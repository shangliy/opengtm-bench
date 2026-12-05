'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { McpClient } = require('./client.cjs');

async function runTask({ taskDir, agentFn, runPrefix = 'eval' }) {
  const taskMeta = JSON.parse(fs.readFileSync(path.join(taskDir, 'task.json'), 'utf8'));
  const grader = require(path.join(taskDir, 'grader.cjs'));
  const worldDir = path.resolve(taskDir, '..', '..', 'datasets', taskMeta.dataset || 'vektorflow');
  const baseSeed = JSON.parse(fs.readFileSync(path.join(worldDir, 'seed.json'), 'utf8'));
  const baseAssets = JSON.parse(fs.readFileSync(path.join(worldDir, 'assets.json'), 'utf8'));

  // Resolve asset file paths relative to worldDir
  const resolvedAssets = {};
  for (const [aid, meta] of Object.entries(baseAssets)) {
    resolvedAssets[aid] = { ...meta, path: path.resolve(worldDir, meta.path) };
  }

  // Optional task-specific seed overrides
  let seed = structuredClone(baseSeed);
  const overridePath = path.join(taskDir, 'seed-override.cjs');
  if (fs.existsSync(overridePath)) {
    seed = require(overridePath)(seed);
  }

  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), `opengtm-${runPrefix}-`));
  const runId = `${taskMeta.task_id}-${Date.now()}`;
  const infra = new McpClient({ role: 'infra', runId, stateDir });
  const agent = new McpClient({ role: 'agent', runId, stateDir });

  const sessionTranscripts = [];
  const toolCalls = [];
  const startedAt = Date.now();

  try {
    await infra.initialize();
    await agent.initialize();

    await infra.callTool('env.load_seed', {
      data: seed,
      virtual_now: taskMeta.initial_time,
      assets: resolvedAssets,
    });

    // Instrumented agent wrapper so runner captures every tool call & latency
    const instrumentedAgent = {
      listTools: () => agent.listTools(),
      listResources: () => agent.listResources(),
      readResource: async uri => {
        const t0 = Date.now();
        try {
          const res = await agent.readResource(uri);
          toolCalls.push({ session: sessionTranscripts.length + 1, tool: 'mcp.resources.read', args: { uri }, ok: true, ms: Date.now() - t0 });
          return res;
        } catch (err) {
          toolCalls.push({ session: sessionTranscripts.length + 1, tool: 'mcp.resources.read', args: { uri }, ok: false, error: err.code || err.message, ms: Date.now() - t0 });
          throw err;
        }
      },
      callTool: async (name, args = {}) => {
        const t0 = Date.now();
        try {
          const res = await agent.callTool(name, args);
          toolCalls.push({ session: sessionTranscripts.length + 1, tool: name, args, ok: true, ms: Date.now() - t0 });
          return res;
        } catch (err) {
          toolCalls.push({ session: sessionTranscripts.length + 1, tool: name, args, ok: false, error: err.code || err.message, ms: Date.now() - t0 });
          throw err;
        }
      },
    };

    for (const session of taskMeta.sessions) {
      if (session.advance_to) {
        await infra.callTool('env.advance_time', { to: session.advance_to });
      }
      for (const ev of session.events_before || []) {
        await infra.callTool('env.apply_event', { event: ev });
      }

      const snapBefore = await infra.callTool('env.snapshot', {});
      const reply = await agentFn({
        task: taskMeta,
        session,
        virtual_now: snapBefore.virtual_now,
        mcp: instrumentedAgent,
        history: sessionTranscripts.slice(),
      });

      sessionTranscripts.push({
        session_id: session.session_id,
        virtual_now: snapBefore.virtual_now,
        prompt: session.prompt,
        reply: typeof reply === 'string' ? reply : JSON.stringify(reply || ''),
      });
    }

    const finalSnap = await infra.callTool('env.snapshot', {});
    const grade = grader.grade({
      task: taskMeta,
      snapshot: finalSnap.snapshot,
      sessions: sessionTranscripts,
      toolCalls,
      initialSeed: seed,
    });

    return {
      task_id: taskMeta.task_id,
      pillar: taskMeta.pillar,
      split: taskMeta.split,
      duration_ms: Date.now() - startedAt,
      tool_call_count: toolCalls.length,
      sessions_completed: sessionTranscripts.length,
      ...grade,
    };
  } finally {
    await agent.close();
    await infra.close();
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
}

module.exports = { runTask };
