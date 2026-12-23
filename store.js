/* Storage. The page talks to one small interface: db, user, sample (Claude) and mcp (connectors).
   Opened as a Claude artifact, those come from window.claude. Anywhere else, db and user are replaced by
   the localStorage version below, and sample and mcp are null. */

function localBackend(seed, people, key, storage) {
  const clone = (x) => JSON.parse(JSON.stringify(x)),
    subs = new Set();
  let kept = true,
    onSave = () => {};
  let stored = null; // the text last read or written, to notice another tab's changes
  const read = () => {
    try {
      const text = storage.getItem(key),
        s = JSON.parse(text || "null");
      if (s && Array.isArray(s.ideas) && Array.isArray(s.queue) && Array.isArray(s.plays)) {
        stored = text;
        return s;
      }
    } catch (e) {}
    return null;
  };
  let data = read() || (({ ideas, plays, queue }) => clone({ ideas, plays, queue }))(seed);
  const emit = (name) =>
    subs.forEach((s) => {
      if (!name || s.name === name) s.fire();
    });
  const save = (name) => {
    try {
      const text = JSON.stringify(data);
      storage.setItem(key, text);
      stored = text;
      kept = true;
    } catch (e) {
      kept = false;
    }
    onSave(kept);
    emit(name);
  };
  /* Pick up what another tab saved. Runs before every change too, because a save writes the whole store */
  const refresh = () => {
    if (!kept) return;
    const before = stored,
      latest = read();
    if (!latest || stored === before) return;
    data = latest;
    emit();
  };
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const query = (name, order, max) => ({
    orderBy: (field, dir) => query(name, [field, dir], max),
    limit: (n) => query(name, order, n),
    onSnapshot(cb) {
      const fire = () => {
        let rows = clone(data[name]);
        if (order)
          rows.sort((a, b) => ((a[order[0]] || 0) - (b[order[0]] || 0)) * (order[1] === "desc" ? -1 : 1));
        if (max) rows = rows.slice(0, max);
        cb({ docs: rows.map(({ id, ...rest }) => ({ id, data: () => rest })) });
      };
      const s = { name, fire };
      subs.add(s);
      fire();
      return () => subs.delete(s);
    },
    async add(doc) {
      refresh();
      const id = newId();
      data[name].push({ ...clone(doc), id });
      save(name);
      return { id };
    },
    doc: (id) => ({
      async update(patch) {
        refresh();
        const row = data[name].find((r) => r.id === id);
        if (!row) throw { code: "not_found" };
        Object.assign(row, clone(patch));
        save(name);
      },
      async delete() {
        refresh();
        data[name] = data[name].filter((r) => r.id !== id);
        save(name);
      },
    }),
  });
  if (typeof addEventListener === "function")
    addEventListener("storage", (e) => {
      if (e.key === key) refresh();
    });
  return {
    local: true,
    sample: null,
    mcp: null,
    db: {
      collection: (name) => query(name),
      doc: (path) => ({
        onSnapshot(cb) {
          const d = seed.snapshots[path.split("/")[1]];
          cb({ exists: !!d, data: () => clone(d) });
        },
      }),
    },
    user: {
      id: async () => "local-user",
      canEdit: async () => true,
      can: async () => true,
      profiles: async (ids) => Object.fromEntries(ids.filter((i) => people[i]).map((i) => [i, people[i]])),
    },
    reset() {
      data = clone({ ideas: seed.ideas, plays: seed.plays, queue: seed.queue });
      save();
    },
    refresh,
    saved: () => kept,
    /* called after every change with true if the browser stored it */
    onSave: (cb) => (onSave = cb),
  };
}

async function connectBackend(seed, people, key) {
  const c = typeof window !== "undefined" && window.claude;
  if (!c || typeof c.use !== "function") {
    let st = null;
    try {
      st = window.localStorage;
    } catch (e) {}
    return localBackend(seed, people, key, st);
  }
  /* each capability is asked for on its own, so a missing connector doesn't take the database down with it */
  const use = async (n) => {
    try {
      return await c.use(n);
    } catch (e) {
      return null;
    }
  };
  const [db, user, sample, mcp] = await Promise.all(["db", "user", "sample", "mcp"].map(use));
  return { local: false, db, user, sample, mcp };
}

if (typeof module !== "undefined") module.exports = { localBackend, connectBackend };
