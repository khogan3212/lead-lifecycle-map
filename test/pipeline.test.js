"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  L = require("../lib.js");

const email = (step) => ({ step, subject_a: "Subject", body_copy: "Body" });
const project = (over = {}) => ({
  id: "p",
  kind: "new",
  phase: "brief",
  status: "not started",
  spec: { brief: { launch: ["Launch: 2026-03-02"] }, destinations: [] },
  ...over,
});
const tick = (list) => list.map((x) => ({ ...x, done: true }));
const names = (list) => list.map((x) => x.t);

test("returning to build keeps ticks and adds steps for new emails", () => {
  const first = L.stagePatch(project({ copy: { emails: [] } }), "build", []);
  const back = project({
    phase: "review",
    checklist: tick(first.checklist),
    copy: { emails: [1, 2, 3].map(email) },
  });
  const { checklist } = L.stagePatch(back, "build", []);
  const added = checklist.filter((x) => /^Build email/.test(x.t));
  assert.equal(added.length, 3);
  assert.ok(added.every((x) => !x.done));
  assert.ok(checklist.filter((x) => !added.includes(x)).every((x) => x.done));
  assert.deepEqual(names(checklist), names(L.buildChecklist(back)), "in build order");
});
test("steps that no longer apply are dropped, and equal names are matched one to one", () => {
  const old = [
    { t: "a", done: true },
    { t: "a", done: false },
    { t: "gone", done: true },
  ];
  const fresh = ["a", "a", "b"].map((t) => ({ t, done: false }));
  assert.deepEqual(
    L.mergeChecklist(old, fresh).map((x) => [x.t, x.done]),
    [
      ["a", true],
      ["a", false],
      ["b", false],
    ],
  );
  assert.deepEqual(L.mergeChecklist(undefined, fresh), fresh);
});
test("editing the copy during the build updates the checklist, other edits don't", () => {
  const q = project({ phase: "build", copy: { emails: [email(1)] } });
  q.checklist = tick(L.buildChecklist(q));
  const patch = L.withChecklist(q, { copy: { emails: [email(1), email(2)] } });
  assert.deepEqual(names(patch.checklist.filter((x) => !x.done)).length, 1);
  assert.equal(L.withChecklist(q, { log: [] }).checklist, undefined);
  assert.equal(L.withChecklist({ ...q, phase: "copy" }, { copy: {} }).checklist, undefined);
});
test("a move sets stage, status and completion date together", () => {
  for (const [to] of L.PHASES) {
    const patch = L.stagePatch(project(), to, [{ what: "moved" }], 5);
    assert.equal(patch.phase, to);
    assert.equal(L.isDone(patch), to === "live");
    assert.equal(patch.completed, to === "live" ? 5 : null);
    assert.equal("checklist" in patch, to === "build");
    assert.deepEqual(patch.log, [{ what: "moved" }]);
  }
});

test("only new emails are said to join the map", () => {
  for (const kind of ["new", "idea"]) {
    assert.ok(L.addsToMap({ kind }));
    assert.equal(L.liveNote({ kind }), "It's on the map.");
  }
  assert.ok(!L.addsToMap({ kind: "optimize" }));
  assert.match(L.liveNote({ kind: "optimize" }), /already on the map, so no box was added/);
});

test("jumping from brief to live lists everything that would be skipped", () => {
  assert.deepEqual(L.skippedSteps(project(), "live"), [
    "The brief hasn't been approved",
    "No copy has been written",
    "The copy hasn't been approved",
    "The build steps haven't been started",
  ]);
  assert.deepEqual(L.skippedSteps(project(), "build").length, 3);
});
test("a finished stage moves on without a question, and moving back never asks", () => {
  const copy = { emails: [email(1)] };
  assert.deepEqual(L.skippedSteps(project(), "copy"), []);
  assert.deepEqual(L.skippedSteps(project({ phase: "copy", copy }), "review"), []);
  assert.deepEqual(L.skippedSteps(project({ phase: "review", copy }), "build"), []);
  const built = project({ phase: "build", copy });
  built.checklist = tick(L.buildChecklist(built));
  assert.deepEqual(L.skippedSteps(built, "live"), []);
  assert.deepEqual(L.skippedSteps(project({ phase: "live", status: "done" }), "brief"), []);
});
test("missing copy and open build steps are caught one stage at a time", () => {
  const blank = { emails: [{ step: 1, subject_a: " ", body_copy: "" }], destination_copy: [] };
  assert.deepEqual(L.skippedSteps(project({ phase: "copy", copy: blank }), "review"), [
    "No copy has been written",
  ]);
  const q = project({ phase: "build", copy: { emails: [email(1)] } });
  q.checklist = tick(L.buildChecklist(q));
  q.checklist[0].done = false;
  assert.deepEqual(L.skippedSteps(q, "live"), ["1 build step isn't ticked"]);
  assert.deepEqual(L.skippedSteps({ ...q, phase: "review" }, "live"), [
    "The copy hasn't been approved",
    "The build steps haven't been started",
  ]);
});

