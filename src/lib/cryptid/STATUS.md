# Cryptid Data Bureau — where this stands

First slice is built. Case 1, “The Case of the Vanishing Footprints,” is a browser-only game at `/cryptid` on daddoodev.pro. No account. The player is a rookie analyst. The boss is an original SVG Yeti. All rows are fictional and come from `scripts/generate-cryptid-data.mjs`.

The Yeti thinks sightings collapsed. They did not: 2026 only runs through March, and Peg Bramble files every report as Bigfoot. 106 sightings (85 in 2025, 21 in 2026). Jan–Mar match across the two years.

## Levels

1. SELECT the useful columns.
2. WHERE plus ORDER BY. Order is graded.
3. GROUP BY and COUNT, year and month via strftime.
4. JOIN sightings to witnesses. Peg’s notes are the tell.
5. Line chart from `monthly_counts`: did sightings really drop? Month on x, count on y, year as the series.
6. Bar chart from `cryptid_counts`: which name is tallest. A line is the wrong mark here.

Cleaning levels are release 2. Out of scope until then: accounts, leaderboards, payments, more cases, Python/pandas.

## How to run

```bash
npm run dev
```

Open `/cryptid`.

- `npm run cryptid:data` rebuilds `static/cryptid/case-01.sql` and copies `sql-wasm-browser.wasm` beside it. Edit the generator, not the SQL file.
- `npm run cryptid:check` checks the lesson: row counts, the March cutoff, Peg, Bigfoot as the tall name, and that level 2 fails without ORDER BY.
- `npm run build && npm run preview` for the static site. GitHub Actions does the build and Firebase deploy on a push to `main`.

Progress is in `localStorage` under `cdb-progress-v1` (solved levels, current level, theme). Start over clears solved levels and keeps the theme. Chart field choices are not saved.

## How grading works

Each level has a hidden `reference` query in `src/lib/cryptid/case-01.ts`. The game runs it on the same in-browser SQLite database and compares rows. Column names can differ. Column order cannot. `orderMatters` is on only when the task asks for a sort. The generator shuffles rows before insert, so an unsorted 2026 query does not come out in date order by accident.

A missing ORDER BY says the rows are right and the order is not. Two statements jammed together get a semicolon tip. Anything that is not a single SELECT is rejected. Chart levels check the mark and the fields, and still draw a wrong chart so the player can see why.

## Choices that will matter later

- sql.js loads only after the page opens, from `/cryptid/sql-wasm-browser.wasm` (the single-thread browser build). No COOP headers. The database object stays out of Svelte state.
- Charts use Observable Plot, loaded only on chart levels. The player picks a mark and fields in a form. On screens under 640px, long category labels turn vertical.
- The editor is a textarea. Ctrl/Cmd+Enter runs the query.
- The answer key ships in the client bundle. Fine for a teaching game.
- Game CSS is only in `src/lib/styles/cryptid.css`. The portfolio theme is unchanged. The site header hides on `/cryptid` the same way it hides on `/island`.
- Svelte is 5.16.6. There is no `{@attach}` in this version. The chart is drawn from the button handler.

## Add a level

Add an object to the `levels` array in `src/lib/cryptid/case-01.ts`. Levels unlock in array order.

A SQL level needs `id`, `kind: 'sql'`, `title`, `brief`, `task`, `hint`, `why`, `starter`, `orderMatters`, and `reference`.

A chart level needs `kind: 'chart'`, a `query` that returns the rows, `fields`, `accepted` (`mark`, `x`, `y`, optional `series`), `fieldHint`, and a `wrongMark` string for line, bar, and dot.

## Add a case

Copy the shape of `case-01.ts`, point `Bureau.svelte` at it, and add a generator that writes a new file under `static/cryptid/`. Keep the rows fictional and seeded. Run `cryptid:check` against the new references.

## Look at next

1. Play case 1 on a phone after this deploy. Confirm the wasm loads on the live host and the vertical bar labels are readable.
2. Release 2: cleaning levels (bad types, blanks, the coworker who rounds times, the always-blurry photo).
3. A second case, still one sitting, still no accounts.
4. A case picker only when a second case exists. A separate domain can wait until the game is bigger than a lab link.
