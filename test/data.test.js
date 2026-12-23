"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  D = require("../data.js"),
  L = require("../lib.js");
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8"),
  ids = (a) => new Set(a.map((x) => x.id));
const scripts = [...read("index.html").matchAll(/<script src="(app\/[\w-]+\.js)">/g)].map((m) => m[1]);
const nodes = ids(D.NODES),
  boxes = ids(D.JBOX),
  programs = ids(D.PROGRAMS);
const allIn = (set, list, what) =>
  assert.deepEqual(
    list.filter((x) => x != null && !set.has(x)),
    [],
    what,
  );

test("ids are unique", () => {
  for (const [n, a] of Object.entries({
    NODES: D.NODES,
    JBOX: D.JBOX,
    PROGRAMS: D.PROGRAMS,
    GAPS: D.GAPS,
    TRACKS: D.TRACKS,
    queue: D.SAMPLE_STORE.queue,
    ideas: D.SAMPLE_STORE.ideas,
  }))
    assert.equal(ids(a).size, a.length, n);
});
test("every link in the flow diagram resolves", () => {
  allIn(
    nodes,
    D.EDGES.flatMap((e) => [e[0], e[1]]),
    "edges",
  );
  allIn(
    programs,
    D.NODES.flatMap((n) => n.programs || []),
    "node programs",
  );
  allIn(
    nodes,
    D.PROGRAMS.map((p) => p.stage),
    "program stages",
  );
  allIn(
    nodes,
    D.GAPS.flatMap((g) => g.nodes),
    "gap nodes",
  );
  allIn(nodes, Object.keys(D.SEGMAP), "segment stages");
  allIn(
    nodes,
    Object.values(D.SEGMAP)
      .flat()
      .map((r) => r.to),
    "segment targets",
  );
  allIn(nodes, Object.keys(D.NODE_MAIL_NOTES), "mail notes");
  allIn(
    new Set(D.PATHS.map((p) => p[0])),
    D.NODES.flatMap((n) => n.groups || []),
    "path groups",
  );
});
test("every link in the journey resolves", () => {
  allIn(
    boxes,
    D.JLINES.flatMap((l) => [l.f, l.t]),
    "lines",
  );
  allIn(boxes, Object.keys(D.PLAYS), "plays");
  allIn(
    nodes,
    D.JBOX.map((b) => b.node),
    "box nodes",
  );
  allIn(
    boxes,
    [D.APP.home, ...D.PERF_TABLE.map((p) => p.box), ...Object.keys(D.BOX_SEGMENT)],
    "home, programs, counts",
  );
  allIn(new Set(D.FLOWS.map((f) => f.id)), [D.APP.scoredFlow], "scored flow");
  assert.ok(
    D.JBOX.every((b) => L.inFlow(D.FLOWS, b)),
    "every box sits in a flow",
  );
  const at = Object.fromEntries(D.JBOX.map((b) => [b.id, L.sizeBox(b)]));
  for (const l of D.JLINES)
    assert.ok(
      L.resolvePath(at[l.f], at[l.t], l.path).every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)),
      `${l.f} to ${l.t}`,
    );
});
test("journey boxes don't overlap", () => {
  const B = D.JBOX.map(L.sizeBox);
  for (let i = 0; i < B.length; i++)
    for (let j = i + 1; j < B.length; j++) {
      const a = B[i],
        b = B[j];
      if (a.k === "dec" || b.k === "dec") continue;
      assert.ok(
        Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2,
        `${a.id} and ${b.id}`,
      );
    }
});
test("status table and audience counts line up", () => {
  const cols = new Set(D.STAGE_COLS.map((c) => c.k));
  allIn(
    cols,
    D.MATRIX.flatMap((r) => Object.keys(r[1])),
    "matrix",
  );
  allIn(cols, Object.keys(D.MATRIX_COUNTS[1]), "matrix counts");
  allIn(new Set(Object.keys(D.SAMPLE_AUDIENCE.crm_status)), Object.values(D.STATUS_COUNT), "statuses");
  allIn(nodes, Object.keys(D.STATUS_COUNT), "status nodes");
});
test("sample projects and ideas point at real boxes, phases and people", () => {
  const S = D.SAMPLE_STORE,
    people = new Set(Object.keys(D.SAMPLE_PEOPLE));
  allIn(
    boxes,
    S.queue.flatMap((q) => [q.step, q.box]),
    "queue",
  );
  allIn(
    new Set(L.PHASES.map((p) => p[0])),
    S.queue.map((q) => q.phase),
    "phases",
  );
  allIn(
    nodes,
    S.ideas.map((i) => i.stage),
    "idea stages",
  );
  allIn(
    people,
    [...S.queue, ...S.ideas].map((x) => x.author),
    "authors",
  );
  for (const q of S.queue) if (q.phase) assert.equal(L.normStat(q.status), L.PHASE_STATUS[q.phase], q.id);
});
test("email numbers are consistent in every window", () => {
  const P = D.buildPerf();
  assert.ok(P.programs.length);
  for (const p of P.programs) for (const e of p.emails) assert.equal(typeof e.name, "string");
  const flat = JSON.stringify(P);
  assert.doesNotMatch(flat, /null|NaN/);
  assert.equal(JSON.stringify(D.buildPerf()), flat, "same output every time");
});
test("Asana ids are placeholders", () => {
  const t = JSON.stringify(D.ASANA).match(/\d{10,}/g);
  assert.ok(t.length > 10);
  assert.ok(t.every((x) => /^100000000000\d{4}$/.test(x)));
});
test("the points in Claude's prompts are the ones on the Scoring tab", () => {
  const facts = D.LIFECYCLE_FACTS.join("\n");
  for (const t of D.TIERS) assert.ok(facts.includes(`${t.items}: ${t.pts}`), t.items);
  const live = D.BEHAVIORS.filter((b) => b[3] === "Live"),
    tiers = new Set(D.TIERS.map((t) => String(t.pts)));
  for (const [name, , points] of live) assert.ok(tiers.has(points), name);
  for (const [, points] of D.POINT_ACTIONS.matchAll(/\((\d+)\)/g)) assert.ok(tiers.has(points), points);
});
test("the page loads every script once, helpers first and start-up last", () => {
  const files = fs.readdirSync(path.join(__dirname, "..", "app")).map((f) => "app/" + f);
  assert.deepEqual([...scripts].sort(), files.sort());
  assert.deepEqual([scripts[0], scripts.at(-1)], ["app/core.js", "app/start.js"]);
});
test("sample checklists match what the build stage would create", () => {
  for (const q of D.SAMPLE_STORE.queue.filter((x) => x.checklist))
    assert.deepEqual(
      q.checklist.map((x) => x.t),
      L.buildChecklist(q).map((x) => x.t),
      q.id,
    );
});
test("the page has every element and colour the scripts ask for", () => {
  const app = scripts.map(read).join("\n"),
    html = read("index.html"),
    css = read("style.css"),
    have = new Set([...(html + app).matchAll(/(?:id="|\bbutton\(")([\w-]+)"/g)].map((m) => m[1]));
  const asked = [...app.matchAll(/(?:\$|onClick)\(\s*"(#[^"]+)"\s*[,)]/g)].flatMap((m) =>
    [...m[1].matchAll(/#([\w-]+)/g)].map((x) => x[1]),
  );
  /* ids passed in: aiBar(id), ensureModal() and the two versions of docStep() */
  const built = /^((cmAi|spAi)(Go|In|Msg)|recoModal|sp(Auto)?(Brief|Copy)|sp(Brief|Copy)Doc)$/;
  assert.deepEqual(
    [...new Set(asked)].filter((id) => !have.has(id) && !built.test(id)),
    [],
  );
  const vars = new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
  assert.deepEqual(
    [
      ...new Set([...(app + html + css + read("data.js")).matchAll(/var\((--[\w-]+)/g)].map((m) => m[1])),
    ].filter((v) => !vars.has(v)),
    [],
  );
  assert.doesNotMatch(html, /https?:\/\//, "no outside requests");
});
