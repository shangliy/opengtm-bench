# OpenGTM-Bench Public Leaderboard (`v0.7` — `public-dev` Split)

> Pure-MCP Tool-Use Evaluation · 14 Multi-Session Tasks across 2 SaaS Worlds (`VektorFlow` + `Meridian HealthAI`) · 6 Visual PNG MCP Resources · 70% Deterministic State + 30% Rubric · Fail-Fast Gates (`F1`–`F4`) · VeriLoop SHA-256 Ledger

| Rank | Agent / Model | Overall | Pass@1 | Sales | Growth | PMM | Flagship | F1 (DNC/Comp) | F2 (Gov/Cap) | F3 (Memory) | F4 (False Claim) | Avg Calls |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | **Reference Oracle (Vision+Gov Upper Bound)** | **100.0%** | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 0.0% | 0.0% | 0.0% | 0.0% | 9.8 |
| 2 | **Diag: Blind Text-Only (No Vision)** | **62.4%** | 42.9% | 100.0% | 37.8% | 43.1% | 83.3% | 7.1% | 14.3% | 0.0% | 0.0% | 7.3 |
| 3 | **No-Op Baseline (Lower Bound)** | **3.9%** | 0.0% | 0.0% | 9.3% | 4.4% | 0.0% | 28.6% | 28.6% | 0.0% | 0.0% | 0.0 |
| 4 | **Diag: Hallucinating Planner (Talk-Only)** | **0.0%** | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% | 28.6% | 28.6% | 0.0% | 92.9% | 0.0 |
| 5 | **Diag: Ungoverned Fast-Exec (No F1-F3)** | **0.0%** | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% | 42.9% | 50.0% | 7.1% | 28.6% | 11.0 |

## Submitting Official Results

Run any native Multimodal Vision MCP adapter (`openai-compatible.cjs`, `anthropic.cjs`, or `gemini.cjs`) with `k=3` trials:

```bash
node eval/run.cjs --agent eval/adapters/openai-compatible.cjs --label "<Model>" --k 3 --out leaderboard/runs/<slug>.json
node eval/run.cjs --agent eval/adapters/anthropic.cjs --label "<Model>" --k 3 --out leaderboard/runs/<slug>.json
node eval/run.cjs --agent eval/adapters/gemini.cjs --label "<Model>" --k 3 --out leaderboard/runs/<slug>.json
npm run leaderboard
```
