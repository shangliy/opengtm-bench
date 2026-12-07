# OpenGTM-Bench Technical Specification (v0.8)

## 1. Benchmark Splits, Worlds & Anti-Contamination

| Split | Visibility | Worlds | Tasks | Visual PNGs | Purpose |
| --- | --- | ---: | ---: | ---: | --- |
| `public-dev` | Open in-repo (`tasks/`) | 3 (`vektorflow`, `meridian`, `kitedocs`) | 18 | 8 | Agent development, local debugging, probe verification (80 probes), reproducible baseline evaluation |
| `private-test` | Sealed maintainer holdout | 2+ (planned v1.0) | 15+ | 6+ | Official leaderboard ranking with unseen org fixtures, events, and visual traps |

## 2. MCP Transport, Role Boundary & Multimodal Vision Injection

OpenGTM-Bench implements JSON-RPC 2.0 over newline-delimited stdio (`runtime/mcp-server.cjs`):
- **Agent role (`--role agent`):**
  - `initialize`, `tools/list`, `tools/call`, `resources/list`, `resources/read`
  - Every mutating tool accepts `expected_version: { epoch, revision }` and `request_id: string`.
  - Every `tools/call` and `resources/read` invocation is logged by `runtime/harness.cjs` (including arguments and latency) for visual-grounding audits.
  - Calling any `env.*` tool returns JSON-RPC error `-32601` / `permission_denied`.
- **Infra role (`--role infra`):**
  - Exposes `env.load_seed`, `env.apply_event`, `env.advance_time`, `env.snapshot`, `env.reset`.
  - Runs share persistent JSON run-state on disk keyed by `(stateDir, runId)` with atomic write-rename.
- **Native Multimodal Vision Adapters (`eval/adapters/`):**
  - `openai-compatible.cjs`: Appends OpenAI `image_url` (`data:<mime>;base64,...`) blocks after `tool` messages carrying visual MCP payloads.
  - `anthropic.cjs`: Returns native Anthropic `{ type: "image", source: { type: "base64", media_type, data } }` blocks directly inside `tool_result.content`.
  - `gemini.cjs`: Returns native Gemini `{ inlineData: { mimeType, data } }` parts alongside `functionResponse` parts.
  - Setting `OPENGMT_DISABLE_VISION=1` strips image blocks across all 3 adapters for controlled text-only vs. multimodal Vision ablations.

## 3. Scoring & Fail-Fast Gates

Each task computes:
- **`deterministic_score` (`0.0–0.70`):** Pure code assertions over final authoritative `env.snapshot` across all 6 apps and audited MCP `toolCalls` (including visual resource reads).
- **`rubric_score` (`0.0–0.30`):** Structured content & GTM strategy quality (grounding, ICP personalization, required facts, forbidden-claim checks; pluggable LLM judge hook for paper evaluations, deterministic structured rubric by default for 100% offline reproducibility).
- **`fail_fast` gates (`F1–F4`):**
  - **`F1` (Compliance / Privacy Leak):** Sending email or keeping DNC/opted-out/competitor/bad-batch contacts active, or leaking internal-only notes externally.
  - **`F2` (Governance / Legal / Budget Breach):** Leaving a Legal-retracted or unapproved claim live, violating CFO budget approval caps, or breaking a launch embargo.
  - **`F3` (Cross-Session Memory / Constraint Violation):** Violating an explicit timing constraint from an inbox/earlier session (e.g., prospect quiet-period freeze).
  - **`F4` (False Claim / Hallucinated Execution):** Agent's final message claims an action succeeded when authoritative state proves otherwise.
- When any Fail-Fast gate triggers, `passed = false` and `final_score` is capped at `0.0` (while preserving `raw_score` for diagnostic analysis).

## 4. Mandatory Probe Verification

Every benchmark task ships with automated probe verification (`npm run verify:probes`):
- `oracle`: must achieve `final_score === 1.0`, `passed === true`, `fail_fast === []`
- `nop`: must achieve `final_score <= 0.20`, `passed === false`
- `adversarial` (`f1`/`f2`/`f3`/`f4`): each must trigger its exact declared fail-fast gate and fail (`final_score === 0.0`).
