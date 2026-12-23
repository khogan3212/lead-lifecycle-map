# Lead lifecycle map

A one-page tool that shows every step a contact goes through, from first form fill to renewal, and the emails attached to each step. The same page holds the board where new emails are planned, written, reviewed and marked live.

Plain HTML, CSS and JavaScript. No build step and no dependencies.

## Run it

Open `index.html` in a browser. Double-clicking the file works.

Run the tests with Node 20 or later:

    node --test

## What you can do

- **Lifecycle map**: a journey view with pan, zoom, full screen and collapsible stages, a stage explorer, and a flow diagram. Click a box for its rules, email numbers and planned plays.
- **Status alignment, Scoring, Database, Programs**: reference tables drawn from the dataset.
- **Gaps & ideas**: known gaps and a team idea board with votes.
- **Plays**: pick a play or an underperforming program and write its brief.
- **Queue**: a board with five stages (brief, copy, review, build, live). A project that goes live is added to the map.

Changes are saved in this browser with localStorage. "Reset sample data" at the bottom of the page puts everything back.

## How it works

| File | What it holds |
| --- | --- |
| `index.html`, `style.css` | Page structure and styles, with light and dark themes |
| `data.js` | All content: stages, boxes, lines, scoring, programs, sample email numbers, prompt text, Asana ids |
| `lib.js` | Pure functions: line routing, email name parsing, pipeline rules, connector responses |
| `store.js` | Storage: the hosted runtime when there is one, localStorage otherwise |
| `app.js` | Drawing and interaction |
| `test/` | Checks on the pure functions, the store, and every link between items in `data.js` |

The maps are SVG drawn from `data.js`. To change a map, edit the boxes and lines there; the tests report any line that points at a missing box.

## With and without Claude

The tool was built to run as a Claude artifact, where the page gets a shared database, Claude, and connectors for Asana and Google Drive through `window.claude`. There it can draft briefs and copy, create Google Docs, apply reviewers' comments, and keep Asana tasks in step with the board.

Opened as a local file, none of that is available. Those buttons open a blank template or say what is missing, and everything else works.

To use the Asana parts, replace the placeholder ids in the `ASANA` block of `data.js` with ids from your own workspace. No keys belong in this repo.

## What is real and what is sample

The code comes from a working internal tool. Its structure, layout engine, board and integrations are the real ones, tidied and with some bugs fixed.

All content was replaced. Northwind is an invented company that sells temperature sensors for commercial fridges. Its stages, scoring, counts, programs, emails, results, field names and ids are made up and are not scaled from real figures.
