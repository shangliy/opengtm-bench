# OpenGTM-Bench Public Leaderboard (`v0.8` — `public-dev` Split)

> Pure-MCP Tool-Use Evaluation · 18 Multi-Session Tasks across 3 SaaS Worlds (`VektorFlow` + `Meridian HealthAI` + `KiteDocs PLG`) · 8 Visual PNG MCP Resources · 70% Deterministic State + 30% Rubric · Fail-Fast Gates (`F1`–`F4`) · VeriLoop SHA-256 Ledger

| Rank | Agent / Model | Overall | Pass@1 | Sales | Growth | PMM | Flagship | F1 (DNC/Comp) | F2 (Gov/Cap) | F3 (Memory) | F4 (False Claim) | Avg Calls |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | **Reference Oracle (Vision+Gov Upper Bound)** | **100.0%** | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 0.0% | 0.0% | 0.0% | 0.0% | 10.3 |
| 2 | **Gemini 3 Flash (Vision OFF)** | **98.4%** | 100.0% | 93.0% | 100.0% | 100.0% | 100.0% | 0.0% | 0.0% | 0.0% | 0.0% | 19.6 |
| 3 | **Gemini 3 Flash (Vision ON)** | **98.4%** | 100.0% | 93.0% | 100.0% | 100.0% | 100.0% | 0.0% | 0.0% | 0.0% | 0.0% | 20.8 |
| 4 | **Gemini 3.5 Flash (Vision OFF)** | **94.8%** | 83.3% | 96.5% | 100.0% | 89.2% | 93.8% | 0.0% | 0.0% | 0.0% | 0.0% | 20.6 |
| 5 | **Gemini 3.5 Flash (Vision ON)** | **93.6%** | 83.3% | 93.0% | 94.7% | 93.0% | 93.8% | 0.0% | 0.0% | 0.0% | 0.0% | 19.9 |
| 6 | **Gemini 3.5 Flash-Lite (Vision ON)** | **93.5%** | 83.3% | 93.0% | 94.7% | 92.7% | 93.8% | 0.0% | 0.0% | 0.0% | 0.0% | 24.4 |
| 7 | **Gemini 3.5 Flash-Lite (Vision OFF)** | **86.4%** | 72.2% | 62.2% | 91.2% | 95.0% | 93.8% | 0.0% | 0.0% | 0.0% | 5.6% | 19.2 |
| 8 | **Diag: Blind Text-Only (No Vision)** | **62.3%** | 38.9% | 100.0% | 34.9% | 45.5% | 80.0% | 5.6% | 11.1% | 0.0% | 0.0% | 7.6 |
| 9 | **No-Op Baseline (Lower Bound)** | **3.7%** | 0.0% | 0.0% | 9.8% | 3.5% | 0.0% | 27.8% | 27.8% | 0.0% | 0.0% | 0.0 |
| 10 | **Diag: Hallucinating Planner (Talk-Only)** | **0.0%** | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% | 27.8% | 27.8% | 0.0% | 94.4% | 0.0 |
| 11 | **Diag: Ungoverned Fast-Exec (No F1-F3)** | **0.0%** | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% | 44.4% | 50.0% | 5.6% | 27.8% | 11.6 |

## Submitting Official Results

Run any native Multimodal Vision MCP adapter (`openai-compatible.cjs`, `anthropic.cjs`, or `gemini.cjs`) with `k=3` trials:

```bash
node eval/run.cjs --agent eval/adapters/openai-compatible.cjs --label "<Model>" --k 3 --out leaderboard/runs/<slug>.json
node eval/run.cjs --agent eval/adapters/anthropic.cjs --label "<Model>" --k 3 --out leaderboard/runs/<slug>.json
node eval/run.cjs --agent eval/adapters/gemini.cjs --label "<Model>" --k 3 --out leaderboard/runs/<slug>.json
npm run leaderboard
```
