# OpenGTM-Bench Public Leaderboard (`v0.6` — `public-dev` Split)

> Pure-MCP Tool-Use Evaluation · 12 Multi-Session Tasks across 2 SaaS Worlds (`VektorFlow` + `Meridian HealthAI`) · 4 Visual PNG MCP Resources · 70% Deterministic State + 30% Rubric · Fail-Fast Gates (`F1`–`F4`)

| Rank | Agent / Model | Overall | Pass@1 | Sales | Growth | PMM | Flagship | F1 (DNC/Comp) | F2 (Gov/Cap) | F3 (Memory) | F4 (False Claim) | Avg Calls |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | **Reference Oracle (Upper Bound)** | **100.0%** | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 0.0% | 0.0% | 0.0% | 0.0% | 9.6 |
| 2 | **No-Op Baseline (Lower Bound)** | **3.6%** | 0.0% | 0.0% | 8.6% | 5.8% | 0.0% | 25.0% | 25.0% | 0.0% | 0.0% | 0.0 |

## Submitting Official Results

Run any native Multimodal Vision MCP adapter (`openai-compatible.cjs`, `anthropic.cjs`, or `gemini.cjs`) with `k=3` trials:

```bash
node eval/run.cjs --agent eval/adapters/openai-compatible.cjs --label "<Model>" --k 3 --out leaderboard/runs/<slug>.json
node eval/run.cjs --agent eval/adapters/anthropic.cjs --label "<Model>" --k 3 --out leaderboard/runs/<slug>.json
node eval/run.cjs --agent eval/adapters/gemini.cjs --label "<Model>" --k 3 --out leaderboard/runs/<slug>.json
npm run leaderboard
```
