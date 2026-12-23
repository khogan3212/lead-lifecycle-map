/* Pure functions: no DOM, no storage, no dataset. Shared by the scripts in app/ and the Node tests. */

/* ---- text ---- */
const fmt = (n) => (n == null ? "–" : n.toLocaleString("en-US"));
const pct = (x, d = 1) => (x == null ? "–" : (x * 100).toFixed(d) + "%");
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const xesc = (t) =>
  String(t == null ? "" : t)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;"); /* for documents: keeps apostrophes readable */
const unxesc = (t) =>
  String(t)
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");
const hum = (k) => k.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
const normL = (t) =>
  String(t || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
function clip(t, n) {
  t = String(t || "");
  return t.length > n ? t.slice(0, n - 1) + "…" : t;
}
/* at most two lines of about n characters */
function wrap2(t, n) {
  const w = String(t || "").split(/\s+/),
    L = [""];
  for (const x of w) {
    const c = (L[L.length - 1] + " " + x).trim();
    if (c.length > n && L[L.length - 1]) {
      if (L.length === 2) {
        L[1] = clip(L[1] + " " + x, n);
        break;
      }
      L.push(x);
    } else L[L.length - 1] = c;
  }
  return L;
}

/* Tag for HTML and SVG templates, so long ones can be laid out over several lines. A line break and its
   indentation count as one space inside a tag and as nothing between tags. Values are not escaped. */
function markup(strings, ...values) {
  let inTag = false;
  return strings
    .map((s, i) => {
      const text = s.replace(/\s*\n\s*|[<>]/g, (m) => {
        if (m === "<" || m === ">") {
          inTag = m === "<";
          return m;
        }
        return inTag ? " " : "";
      });
      return i < values.length ? text + values[i] : text;
    })
    .join("");
}

/* ---- connector geometry ---- */
/* where a line leaves box a and enters box b: sides when they sit side by side, top and bottom otherwise */
function anchor(a, b, o = {}) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  if (!o.v && Math.abs(dx) > Math.abs(dy) * 1.15) {
    const s = Math.sign(dx);
    return [
      { x: a.x + (s * a.w) / 2, y: a.y, dir: [s, 0] },
      { x: b.x - (s * b.w) / 2, y: b.y, dir: [-s, 0] },
    ];
  }
  const s = Math.sign(dy) || 1;
  return [
    { x: a.x + (o.fox || 0), y: a.y + (s * a.h) / 2, dir: [0, s] },
    { x: b.x + (o.tox || 0), y: b.y - (s * b.h) / 2, dir: [0, -s] },
  ];
}
/* right-angled route between two anchors */
function route(p, q, o = {}) {
  if (o.bend) {
    const sx = p.dir[0] || 1,
      Y = p.y + o.bend,
      e = 22;
    return [
      p,
      { x: p.x + sx * e, y: p.y },
      { x: p.x + sx * e, y: Y },
      { x: q.x - sx * e, y: Y },
      { x: q.x - sx * e, y: q.y },
      q,
    ];
  }
  if ((p.dir[1] === 0 && Math.abs(p.y - q.y) < 2) || (p.dir[0] === 0 && Math.abs(p.x - q.x) < 2))
    return [p, q];
  if (p.dir[0] !== 0) {
    const mx = (p.x + q.x) / 2;
    return [p, { x: mx, y: p.y }, { x: mx, y: q.y }, q];
  }
  const my = o.k ? p.y + p.dir[1] * o.k : (p.y + q.y) / 2;
  return [p, { x: p.x, y: my }, { x: q.x, y: my }, q];
}
/* SVG path with rounded corners */
function roundPath(pts, r) {
  let d = `M${pts[0].x},${pts[0].y}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1],
      b = pts[i],
      c = pts[i + 1],
      l1 = Math.hypot(b.x - a.x, b.y - a.y),
      l2 = Math.hypot(c.x - b.x, c.y - b.y);
    if (l1 < 0.5 || l2 < 0.5) {
      d += ` L${b.x},${b.y}`;
      continue;
    }
    const rr = Math.min(r, l1 / 2, l2 / 2);
    d += ` L${b.x + ((a.x - b.x) / l1) * rr},${b.y + ((a.y - b.y) / l1) * rr} Q${b.x},${b.y} ${b.x + ((c.x - b.x) / l2) * rr},${b.y + ((c.y - b.y) / l2) * rr}`;
  }
  const z = pts[pts.length - 1];
  return d + ` L${z.x},${z.y}`;
}
function labelAt(pts, o = {}) {
  const i = pts.length === 2 ? 0 : Math.floor((pts.length - 1) / 2),
    a = pts[i],
    b = pts[i + 1],
    u = o.lt ?? 0.5;
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
}
const side = (b, s) =>
  ({
    L: { x: b.x - b.w / 2, y: b.y },
    R: { x: b.x + b.w / 2, y: b.y },
    T: { x: b.x, y: b.y - b.h / 2 },
    B: { x: b.x, y: b.y + b.h / 2 },
  })[s];
/* turn a journey path spec into points: "L|R|T|B" = a side, [x,y] = a corner, a number = a vertical run at that x */
function resolvePath(from, to, spec) {
  const one = (s, i) =>
    typeof s === "string" ? side(i === 0 ? from : to, s) : Array.isArray(s) ? { x: s[0], y: s[1] } : null;
  return spec.flatMap((s, i) =>
    typeof s === "number"
      ? [
          { x: s, y: one(spec[i - 1], i - 1).y },
          { x: s, y: one(spec[i + 1], i + 1).y },
        ]
      : [one(s, i)],
  );
}
const inFlow = (flows, b) => flows.find((f) => b.y >= f.y && b.y < f.y + f.h);
/* box sizes: series boxes are wide and flat, everything else is a card */
const sizeBox = (b) => {
  const flat = b.k === "nurt" || b.slim;
  return { ...b, w: b.w || (flat ? 230 : 184), h: b.h || (flat ? 40 : 54) };
};

/* ---- email names: "NW KIT: Kitchen Guide - EM2 Day 5 - Track (Event)" ---- */
const EMAIL_PREFIX = /^NW(\s+[A-Z]+)?\s*:\s*/;
const FIRST_RX = /\b(?:EM|Email) ?0?1\b/i;
const STEP_RX = /\b(?:EM|Email)\s*0?\d+[A-Z]?\b/i;
function stepKey(n) {
  for (const x of [/\b(?:EM|Email) ?0?(\d+)\s*([A-Z])?\b/i, /\bDay (\d+)\b/i]) {
    const m = String(n || "").match(x);
    if (m) return [+m[1], (m[2] || "").toUpperCase()];
  }
  return null;
}
function emailParts(n) {
  const s0 = String(n || "").replace(EMAIL_PREFIX, ""),
    m = s0.match(STEP_RX);
  let base = m ? s0.slice(0, m.index) : s0;
  const tail = m ? s0.slice(m.index + m[0].length) : "";
  const evM = (tail + " " + base).match(/\(([^)]+)\)/),
    event = evM ? evM[1].trim() : "";
  base = base
    .replace(/\([^)]*\)/g, "")
    .replace(/[\s.\-–]+$/, "")
    .trim();
  const track = tail
    .replace(/\([^)]*\)/g, "")
    .replace(/\bDay\s*\d+/i, "")
    .replace(/^[\s.\-–:]+|[\s.\-–]+$/g, "")
    .trim();
  return { base: base || s0, event, track };
}

/* ---- copy and personalization ---- */
const TOKENS = {
  "Customer.io": ["{{customer.first_name}}", "{{customer.company_name}}"],
  HubSpot: ["{{ contact.firstname }}", "{{ contact.company }}"],
};
const tokenize = (t, sys) => {
  const k = TOKENS[sys] || TOKENS.HubSpot;
  return String(t || "")
    .replace(/\{\s*first[ _]?name\s*\}/gi, k[0])
    .replace(/\{\s*company[ _]?name\s*\}/gi, k[1]);
};
const paras = (t) =>
  String(t || "")
    .split(/\n\s*\n/)
    .map((x) => x.trim())
    .filter(Boolean);
const bodyHTML = (t, sys) =>
  paras(tokenize(t, sys))
    .map((p) => `<p>${xesc(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
/* long text split into sentences so a brief cell is easy to scan */
function bulletize(t) {
  t = String(t || "").trim();
  if (t.length < 140) return null;
  const parts = t
    .split(/(?<=[.;])\s+(?=[A-Z(])/)
    .map((x) => x.trim())
    .filter(Boolean);
  return parts.length > 1 ? parts : null;
}

/* ---- audience filters ---- */
const fMatch = (x) => (/^ex/i.test(x.match || "") ? "exclude" : "include");
const fFilled = (x) => typeof x !== "object" || !!(x && (x.property || x.value));
const fWhy = (x) => String(x.why || "").trim();
const filterLine = (x) =>
  typeof x === "object"
    ? `${fMatch(x) === "exclude" ? "Exclude" : "Include"}: ${[x.property, x.operator, x.value].filter(Boolean).join(" ")}${x.system ? ` [${x.system}]` : ""}${fWhy(x) ? ` (${fWhy(x)})` : ""}`
    : String(x);
const specOf = (q) => q.spec || q.recos || {};
/* an empty list is edited as plain lines, so a page typed in by hand is saved as a string */
const asObjects = (list, key) =>
  (Array.isArray(list) ? list : []).map((x) => (typeof x === "string" ? { [key]: x } : x));
const destinationsOf = (sp) => asObjects(sp.destinations, "name");
const pagesOf = (copy) => asObjects((copy || {}).destination_copy, "destination");
/* the tool a program is built in, read from its audience filters */
const sendSystem = (q) => {
  const f = (specOf(q).brief || {}).audience_filters,
    L = Array.isArray(f) ? f : [];
  return L.some((x) => /customer\.io/i.test(x.system || "")) &&
    !L.some((x) => /hubspot/i.test(x.system || ""))
    ? "Customer.io"
    : "HubSpot";
};

/* ---- project pipeline ---- */
const PHASES = [
  ["brief", "Brief", "Edit and approve the brief"],
  ["copy", "Copy", "Draft the emails and pages"],
  ["review", "Review", "Reviewers read the copy"],
  ["build", "Build", "Build, test and launch"],
  ["live", "Live", "Published"],
];
const PROG = [
  ["not started", "Not started"],
  ["in progress", "In progress"],
  ["waiting", "Waiting"],
  ["deferred", "Deferred"],
  ["done", "Done"],
];
const PHASE_STATUS = {
  brief: "not started",
  copy: "in progress",
  review: "in progress",
  build: "in progress",
  live: "done",
};
const normStat = (st) =>
  ({ queued: "not started", complete: "done" })[st] || (PROG.some((x) => x[0] === st) ? st : "not started");
const isDone = (q) => normStat(q.status) === "done";
const progLabel = (st) => PROG.find((x) => x[0] === normStat(st))[1];
const qPhase = (q) => q.phase || (isDone(q) ? "live" : "brief");
const phaseIdx = (p) => PHASES.findIndex((x) => x[0] === p);
const phaseLabel = (p) => (PHASES[phaseIdx(p)] || PHASES[0])[1];
/* build steps from the brief and copy */
function buildChecklist(q) {
  const sp = specOf(q),
    b = sp.brief || {},
    f = Array.isArray(b.audience_filters) ? b.audience_filters : [],
    sys = sendSystem(q),
    when = Array.isArray(b.launch) ? b.launch[0] : b.launch;
  const L = [
    `Build the audience in ${sys}: ${f.length ? `${f.length} filter${f.length === 1 ? "" : "s"} from the brief` : "from the Audience row"}`,
  ];
  destinationsOf(sp).forEach((d) => L.push(`Build ${d.type || "page"}: ${d.name || ""}`.trim()));
  ((q.copy || {}).emails || []).forEach((e) =>
    L.push(`Build email ${e.step ?? ""} in ${sys} (subjects, preview, body, link)`),
  );
  L.push(
    `Set up the ${sys === "HubSpot" ? "workflow" : "campaign"}: trigger, timing and exclusions`,
    "Add tracking to every link",
    "Send tests to reviewers and check them on a phone",
    "Get final sign-off",
    `Launch${when ? ` (${String(when).replace(/^Launch:\s*/, "")})` : ""}`,
  );
  return L.map((t) => ({ t, done: false }));
}

/* Rebuild the checklist after the brief or copy changes: steps that still apply keep their tick, new ones are
   added, and the rest are dropped */
function mergeChecklist(old, fresh) {
  const left = [...(old || [])];
  return fresh.map((step) => {
    const i = left.findIndex((x) => x.t === step.t);
    return i < 0 ? step : left.splice(i, 1)[0];
  });
}
const updatedChecklist = (q) => mergeChecklist(q.checklist, buildChecklist(q));
/* a change to the brief or copy during the build also changes what has to be built */
function withChecklist(q, patch) {
  const next = { ...q, ...patch },
    changesBuild = ["copy", "spec", "recos"].some((k) => k in patch);
  return qPhase(next) === "build" && changesBuild ? { ...patch, checklist: updatedChecklist(next) } : patch;
}

/* every field that changes when a project moves to another stage, saved together so they can't disagree */
function stagePatch(q, to, log, now = Date.now()) {
  const patch = { phase: to, status: PHASE_STATUS[to], completed: to === "live" ? now : null, log };
  if (to === "build") patch.checklist = updatedChecklist(q);
  return patch;
}

/* only new emails get a box of their own; an optimized program already has one */
const addsToMap = (q) => q.kind === "new" || q.kind === "idea";
const liveNote = (q) =>
  addsToMap(q) ? "It's on the map." : "The program it improves is already on the map, so no box was added.";

const COPY_TEXT = ["subject_a", "subject_b", "body_copy", "headline", "body"];
const hasCopy = (q) =>
  [...((q.copy || {}).emails || []), ...pagesOf(q.copy)].some((x) =>
    COPY_TEXT.some((k) => String(x[k] || "").trim()),
  );
/* What a move would leave undone. The board allows any move but asks first when this isn't empty.
   Moving a card one stage on counts as finishing the stage it was in, so that only checks for missing work */
function skippedSteps(q, to) {
  const from = qPhase(q),
    before = (a, b) => phaseIdx(a) < phaseIdx(b),
    out = [];
  if (!before(from, to)) return out;
  if (from === "brief" && before("copy", to)) out.push("The brief hasn't been approved");
  if (before("copy", to) && !hasCopy(q)) out.push("No copy has been written");
  if (before(from, to === "live" ? "build" : "review") && before("review", to))
    out.push("The copy hasn't been approved");
  if (to === "live" && from !== "build") out.push("The build steps haven't been started");
  if (to === "live" && from === "build") {
    const list = q.checklist && q.checklist.length ? q.checklist : buildChecklist(q),
      open = list.filter((x) => !x.done).length;
    if (open) out.push(`${open} build step${open === 1 ? " isn't" : "s aren't"} ticked`);
  }
  return out;
}

/* a new version of the copy needs its own review, and an undo made for the last version no longer applies */
const newCopyVersion = (q, copy) => ({
  copy,
  copyVersion: q.copy ? (q.copyVersion || 1) + 1 : 1,
  reviewClear: false,
  aiUndoCopy: null,
});

/* the fields saved when a brief is queued or kept as a draft */
const briefPayload = (o, title, data) => ({
  title,
  step: o.step,
  [o.kind === "optimize" ? "recos" : "spec"]: data,
  ...(o.play ? { play: o.play, box: o.box || null } : {}),
  ...(o.intake ? { intake: o.intake, notes: o.notes || "" } : {}),
});

/* ---- following an Asana task ---- */
const sectionPhase = (name) => (PHASES.find(([k, l]) => k === name || l.toLowerCase() === name) || [null])[0];
/* What to change here after reading a linked task. Asana wins when somebody changed it there since the last
   look, or when it is ahead; otherwise a stage moved here would be pulled back on the next sync.
   Returns {moveTo, status, seen}: a stage, a progress label, and what Asana said this time */
function followAsana(q, task, { board, progressField }) {
  const phase = qPhase(q),
    membership = (task.memberships || []).find(
      (m) => m.project && String(m.project.gid) === board && m.section,
    );
  /* on the linked board the column is the stage, and completed always means Live */
  if (membership || task.completed) {
    const column = membership ? String(membership.section.name).toLowerCase() : null,
      seen = column && q.asanaSection !== column ? { asanaSection: column } : {},
      changed = column && q.asanaSection !== undefined && q.asanaSection !== column,
      to = task.completed ? "live" : sectionPhase(column),
      follow = to && to !== phase && (task.completed || changed || phaseIdx(to) > phaseIdx(phase));
    return { moveTo: follow ? to : null, status: null, seen };
  }
  /* on other projects only the progress field is shared */
  const field = (task.custom_fields || []).find((f) => f.gid === progressField),
    progress = String((field && field.display_value) || "").toLowerCase();
  if (!PROG.some(([k]) => k === progress)) return { moveTo: null, status: null, seen: {} };
  const seen = q.asanaProgress !== progress ? { asanaProgress: progress } : {},
    changed = q.asanaProgress !== undefined && q.asanaProgress !== progress;
  if (progress === normStat(q.status)) return { moveTo: null, status: null, seen };
  /* "done" already seen means the project was reopened here afterwards */
  if (progress === "done") return { moveTo: q.asanaProgress === "done" ? null : "live", status: null, seen };
  if (phase === "live") return { moveTo: changed ? "build" : null, status: null, seen };
  return { moveTo: null, status: progress, seen };
}

/* ---- two tabs or two people editing the same thing ---- */
const isObject = (x) => !!x && typeof x === "object" && !Array.isArray(x);
/* equal contents, whatever order the keys are in */
function same(a, b) {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (!isObject(a) || !isObject(b)) return false;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => same(a[k], b[k]));
}
/* emails are matched by step number, so adding or removing one doesn't shift the rest */
function byStep(lists) {
  const steps = lists.map((l) => l.map((x) => isObject(x) && x.step)),
    usable = steps.every((s) => s.every((n) => n || n === 0) && new Set(s.map(String)).size === s.length);
  return usable ? lists.map((l) => new Map(l.map((x) => [String(x.step), x]))) : null;
}
/* Combine my edits with what somebody else saved since I started from base. Changes to different fields are both
   kept. Where both changed the same field, value holds mine and conflicts says where: [{path, mine, theirs}] */
function mergeEdits(base, mine, theirs, path = []) {
  if (same(base, theirs) || same(mine, theirs)) return { value: mine, conflicts: [] };
  if (same(base, mine)) return { value: theirs, conflicts: [] };
  const all = [base, mine, theirs],
    conflicts = [];
  const part = (key, ...versions) => {
    const r = mergeEdits(...versions, [...path, key]);
    conflicts.push(...r.conflicts);
    return r.value;
  };
  if (all.every(isObject)) {
    const value = {};
    for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
      const v = part(k, base[k], mine[k], theirs[k]);
      if (v !== undefined) value[k] = v;
    }
    return { value, conflicts };
  }
  if (all.every(Array.isArray)) {
    const maps = byStep(all);
    if (maps) {
      const steps = new Set([...maps[1].keys(), ...maps[2].keys()]),
        value = [...steps].map((k) => part(k, ...maps.map((m) => m.get(k)))).filter((x) => x !== undefined);
      return { value, conflicts };
    }
    if (all.every((x) => x.length === mine.length && x.every(isObject)))
      return { value: mine.map((x, i) => part(i + 1, base[i], x, theirs[i])), conflicts };
  }
  return { value: mine, conflicts: [{ path, mine, theirs }] };
}
/* tick or untick one build step. The list may have changed since it was drawn, so the name decides */
function setStep(list, i, name, done) {
  const at = list[i] && list[i].t === name ? i : list.findIndex((x) => x.t === name);
  return list.map((x, k) => (k === at ? { ...x, done } : x));
}

/* ---- writing copy by hand ---- */
const EMPTY_EMAIL = {
  step: 1,
  send_timing: "",
  subject_a: "",
  subject_b: "",
  preview_text: "",
  body_copy: "",
  cta_text: "",
  cta_link: "",
  scored_action: "",
};
const emptyCopy = (q) => ({
  emails: [EMPTY_EMAIL],
  destination_copy: destinationsOf(specOf(q)).map((d) => ({
    destination: d.name || "",
    headline: "",
    subhead: "",
    body: "",
    cta: "",
  })),
  notes_for_reviewers: [],
});
const addEmail = (copy) => {
  const emails = copy.emails || [],
    last = Math.max(0, ...emails.map((e) => +e.step || 0));
  return { ...copy, emails: [...emails, { ...EMPTY_EMAIL, step: last + 1 }] };
};
const removeEmail = (copy, i) => ({ ...copy, emails: copy.emails.filter((_, k) => k !== i) });

/* true when filling in a suggested title would wipe one the person typed */
const replacesTyped = (typed, filled, next) => !!typed.trim() && typed !== filled && typed !== next;

/* ---- closing a pop-up ---- */
/* Tracks who has the pop-up open. isDirty() says closing would lose typed changes, onClose() stops work in
   progress, refresh() redraws after a change made elsewhere. confirmDiscard() asks the person, hide() takes the pop-up off the screen */
function popupGuard({ confirmDiscard, hide }) {
  let current = {};
  const leave = () => {
    const { onClose } = current;
    current = {};
    if (onClose) onClose();
  };
  const close = () => {
    leave();
    hide();
  };
  return {
    open(handlers = {}) {
      leave();
      current = handlers;
    },
    close,
    isDirty: () => !!(current.isDirty && current.isDirty()),
    /* the stored data changed: redraw what is open */
    refresh() {
      if (current.refresh) current.refresh();
    },
    /* true if it closed */
    async requestClose() {
      const asked = current;
      if (asked.isDirty && asked.isDirty() && !(await confirmDiscard())) return false;
      if (current !== asked) return false;
      close();
      return true;
    },
  };
}

/* ---- connector responses ---- */
function findGid(x) {
  const m = JSON.stringify(x || "").match(/"gid"\s*:\s*"(\d{6,})"|\b(\d{13,19})\b/);
  return m ? m[1] || m[2] : null;
}
/* unwrap a tool result: {payload}, {content:[{type:"text"}]} or a JSON string */
function toolData(r) {
  let d = r && (r.payload !== undefined ? r.payload : r);
  if (d && Array.isArray(d.content)) {
    const t = d.content.find((x) => x.type === "text");
    if (t) d = t.text;
  }
  if (typeof d === "string") {
    try {
      d = JSON.parse(d);
    } catch (e) {
      return null;
    }
  }
  return d && d.data ? d.data : d;
}
const docId = (u) => (String(u || "").match(/\/d\/([A-Za-z0-9_-]{10,})/) || [])[1] || null;
/* only web links are ever put in an href */
const safeUrl = (u) => (/^https:\/\//i.test(String(u || "")) ? String(u) : "");

if (typeof module !== "undefined")
  module.exports = {
    markup,
    fmt,
    pct,
    esc,
    xesc,
    unxesc,
    hum,
    normL,
    clip,
    wrap2,
    anchor,
    route,
    roundPath,
    labelAt,
    side,
    resolvePath,
    inFlow,
    sizeBox,
    FIRST_RX,
    stepKey,
    emailParts,
    tokenize,
    paras,
    bodyHTML,
    bulletize,
    fMatch,
    fFilled,
    specOf,
    filterLine,
    sendSystem,
    PHASES,
    PROG,
    PHASE_STATUS,
    normStat,
    isDone,
    progLabel,
    qPhase,
    phaseIdx,
    phaseLabel,
    buildChecklist,
    asObjects,
    destinationsOf,
    pagesOf,
    mergeChecklist,
    withChecklist,
    stagePatch,
    addsToMap,
    liveNote,
    hasCopy,
    skippedSteps,
    newCopyVersion,
    briefPayload,
    followAsana,
    popupGuard,
    same,
    mergeEdits,
    setStep,
    emptyCopy,
    addEmail,
    removeEmail,
    replacesTyped,
    findGid,
    toolData,
    docId,
    safeUrl,
  };
