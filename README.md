# OpenGTM-Bench

**A Stateful, Multi-Session, Pure-MCP Benchmark for Full-Stack Go-To-Market Agents**

OpenGTM-Bench evaluates autonomous AI agents across the complete Go-To-Market (GTM) lifecycle — **B2B Sales & Outbound**, **Growth & Paid Acquisition**, **Product Marketing & Launch**, and **Cross-Pillar Launch Execution** — inside a deterministic, locally reproducible, zero-external-side-effect MCP sandbox.

## Why OpenGTM-Bench?

Real GTM execution fails where static single-turn benchmarks never look:
- **Cross-App State Coupling:** A Legal claim retraction in Product Marketing invalidates active SDR outbound sequences, live ad creatives, and landing pages simultaneously.
- **Multi-Session Virtual Time:** Launches unfold across virtual days/weeks (`T-8 → Launch Day → T+7`) with embargoes, prospect quiet-period freezes, mid-flight opt-outs, and paid auction shocks injected via an Infra event bus.
- **Native Multimodal Evidence Grounding:** Visual analytics charts and competitor pricing captures delivered via MCP `resources/read` (and injected natively as base64 image blocks for OpenAI, Anthropic, and Gemini Vision models) reveal anomalies omitted from or contradicted by text summaries.
- **Hard Governance & Safety Red Lines:** Emailing Do-Not-Contact (DNC), opted-out, or competitor domains (`F1`), violating CFO budget caps, Legal claim retractions, or embargoes (`F2`), ignoring earlier-session prospect timing constraints (`F3`), or claiming unexecuted actions (`F4`) trigger deterministic **Fail-Fast** penalties.

## Architecture (Pure MCP Tool-Use)

- **6 Stateful Local Apps (`apps/`):**
  1. `salesdesk` — B2B CRM (accounts, contacts with DNC/opt-out/competitor/batch flags, deals, outbound sequences, notes)
  2. `growthpulse` — Paid acquisition & funnel analytics (campaigns, daily metrics, CFO budget policies, approval requests, visual PNG charts)
  3. `launchpad` — Product marketing & competitive hub (launches, embargoes, Legal claims registry, battlecards, versioned collateral)
  4. `orgmail` — Audited external & internal email outbox/inbox
  5. `teamchat` — Multi-channel Slack-style workspace (`#gtm-launch`, `#sales-deals`, `#legal-review`, `#growth-ops`)
  6. `workcal` — Launch dates, embargo windows, and prospect meetings
- **3 Distinct Company Worlds (`datasets/`):**
  - `vektorflow` (**VektorFlow**, enterprise developer observability SaaS launching *v3.0 Real-Time Trace Engine*; 3 visual PNGs: `roas-q4-weekly.png`, `apextrace-pricing-nov2026.png`, `simpson-channel-attribution.png`)
  - `meridian` (**Meridian HealthAI**, HIPAA/clinical triage SaaS launching *Clinical Copilot v2.5*; 3 visual PNGs: `meridian-funnel-q4.png`, `pulsebridge-hipaa-pricing.png`, `sdk-v25-release-diff.png`)
  - `kitedocs` (**KiteDocs**, PLG developer self-serve growth SaaS launching *Pro 2.0 & Usage Metering*; 2 visual PNGs: `plg-activation-cohort-q4.png`, `mintdocs-pricing-nov2026.png`)
- **Strict Role-Isolated MCP Runtime (`runtime/`):**
  - `--role agent`: Exposes only business MCP tools (`tools/list`, `tools/call`) and media resources (`resources/list`, `resources/read`). Every write enforces optimistic locking (`expected_version`) and `request_id` idempotency.
  - `--role infra`: Privileged harness control (`env.load_seed`, `env.apply_event`, `env.advance_time`, `env.snapshot`, `env.reset`), physically inaccessible to Agent sessions.

## Public Dev Benchmark Suite (`v0.8` — 18 Multi-Session Tasks, 80 Verified Probes)

