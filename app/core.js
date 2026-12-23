"use strict";

/* Helpers, shared state, dialogs and tabs. */
const $ = (s) => document.querySelector(s);
const store = {
  get: (k) => {
    try {
      return localStorage.getItem(APP.store + ":" + k);
    } catch (e) {
      return null;
    }
  },
  set: (k, v) => {
    try {
      localStorage.setItem(APP.store + ":" + k, v);
    } catch (e) {}
  },
};
NODES.forEach((n) => {
  n.w = n.track ? 172 : 184;
  n.h = n.track ? 58 : 66;
  if (NODE_MAIL_NOTES[n.id]) n.mail = NODE_MAIL_NOTES[n.id];
});
const nodeById = Object.fromEntries(NODES.map((n) => [n.id, n]));
const progById = Object.fromEntries(PROGRAMS.map((p) => [p.id, p]));
const KCOLOR = {
  stage: "var(--stage)",
  entry: "var(--entry)",
  exit: "var(--risk)",
  program: "var(--play)",
  missing: "var(--gap)",
  segment: "var(--seg)",
};
const KLABEL = {
  stage: "Lifecycle stage",
  entry: "Signal",
  exit: "Side exit",
  program: "Program",
  missing: "Missing program",
  segment: "Asleep segment",
};
const gapsFor = (id) => GAPS.filter((g) => g.nodes.includes(id));
const shortDate = (t) => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" });
let SNAP = APP.snap,
  ideas = [];
/* what the page is connected to; filled in at start-up */
let db = null,
  user = null,
  me = null,
  canWrite = null,
  isAdmin = false,
  claudeAi = null,
  mcp = null;
/* reads the newest stored data into QUEUE and ideas; a hosted database sends its changes by itself */
let refreshStore = () => {};
const aiError = (e, fallback) =>
  e && (e.code === "cancelled" || e.name === "AbortError")
    ? "Stopped."
    : e && e.code === "not_granted"
      ? "Claude access wasn't allowed for this page."
      : e && e.code === "rate_limited"
        ? "Too many requests. Wait a minute and try again."
        : fallback;
const writing =
  (el, verb = "Writing") =>
  ({ text }) => {
    if (el) el.textContent = `${verb}… ${Math.round(text.length / 100) / 10}k characters`;
  };
function toast(m) {
  document.querySelectorAll(".toast").forEach((t) => t.remove());
  const t = document.createElement("div");
  t.className = "toast";
  t.setAttribute("role", "status");
  t.textContent = m;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}
/* first click arms a destructive button, second click runs it */
function confirmed(btn, text) {
  if (btn.dataset.armed === "1") return true;
  const was = btn.textContent;
  btn.dataset.armed = "1";
  btn.textContent = text;
  setTimeout(() => {
    if (btn.isConnected) {
      btn.dataset.armed = "";
      btn.textContent = was;
    }
  }, 4000);
  return false;
}

