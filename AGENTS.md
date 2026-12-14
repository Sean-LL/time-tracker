# AGENTS.md — time-tracker (学习时长记录)

## What this is
A single-file study-time tracking web app: **everything lives in `index.html`** (HTML + CSS + JS, ~1300 lines). No build step, no dependencies, no package manager, not a git repo. Open `index.html` directly in a browser (or serve it statically) to run.

## Structure of index.html
All code is inside one IIFE (`<script>` at the bottom, `'use strict'`). Sections are marked with Chinese banner comments, in order:
1. 工具 (utils: time formatting, `esc()` for HTML escaping, `uid`)
2. 状态 (state + localStorage persistence)
3. DOM (cached element refs)
4. 业务操作 (business ops: add/start/stop/rename/delete items & sessions, import merge)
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
- Persisted under localStorage key `time-tracker-demo-v1` via `load()`/`save()`; `load()` validates/repairs corrupt data — keep that defensive filtering when changing the schema.
- A running timer is stored as `state.running { itemId, startedAt, note? }` and is **not** a session until stopped; `allSessions()` includes it live in stats.
- Charts read CSS custom properties (`--primary`, `--text`, `--muted`) at startup via `cssVar()`; change colors in `:root`, not in chart code.
- Chart tooltips/toasts are custom (`showTip`/`toast`); canvas hover uses stored geometry (each pie instance's `geom`, the line chart's `lineGeom`) — update them when changing draw code.
- `ask()` wraps `confirm()` with a fallback returning `true` for embedded browsers that don't support it — preserve this when adding confirmations.
- Cross-day sessions are clipped, not split in storage; stats and timeline totals must agree with `clippedSessions()`.
- The home pie is the share of the timeline's day (`ui.date`). The stats pie defaults to the filter range and switches to one line-chart bucket while `ui.point >= 0` — reset `ui.point` whenever the range or granularity changes. KPIs and the table always cover the whole range.
- The stats range filter is a single dropdown: date inputs (left) and quick presets (right) are kept in sync by `syncRangeControls()`.
- The stats range filter closes as soon as a quick preset is picked or a date is chosen (but not while a date is being typed segment by segment).

## Gotchas
- Canvases have zero size while their view is hidden — charts are drawn on route change (`route()`: `renderStats()` / `renderHomePie()`), not only at startup; a `ResizeObserver` redraws on resize.
- Touch devices: icon buttons are hover-revealed but always visible via `@media (hover: none)`.
- CSV export prepends BOM and uses CRLF for Excel compatibility.
- Rename editing has subtle focus/click-suppression logic (`suppressClick`, pointerdown fallback) for embedded browsers without window focus — don't simplify it away.
