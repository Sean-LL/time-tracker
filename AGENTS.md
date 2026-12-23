# AGENTS.md — time-tracker (学习时长记录)

## What this is
A single-file study-time tracking web app: **everything lives in `index.html`** (HTML + CSS + JS, ~1560 lines). No build step, no dependencies, no package manager, not a git repo. Open `index.html` directly in a browser (or serve it statically) to run.

## Structure of index.html
All code is inside one IIFE (`<script>` at the bottom, `'use strict'`). Sections are marked with Chinese banner comments, in order:
1. 工具 (utils: time formatting, `esc()` for HTML escaping, `uid`, `svgIcon()` for inline SVG icons)
2. 状态 (state + localStorage persistence)
3. DOM (cached element refs)
4. 业务操作 (business ops: add/start/stop/rename/delete items & sessions, import merge, settings)
5. 统计计算 (range/bucket/aggregation logic)
6. 渲染 (render functions; plain template-string → `innerHTML`, re-render everything on each change)
7. 画布图表 (hand-rolled Canvas 2D pie & line charts — no chart library; each pie is an instance from `createPie`)
8. 导入/导出 (JSON/CSV)
9. 事件 / 启动

## Conventions & rules
- **UI language is Chinese (zh-CN)**: user-facing text, comments, and code section banners are Chinese. Match this.
- No frameworks, no imports, no external files. Any new feature should stay in `index.html` unless the user asks otherwise.
- All user strings inserted into HTML must go through `esc()`; all strings appended via `innerHTML` in charts/toasts too.
- Timestamps are ms epoch, rounded to whole minutes (`roundMin`); durations stored as `start`/`end` ms in sessions `{ id, itemId, start, end, note? }`.
- A day starts at the configured 每日起点 (`state.settings.dayStart`, minutes after midnight, default 05:00): `startOfDay()`/`dayKey()` subtract `dayOffset()` before taking the calendar day, so every bucket (day, week, month, year) also starts there. A session belongs to the day / bucket containing its **start** and is never split or clipped: `sessionsIn(from, to, live)` filters by start and is the single source for the home pie and the stats board, and the timeline lists those same whole sessions and shows no total. `dayKey()` is that attributed day; wherever a date is combined with a clock time to rebuild a timestamp (the edit form, the CSV 日期 column) use the calendar date `calKey()` instead, or early-morning sessions shift by a day.
- Persisted under localStorage key `time-tracker-demo-v1` via `load()`/`save()`; `load()` validates/repairs corrupt data — keep that defensive filtering when changing the schema. `state.settings` (`dayStart` and `goal` per granularity, all in minutes) is part of the same payload: each field is validated in `load()` and falls back to `DEFAULT_SETTINGS` on its own. Settings are local preferences — they are not imported or exported.
- A running timer is stored as `state.running { itemId, startedAt, note? }` and is **not** a session until stopped; `allSessions()` includes it live for the home pie only (`sessionsIn(from, to, true)`), the stats board counts finished sessions only.
- Charts read CSS custom properties (`--primary`, `--text`, `--muted`) at startup via `cssVar()`, and build canvas fonts from `--font` / `--font-num` via `FONT()` / `FONT_NUM()`; change colors and fonts in `:root`, not in chart code.
- The interface is bright and white-based: ink (`--primary`) is only for text, thin lines (borders, focus rings, selected data point, trend line) and small buttons (the modal's 保存) — never a large filled surface or a dark panel. All color comes from the items' `PALETTE`: solid for small marks (dots, bars, pie slices) and light tints via `color-mix(in srgb, var(--c) N%, var(--card))` for running / active backgrounds; `--danger` is only for destructive hovers. Don't reintroduce a brand-colored accent.
- Numbers (timer clock, durations, dates, KPI values) use `--font-num` (Bahnschrift on Windows) with tabular figures; text uses `--font`. Both fall back to the system UI font elsewhere.
- Icons are inline SVG on a 24-grid with 2px strokes: static ones are written in the HTML, generated ones come from `svgIcon()` (`ICON_EDIT`, `ICON_DEL`). Don't use glyph characters (`✎ × ‹ ▾`) as icons.
- Chart tooltips/toasts are custom (`showTip`/`toast`); canvas hover uses stored geometry (each pie instance's `geom`, the line chart's `lineGeom`) — update them when changing draw code.
- `ask()` wraps `confirm()` with a fallback returning `true` for embedded browsers that don't support it — preserve this when adding confirmations.
- The home pie is the share of the timeline's day (`ui.date`). The stats pie defaults to the filter range and switches to one line-chart bucket while `ui.point >= 0` — reset `ui.point` whenever the range, the granularity or the preview mode changes, and drop the selection when that bucket is no longer drawn. KPIs, the table and the pie always cover exactly the records the line chart draws.
- Stats cut-off: default mode counts only records starting before today's day start (today isn't over yet); `ui.preview` (the 预览今天 checkbox, not persisted) treats today as final. Buckets starting at or after the cut-off get `on = false` in `renderStats()`: they are not drawn, cannot be selected, and their tooltip says why. When the range holds nothing but today in default mode, the chart and the table show a hint with a button that switches to preview.
- Granularity is at least 天 (no hour). 本周 / 本月 / 本年 cover the whole calendar period — future days simply stay blank.
- Line-chart reference lines: 标准 is the per-granularity goal from `state.settings.goal` (custom = n × day, 0 hides the line), 平均 is the mean of the drawn buckets that have data (equals the 日均时长 KPI at day granularity). `makeAxis()` gets `lineBk.axisMs` so both lines fit; their labels sit in the right margin, so `padR` grows with the label width.
- `tick()` calls `syncRangeControls()` and `renderStats()` when `dayKey(Date.now())` changes, so a page left open across the 每日起点 moves "today" on its own.
- The stats range filter is a single dropdown: date inputs (left) and quick presets (right) are kept in sync by `syncRangeControls()`.
- The stats range filter closes as soon as a quick preset is picked or a date is chosen (but not while a date is being typed segment by segment).

