"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  L = require("../lib.js");

test("escaping covers HTML and attributes", () => {
  assert.equal(L.esc(`<a b="c">&'`), "&lt;a b=&quot;c&quot;&gt;&amp;&#39;");
  assert.equal(L.esc(null), "");
  assert.equal(L.unxesc(L.xesc(`a <b> & "c"`)), `a <b> & "c"`);
  assert.equal(L.safeUrl("javascript:alert(1)"), "");
  assert.equal(L.safeUrl("https://example.com/a"), "https://example.com/a");
});
test("wrap2 keeps labels to two lines", () => {
  assert.deepEqual(L.wrap2("one two", 20), ["one two"]);
  const w = L.wrap2("a label that is far too long to fit on two short lines", 14);
  assert.equal(w.length, 2);
  assert.ok(w.every((x) => x.length <= 14));
  assert.ok(w[1].endsWith("…"));
});
test("routes are right-angled and start and end on the boxes", () => {
  const a = { x: 100, y: 100, w: 80, h: 40 },
    b = { x: 400, y: 220, w: 80, h: 40 },
    [p, q] = L.anchor(a, b),
    r = L.route(p, q);
  assert.deepEqual([r[0].x, r[0].y], [140, 100]);
  assert.deepEqual([r.at(-1).x, r.at(-1).y], [360, 220]);
  for (let i = 1; i < r.length; i++) assert.ok(r[i].x === r[i - 1].x || r[i].y === r[i - 1].y);
  assert.match(L.roundPath(r, 10), /^M140,100 L.* L360,220$/);
  assert.doesNotMatch(L.roundPath([p, p, q], 10), /NaN/);
});
test("journey path specs become points", () => {
  const a = { x: 100, y: 100, w: 80, h: 40 },
    b = { x: 400, y: 220, w: 80, h: 40 };
  assert.deepEqual(L.resolvePath(a, b, ["R", 250, "L"]), [
    { x: 140, y: 100 },
    { x: 250, y: 100 },
    { x: 250, y: 220 },
    { x: 360, y: 220 },
  ]);
  assert.deepEqual(L.resolvePath(a, b, ["B", [100, 220], "L"])[1], { x: 100, y: 220 });
});
test("email names are split into program, step, track and event", () => {
  assert.deepEqual(L.emailParts("NW KIT: Kitchen Guide - EM2 Day 5"), {
    base: "Kitchen Guide",
    event: "",
    track: "",
  });
  assert.deepEqual(L.emailParts("NW: Show Follow-up - EM1 - Demo (Harbor Expo)"), {
    base: "Show Follow-up",
    event: "Harbor Expo",
    track: "Demo",
  });
  assert.deepEqual(L.stepKey("X - EM3B"), [3, "B"]);
  assert.deepEqual(L.stepKey("X Day 12"), [12, ""]);
  assert.equal(L.stepKey("Newsletter"), null);
});
test("copy tokens match the sending system", () => {
  assert.equal(
    L.tokenize("Hi {first name} at {company_name}", "Customer.io"),
    "Hi {{customer.first_name}} at {{customer.company_name}}",
  );
  assert.equal(
    L.bodyHTML("Hi {first_name}\n\n<b>\nx", "HubSpot"),
    "<p>Hi {{ contact.firstname }}</p><p>&lt;b&gt;<br>x</p>",
  );
});
test("filters", () => {
  const f = [
    { match: "exclude", system: "Customer.io", property: "p", operator: "is", value: "1", why: "w" },
    { match: "include", property: "", operator: "is", value: "" },
  ];
  assert.equal(L.filterLine(f[0]), "Exclude: p is 1 [Customer.io] (w)");
  assert.deepEqual(f.map(L.fFilled), [true, false]);
  assert.equal(L.sendSystem({ spec: { brief: { audience_filters: f } } }), "Customer.io");
  assert.equal(L.sendSystem({}), "HubSpot");
});
test("pipeline phases and statuses agree", () => {
  assert.equal(L.qPhase({ status: "complete" }), "live");
  assert.equal(L.qPhase({ status: "queued" }), "brief");
  assert.equal(L.qPhase({ phase: "copy", status: "done" }), "copy");
  for (const [k] of L.PHASES)
    assert.ok(
      L.PROG.some(([s]) => s === L.PHASE_STATUS[k]),
      k,
    );
});
test("build checklist follows the brief and the copy", () => {
  const c = L.buildChecklist({
    spec: { brief: { launch: ["Launch: 2026-03-02"] }, destinations: [{ type: "Page", name: "Guide" }] },
    copy: { emails: [{ step: 1 }, { step: 2 }] },
  }).map((x) => x.t);
  assert.ok(c.includes("Build Page: Guide"));
  assert.equal(c.filter((x) => /^Build email/.test(x)).length, 2);
  assert.ok(c.some((x) => x === "Launch (2026-03-02)"));
});
test("connector responses are unwrapped", () => {
  assert.deepEqual(L.toolData({ content: [{ type: "text", text: '{"data":{"gid":"1234567"}}' }] }), {
    gid: "1234567",
  });
  assert.equal(L.toolData({ content: [{ type: "text", text: "nope" }] }), null);
  assert.equal(L.findGid({ data: { gid: "1234567" } }), "1234567");
  assert.equal(L.findGid({}), null);
  assert.equal(L.docId("https://docs.google.com/document/d/abcDEF_123-456/edit"), "abcDEF_123-456");
  assert.equal(L.docId(null), null);
});
test("markup joins laid-out templates without adding spaces between tags", () => {
  const attrs = 'data-a="1"';
  assert.equal(
    L.markup`
      <p class="x"
        ${attrs}>
        <b>${"two\nlines"}</b> text
      </p>
    `,
    '<p class="x" data-a="1"><b>two\nlines</b> text</p>',
  );
});
