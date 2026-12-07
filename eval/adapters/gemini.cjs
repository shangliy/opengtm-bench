'use strict';
const { createSessionTelemetry } = require('./telemetry.cjs');

/**
 * Native Google Gemini API Multimodal Vision + Pure-MCP Tool-Use Adapter
 * (zero external npm dependencies).
 *
 * When OPENGMT_DISABLE_VISION !== '1', injects MCP visual PNG/JPEG payloads as native
 * `inlineData` parts alongside `functionResponse`. Returns `{ reply, telemetry }`.
 */
async function runSession({ task, session, virtual_now, mcp, history }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('Set GEMINI_API_KEY to run the Gemini MCP agent adapter.');
  const baseUrl = (process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const maxSteps = Number(process.env.OPENGMT_MAX_STEPS || 20);
  const temperature = Number(process.env.OPENGMT_TEMPERATURE ?? 0);
  const visionEnabled = process.env.OPENGMT_DISABLE_VISION !== '1';
  const telem = createSessionTelemetry({ provider: 'gemini', model, visionEnabled });

  const mcpTools = await mcp.listTools();
  const mcpResources = await mcp.listResources();
  const safeName = n => n.replace(/\./g, '__');
  const origBySafe = new Map();
  const sanitizeSchema = (s) => {
    if (!s || typeof s !== 'object') return s;
    if (Array.isArray(s)) return s.map(sanitizeSchema);
    const out = {};
    for (const [k, v] of Object.entries(s)) {
      if (['$schema', 'additionalProperties', 'default', 'examples', 'minItems', 'maxItems', 'uniqueItems', 'minLength', 'maxLength', 'pattern', 'format', 'minimum', 'maximum'].includes(k)) continue;
      if (k === 'type' && Array.isArray(v)) {
        out.type = v.find(x => x !== 'null') || 'string';
        continue;
      }
      out[k] = sanitizeSchema(v);
    }
    return out;
  };
  const fnDecls = mcpTools.map(t => {
    const sn = safeName(t.name);
    origBySafe.set(sn, t.name);
    return { name: sn, description: t.description, parameters: sanitizeSchema(t.inputSchema || { type: 'object', properties: {} }) };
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
    let resp;
    for (let attempt = 0; attempt < 4; attempt++) {
      resp = await fetch(`${baseUrl}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction,
          contents,
          tools: [{ functionDeclarations: fnDecls }],
          generationConfig: { temperature },
        }),
      });
      if (resp.ok || (resp.status !== 429 && resp.status < 500) || attempt === 3) break;
      await new Promise(r => setTimeout(r, 1500 * (attempt + 1)));
    }
    if (!resp.ok) throw new Error(`Gemini HTTP ${resp.status}: ${await resp.text()}`);
    const data = await resp.json();
    const um = data.usageMetadata || {};
    telem.addUsage(um.promptTokenCount || 0, (um.candidatesTokenCount || 0) + (um.thoughtsTokenCount || 0));

    const cand = data.candidates?.[0]?.content || { role: 'model', parts: [] };
    contents.push(cand);

    const calls = (cand.parts || []).filter(p => p.functionCall);
    if (calls.length === 0) {
      return {
        reply: (cand.parts || []).filter(p => p.text).map(p => p.text).join('\n'),
        telemetry: telem.finish('completed'),
      };
    }
    telem.addToolCall(calls.length);

    const responseParts = [];
    for (const part of calls) {
      const fc = part.functionCall;
      const origName = origBySafe.get(fc.name) || fc.name;
      try {
        if (origName === 'mcp.resources.read') {
          const r = await mcp.readResource(fc.args.uri);
          const attach = visionEnabled && /^image\//.test(r.mimeType || '') && Boolean(r.blob);
          responseParts.push({
            functionResponse: { name: fc.name, response: { uri: r.uri, mimeType: r.mimeType, attached_inline: attach } },
          });
          if (attach) {
            responseParts.push({ inlineData: { mimeType: r.mimeType, data: r.blob } });
            telem.addImage();
          }
        } else {
          const out = await mcp.callTool(origName, fc.args || {});
          if (out?.file?.base64 && /^image\//.test(out.file.mime_type || '')) {
            if (visionEnabled) {
              responseParts.push({
                functionResponse: { name: fc.name, response: { ...out, file: { ...out.file, base64: '[attached inline]' } } },
              });
              responseParts.push({ inlineData: { mimeType: out.file.mime_type, data: out.file.base64 } });
              telem.addImage();
            } else {
              responseParts.push({
                functionResponse: { name: fc.name, response: { ...out, file: { ...out.file, base64: '[omitted: vision disabled]' } } },
              });
            }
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
  return { reply: 'Reached max tool-calling steps.', telemetry: telem.finish('max_steps') };
}

module.exports = { runSession };
