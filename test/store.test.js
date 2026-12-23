"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  { localBackend } = require("../store.js");
const seed = () => ({
  ideas: [
    { id: "a", created: 1 },
    { id: "b", created: 2 },
  ],
  queue: [],
  plays: [],
  snapshots: { perf: { n: 1 } },
});
const memory = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) };
};
const watch = (q) => {
  const o = {};
  o.stop = q.onSnapshot((s) => {
    o.rows = s.docs.map((d) => ({ id: d.id, ...d.data() }));
  });
  return o;
};

test("add, update and delete reach subscribers and survive a reload", async () => {
  const st = memory(),
    b = localBackend(seed(), {}, "k", st),
    w = watch(b.db.collection("ideas").orderBy("created", "desc").limit(2));
  assert.deepEqual(
    w.rows.map((r) => r.id),
    ["b", "a"],
  );
  const { id } = await b.db.collection("ideas").add({ title: "new", created: 3 });
  assert.deepEqual(
    w.rows.map((r) => r.id),
    [id, "b"],
  );
  await b.db.collection("ideas").doc(id).update({ title: "renamed" });
  await b.db.collection("ideas").doc("b").delete();
  const again = watch(localBackend(seed(), {}, "k", st).db.collection("ideas").orderBy("created", "desc"));
  assert.deepEqual(
    again.rows.map((r) => r.title || r.id),
    ["renamed", "a"],
  );
  w.stop();
  await b.db.collection("ideas").doc("a").delete();
  assert.equal(w.rows.length, 2);
  await assert.rejects(b.db.collection("ideas").doc("zzz").update({}), (e) => e.code === "not_found");
});
test("reset restores the seed, and callers can't change stored rows by reference", async () => {
  const s = seed(),
    b = localBackend(s, {}, "k", memory()),
    w = watch(b.db.collection("ideas"));
  w.rows[0].id = "changed";
  await b.db.collection("ideas").doc("a").update({ x: 1 });
  await b.db.collection("ideas").doc("b").delete();
  b.reset();
  assert.deepEqual(w.rows, s.ideas);
});
test("broken or blocked storage falls back to memory", async () => {
  const bad = {
      getItem: () => "{not json",
      setItem: () => {
        throw new Error("full");
      },
    },
    b = localBackend(seed(), {}, "k", bad),
    w = watch(b.db.collection("ideas"));
  const heard = [];
  b.onSave((ok) => heard.push(ok));
  await b.db.collection("ideas").add({ created: 9 });
  assert.equal(w.rows.length, 3);
  assert.equal(b.saved(), false);
  assert.deepEqual(heard, [false], "the page is told, so it can warn");
  assert.equal(watch(localBackend(seed(), {}, "k", null).db.collection("ideas")).rows.length, 2);
});
test("snapshots and people", async () => {
  const b = localBackend(seed(), { u: { name: "U" } }, "k", memory());
  let snap;
  b.db.doc("snapshots/perf").onSnapshot((d) => {
    snap = d;
  });
  assert.deepEqual([snap.exists, snap.data()], [true, { n: 1 }]);
  b.db.doc("snapshots/none").onSnapshot((d) => {
    snap = d;
  });
  assert.equal(snap.exists, false);
  assert.deepEqual(await b.user.profiles(["u", "x"]), { u: { name: "U" } });
});
test("two tabs on one storage don't overwrite each other's changes", async () => {
  const st = memory(),
    [a, b] = [1, 2].map(() => localBackend(seed(), {}, "k", st)),
    ideas = [a, b].map((x) => x.db.collection("ideas"));
  await ideas[0].doc("a").update({ title: "from A" });
  await ideas[1].doc("b").update({ title: "from B" });
  a.refresh();
  for (const w of ideas.map(watch))
    assert.deepEqual(
      w.rows.map((r) => r.title),
      ["from A", "from B"],
    );
});
