# Content Intelligence Database

A **self-contained** web dashboard (no external dependencies, no CDNs) that turns
the performance metrics of your social posts into concrete decisions: *when to
publish, how long videos should be, and what makes a post perform*.

**🌐 Live demo:** https://agc-content-intelligence.pages.dev

## Screenshots

![Content Intelligence Database dashboard](screenshot.png)

*AI labeling panel (Phase 2):*

![AI labeling panel](screenshot-modal.png)

## What it does

- **Phase 1 · Analytics** (done): best hours and days to publish, optimal video
  duration, efficiency per 1,000 viewers (revenue, engagement, shares,
  comments), a composite performance score, top/bottom 25, outlier detection
  (IQR method) and correlations/regressions — all rendered with custom Canvas
  charts (bars and scatter), no libraries.
- **Phase 2 · AI classification** (done): tags every post with 30 variables
  (topic, hook, editing, narration, drone, wildlife, music, CTA…). Click a post
  in the ranking to open the labeling panel; the **"Classify with AI"** button
  uses a configurable LLM (Gemini or OpenAI) or, if no key is set, generates
  sample tags (mock). Includes 7 **cross-questions** relating tags to metrics
  (with charts).

## How to open

1. Open `index.html` by double-clicking it (works without a server: the data is
   embedded in `data/posts_data.js`).
2. You will see the dataset summary and, below it, every analysis section:
   publishing statistics (with charts), performance by duration, efficiency per
   1,000 viewers, composite score (top/bottom 25), outliers and correlations
   (with a scatter plot and regression line), plus the Phase 2 cross-questions.
3. Load your own CSV with the **"Cargar otro CSV"** button: the analyses
   recompute automatically.

## Data

- `data/posts.csv` — realistic synthetic dataset (560 posts) with columns:
  `id, publish_date, publish_time, duration_seconds, views, reach, 3s_views,`
  `1min_views, watch_time, avg_watch_time, revenue, comments, shares,`
  `reactions, clicks, saves, follows`.
- Regenerate: `node data/generate_csv.js 560` (deterministic, reproducible).

## Project structure

```
index.html          Main interface
style.css           Styles (dark, high-contrast panel)
script.js           CSV loading/validation, analysis rendering and Canvas charts
analysis.js         Statistical analysis engine (pure functions, Phase 1)
llm.js              AI classification (Gemini/OpenAI) or mock (Phase 2)
phase2.js           Labeling panel + cross-questions (Phase 2)
data/
  posts.csv               Synthetic dataset
  posts_data.js           Same CSV embedded (loads without a server)
  generate_csv.js         Dataset generator
  classification_vars.js  30 classification variables (Phase 2)
tests/
  check.js          Headless autotest (node check.js -> exit 0)
  selftest.md        What is tested
ui_shots/           Interface screenshots (visual evidence)
```

## Autotest

```
node tests/check.js
```

Validates the file structure, the CSV integrity and the Phase 2 assets. Exits
with code 0 when everything is correct (28 checks).

## AI configuration (Phase 2)

Out of the box, Phase 2 runs in **mock mode** (stable, simulated tags). To use a
real LLM:

- **In the browser (file://)**: the HTML cannot read system environment
  variables, so define them before using the app (e.g. in the browser console
  or a small `config.js` of your own):
  ```js
  window.LLM_API_KEY = 'your_key';
  window.LLM_PROVIDER = 'gemini'; // or 'openai'
  ```
- See `.env.example` for the variable names (`LLM_API_KEY`, `LLM_PROVIDER`,
  `LLM_MODEL`). The prompt sent to the model lists all variables and requests a
  JSON-only response.

## Statistical Methodology

Every analysis is deliberately simple, transparent and robust. This section
explains why each one is statistically sound.

- **Best hours / days.** Posts are grouped by publish hour (0–23) and weekday,
  and each group's **mean** views and revenue are computed together with the
  **sample size `n`** of the group. Rankings use the group mean, and `n` is
  always displayed so small, noisy groups can be judged with caution. Comparing
  group means is the standard way to surface a time-of-day/day-of-week effect.

- **Duration buckets.** Continuous duration is discretized into meaningful bins
  (0–15, 15–30, 30–60, 60–120, 120–240, 240+ seconds). Binning reduces variance
  and makes non-linear patterns (e.g. a sweet spot around 30–60 s) visible; each
  bucket reports its count and mean views, average watch time and revenue.

- **Efficiency per 1,000 viewers (exposure normalization).** Absolute counts are
  misleading because larger posts trivially get more of everything. We normalize
  by audience size — dividing each metric by total views and multiplying by
  1,000 — turning absolute counts into **rate metrics** (revenue, engagement,
  comments and shares per 1,000 viewers). This makes posts of very different
  reach directly comparable. `reach` (unique accounts) is available as an
  alternative exposure denominator for rate-style comparisons.

- **Composite score.** Views, revenue, engagement and watch time live on wildly
  different scales, so they cannot be averaged directly. Each metric is
  **min-max normalized** to `[0, 1]`, then combined as a weighted average
  (0.4·views + 0.3·revenue + 0.2·engagement + 0.1·watch time). Normalization
  guarantees every dimension contributes on a common scale; the weights encode
  the business priority (reach first, monetization second).

- **Outlier detection (IQR / Tukey's fences).** Outliers are flagged with the
  **interquartile range** method: a value is atypical if it lies above
  `Q3 + 1.5·IQR` or below `Q1 − 1.5·IQR`. Unlike mean ± k·σ, the IQR is
  **distribution-free and robust**: it does not assume normality and the fences
  are barely affected by the very extreme values being detected — ideal for the
  heavy-tailed, right-skewed distributions typical of social metrics (a few
  viral posts). Applied independently to views, revenue and engagement.

- **Correlation & regression.** For each pair (views–revenue, views–engagement,
  duration–avg. watch time) we compute the **Pearson correlation coefficient
  `r`** (−1 to 1, strength and direction of the linear relationship) and fit a
  line `y = a·x + b` by **ordinary least squares** (minimizing squared
  residuals, the standard unbiased linear fit). `r` and the fitted line are shown
  together with the scatter plot so the relationship can be judged visually.
  Note: correlation quantifies association, **not causation**.

- **Cross-questions (Phase 2).** Each question groups posts by a tag value and
  compares group means of a metric (e.g. engagement for narration Yes vs No),
  reporting the per-group `n` and the percentage difference. This is a
  descriptive group-mean comparison; with the current mock tags the differences
  are illustrative, and they become meaningful once real AI (or manual) labels
  are applied.

---

*AGC project — autonomously built and published. Source:
https://github.com/DilanProjects1001/content-intelligence-db*