/* ---- dialogs ---- */
/* ask before something that can't be undone or skips a step. Resolves to true only for the "yes" button */
let answerAsk = null;
function ask({ title, lines = [], yes, no }) {
  if (answerAsk) answerAsk(false);
  const back = document.activeElement,
    m = document.createElement("div");
  m.className = "modal ask";
  m.setAttribute("role", "alertdialog");
  m.setAttribute("aria-modal", "true");
  m.setAttribute("aria-labelledby", "askTitle");
  m.innerHTML = markup`
    <div class="mbox">
      <h2 id="askTitle">${esc(title)}</h2>
      ${lines.length ? `<ul class="rd-list">${lines.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
      <div class="sp-row">
        <button class="btn primary" id="askNo">${esc(no)}</button>
        <button class="btn" id="askYes">${esc(yes)}</button>
      </div>
    </div>
  `;
  document.body.appendChild(m);
  return new Promise((resolve) => {
    answerAsk = (ok) => {
      answerAsk = null;
      document.removeEventListener("keydown", onKey, true);
      m.remove();
      if (back && back.isConnected) back.focus();
      resolve(ok);
    };
    /* capture: the pop-up underneath has its own Escape handler */
    const onKey = (e) => {
      if (e.key !== "Escape" && e.key !== "Tab") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.key === "Escape") answerAsk(false);
      else $(document.activeElement.id === "askNo" ? "#askYes" : "#askNo").focus();
    };
    document.addEventListener("keydown", onKey, true);
    $("#askYes").onclick = () => answerAsk(true);
    $("#askNo").onclick = () => answerAsk(false);
    m.onclick = (e) => {
      if (e.target === m) answerAsk(false);
    };
    $("#askNo").focus();
  });
}

/* The one pop-up that briefs, copy and projects are drawn into; popupGuard in lib.js decides when it closes */
const popup = popupGuard({
  confirmDiscard: () =>
    ask({
      title: "Discard your changes?",
      lines: ["What you've typed here hasn't been saved."],
      yes: "Discard changes",
      no: "Keep editing",
    }),
  hide() {
    const m = $("#recoModal");
    if (!m) return;
    m.hidden = true;
    m.innerHTML = "";
  },
});
const closeReco = popup.close,
  requestClose = () => popup.requestClose();
function ensureModal(handlers) {
  let m = $("#recoModal");
  if (!m) {
    m = document.createElement("div");
    m.id = "recoModal";
    m.className = "modal";
    m.setAttribute("role", "dialog");
    m.setAttribute("aria-modal", "true");
    document.body.appendChild(m);
    m.addEventListener("click", (e) => {
      if (e.target === m) requestClose();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !m.hidden) {
        requestClose();
        e.stopImmediatePropagation();
      }
    });
  }
  popup.open(handlers);
  delete m.dataset.pid;
  m.hidden = false;
  return m;
}
/* what is typed into a form right now, to compare with what it held when it was drawn */
const typedValues = (root) =>
  JSON.stringify([...root.querySelectorAll("input,textarea")].map((el) => el.value));

$("#kpis").innerHTML = [
  [fmt(DB_VIEW.status.reduce((a, r) => a + r[1], 0)), "contacts with a status"],
  [fmt(COUNTS.fitPool), "can score today"],
  [fmt(COUNTS.parked), "parked"],
]
  .map(([v, l]) => `<div class="kpi"><b>${v}</b><span>${l}</span></div>`)
  .join("");

/* ---------------- TABS ---------------- */
/* "new" and "opt" are the two halves of the Plays tab; "queue" is the project board */
const WS_VIEWS = ["new", "opt", "queue"],
  TABS = ["map", "align", "scoring", "db", "programs", "ideas", ...WS_VIEWS];
function showTab(t) {
  if (!TABS.includes(t)) t = "map";
  const ws = WS_VIEWS.includes(t),
    tab = ws && t !== "queue" ? "plays" : t;
  document
    .querySelectorAll("#tabs button")
    .forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === tab)));
  document.querySelectorAll(".panel").forEach((p) => {
    p.hidden = p.id !== (ws ? "p-ws" : "p-" + t);
  });
  if (ws) {
    $(".ws-tabs").hidden = t === "queue";
    document
      .querySelectorAll(".ws-tabs button")
      .forEach((b) => b.setAttribute("aria-selected", String(b.dataset.ws === t)));
    WS_VIEWS.forEach((n) => {
      $("#ws-" + n).hidden = n !== t;
    });
  }
  if (t !== "map" && !drawer.hidden) closeDrawer();
  if (t === "map") mapShown();
  store.set("tab", t);
  try {
    history.replaceState(null, "", "#" + t);
  } catch (e) {}
}
document.querySelectorAll("#tabs button").forEach((b) =>
  b.addEventListener("click", () => {
    showTab(b.dataset.tab === "plays" ? "new" : b.dataset.tab);
    window.scrollTo({ top: 0 });
  }),
);
document
  .querySelectorAll(".ws-tabs button")
  .forEach((b) => b.addEventListener("click", () => showTab(b.dataset.ws)));

function statusChip(s) {
  const m = {
    Running: "c-stage",
    Live: "c-stage",
    Empty: "c-gap",
    Draft: "c-entry",
    Stopped: "c-muted",
    Existing: "c-stage",
    "In progress": "c-entry",
    "New idea": "c-entry",
    "Below benchmark": "c-gap",
    "On track": "c-stage",
    "Low volume": "c-muted",
    Proposed: "c-play",
    Excluded: "c-muted",
    "Open question": "c-entry",
    Signal: "c-risk",
    new: "c-play",
    exploring: "c-entry",
    planned: "c-stage",
    live: "c-stage",
    parked: "c-muted",
  };
  return `<span class="chip ${m[s] || "c-muted"}">${esc(s)}</span>`;
}