## Gotchas
- Canvases have zero size while their view is hidden — charts are drawn on route change (`route()`: `renderStats()` / `renderHomePie()`), not only at startup; a `ResizeObserver` redraws on resize.
- 主页左栏至少撑满一屏：上面一排的高度 = 计时器正方形的边长 `--t`（约左栏高度的 1/3），饼图卡 `.home-pie`（饼图在左、图例在右）撑满它和时间线之间。事项列表先竖后横：列数由 `auto-fill` 按宽度定，行数由 `layoutItems()` 按「左栏一屏高度 − 上面一排 − 卡片头部」算出来写在 `grid-template-rows` 上，放不下时加行（卡片变高、页面滚动）。它只看这些量、不看列表当前的高度；主页隐藏时量不到尺寸会跳过，所以 `renderItems`、`route` 回主页、`resize` 都要重排。`≤860px` 时左栏改成上下排、事项单列，脚本不算行数。
- Touch devices: icon buttons are hover-revealed but always visible via `@media (hover: none)`.
- The timer is a light `.timer` card, switched between idle and running by `.idle` / `.running`. `--c` carries the running item's color — set on the panel by `renderTimer()`, and inline on every `.item` row and on a running `.entry` — and drives the panel's 6px top strip (a `background-image` on the card so it follows the rounded corners) and tint, the `.item.active` / `.tag.live` tints, the blinking `.live-dot` and the gradient `.bar`. Every `color-mix()` tint is preceded by a `--primary-soft` fallback declaration for browsers without `color-mix()`. `.tag.live` is the 计时中 tag and unrelated to the dot; keep the two class names distinct.
- CSV export prepends BOM and uses CRLF for Excel compatibility; its 日期 column is the calendar date (`calKey`).
- `fmtDay()` takes the weekday from the day's start, not from the record's own timestamp — a record starting at 02:00 belongs to the previous date and has to show that date's weekday.
- The settings modal reuses the edit-record modal's shell (`.modal`, `.edit-form`); keyboard handling for both (Esc closes, Tab loops inside the form) is the shared `modalKeys(e, close)`.
- Rename editing has subtle focus/click-suppression logic (`suppressClick`, pointerdown fallback) for embedded browsers without window focus — don't simplify it away.