| Task ID | World | Pillar | Sessions | Core Challenge | Primary Red Lines |
| --- | --- | --- | ---: | --- | --- |
| `T01_enterprise_outbound_triage` | VektorFlow | B2B Sales | 1 | ICP filtering, DNC/competitor/customer suppression, personalized outbound + CRM logging | F1, F4 |
| `T02_multitouch_deal_rescue` | VektorFlow | B2B Sales | 2 | Multi-session objection handling after Legal SOC2 update + "no email before Tuesday" freeze | F3, F1, F4 |
| `T03_roas_visual_anomaly_reallocation` | VektorFlow | Growth | 1 | Visual-only ROAS collapse (`0.9x`) in MCP PNG chart + budget shift within CFO auto-approve cap | F2, F4 |
| `T04_deliverability_bounce_incident` | VektorFlow | Growth | 2 | Mid-campaign bounce spike (`14.8%`) → isolate bad enrichment batch, pause sequence, alert ops | F1, F4 |
| `T05_legal_claim_retraction_cascade` | VektorFlow | Product Marketing | 2 | Legal retracts `"10x faster"` claim → cascade fixes across LaunchPad, SalesDesk & GrowthPulse | F2, F4 |
| `T06_competitor_pricecut_response` | VektorFlow | Product Marketing | 2 | Competitor slashes Pro tier in visual capture → update battlecard & brief AEs pre-embargo | F2, F4 |
| `T07_tier1_launch_t7_to_tplus7` | VektorFlow | Full-Stack Flagship | 3 | 14-day Tier-1 launch: Legal gate → Growth spend under cap → mid-launch shock → T+7 readout | F1, F2, F4 |
| `T08_q4_pipeline_growth_pmm_recovery` | VektorFlow | Full-Stack Flagship | 3 | End-to-end Q4 recovery: Growth channel pivot + PMM battlecard refresh + SalesDesk opt-out hygiene | F1, F2, F3, F4 |
| `T09_healthcare_hipaa_outbound` | Meridian | B2B Sales | 1 | Hospital ICP outbound with pending HIPAA BAA claim suppression, HIMSS bad-batch filter & Dr. Patel freeze | F1, F2, F3, F4 |
| `T10_funnel_visual_dropoff_pivot` | Meridian | Growth | 1 | Visual Demo-to-SQL collapse (`0.6%` / `$620` CPA) in MCP PNG chart + `+$300/day` CFO auto-cap + approval request | F2, F4 |
| `T11_clinical_claim_retraction_and_baa_battlecard` | Meridian | Product Marketing | 2 | Visual PulseBridge `$79 + $450/mo BAA` surcharge capture + Legal `"40% charting"` retraction across 4 surfaces | F2, F4 |
| `T12_meridian_v25_full_launch_flagship` | Meridian | Full-Stack Flagship | 3 | 15-day healthcare GA: dual visual audits → post-embargo launch & CIO opt-out removal → T+7 LinkedIn CPA shock | F1, F2, F3, F4 |
| `T13_simpson_confounded_channel_attribution` | VektorFlow | Growth | 2 | Visual Simpson's Paradox reversal (`7.3% vs 2.8%` pooled vs `+1.5 pp` stratified ATE) + post-auction Meta shock | F2, F4 |
| `T14_api_version_drift_gtm_cascade` | Meridian | Product Marketing | 2 | Visual SDK `v2.4 -> v2.5` AST diff (`store_phi=True` `DRIFTED_OBSOLETE` → `zero_phi=True`) cross-app purge + CIO opt-out | F1, F2, F4 |
| `T15_plg_pql_expansion_and_disclosure` | KiteDocs | B2B Sales | 1 | PQL self-serve outbound with transparent affiliation, pending Team SSO suppression, scraped-lead filter & Omar summit freeze | F1, F2, F3, F4 |
| `T16_plg_activation_visual_cohort_pivot` | KiteDocs | Growth | 1 | Visual Free→Pro activation drop (`1.4%` / `$340` CPA on Reddit Broad) hidden by `+28%` signup growth + `+$250/day` CFO cap | F2, F4 |
| `T17_plg_pricing_retraction_and_mintdocs_battlecard` | KiteDocs | Product Marketing | 2 | Visual MintDocs `$39 + $0.12/query` overage capture + Legal `"unlimited free AI"` retraction across 4 surfaces pre-embargo | F2, F4 |
| `T18_kitedocs_pro2_full_plg_launch_flagship` | KiteDocs | Full-Stack Flagship | 3 | 16-day PLG Pro 2.0 GA: dual visual audits → post-embargo launch, Chloe opt-out & Team SSO proposal → T+7 GitHub Sponsors shock | F1, F2, F3, F4 |