test("a new version of the copy has to be reviewed again", () => {
  assert.equal(L.newCopyVersion(project(), {}).copyVersion, 1);
  const q = project({ copy: {}, copyVersion: 2, reviewClear: true, aiUndoCopy: { emails: [] } }),
    next = { ...q, ...L.newCopyVersion(q, { emails: [email(1)] }) };
  assert.deepEqual([next.copyVersion, next.reviewClear, next.aiUndoCopy], [3, false, null]);
});
test("a saved idea keeps a changed step when its brief is built", () => {
  const o = { kind: "new", step: "b", savedId: "p", intake: { qStep: "b" }, notes: "n" };
  assert.deepEqual(L.briefPayload(o, "T", { x: 1 }), {
    title: "T",
    step: "b",
    spec: { x: 1 },
    intake: { qStep: "b" },
    notes: "n",
  });
  assert.deepEqual(Object.keys(L.briefPayload({ kind: "optimize", step: "b" }, "T", {})), [
    "title",
    "step",
    "recos",
  ]);
});
test("pages typed in as plain lines keep their names", () => {
  const spec = { destinations: ["Sizing guide", { type: "page", name: "Booking" }] };
  assert.deepEqual(
    L.destinationsOf(spec).map((d) => d.name),
    ["Sizing guide", "Booking"],
  );
  assert.ok(names(L.buildChecklist({ spec })).includes("Build page: Sizing guide"));
  assert.deepEqual(L.pagesOf({ destination_copy: ["Guide"] }), [{ destination: "Guide" }]);
  assert.deepEqual([L.destinationsOf({}), L.pagesOf(null)], [[], []]);
});

const IDS = { board: "10", progressField: "20" };
const column = (name, over) => ({ memberships: [{ project: { gid: "10" }, section: { name } }], ...over });
const progress = (display_value) => ({ custom_fields: [{ gid: "20", display_value }] });
test("on the linked board the Asana column is followed when it is ahead or was changed there", () => {
  const q = project({ phase: "review", status: "in progress", asanaSection: "copy" });
  assert.equal(L.followAsana(q, column("Copy"), IDS).moveTo, null, "moved on here, not dragged there yet");
  assert.deepEqual(L.followAsana(q, column("Brief"), IDS), {
    moveTo: "brief",
    status: null,
    seen: { asanaSection: "brief" },
  });
  assert.equal(L.followAsana(q, column("Build"), IDS).moveTo, "build");
  assert.equal(L.followAsana(q, column("Copy", { completed: true }), IDS).moveTo, "live");
  assert.equal(L.followAsana(q, column("Icebox"), IDS).moveTo, null);
});
test("on other projects the progress field is followed without undoing a move made here", () => {
  const live = project({ phase: "live", status: "done", asanaProgress: "in progress" });
  assert.equal(L.followAsana(live, progress("In progress"), IDS).moveTo, null, "marked live here");
  assert.equal(L.followAsana(live, progress("Waiting"), IDS).moveTo, "build", "reopened in Asana");
  const open = project({ phase: "copy", status: "in progress" });
  assert.equal(L.followAsana(open, progress("Waiting"), IDS).status, "waiting");
  assert.equal(L.followAsana(open, progress("Done"), IDS).moveTo, "live");
  assert.equal(L.followAsana({ ...open, asanaProgress: "done" }, progress("Done"), IDS).moveTo, null);
  assert.deepEqual(L.followAsana(open, { custom_fields: [] }, IDS), { moveTo: null, status: null, seen: {} });
});

