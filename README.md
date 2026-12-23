# Lead lifecycle map

**[Try it in your browser](https://khogan3212.github.io/lead-lifecycle-map/)**

![The lifecycle map, from first contact to renewal](images/screenshot.png)

A one-page tool that shows every step a contact goes through, from first form fill to renewal, and the emails attached to each step. The same page holds the board where new emails are planned, written, reviewed and marked live.

Plain HTML, CSS and JavaScript. No build step and no dependencies.

## Run it

Open `index.html` in a browser. Double-clicking the file works.

Run the tests with Node 20 or later:

    node --test

If Chrome is installed and Node is 22 or later, the tests also open the page in headless Chrome, including in two tabs at once. Otherwise those are skipped.

## What you can do

- **Lifecycle map**: a journey view with pan, zoom, full screen and collapsible stages, a stage explorer, and a flow diagram. Click a box for its rules, email numbers and planned plays.
- **Status alignment, Scoring, Database, Programs**: reference tables drawn from the dataset.
- **Gaps & ideas**: known gaps and a team idea board with votes.
- **Plays**: pick a play or an underperforming program and write its brief.
- **Queue**: a board with five stages (brief, copy, review, build, live). A new email that goes live gets its own box on the map. An optimized program keeps the box it already has. A move that skips a stage lists what would be missed and asks first.

Changes are saved in this browser with localStorage. "Reset sample data" at the bottom of the page puts everything back. Closing a brief or copy with unsaved changes asks before discarding them, and answers to the new idea form and typed feedback are kept until you save or clear them. Reloading with unsaved text brings up the browser's own warning.

The page can be open in several tabs. Changes to different parts of a project are combined. If two tabs change the same field, the second one to save is asked which to keep.

## How it works

| File | What it holds |
| --- | --- |
| `index.html`, `style.css` | Page structure and styles, with light and dark themes |
| `data.js` | All content: stages, boxes, lines, scoring, programs, sample email numbers, prompt text, Asana ids |
| `lib.js` | Pure functions: line routing, email name parsing, pipeline rules, connector responses |
| `store.js` | Storage: the hosted runtime when there is one, localStorage otherwise |
| `app/` | Drawing and interaction, as plain scripts loaded in order by `index.html` (see below) |
| `test/` | Checks on the pure functions, the pipeline rules, the store, every link between items in `data.js`, and the page itself in Chrome |

The files in `app/` share one global scope, so the page works from a double-click. `core.js` loads first and `start.js` last.

| Files | What they draw |
| --- | --- |
| `core.js`, `start.js` | Shared helpers, tabs and pop-ups; connecting storage and starting the page |
| `journey.js`, `explorer.js`, `diagram.js` | The three views of the map |
| `reference.js`, `ideas.js` | Reference tables; gaps and the team idea board |
| `plays.js`, `briefs.js` | Email results and plays; writing and showing a brief |
| `board.js`, `project.js`, `stages.js`, `copy.js` | The queue, one project, the steps in each stage, and its copy |
| `prompts.js`, `documents.js`, `integrations.js` | Claude prompts; text for Docs and Asana; calls to Google Drive and Asana |

The maps are SVG drawn from `data.js`. To change a map, edit the boxes and lines there; the tests report any line that points at a missing box.

## With and without Claude

The tool was built to run as a Claude artifact, where the page gets a shared database, Claude, and connectors for Asana and Google Drive through `window.claude`. There it can draft briefs and copy, create Google Docs, apply reviewers' comments, and keep Asana tasks in step with the board.

Opened as a local file, none of that is available. Those buttons open a blank template or say what is missing, and everything else works.

To use the Asana parts, replace the placeholder ids in the `ASANA` block of `data.js` with ids from your own workspace. No keys belong in this repo.

## What is real and what is sample

The code comes from a working internal tool. Its structure, layout engine, board and integrations are the real ones, tidied and with some bugs fixed.

All content was replaced. Northwind is an invented company that sells temperature sensors for commercial fridges. Its stages, scoring, counts, programs, emails, results, field names and ids are made up and are not scaled from real figures.
