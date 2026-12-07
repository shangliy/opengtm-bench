'use strict';

// Approximate list prices (USD per 1M tokens) for transparent experiment cost estimation.
// Override anytime via OPENGMT_INPUT_PRICE_PER_M and OPENGMT_OUTPUT_PRICE_PER_M.
const PRICING_PER_M = [
  [/gpt-4o-mini/i, 0.15, 0.60],
  [/gpt-4o/i, 2.50, 10.00],
  [/gpt-5-mini/i, 0.25, 2.00],
  [/gpt-5/i, 1.25, 10.00],
  [/claude-haiku-4|claude-3-5-haiku/i, 0.80, 4.00],
  [/claude-sonnet-4|claude-3-7-sonnet|claude-3-5-sonnet/i, 3.00, 15.00],
  [/claude-opus-4/i, 15.00, 75.00],
  [/gemini-3\.5-flash-lite|gemini-3\.1-flash-lite|gemini-2\.5-flash-lite/i, 0.075, 0.30],
  [/gemini-3\.5-flash|gemini-3-flash|gemini-2\.5-flash|gemini-2\.0-flash/i, 0.15, 0.60],
  [/gemini-3\.1-pro|gemini-3-pro|gemini-2\.5-pro/i, 1.25, 10.00],
];

function lookupPricePerM(model) {
  const envIn = Number(process.env.OPENGMT_INPUT_PRICE_PER_M);
  const envOut = Number(process.env.OPENGMT_OUTPUT_PRICE_PER_M);
  if (Number.isFinite(envIn) && envIn >= 0 && Number.isFinite(envOut) && envOut >= 0) {
    return [envIn, envOut];
  }
  const m = String(model || '');
  for (const [re, pIn, pOut] of PRICING_PER_M) {
    if (re.test(m)) return [pIn, pOut];
  }
  return [0, 0];
}

function estimateUsd(model, inputTokens, outputTokens) {
  const [pIn, pOut] = lookupPricePerM(model);
  const usd = (Number(inputTokens || 0) / 1e6) * pIn + (Number(outputTokens || 0) / 1e6) * pOut;
  return Math.round(usd * 1e6) / 1e6;
}

function createSessionTelemetry({ provider, model, visionEnabled }) {
  const state = {
    provider,
    model,
    vision_enabled: Boolean(visionEnabled),
    turns: 0,
    input_tokens: 0,
    output_tokens: 0,
    total_tokens: 0,
    estimated_usd: 0,
    images_attached: 0,
    tool_calls_requested: 0,
    parse_fail: 0,
    stop_reason: 'completed',
  };
  return {
    addUsage(inTok = 0, outTok = 0) {
      state.turns += 1;
      state.input_tokens += Number(inTok || 0);
      state.output_tokens += Number(outTok || 0);
      state.total_tokens = state.input_tokens + state.output_tokens;
      state.estimated_usd = estimateUsd(model, state.input_tokens, state.output_tokens);
    },
    addImage() { state.images_attached += 1; },
    addToolCall(n = 1) { state.tool_calls_requested += n; },
    addParseFail() { state.parse_fail += 1; },
    finish(stopReason = 'completed') {
      state.stop_reason = stopReason;
      return { ...state };
    },
  };
}

module.exports = { createSessionTelemetry, estimateUsd, lookupPricePerM };
