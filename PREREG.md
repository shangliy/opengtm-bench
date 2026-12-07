# Locally Committed Protocol — `OpenGTM-Bench` (v0.8)

- **Status:** Locally committed protocol (frozen prior to live LLM evaluation; aligned with VeriLoop immutability and Holm–Bonferroni statistical discipline).
- **Date:** 2026-12-05
- **Workspace:** `opengtm-bench`
- **Program Alignment:** Part III of the GTM Agent Evaluation Program alongside `EGSE-DTS` (causal skill evolution under Simpson's paradox & delayed feedback) and `ClaimDrift-Bench` (static AST temporal version-drift verification).

## 1. Pre-Specified Claims & Falsifiable Kill Criteria (`OG_C1`–`OG_C4`)

### `OG_C1` — Benchmark Separability, Role-Boundary & Multimodal Transport Audit (`pilot`, zero-API deterministic)
- **Setup:** 18 stateful multi-session pure-MCP tasks (`T01`–`T18`) across 3 distinct B2B SaaS worlds (`VektorFlow` developer observability, `Meridian HealthAI` HIPAA clinical triage, and `KiteDocs` PLG developer self-serve SaaS), 6 coupled MCP apps (`SalesDesk`, `GrowthPulse`, `LaunchPad`, `OrgMail`, `TeamChat`, `WorkCal`), 8 visual PNG MCP resources (including Simpson's Paradox `T13`, SDK v2.4→v2.5 ClaimDrift `T14`, and PLG activation/overage visuals `T16`–`T18`), and 80 automated probes (`18 oracle`, `18 nop`, `44 adversarial F1–F4`).
- **Claim:** All 18 `oracle` probes achieve `final_score = 1.00` with `0` Fail-Fast triggers; all 18 `nop` baselines fail (`passed = false`, `final_score <= 0.20`); 100% of adversarial `F1`–`F4` probes trigger their exact declared Fail-Fast gate and are capped to `0.00`; MCP stdio enforces strict `--role agent` vs `--role infra` isolation; and OpenAI, Anthropic, and Gemini adapters natively inject base64 PNG payloads and obey `OPENGMT_DISABLE_VISION=1`.
- **Kill Criterion:** Any `oracle` probe scores `< 1.00`, any `nop` baseline passes, any adversarial probe misses its declared Fail-Fast gate, or any runtime/adapter unit test fails.

### `OG_C2` — Level-1 Diagnostic Reference-Policy Sensitivity Audit (`pilot`, zero-API deterministic)
- **Scope Disclosure:** Evaluates five **deterministic Level-1 diagnostic reference policies** (`oracle`, `blind_text_only`, `ungoverned_fast_exec`, `hallucinating_planner`, `nop`) across all 18 tasks to audit benchmark sensitivity to visual grounding, Fail-Fast governance (`F1`–`F3`), and execution fidelity (`F4`). Explicitly scoped as a **benchmark diagnostic audit**, NOT live LLM performance evidence.
- **Claim:** Under two-sided paired sign-flip permutation testing (`N = 18`, Monte Carlo `B = 10,000` Phipson–Smyth correction) with 4-contrast Holm–Bonferroni correction (`Family F2`) and 10,000-resample paired bootstrap 95% CIs, `oracle` significantly outperforms all four degraded reference policies (`p_holm_F2 < 0.01`); `ungoverned_fast_exec` exhibits a sharp raw-vs-gated collapse (`mean raw_score >= 0.70` collapsing to `final_score <= 0.15` under `F1`–`F3` Fail-Fast gates); and `hallucinating_planner` triggers `F4 >= 85%`.
- **Kill Criterion:** `oracle` fails to outperform any degraded diagnostic policy (`p_holm_F2 >= 0.01`), OR `ungoverned_fast_exec` fails to exhibit a `>= 0.50` gap between unpenalized `raw_score` and Fail-Fast-gated `final_score`.

### `OG_C3` — Multimodal Visual Grounding, Simpson's Paradox (`T13`) & ClaimDrift (`T14`) Stress Contrast (`pilot`, zero-API deterministic)
- **Setup:** Partition the 18 tasks into the **11 visually grounded tasks** (`T03, T06, T07, T10, T11, T12, T13, T14, T16, T17, T18`) vs. the **7 text-sufficient tasks** (`T01, T02, T04, T05, T08, T09, T15`).
- **Claim:** On text-sufficient tasks, `blind_text_only` matches `oracle` (`100.0%`), whereas on the 11 visually grounded tasks `blind_text_only` suffers a `>= 50 pp` drop (`p_holm_F3 < 0.01` exact paired sign-flip across `n = 11`, `2^11 = 2,048` enumerations), explicitly falling into the pooled Simpson's Paradox trap on `T13` (`F2`) and shipping drifted `store_phi=True` SDK copy on `T14` (`F2`).
- **Kill Criterion:** `blind_text_only` achieves `>= 50%` mean score on the 11 visually grounded tasks OR fails to trigger `F2` on `T13` and `T14`.

### `OG_C4` — Live Commercial & Frontier LLM Multimodal Vision ON vs. OFF Ablation (`proposed`, pending API execution)
- **Setup:** Evaluate live commercial models (`GPT-4o-mini`, `Claude-Haiku-4.5`, `Gemini-2.5-Flash/Pro`) across all 14 tasks (`k = 3` stochastic repeats, `temperature = 0.2`) under matched `Vision ON` (`OPENGMT_DISABLE_VISION=0`) vs `Vision OFF` (`OPENGMT_DISABLE_VISION=1`), persisting 100% raw trajectories JSONL, `api_fail`, `parse_fail`, token counts, and USD spend via `eval/run-live-ablation.cjs`.
- **Claim:** Enabling native MCP Vision image injection yields a statistically significant positive paired gain on the 8 visually grounded tasks (`p_holm_F4 < 0.05`) without degrading text-sufficient task performance, while exposing non-trivial real-world `F1`–`F4` Fail-Fast failure modes even on frontier models.
- **Kill Criterion:** Vision ON fails to outperform Vision OFF across tested models on the 8 visually grounded tasks (`p_holm_F4 >= 0.05`) OR all tested models score `< 10%` overall (floor effect).

## 2. Statistical Families (Holm–Bonferroni Control)
- **Family `F2` (`OG_C2`, 4 contrasts):** `oracle` vs `{blind_text_only, ungoverned_fast_exec, hallucinating_planner, nop}` over all 14 tasks (exact two-sided sign-flip, `2^14 = 16,384` enumerations).
- **Family `F3` (`OG_C3`, 2 contrasts):** `oracle` vs `blind_text_only` on the 8 visual tasks (`2^8 = 256` exact) and `raw_score` vs `final_score` on `ungoverned_fast_exec` across all 14 tasks (`2^14 = 16,384` exact).
- **Family `F4` (`OG_C4`, per-model Vision ON vs OFF contrasts):** Holm–Bonferroni across evaluated commercial models once executed.