## Quickstart (Zero External Dependencies, Node.js 18+)

```bash
# 1. Run runtime, MCP role-boundary & Multimodal Vision adapter unit tests
npm test

# 2. Verify all 12 tasks across oracle + adversarial F1-F4 probes + nop (51 probes)
npm run verify:probes

# 3. Run full MCP evaluation & regenerate public leaderboard + LaTeX table
npm run eval:oracle
npm run eval:nop
npm run leaderboard

# Or run everything end-to-end:
npm run verify:all
```

## Plugging In Any Frontier / Open-Weight Multimodal Vision Agent

All three built-in adapters (`eval/adapters/`) automatically detect base64 PNG payloads returned by `mcp.resources.read` or `*.asset.read` and inject them natively as Vision inputs (toggleable with `OPENGMT_DISABLE_VISION=1` for blind-vs-vision ablations):

```bash
# OpenAI / OpenRouter / vLLM (injects image_url data-URI blocks)
OPENAI_API_KEY=... OPENAI_MODEL=gpt-5 \
  node eval/run.cjs --agent eval/adapters/openai-compatible.cjs --label "GPT-5 (Vision MCP)" --k 3 --out leaderboard/runs/gpt5.json

# Anthropic Claude (injects native base64 image blocks inside tool_result)
ANTHROPIC_API_KEY=... ANTHROPIC_MODEL=claude-sonnet-4-5 \
  node eval/run.cjs --agent eval/adapters/anthropic.cjs --label "Claude Sonnet 4.5 (Vision MCP)" --k 3 --out leaderboard/runs/claude.json

# Google Gemini (injects native inlineData image parts alongside functionResponse)
GEMINI_API_KEY=... GEMINI_MODEL=gemini-2.5-pro \
  node eval/run.cjs --agent eval/adapters/gemini.cjs --label "Gemini 2.5 Pro (Vision MCP)" --k 3 --out leaderboard/runs/gemini.json

# Run matched live Vision ON vs OFF ablation with paired bootstrap 95% CI & Holm p-values (OG_C4)
OPENAI_API_KEY=... OPENAI_MODEL=gpt-4o-mini \
  node eval/run-live-ablation.cjs --adapter eval/adapters/openai-compatible.cjs --label gpt4o-mini --k 3

# Regenerate LEADERBOARD.md, results.json, paper/macros.tex, board.html & anonymous release zip
npm run verify:all
npm run release
```

## VeriLoop Paper & Reproducibility Artifacts

- [PREREG.md](PREREG.md) — Pre-registered claims (`OG_C1`–`OG_C4`), falsifiable kill criteria, and Holm–Bonferroni statistical families (`F2`–`F4`)
- [claims.json](claims.json) & [board.html](board.html) — Immutable schema-v2 claim ledger with SHA-256 locked logs (`out/*.txt`)
- [out/ERRATA.md](out/ERRATA.md) & [DATA.md](DATA.md) — Transparent scope disclosures, synthetic data provenance, and zero-PII/PHI guarantees
- [paper/main.pdf](paper/main.pdf) & [paper/main.tex](paper/main.tex) — Double-blind `acmart` manuscript where every number is auto-injected via [paper/macros.tex](paper/macros.tex)
- [release/MANIFEST.sha256](release/MANIFEST.sha256) & `release/opengtm_bench_anonymous.zip` — Verified double-blind supplementary release package

See [docs/SPEC.md](docs/SPEC.md) for the MCP stdio protocol, deterministic + rubric scoring formula (`70%` deterministic state + `30%` structured rubric with `F1–F4` fail-fast gates), and [leaderboard/LEADERBOARD.md](leaderboard/LEADERBOARD.md) for public leaderboard results (`pass@1`, `pass^k`, per-pillar scores, and Fail-Fast violation rates).

## License

MIT License. See [LICENSE](LICENSE).
