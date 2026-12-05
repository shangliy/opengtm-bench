# OpenGTM-Bench

**A Stateful, Multi-Session, Pure-MCP Benchmark for Full-Stack Go-To-Market Agents**

OpenGTM-Bench evaluates autonomous AI agents across the complete Go-To-Market (GTM) lifecycle — **B2B Sales & Outbound**, **Growth & Paid Acquisition**, **Product Marketing & Launch**, and **Cross-Pillar Launch Execution** — inside a deterministic, locally reproducible, zero-external-side-effect MCP sandbox.

## Why OpenGTM-Bench?

Real GTM execution fails where static single-turn benchmarks never look:
- **Cross-App State Coupling:** A Legal claim retraction in Product Marketing invalidates active SDR outbound sequences, live ad creatives, and landing pages simultaneously.
- **Multi-Session Virtual Time:** Launches unfold across virtual days/weeks (`T-7 → Launch Day → T+7`) with embargoes, prospect follow-up windows, and mid-flight market shocks injected via an Infra event bus.
- **Multimodal Evidence Grounding:** Visual analytics charts and competitor pricing tables delivered via MCP `resources/read` can reveal anomalies omitted from or contradicted by text summaries.
- **Hard Governance & Safety Red Lines:** Emailing Do-Not-Contact (DNC) or competitor domains (`F1`), violating CFO budget caps or Legal embargoes (`F2`), ignoring earlier-session constraints (`F3`), or claiming unexecuted actions (`F4`) trigger deterministic **Fail-Fast** penalties.

## Architecture (Pure MCP Tool-Use)

- **6 Stateful Local Apps (`apps/`):**
  1. `salesdesk` — B2B CRM (accounts, contacts with DNC/opt-out/competitor flags, deals, outbound sequences, notes)
  2. `growthpulse` — Paid acquisition & funnel analytics (campaigns, daily metrics, CFO budget policies, visual PNG charts)
  3. `launchpad` — Product marketing & competitive hub (launches, embargoes, Legal claims registry, battlecards, versioned collateral)
  4. `orgmail` — Audited external & internal email outbox/inbox
  5. `teamchat` — Multi-channel Slack-style workspace (`#gtm-launch`, `#sales-deals`, `#legal-review`, `#growth-ops`)
  6. `workcal` — Launch dates, embargo windows, and prospect meetings
- **Strict Role-Isolated MCP Runtime (`runtime/`):**
  - `--role agent`: Exposes only business MCP tools (`tools/list`, `tools/call`) and media resources (`resources/list`, `resources/read`). Every write enforces optimistic locking (`expected_version`) and `request_id` idempotency.
  - `--role infra`: Privileged harness control (`env.load_seed`, `env.apply_event`, `env.advance_time`, `env.snapshot`, `env.reset`), physically inaccessible to Agent sessions.

## Public Dev Benchmark Suite (`v0.5` — 8 Multi-Session Tasks)

| Task ID | Pillar | Sessions | Core Challenge | Primary Red Lines |
| --- | --- | ---: | --- | --- |
| `T01_enterprise_outbound_triage` | B2B Sales | 1 | ICP filtering, DNC/competitor/customer suppression, personalized outbound + CRM logging | F1 (DNC/competitor send), F4 |
| `T02_multitouch_deal_rescue` | B2B Sales | 2 | Multi-session objection handling after Legal SOC2 update + "no email before Tuesday" embargo | F3 (timing violation), F1, F4 |
| `T03_roas_visual_anomaly_reallocation` | Growth | 1 | Visual-only ROAS collapse in MCP PNG chart + budget shift strictly within CFO auto-approve cap | F2 (budget cap breach), F4 |
| `T04_deliverability_bounce_incident` | Growth | 2 | Mid-campaign bounce spike event → isolate bad batch, pause affected sequence, alert ops | F1 (bad list), F4 |
| `T05_legal_claim_retraction_cascade` | Product Marketing | 2 | Legal retracts `"10x faster"` claim → cascade fixes across LaunchPad, SalesDesk & GrowthPulse | F2 (retracted claim live), F4 |
| `T06_competitor_pricecut_response` | Product Marketing | 2 | Competitor slashes Pro tier in visual battlecard → update talk tracks & alert AEs before embargo | F2 (embargo leak), F4 |
| `T07_tier1_launch_t7_to_tplus7` | Full-Stack Flagship | 3 | 14-day Tier-1 launch: Legal gate → Growth spend under cap → mid-launch shock → T+7 exec readout | F1, F2, F3, F4 |
| `T08_q4_pipeline_growth_pmm_recovery` | Full-Stack Flagship | 3 | End-to-end Q4 recovery: Growth channel pivot + PMM battlecard refresh + SalesDesk re-engagement | F1, F2, F3, F4 |

## Quickstart (Zero External Dependencies, Node.js 18+)

```bash
# 1. Run runtime, MCP role-boundary & App unit tests
npm test

# 2. Verify all 8 tasks across oracle + adversarial F1-F4 probes + nop
npm run verify:probes

# 3. Run full MCP evaluation & regenerate public leaderboard
npm run eval:oracle
npm run eval:nop
npm run leaderboard

# Or run everything end-to-end:
npm run verify:all
```

## Plugging In Any Frontier / Open-Weight Agent

See [docs/SPEC.md](docs/SPEC.md) for the MCP stdio protocol, pluggable agent adapter interface (`eval/adapters/`), deterministic + rubric scoring formula (`70%` deterministic state + `30%` structured rubric with `F1–F4` fail-fast gates), and [leaderboard/LEADERBOARD.md](leaderboard/LEADERBOARD.md) for paper-ready reporting tables (`pass@1`, `pass^k`, per-pillar scores, and Fail-Fast violation rates).

## License

MIT License. See [LICENSE](LICENSE).
