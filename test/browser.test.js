"use strict";
/* Drives the real page in headless Chrome, for what only shows up on screen or between two tabs. Uses Chrome's
   debugging protocol directly, so there is nothing to install. Skipped where Chrome or WebSocket is missing */
const { test, before, after } = require("node:test"),
  assert = require("node:assert/strict"),
  { spawn } = require("node:child_process"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  { pathToFileURL } = require("node:url");

const CHROME = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((f) => f && fs.existsSync(f));
const skip = !CHROME ? "Chrome not found" : typeof WebSocket === "undefined" ? "needs Node 22" : false;
const PAGE = pathToFileURL(path.join(__dirname, "..", "index.html")).href;

// Chrome's helper processes can keep writing for a moment after it exits. A leftover temporary folder is not a failure.
const removeProfile = async (dir) => {
  for (let i = 0; i < 20; i++) {
    try {
      return fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      await new Promise((r) => setTimeout(r, 250));
    }
  }
};

let chrome, profile, send, listeners;
before(async () => {
  if (skip) return;
  profile = fs.mkdtempSync(path.join(os.tmpdir(), "lifecycle-test-"));
  const args = [
    "--headless=new",
    "--remote-debugging-port=0",
    "--no-first-run",
    `--user-data-dir=${profile}`,
  ];
  if (process.env.CI) args.push("--no-sandbox");
  chrome = spawn(CHROME, [...args, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const url = await new Promise((resolve, reject) => {
    let log = "";
    chrome.on("exit", () => reject(new Error("Chrome stopped: " + log)));
    chrome.stderr.on("data", (d) => {
      log += d;
      const m = log.match(/ws:\/\/\S+/);
      if (m) resolve(m[0]);
    });
  });
  const socket = new WebSocket(url),
    waiting = new Map();
  let id = 0;
  listeners = new Set();
  await new Promise((resolve) => (socket.onopen = resolve));
  socket.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (!m.id) return listeners.forEach((f) => f(m));
    const { resolve, reject } = waiting.get(m.id);
    waiting.delete(m.id);
    if (m.error) reject(new Error(m.error.message));
    else resolve(m.result);
  };
  send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      waiting.set(++id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
});
after(async () => {
  if (!chrome) return;
  const gone = new Promise((resolve) => chrome.on("exit", resolve));
  chrome.kill();
  await gone;
  await removeProfile(profile);
});

/* a tab with the page open; run() evaluates in it, until() waits for something to become true */
async function openTab() {
  const { targetId } = await send("Target.createTarget", { url: "about:blank" }),
    { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  const errors = [],
    dialogs = [];
  listeners.add((m) => {
    if (m.sessionId !== sessionId) return;
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description);
    if (m.method === "Page.javascriptDialogOpening") {
      dialogs.push(m.params.type);
      send("Page.handleJavaScriptDialog", { accept: true }, sessionId);
    }
  });
  await send("Runtime.enable", {}, sessionId);
  await send("Page.enable", {}, sessionId);
  const run = async (fn, ...args) => {
    const r = await send(
      "Runtime.evaluate",
      {
        expression: `(${fn})(...${JSON.stringify(args)})`,
        awaitPromise: true,
        returnByValue: true,
        userGesture: true,
      },
      sessionId,
    );
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description);
    return r.result.value;
  };
  const until = async (fn, ...args) => {
    for (let i = 0; i < 100; i++) {
      if (await run(fn, ...args).catch(() => false)) return;
      await new Promise((r) => setTimeout(r, 50));
    }
    throw new Error("Timed out waiting for " + fn);
  };
  const tab = {
    errors,
    dialogs,
    run,
    until,
    ready: () => until(() => !!document.querySelector(".kcard")),
    click: async (selector) => {
      await until((s) => !!document.querySelector(s) && !document.querySelector(s).disabled, selector);
      await run((s) => document.querySelector(s).click(), selector);
    },
    type: (selector, text) =>
      until(
        (s, t) => {
          const el = document.querySelector(s);
          el.value = t;
          return el.dispatchEvent(new Event("input", { bubbles: true }));
        },
        selector,
        text,
      ),
    project: (id) => run((i) => JSON.parse(JSON.stringify(QUEUE.find((q) => q.id === i))), id),
    close: () => send("Target.closeTarget", { targetId }),
  };
  await send("Page.navigate", { url: PAGE + "#queue" }, sessionId);
  await tab.ready();
  tab.reload = async () => {
    await run(() => (window.old = true));
    await send("Page.reload", {}, sessionId);
    await until(() => !window.old && !!document.querySelector(".kcard"));
  };
  return tab;
}
/* each test starts from the sample data, and no test may leave an error behind */
const inTabs = (name, count, fn) =>
  test(name, { skip }, async () => {
    const first = await openTab();
    await first.run(() => localStorage.clear());
    await first.reload();
    const tabs = [first];
    while (tabs.length < count) tabs.push(await openTab());
    await fn(...tabs);
    for (const t of tabs) {
      assert.deepEqual(t.errors, []);
      await t.close();
    }
  });
const field = (key) => `#cmBody textarea[data-path='["emails",0,"${key}"]']`;
const editCopy = async (tab, key, text) => {
  await tab.click('[data-qopen="job-3"]');
  await tab.click("#spViewCopy2");
  await tab.click("#cmEdit");
  await tab.type(field(key), text);
};

inTabs("two tabs editing different parts of the copy keep both edits", 2, async (a, b) => {
  await editCopy(a, "subject_a", "Subject from A");
  await editCopy(b, "body_copy", "Body from B");
  await b.click("#cmSave");
  await b.until(() => !!document.querySelector("#pmClose"));
  await a.click("#cmSave");
  await a.until(() => !!document.querySelector("#pmClose"));
  const { copy } = await a.project("job-3");
  assert.deepEqual([copy.emails[0].subject_a, copy.emails[0].body_copy], ["Subject from A", "Body from B"]);
  await b.until(() => QUEUE.find((q) => q.id === "job-3").copy.emails[0].subject_a === "Subject from A");
});
inTabs("two tabs changing the same field are asked which to keep", 2, async (a, b) => {
  await editCopy(a, "subject_a", "Subject from A");
  await editCopy(b, "subject_a", "Subject from B");
  await b.click("#cmSave");
  await b.until(() => !!document.querySelector("#pmClose"));
  await a.click("#cmSave");
  await a.until(() => /Subject from B/.test(document.querySelector(".ask").textContent));
  await a.click("#askNo");
  assert.equal((await a.project("job-3")).copy.emails[0].subject_a, "Subject from B");
  assert.equal(await a.run((s) => document.querySelector(s).value, field("subject_a")), "Subject from A");
  await a.click("#cmSave");
  await a.click("#askYes");
  await a.until(() => QUEUE.find((q) => q.id === "job-3").copy.emails[0].subject_a === "Subject from A");
});
inTabs("ticks made in two tabs are both kept, and an open project follows", 2, async (a, b) => {
  await a.click('[data-qopen="job-4"]');
  await b.click('[data-qopen="job-4"]');
  const start = (await a.project("job-4")).checklist,
    next = start.findIndex((x) => !x.done);
  assert.ok(next > 0);
  await b.click(`[data-ckdo="${next}"]`);
  await a.until((i) => !!document.querySelector(`[data-ckundo="${i}"]`), next);
  await a.click('[data-ckundo="0"]');
  await b.until(() => !QUEUE.find((q) => q.id === "job-4").checklist[0].done);
  const { checklist } = await b.project("job-4");
  assert.deepEqual([checklist[0].done, checklist[next].done], [false, true]);
});
inTabs("blank copy can't be approved without a question", 1, async (tab) => {
  await tab.click('[data-qopen="job-2"]');
  await tab.click("#spWrite");
  await tab.click("#cmSave");
  await tab.until(() => !!document.querySelector("#spWrite"));
  assert.equal(
    await tab.run(() => !!document.querySelector("#spToReview")),
    false,
    "still on the draft step",
  );
  await tab.run(async () => {
    await qPatch(
      QUEUE.find((q) => q.id === "job-2"),
      { phase: "review", reviewClear: true, subSkip: { "copy-v1": true } },
    );
    openProject("job-2");
  });
  await tab.click("#spApproveCopy");
  await tab.until(() => /No copy has been written/.test(document.querySelector(".ask").textContent));
  await tab.click("#askNo");
  assert.equal((await tab.project("job-2")).phase, "review");
});
inTabs(
  "typed feedback survives opening the copy and a change in another tab, and can be saved",
  2,
  async (a, b) => {
    await a.click('[data-qopen="job-3"]');
    await a.click("[data-subskip]");
    await a.type("#spFeedback", "Shorter please");
    await a.click("#spViewCopy2");
    await a.click("#cmCancel");
    await a.until(() => document.querySelector("#spFeedback")?.value === "Shorter please");
    await b.run(() =>
      qPatch(
        QUEUE.find((q) => q.id === "job-3"),
        { title: "New title" },
      ),
    );
    await a.until(() => /New title/.test(document.querySelector("#recoModal h2").textContent));
    assert.equal(await a.run(() => document.querySelector("#spFeedback").value), "Shorter please");
    await a.click("#spSaveFeedback");
    await a.until(() => QUEUE.find((q) => q.id === "job-3").feedback?.at(-1).text === "Shorter please");
    assert.equal(await a.run(() => document.querySelector("#spFeedback").value), "");
  },
);
inTabs("Add idea on a gap asks before replacing a typed title", 1, async (tab) => {
  await tab.type("#ideaTitle", "My own idea");
  await tab.run(() => void addTeamIdea(GAPS[0].nodes[0], GAPS[0].ideas[0], GAPS[0].id));
  await tab.click("#askNo");
  assert.equal(await tab.run(() => document.querySelector("#ideaTitle").value), "My own idea");
  await tab.run(() => void addTeamIdea(GAPS[0].nodes[0], GAPS[0].ideas[0], GAPS[0].id));
  await tab.click("#askYes");
  await tab.until(() => document.querySelector("#ideaTitle").value === GAPS[0].ideas[0].slice(0, 140));
  await tab.run(() => (document.querySelector("#ideaTitle").value = ""));
});
inTabs(
  "reloading with unsaved edits brings up the browser's warning, and without them doesn't",
  1,
  async (tab) => {
    await tab.click('[data-qopen="job-3"]');
    await tab.reload();
    assert.deepEqual(tab.dialogs, []);
    await editCopy(tab, "subject_a", "Unsaved");
    await tab.reload();
    assert.deepEqual(tab.dialogs, ["beforeunload"]);
  },
);
inTabs("a project in Build without copy opens a form, with emails to add and remove", 1, async (tab) => {
  await tab.run(
    () =>
      void moveCard(
        QUEUE.find((q) => q.id === "job-2"),
        "build",
      ),
  );
  await tab.click("#askYes");
  await tab.until(() => QUEUE.find((q) => q.id === "job-2").phase === "build");
  await tab.click('[data-qopen="job-2"]');
  await tab.click("#spViewCopy2");
  await tab.type(field("subject_a"), "First");
  await tab.click("#cmAdd");
  await tab.click("#cmAdd");
  await tab.click('[data-rmemail="1"]');
  await tab.click('[data-rmemail="1"]');
  await tab.click("#cmSave");
  await tab.until(() => !!QUEUE.find((q) => q.id === "job-2").copy);
  const { copy, checklist } = await tab.project("job-2");
  assert.deepEqual(
    copy.emails.map((e) => [e.step, e.subject_a]),
    [
      [1, "First"],
      [3, ""],
    ],
  );
  assert.equal(checklist.filter((x) => /^Build email/.test(x.t)).length, 2);
});
inTabs("a brief edited in two tabs keeps both edits, and a deleted project closes", 2, async (a, b) => {
  const box = (key) => `#smBody textarea[data-path='["brief","${key}","[]"]']`;
  for (const [tab, key] of [
    [a, "message"],
    [b, "goals"],
  ]) {
    await tab.click('[data-qopen="job-1"]');
    await tab.click("#spEditBrief");
    await tab.type(box(key), "Edited " + key);
  }
  await b.click("#smSave");
  await b.until(() => !!document.querySelector("#pmClose"));
  await a.click("#smSave");
  await a.until(() => !!document.querySelector("#pmClose"));
  const { recos } = await a.project("job-1");
  assert.deepEqual([recos.brief.message, recos.brief.goals], [["Edited message"], ["Edited goals"]]);
  await b.click("#pmDel");
  await b.click("#pmDel");
  await a.until(() => document.querySelector("#recoModal").hidden);
});
