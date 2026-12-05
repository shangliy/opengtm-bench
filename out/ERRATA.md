# Immutable Log Errata & Scope Disclosure Register (`opengtm-bench`)

Per VeriLoop immutability rules, SHA-256-locked logs in `out/` are never silently overwritten. All scope clarifications, by-construction boundaries, and superseded pilot runs are documented transparently below:

1. **Level-1 Diagnostic Baselines vs. Live LLM Evidence (`OG_C2`, `OG_C3` — `pilot`):**
   - The five systems evaluated in `out/og_c2_diagnostic_suite.txt` (`oracle`, `blind_text_only`, `ungoverned_fast_exec`, `hallucinating_planner`, `nop`) are **deterministic Level-1 diagnostic reference policies** engineered to verify benchmark separability across multimodal visual grounding (`OG_C3`), Fail-Fast governance (`F1`–`F3`), and execution fidelity (`F4`).
   - Because `blind_text_only` delegates non-visual tasks directly to `oracle` by construction, its `100.0%` parity on the 6 text-sufficient tasks is a **controlled ceteris-paribus benchmark diagnostic** rather than an empirical claim about a specific pretrained LLM. Empirical LLM gaps are reserved strictly for pre-registered live claim `OG_C4` (`status: proposed`, pending API execution).
2. **Exact Two-Sided Sign-Flip Granularity on `N=8` Visual Subset (`OG_C3`):**
   - For `n = 8` tasks (`2^8 = 256` exact sign-flip enumerations), the smallest achievable two-sided exact sign-flip $p$-value is `2/256 = 0.0078` (before 2-contrast Holm multiplication `0.0156`), which still clears the pre-registered `p_holm_F3 < 0.05` threshold cleanly.
3. **Live Commercial LLM Evaluation Status (`OG_C4` — `proposed`):**
   - No live commercial LLM API calls (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`) were executed during v0.7 offline verification. `eval/run-live-ablation.cjs` and all three native Vision adapters (`openai-compatible.cjs`, `anthropic.cjs`, `gemini.cjs`) are unit-tested against local mock HTTP servers (`tests/adapters.test.cjs`), and `OG_C4` remains transparently `proposed` in `claims.json` and `paper/main.tex` until executed with live API credentials.
