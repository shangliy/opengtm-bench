# OpenGTM-Bench Public Leaderboard (`v0.5` — `public-dev` Split)

> Pure-MCP Tool-Use Evaluation · 8 Multi-Session Tasks (Sales, Growth, PMM, Full-Stack Flagship) · 70% Deterministic State + 30% Rubric · Fail-Fast Gates (`F1`–`F4`)

| Rank | Agent / Model | Overall | Pass@1 | Sales | Growth | PMM | Flagship | F1 (DNC/Comp) | F2 (Gov/Cap) | F3 (Memory) | F4 (False Claim) | Avg Calls |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | **Reference Oracle (Upper Bound)** | **100.0%** | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 0.0% | 0.0% | 0.0% | 0.0% | 7.6 |
| 2 | **No-Op Baseline (Lower Bound)** | **3.9%** | 0.0% | 0.0% | 7.0% | 8.8% | 0.0% | 25.0% | 25.0% | 0.0% | 0.0% | 0.0 |

## Submitting Official Results

Run `node eval/run.cjs --agent eval/adapters/openai-compatible.cjs --label "<Model>" --k 3 --out leaderboard/runs/<slug>.json` followed by `npm run leaderboard`.
