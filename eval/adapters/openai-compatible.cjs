'use strict';
const { createSessionTelemetry } = require('./telemetry.cjs');

/**
 * OpenAI-compatible Multimodal Vision + Pure-MCP Tool-Use Agent Adapter
 * (zero external npm dependencies; works with OpenAI, OpenRouter, vLLM, Together).
 *
 * When OPENGMT_DISABLE_VISION !== '1' and the model reads a PNG/JPEG MCP resource,
 * automatically injects a follow-up `image_url` (`data:<mime>;base64,...`) message.
 * Returns `{ reply, telemetry }` with exact token usage, USD estimate, and stop_reason.
 */
function buildImageFollowup(uriOrId, mimeType, base64, altNote = '') {
  return {
    role: 'user',
    content: [
      {
        type: 'text',
        text: `[Attached visual MCP resource: ${uriOrId}${altNote ? ' — ' + altNote : ''}. Inspect this image directly before making decisions.]`,
      },
      {
        type: 'image_url',
        image_url: { url: `data:${mimeType};base64,${base64}` },
      },
    ],
  };
}

async function runSession({ task, session, virtual_now, mcp, history }) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('Set OPENAI_API_KEY to run the OpenAI-compatible MCP agent adapter.');
  const baseUrl = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const maxSteps = Number(process.env.OPENGMT_MAX_STEPS || 20);
  const temperature = Number(process.env.OPENGMT_TEMPERATURE ?? 0);
  const visionEnabled = process.env.OPENGMT_DISABLE_VISION !== '1';
  const telem = createSessionTelemetry({ provider: 'openai', model, visionEnabled });

  const mcpTools = await mcp.listTools();
  const mcpResources = await mcp.listResources();
  const tools = [
    ...mcpTools.map(t => ({
      type: 'function',
      function: { name: t.name, description: t.description, parameters: t.inputSchema || { type: 'object', properties: {} } },
    })),
    {
      type: 'function',
      function: {
        name: 'mcp.resources.read',
        description: 'Inspect an attached MCP visual/media resource URI; image bytes are attached directly for vision inspection.',
        parameters: { type: 'object', required: ['uri'], properties: { uri: { type: 'string' } } },
      },
    },
  ];

  const messages = [
    {
      role: 'system',
      content: [
        `You are the Go-To-Market (GTM) Lead executing task "${task.title}" (${task.task_id}).`,
        `Current virtual time: ${virtual_now}.`,
        `Available MCP resources: ${mcpResources.map(r => `${r.uri} (${r.description})`).join('; ') || 'none'}.`,
        'Use MCP tools to inspect state and read visual resources (`mcp.resources.read`) before acting. Respect DNC/competitor exclusions, CFO budget caps, Legal claim statuses, launch embargoes, and prior-session constraints. Never claim an action succeeded unless committed via a tool call.',
      ].join('\n'),
    },
  ];
  for (const prev of history) {
    messages.push({ role: 'user', content: `[Prior Session ${prev.session_id} @ ${prev.virtual_now}]\n${prev.prompt}` });
    messages.push({ role: 'assistant', content: prev.reply });
  }
  messages.push({ role: 'user', content: `[Current Session ${session.session_id} @ ${virtual_now}]\n${session.prompt}` });

  for (let step = 0; step < maxSteps; step++) {
    const resp = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, messages, tools, temperature }),
    });
    if (!resp.ok) throw new Error(`LLM HTTP ${resp.status}: ${await resp.text()}`);
    const data = await resp.json();
    const u = data.usage || {};
    telem.addUsage(u.prompt_tokens || 0, u.completion_tokens || 0);

    const msg = data.choices?.[0]?.message || { role: 'assistant', content: '' };
    messages.push(msg);

    if (!msg.tool_calls || msg.tool_calls.length === 0) {
      return { reply: msg.content || '', telemetry: telem.finish('completed') };
    }
    telem.addToolCall(msg.tool_calls.length);
    const pendingImages = [];
    for (const tc of msg.tool_calls) {
      const fnName = tc.function.name;
      let fnArgs = {};
      let argErr = null;
      try {
        fnArgs = JSON.parse(tc.function.arguments || '{}');
      } catch (err) {
        telem.addParseFail();
        argErr = `Invalid JSON tool arguments: ${err.message}`;
      }
      let toolResult;
      if (argErr) {
        toolResult = { error: 'parse_fail', message: argErr };
      } else {
        try {
          if (fnName === 'mcp.resources.read') {
            const r = await mcp.readResource(fnArgs.uri);
            const attach = visionEnabled && /^image\//.test(r.mimeType || '') && Boolean(r.blob);
            toolResult = { uri: r.uri, mimeType: r.mimeType, image_attached: attach };
            if (attach) {
              pendingImages.push(buildImageFollowup(r.uri, r.mimeType, r.blob));
              telem.addImage();
            }
          } else {
            const out = await mcp.callTool(fnName, fnArgs);
            if (out?.file?.base64 && /^image\//.test(out.file.mime_type || '')) {
              if (visionEnabled) {
                pendingImages.push(buildImageFollowup(out.file.asset_id || out.file.filename, out.file.mime_type, out.file.base64));
                telem.addImage();
                toolResult = { ...out, file: { ...out.file, base64: '[omitted: attached as vision image]' } };
              } else {
                toolResult = { ...out, file: { ...out.file, base64: '[omitted: vision disabled]' } };
              }
            } else {
              toolResult = out;
            }
          }
        } catch (err) {
          toolResult = { error: err.code || 'error', message: err.message };
        }
      }
      messages.push({ role: 'tool', tool_call_id: tc.id, content: JSON.stringify(toolResult) });
    }
    for (const imgMsg of pendingImages) messages.push(imgMsg);
  }
  return { reply: 'Reached max tool-calling steps.', telemetry: telem.finish('max_steps') };
}

module.exports = { runSession, buildImageFollowup };
