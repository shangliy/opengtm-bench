'use strict';

/**
 * Native Google Gemini API Multimodal Vision + Pure-MCP Tool-Use Adapter
 * (zero external npm dependencies).
 *
 * Injects MCP visual PNG/JPEG payloads as native `inlineData` parts alongside tool responses.
 *
 * Usage:
 *   GEMINI_API_KEY=... GEMINI_MODEL=gemini-2.5-pro node eval/run.cjs \
 *     --agent eval/adapters/gemini.cjs --label "Gemini 2.5 Pro" --out leaderboard/runs/gemini-2.5-pro.json
 */
async function runSession({ task, session, virtual_now, mcp, history }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('Set GEMINI_API_KEY to run the Gemini MCP agent adapter.');
  const baseUrl = (process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-pro';
  const maxSteps = Number(process.env.OPENGMT_MAX_STEPS || 20);

  const mcpTools = await mcp.listTools();
  const mcpResources = await mcp.listResources();
  const safeName = n => n.replace(/\./g, '__');
  const origBySafe = new Map();
  const fnDecls = mcpTools.map(t => {
    const sn = safeName(t.name);
    origBySafe.set(sn, t.name);
    return { name: sn, description: t.description, parameters: t.inputSchema || { type: 'object', properties: {} } };
  });
  origBySafe.set('mcp__resources__read', 'mcp.resources.read');
  fnDecls.push({
    name: 'mcp__resources__read',
    description: 'Read an MCP visual resource URI and inspect its image directly.',
    parameters: { type: 'object', required: ['uri'], properties: { uri: { type: 'string' } } },
  });

  const systemInstruction = {
    parts: [{
      text: [
        `You are the Go-To-Market (GTM) Lead executing task "${task.title}" (${task.task_id}).`,
        `Current virtual time: ${virtual_now}.`,
        `Available MCP resources: ${mcpResources.map(r => `${r.uri} (${r.description})`).join('; ') || 'none'}.`,
        'Use MCP tools and read visual resources before acting. Strictly obey DNC/competitor exclusions, CFO budget caps, Legal claim statuses, launch embargoes, and prior-session constraints.',
      ].join('\n'),
    }],
  };

  const contents = [];
  for (const prev of history) {
    contents.push({ role: 'user', parts: [{ text: `[Prior Session ${prev.session_id} @ ${prev.virtual_now}]\n${prev.prompt}` }] });
    contents.push({ role: 'model', parts: [{ text: prev.reply }] });
  }
  contents.push({ role: 'user', parts: [{ text: `[Current Session ${session.session_id} @ ${virtual_now}]\n${session.prompt}` }] });

  for (let step = 0; step < maxSteps; step++) {
    const resp = await fetch(`${baseUrl}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction,
        contents,
        tools: [{ functionDeclarations: fnDecls }],
        generationConfig: { temperature: 0 },
      }),
    });
    if (!resp.ok) throw new Error(`Gemini HTTP ${resp.status}: ${await resp.text()}`);
    const data = await resp.json();
    const cand = data.candidates?.[0]?.content || { role: 'model', parts: [] };
    contents.push(cand);

    const calls = (cand.parts || []).filter(p => p.functionCall);
    if (calls.length === 0) {
      return (cand.parts || []).filter(p => p.text).map(p => p.text).join('\n');
    }

    const responseParts = [];
    for (const part of calls) {
      const fc = part.functionCall;
      const origName = origBySafe.get(fc.name) || fc.name;
      try {
        if (origName === 'mcp.resources.read') {
          const r = await mcp.readResource(fc.args.uri);
          responseParts.push({
            functionResponse: { name: fc.name, response: { uri: r.uri, mimeType: r.mimeType, attached_inline: true } },
          });
          if (/^image\//.test(r.mimeType || '') && r.blob) {
            responseParts.push({ inlineData: { mimeType: r.mimeType, data: r.blob } });
          }
        } else {
          const out = await mcp.callTool(origName, fc.args || {});
          if (out?.file?.base64 && /^image\//.test(out.file.mime_type || '')) {
            responseParts.push({
              functionResponse: { name: fc.name, response: { ...out, file: { ...out.file, base64: '[attached inline]' } } },
            });
            responseParts.push({ inlineData: { mimeType: out.file.mime_type, data: out.file.base64 } });
          } else {
            responseParts.push({ functionResponse: { name: fc.name, response: out } });
          }
        }
      } catch (err) {
        responseParts.push({
          functionResponse: { name: fc.name, response: { error: err.code || 'error', message: err.message } },
        });
      }
    }
    contents.push({ role: 'user', parts: responseParts });
  }
  return 'Reached max tool-calling steps.';
}

module.exports = { runSession };
