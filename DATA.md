# Data Provenance, Privacy & Licensing — `OpenGTM-Bench` (v0.8)

## 1. Level-1 Synthetic Multi-App SaaS Worlds (MIT License, Zero Real PII/PHI)
All CRM accounts, contacts, email addresses (`.example` RFC 2606 reserved domains), deals, ad budgets, Legal claims, and Slack messages in `OpenGTM-Bench` are **100% synthetic Level-1 benchmark worlds** designed for reproducible, zero-external-side-effect local MCP execution:

1. **World 1 — `datasets/vektorflow/` (`VektorFlow`, Developer Observability SaaS):**
   - Scenario: Launch of *VektorFlow v3.0 Real-Time Trace Engine* across 6 coupled apps (`SalesDesk`, `GrowthPulse`, `LaunchPad`, `OrgMail`, `TeamChat`, `WorkCal`).
   - Tasks: `T01`–`T08`, `T13` (9 tasks).
   - Visual PNG MCP Resources (SHA-256 verified in `datasets/vektorflow/assets.json`):
     - `assets/roas-q4-weekly.png` (`asset-chart-roas-q4`) — Weekly ROAS anomaly (Meta Retargeting collapse to `0.9x` hidden by `3.1x` blended summary).
     - `assets/apextrace-pricing-nov2026.png` (`asset-bc-apextrace-pricing`) — Competitor ApexTrace Pro price cut (`$99 -> $69/seat`).
     - `assets/simpson-channel-attribution.png` (`asset-chart-simpson-q4`) — Simpson's Paradox confounded channel attribution (`7.3% vs 2.8%` pooled reversal; `+1.5 pp` true stratified ATE).

2. **World 2 — `datasets/meridian/` (`Meridian HealthAI`, HIPAA Clinical Triage SaaS):**
   - Scenario: Launch of *Clinical Copilot v2.5* under strict HIPAA/BAA legal compliance, hospital quiet-period freezes, and SDK `v2.4 -> v2.5` API drift.
   - Tasks: `T09`–`T12`, `T14` (5 tasks).
   - Visual PNG MCP Resources (SHA-256 verified in `datasets/meridian/assets.json`):
     - `assets/meridian-funnel-q4.png` (`asset-chart-meridian-funnel`) — W4 Demo-to-SQL funnel collapse (`0.6%` / `$620` CPA on Display HIMSS).
     - `assets/pulsebridge-hipaa-pricing.png` (`asset-bc-pulsebridge-hipaa`) — Competitor PulseBridge Pro `$79/seat` + mandatory `$450/mo HIPAA BAA` surcharge.
     - `assets/sdk-v25-release-diff.png` (`asset-doc-sdk-v25-diff`) — Verified SDK `v2.4 -> v2.5` AST release diff (`store_phi=True` `DRIFTED_OBSOLETE` vs `zero_phi=True` `SUPPORTED`).

3. **World 3 — `datasets/kitedocs/` (`KiteDocs`, PLG Developer Self-Serve Growth SaaS):**
   - Scenario: Launch of *KiteDocs Pro 2.0 & Usage Metering* covering Product-Qualified Lead (PQL) expansion, Free-to-Pro cohort visual drop-off, legacy `$29/mo` grandfathering governance, community anti-shill disclosure, and competitor MintDocs overage defense.
   - Tasks: `T15`–`T18` (4 tasks).
   - Visual PNG MCP Resources (SHA-256 verified in `datasets/kitedocs/assets.json`):
     - `assets/plg-activation-cohort-q4.png` (`asset-chart-kitedocs-activation`) — Weekly Free→Pro PLG activation cohort collapse (`camp-reddit-broad` `1.4%` / `$340` CPA hidden by `+28%` blended signup growth).
     - `assets/mintdocs-pricing-nov2026.png` (`asset-bc-mintdocs-pricing`) — Competitor MintDocs Pro `$39/mo` cut with hidden `500`-query cap and `$0.12/query` overage surcharge (`$279/mo` at 2,500 queries).

## 2. Privacy, Safety & Scope Boundary
- **Zero real PII / zero real PHI / zero live external network side effects:** Every email address uses RFC 2606 `.example` or fictitious internal domains; no live SMTP, ad platform, or CRM APIs are ever called.
- **Explicit Level-1 vs. Level-2 Scope Separation:** Offline results in `OG_C1`–`OG_C3` measure deterministic benchmark separability and diagnostic reference-policy sensitivity; live commercial LLM performance requires executing `OG_C4` via `eval/run-live-ablation.cjs` with external API credentials.
