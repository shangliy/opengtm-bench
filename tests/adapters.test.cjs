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

test('OpenAI, Anthropic, and Gemini adapters pass MCP PNG bytes directly as multimodal vision blocks', async () => {
  const seen = { openaiImage: false, anthropicImage: false, geminiImage: false };
  let oaTurn = 0, anTurn = 0, gmTurn = 0;

  const { srv, url } = await startMockServer((req, body, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    if (req.url === '/chat/completions') {
      oaTurn += 1;
      if (oaTurn === 1) {
        return res.end(JSON.stringify({
          choices: [{ message: { role: 'assistant', content: null, tool_calls: [{ id: 'tc1', type: 'function', function: { name: 'mcp.resources.read', arguments: JSON.stringify({ uri: 'gtm://run/growthpulse/assets/chart-1' }) } }] } }],
        }));
      }
      seen.openaiImage = (body.messages || []).some(m => Array.isArray(m.content) && m.content.some(p => p.type === 'image_url' && p.image_url.url.startsWith('data:image/png;base64,')));
      return res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: 'Saw ROAS chart.' } }] }));
    }
    if (req.url === '/messages') {
      anTurn += 1;
      if (anTurn === 1) {
        return res.end(JSON.stringify({ content: [{ type: 'tool_use', id: 'tu1', name: 'mcp__resources__read', input: { uri: 'gtm://run/growthpulse/assets/chart-1' } }] }));
      }
      const last = body.messages[body.messages.length - 1];
      seen.anthropicImage = JSON.stringify(last).includes('"type":"image"') && JSON.stringify(last).includes(FAKE_PNG_B64);
      return res.end(JSON.stringify({ content: [{ type: 'text', text: 'Saw ROAS chart.' }] }));
    }
    if (req.url.includes(':generateContent')) {
      gmTurn += 1;
      if (gmTurn === 1) {
        return res.end(JSON.stringify({ candidates: [{ content: { role: 'model', parts: [{ functionCall: { name: 'mcp__resources__read', args: { uri: 'gtm://run/growthpulse/assets/chart-1' } } }] } }] }));
      }
      seen.geminiImage = JSON.stringify(body.contents).includes('"inlineData"') && JSON.stringify(body.contents).includes(FAKE_PNG_B64);
      return res.end(JSON.stringify({ candidates: [{ content: { role: 'model', parts: [{ text: 'Saw ROAS chart.' }] } }] }));
    }
    res.end('{}');
  });

  const baseCtx = { task: { task_id: 'T', title: 'Test' }, session: { session_id: 's1', prompt: 'Inspect chart' }, virtual_now: '2026-11-04T09:00:00-08:00', mcp: mockMcp(), history: [] };
  try {
    process.env.OPENAI_API_KEY = 'test-key';
    process.env.OPENAI_BASE_URL = url;
    assert.equal(await openaiAdapter.runSession(baseCtx), 'Saw ROAS chart.');
    assert.equal(seen.openaiImage, true);

    process.env.ANTHROPIC_API_KEY = 'test-key';
    process.env.ANTHROPIC_BASE_URL = url;
    assert.equal(await anthropicAdapter.runSession(baseCtx), 'Saw ROAS chart.');
    assert.equal(seen.anthropicImage, true);

    process.env.GEMINI_API_KEY = 'test-key';
    process.env.GEMINI_BASE_URL = url;
    assert.equal(await geminiAdapter.runSession(baseCtx), 'Saw ROAS chart.');
    assert.equal(seen.geminiImage, true);
  } finally {
    delete process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_BASE_URL;
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_BASE_URL;
    delete process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_BASE_URL;
    await new Promise(r => srv.close(r));
  }
});
