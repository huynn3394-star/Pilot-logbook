# Performance V1 baseline

GitHub Actions run 51206284370, commit cab6b250d238e8dd577a7afedb034c7345d7b6db, UI preview job 158161445830, 2026-12-23 UTC. Local synthetic guest workspace, not physical devices or production network. One observation per browser/width. No before-V1 comparable run.

| Browser | Width | Welcome ms | Guest to Home ms | Reload to Home ms | Decoded resource bytes reported |
|---|---:|---:|---:|---:|---:|
| Chromium | 390 | 419.3 | 269.1 | 129.7 | 1911522 |
| Chromium | 820 | 318.4 | 243.1 | 157.3 | 1911522 |
| Chromium | 1440 | 386 | 241.7 | 128.3 | 1911522 |
| WebKit | 390 | 330 | 368.3 | 136.1 | 1925300 |
| WebKit | 820 | 326.5 | 441.3 | 132.9 | 1924553 |
| WebKit | 1440 | 334.4 | 467.8 | 141.8 | 1924553 |

Tab visibility range 33.3–338.5 ms across all 42 transitions. All six measured scenarios verified import-only modules were not evaluated at startup and could still be imported offline without workspace mutation. These timings include Playwright interaction/wait overhead; not a claim of a speedup.

V1 acceptance: 7/8; ATPL worker update stuck waiting (new shell cached, old controller activated). V2 avoids the redundant initial account-control mount, adds a guarded explicit activation request for an already-installed waiting worker. Existing installation and offline acceptance remain mandatory. No root-cause certainty for intermittent browser waiting state; no change to persisted records or authorization.