test("closing with typed changes asks first, and closing without them doesn't", async () => {
  let answer = false,
    asked = 0,
    hidden = 0,
    stopped = 0;
  const guard = L.popupGuard({ confirmDiscard: async () => (asked++, answer), hide: () => hidden++ });
  guard.open({ isDirty: () => true, onClose: () => stopped++ });
  assert.equal(await guard.requestClose(), false);
  assert.deepEqual([asked, hidden, stopped], [1, 0, 0], "kept open");
  answer = true;
  assert.equal(await guard.requestClose(), true);
  assert.deepEqual([asked, hidden, stopped], [2, 1, 1], "discarded");
  guard.open({ isDirty: () => false });
  assert.equal(await guard.requestClose(), true);
  assert.equal(asked, 2);
});
test("an answer given after the pop-up moved on doesn't close the next one", async () => {
  let reply,
    hidden = 0;
  const guard = L.popupGuard({
    confirmDiscard: () => new Promise((resolve) => (reply = resolve)),
    hide: () => hidden++,
  });
  guard.open({ isDirty: () => true });
  const closing = guard.requestClose();
  guard.open({});
  reply(true);
  assert.equal(await closing, false);
  assert.equal(hidden, 0);
});
test("an open pop-up can say it has unsaved changes, and is told when stored data changes", () => {
  let redrawn = 0;
  const guard = L.popupGuard({ confirmDiscard: async () => true, hide() {} });
  assert.equal(guard.isDirty(), false);
  guard.refresh();
  guard.open({ isDirty: () => true, refresh: () => redrawn++ });
  assert.equal(guard.isDirty(), true);
  guard.refresh();
  assert.equal(redrawn, 1);
  guard.close();
  guard.refresh();
  assert.deepEqual([guard.isDirty(), redrawn], [false, 1]);
});

test("edits to different fields are both kept", () => {
  const base = { emails: [email(1), email(2)], notes_for_reviewers: ["a"] },
    mine = structuredClone(base),
    theirs = structuredClone(base);
  mine.emails[0].subject_a = "Mine";
  theirs.emails[0].body_copy = "Theirs";
  theirs.notes_for_reviewers = ["a", "b"];
  const { value, conflicts } = L.mergeEdits(base, mine, theirs);
  assert.deepEqual(conflicts, []);
  assert.deepEqual(value.emails[0], { step: 1, subject_a: "Mine", body_copy: "Theirs" });
  assert.deepEqual(value.notes_for_reviewers, ["a", "b"]);
});
test("two different changes to one field are reported, the same change isn't", () => {
  const at = (subject_a) => ({ emails: [{ ...email(1), subject_a }] });
  assert.deepEqual(L.mergeEdits(at("old"), at("mine"), at("theirs")), {
    value: at("mine"),
    conflicts: [{ path: ["emails", "1", "subject_a"], mine: "mine", theirs: "theirs" }],
  });
  assert.deepEqual(L.mergeEdits(at("old"), at("new"), at("new")).conflicts, []);
});
test("adding or removing an email combines with an edit to another one", () => {
  const base = { emails: [email(1), email(2)] },
    theirs = { emails: [email(1), { ...email(2), body_copy: "Theirs" }] };
  const added = L.mergeEdits(base, L.addEmail(base), theirs);
  assert.deepEqual(added.conflicts, []);
  assert.deepEqual(
    added.value.emails.map((e) => [e.step, e.body_copy]),
    [
      [1, "Body"],
      [2, "Theirs"],
      [3, ""],
    ],
  );
  const removed = L.mergeEdits(base, L.removeEmail(base, 0), theirs);
  assert.deepEqual([removed.value.emails.length, removed.value.emails[0].body_copy], [1, "Theirs"]);
  assert.equal(L.mergeEdits(base, L.removeEmail(base, 1), theirs).conflicts.length, 1, "removed and edited");
});
test("ticking a step only changes that step, wherever it has moved to", () => {
  const list = [
    { t: "a", done: true },
    { t: "b", done: true },
  ];
  assert.deepEqual(L.setStep(list, 0, "a", false), [{ t: "a", done: false }, list[1]]);
  assert.deepEqual(L.setStep(list, 0, "b", false), [list[0], { t: "b", done: false }]);
  assert.deepEqual(L.setStep(list, 0, "gone", false), list);
});
test("emails can be added and removed when writing by hand", () => {
  const q = project({ spec: { destinations: ["Guide"] } }),
    one = L.emptyCopy(q),
    two = L.addEmail(one);
  assert.equal(one.destination_copy[0].destination, "Guide");
  assert.deepEqual(
    two.emails.map((e) => e.step),
    [1, 2],
  );
  assert.deepEqual(L.removeEmail(two, 0).emails, [two.emails[1]]);
  assert.equal(L.addEmail({}).emails.length, 1);
});
test("a suggested title only counts as replacing text the person typed", () => {
  assert.equal(L.replacesTyped("My idea", "", "Suggestion"), true);
  assert.equal(L.replacesTyped("Earlier suggestion", "Earlier suggestion", "Suggestion"), false);
  assert.equal(L.replacesTyped("  ", "", "Suggestion"), false);
});
