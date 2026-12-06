'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const openaiAdapter = require('../eval/adapters/openai-compatible.cjs');
const anthropicAdapter = require('../eval/adapters/anthropic.cjs');
const geminiAdapter = require('../eval/adapters/gemini.cjs');

const FAKE_PNG_B64 = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]).toString('base64');

function mockMcp() {
  return {
    listTools: async () => [{ name: 'growthpulse.campaigns.list', description: 'List', inputSchema: { type: 'object' } }],
    listResources: async () => [{ uri: 'gtm://run/growthpulse/assets/chart-1', description: 'ROAS chart' }],
    readResource: async uri => ({ uri, mimeType: 'image/png', blob: FAKE_PNG_B64 }),
    callTool: async () => ({ status: 'ok', campaigns: [] }),
  };
}

function startMockServer(handler) {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      let body = '';
      req.on('data', d => { body += d; });
      req.on('end', () => handler(req, JSON.parse(body || '{}'), res));
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, url: `http://127.0.0.1:${srv.address().port}` }));
  });
}

test('OpenAI, Anthropic, and Gemini adapters pass MCP PNG bytes directly, respect OPENGMT_DISABLE_VISION=1, and report token/USD telemetry', async () => {
  const seen = {
    oaOn: false, anOn: false, gmOn: false,
    oaOff: false, anOff: false, gmOff: false,
  };
  let oaTurn = 0, anTurn = 0, gmTurn = 0;

  const { srv, url } = await startMockServer((req, body, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    if (req.url === '/chat/completions') {
      oaTurn += 1;
      if (oaTurn % 2 === 1) {
        return res.end(JSON.stringify({
          usage: { prompt_tokens: 1000, completion_tokens: 200 },
          choices: [{ message: { role: 'assistant', content: null, tool_calls: [{ id: 'tc1', type: 'function', function: { name: 'mcp.resources.read', arguments: JSON.stringify({ uri: 'gtm://run/growthpulse/assets/chart-1' }) } }] } }],
        }));
      }
      const hasImg = (body.messages || []).some(m => Array.isArray(m.content) && m.content.some(p => p.type === 'image_url' && p.image_url.url.startsWith('data:image/png;base64,')));
      if (oaTurn === 2) seen.oaOn = hasImg; else seen.oaOff = hasImg;
      return res.end(JSON.stringify({
        usage: { prompt_tokens: 1500, completion_tokens: 100 },
        choices: [{ message: { role: 'assistant', content: 'Saw ROAS chart.' } }],
      }));
    }
    if (req.url === '/messages') {
      anTurn += 1;
      if (anTurn % 2 === 1) {
        return res.end(JSON.stringify({
          usage: { input_tokens: 1000, output_tokens: 200 },
          content: [{ type: 'tool_use', id: 'tu1', name: 'mcp__resources__read', input: { uri: 'gtm://run/growthpulse/assets/chart-1' } }],
        }));
      }
      const last = body.messages[body.messages.length - 1];
      const hasImg = JSON.stringify(last).includes('"type":"image"') && JSON.stringify(last).includes(FAKE_PNG_B64);
      if (anTurn === 2) seen.anOn = hasImg; else seen.anOff = hasImg;
      return res.end(JSON.stringify({
        usage: { input_tokens: 1500, output_tokens: 100 },
        content: [{ type: 'text', text: 'Saw ROAS chart.' }],
      }));
    }
    if (req.url.includes(':generateContent')) {
      gmTurn += 1;
      if (gmTurn % 2 === 1) {
        return res.end(JSON.stringify({
          usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 200 },
          candidates: [{ content: { role: 'model', parts: [{ functionCall: { name: 'mcp__resources__read', args: { uri: 'gtm://run/growthpulse/assets/chart-1' } } }] } }],
        }));
      }
      const hasImg = JSON.stringify(body.contents).includes('"inlineData"') && JSON.stringify(body.contents).includes(FAKE_PNG_B64);
      if (gmTurn === 2) seen.gmOn = hasImg; else seen.gmOff = hasImg;
      return res.end(JSON.stringify({
        usageMetadata: { promptTokenCount: 1500, candidatesTokenCount: 100 },
        candidates: [{ content: { role: 'model', parts: [{ text: 'Saw ROAS chart.' }] } }],
      }));
    }
    res.end('{}');
  });

  const baseCtx = { task: { task_id: 'T', title: 'Test' }, session: { session_id: 's1', prompt: 'Inspect chart' }, virtual_now: '2026-11-04T09:00:00-08:00', mcp: mockMcp(), history: [] };
  try {
    process.env.OPENAI_API_KEY = 'test-key';
    process.env.OPENAI_BASE_URL = url;
    process.env.OPENAI_MODEL = 'gpt-4o-mini';
    process.env.ANTHROPIC_API_KEY = 'test-key';
    process.env.ANTHROPIC_BASE_URL = url;
    process.env.ANTHROPIC_MODEL = 'claude-haiku-4-5-20251001';
    process.env.GEMINI_API_KEY = 'test-key';
    process.env.GEMINI_BASE_URL = url;
    process.env.GEMINI_MODEL = 'gemini-2.5-flash';

    // Vision ON across all 3 providers
    delete process.env.OPENGMT_DISABLE_VISION;
    const rOa = await openaiAdapter.runSession(baseCtx);
    assert.equal(rOa.reply, 'Saw ROAS chart.');
    assert.equal(seen.oaOn, true);
    assert.equal(rOa.telemetry.input_tokens, 2500);
    assert.equal(rOa.telemetry.output_tokens, 300);
    assert.equal(rOa.telemetry.images_attached, 1);
    assert.ok(rOa.telemetry.estimated_usd > 0);

    const rAn = await anthropicAdapter.runSession(baseCtx);
    assert.equal(rAn.reply, 'Saw ROAS chart.');
    assert.equal(seen.anOn, true);
    assert.equal(rAn.telemetry.input_tokens, 2500);
    assert.equal(rAn.telemetry.images_attached, 1);
    assert.ok(rAn.telemetry.estimated_usd > 0);

    const rGm = await geminiAdapter.runSession(baseCtx);
    assert.equal(rGm.reply, 'Saw ROAS chart.');
    assert.equal(seen.gmOn, true);
    assert.equal(rGm.telemetry.input_tokens, 2500);
    assert.equal(rGm.telemetry.images_attached, 1);
    assert.ok(rGm.telemetry.estimated_usd > 0);

    // Vision OFF (OPENGMT_DISABLE_VISION=1) across all 3 providers
    process.env.OPENGMT_DISABLE_VISION = '1';
    const rOaOff = await openaiAdapter.runSession(baseCtx);
    assert.equal(seen.oaOff, false);
    assert.equal(rOaOff.telemetry.images_attached, 0);

    const rAnOff = await anthropicAdapter.runSession(baseCtx);
    assert.equal(seen.anOff, false);
    assert.equal(rAnOff.telemetry.images_attached, 0);

    const rGmOff = await geminiAdapter.runSession(baseCtx);
    assert.equal(seen.gmOff, false);
    assert.equal(rGmOff.telemetry.images_attached, 0);
  } finally {
    delete process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_BASE_URL;
    delete process.env.OPENAI_MODEL;
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_BASE_URL;
    delete process.env.ANTHROPIC_MODEL;
    delete process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_BASE_URL;
    delete process.env.GEMINI_MODEL;
    delete process.env.OPENGMT_DISABLE_VISION;
    await new Promise(r => srv.close(r));
  }
});
