"use strict";

/* ---------------- EMAIL WORKSPACE ---------------- */
const STEP_BOXES = BOXES.filter((b) => b.k === "stage" || b.k === "out");
const isStep = (id) => !!jb[id] && (jb[id].k === "stage" || jb[id].k === "out");
/* the journey step a box branches off */
function parentStep(id) {
  const e = JE.find((e) => e.t === id && isStep(e.f));
  return e && !isStep(id) ? e.f : isStep(id) ? id : APP.home;
}
const boxLabel = (id) => (jb[id] && jb[id].label) || (nodeById[id] && nodeById[id].label) || id;
/* true while a contact on the rep-sold flow still earns points, so links in emails should earn some */
const earnsPoints = (id) => {
  const b = jb[id],
    f = b && inFlow(FLOWS, b);
  return !!b && !b.sold && !!f && f.id === APP.scoredFlow;
};
let PERF = null,
  AUD = null,
  QUEUE = [];
const NEEDS = {
  claude: "This needs Claude. Open the page as a Claude artifact and allow Claude access.",
  asana: "This needs the Asana connector. Open the page as a Claude artifact with Asana connected.",
  drive: "This needs the Google Drive connector. Open the page as a Claude artifact with Drive connected.",
};
$("#qStep").innerHTML = STEP_BOXES.map((b) => `<option value="${b.id}">${esc(b.label)}</option>`).join("");
$("#qBu").innerHTML = Object.entries(LINES)
  .filter(([k]) => k !== "all")
  .map(
    ([, v], i) =>
      `<label><input type="checkbox" value="${esc(v.label)}" ${i ? "" : "checked"}> ${esc(v.label)}</label>`,
  )
  .join("");
["fBu", "oBu"].forEach((id) =>
  $("#" + id).insertAdjacentHTML(
    "beforeend",
    Object.entries(LINES)
      .map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`)
      .join(""),
  ),
);
$("#lineKey").innerHTML = Object.values(LINES)
  .map(
    (v) =>
      markup`
        <div class="row">
          <svg width="18" height="18">
            <rect x="2" y="2" width="14" height="14" rx="3"
              fill="color-mix(in srgb,${v.css} 25%,var(--surface))" stroke="${v.css}" stroke-width="2"/>
          </svg>
          ${esc(v.label)}
        </div>
      `,
  )
  .join("");
/* refill a stage filter without losing the current choice */
function stageOptions(sel, ids) {
  const el = $(sel),
    was = el.value;
  el.innerHTML =
    `<option value="">All stages</option>` +
    [...new Set(ids)].map((id) => `<option value="${id}">${esc(boxLabel(id))}</option>`).join("");
  if ([...el.options].some((o) => o.value === was)) el.value = was;
}

/* ---- numbers on the map ---- */
function computeFlags() {
  FLAGS = new Set();
  (PERF?.programs || []).forEach((p) => {
    if (p.issues.some((i) => i !== "low volume")) FLAGS.add(p.box);
  });
}
const ISSUE_TXT = {
  open: "open rate below benchmark",
  click: "click rate below benchmark",
  unsub: "unsubscribes above benchmark",
  bounce: "bounces above benchmark",
  "low volume": "too few sends to judge",
};

let WIN = "180d";
const WLAB = { "7d": "7 days", "30d": "30 days", "90d": "3 months", "180d": "6 months" };
const TW = (p, w) => (p.windows && p.windows[w] && p.windows[w].totals) || p.totals;
const IW = (p, w) => (p.windows && p.windows[w] && p.windows[w].issues) || p.issues;
const EW = (e, w) => (e.w && e.w[w]) || e;
function winPicker() {
  return markup`
    <span class="winpick" role="group" aria-label="Time frame">
      ${Object.entries(WLAB)
        .map(([k, l]) => `<button data-win="${k}" aria-pressed="${WIN === k}">${l}</button>`)
        .join("")}
    </span>
  `;
}
const briefFor = (key) =>
  QUEUE.filter((q) => q.kind === "optimize" && q.program === key && q.recos && !isDone(q)).sort(
    (a, b) => (b.created || 0) - (a.created || 0),
  )[0];
const briefWhen = (q) =>
  `${q.status === "saved" ? "saved for later" : "in the queue"}${q.created ? " · " + shortDate(q.created) : ""}`;
function viewBrief(id) {
  const q = QUEUE.find((x) => x.id === id);
  if (!q) return;
  if (q.status === "saved") openSaved(id);
  else openProject(id);
}
function briefBtns(p) {
  const b = briefFor(p.key);
  return markup`
    <div class="pbtns" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
      ${
        b
          ? markup`
            <button class="btn small primary" data-viewbrief="${b.id}">View brief</button>
            <button class="btn small" data-optimize="${p.key}">Build new</button>
            <span class="note2">Brief ${esc(briefWhen(b))}</span>
          `
          : `<button class="btn small primary" data-optimize="${p.key}">Build optimization brief</button>`
      }
    </div>
  `;
}

/* box counts come from the audience snapshot: CRM status for the lead funnel, segments for customers */
function applyAudience() {
  if (!AUD) return;
  const st = AUD.crm_status || {},
    seg = AUD.segments || {};
  Object.entries(STATUS_COUNT).forEach(([id, k]) => {
    if (typeof st[k] === "number") nodeById[id].count = st[k];
  });
  if (typeof st["Closed out: person"] === "number")
    nodeById.closedout.count = st["Closed out: person"] + (st["Closed out: company"] || 0);
  Object.entries(BOX_SEGMENT).forEach(([id, k]) => {
    const b = jb[id];
    if (b && typeof seg[k] === "number") {
      b.count = seg[k];
      b.countSrc = "Segment: " + k;
    }
  });
  Object.entries(AUD.box_counts || {}).forEach(([id, v]) => {
    const b = jb[id];
    if (b && v && typeof v.count === "number") {
      b.count = v.count;
      b.countSrc = v.src || "";
      b.countUnit = v.unit || "";
    }
  });
  if (AUD.asOf) {
    const d = new Date(AUD.asOf + "T12:00:00Z");
    if (!isNaN(d)) SNAP = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }
  $("#snapNote").textContent = $("#snapNote2").textContent = `Counts are from ${SNAP}.`;
  redraw();
  renderExplorer();
}
/* contacts enrolled = people who got a series' first email in the time frame. Not shown for grouped sends or single emails */
function enrolledFor(p, w) {
  if (p.group || p.single) return null;
  const f = p.emails.filter((e) => FIRST_RX.test(e.name));
  return f.length ? f.reduce((a, e) => a + EW(e, w).del, 0) : null;
}

function perfTiles(p, w, { pick, list, buttons } = {}) {
  const B = PERF.benchmarks,
    t = TW(p, w),
    iss = IW(p, w);
  const low = iss.length && iss.every((i) => i === "low volume"),
    flagged = iss.some((i) => i !== "low volume");
  const tile = (k, bm, bad, v) =>
    markup`
      <div class="pstat ${bad && !low ? "badv" : ""}">
        <span class="k">${k}</span><span class="v">${v}</span><span class="b">${bm}</span>
      </div>
    `;
  return markup`
    <div class="pprog"
      style="border-left:5px solid ${flagged ? "var(--gap)" : low ? "var(--muted)" : "var(--stage)"}">
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        <b style="font-size:15px">${esc(p.name)}</b>
        <span class="chip" style="color:var(--muted)">${esc(p.src || "HubSpot")}</span>
        ${iss.length ? statusChip(low ? "Low volume" : "Below benchmark") : statusChip("On track")}
        ${pick ? `<span style="margin-left:auto">${winPicker()}</span>` : ""}
      </div>
      ${
        pick
          ? markup`
            <span class="note2" style="margin-top:-4px">
              ${esc((PERF.windowRanges && PERF.windowRanges[w]) || PERF.window)}
            </span>
          `
          : ""
      }
      <div class="pstats">
        ${(() => {
          const n = enrolledFor(p, w);
          return n == null ? "" : tile("Contacts enrolled", "got email 1 in this time frame", false, fmt(n));
        })()}
        ${tile(
          p.src === "Customer.io" ? "Sent" : "Delivered",
          (() => {
            const n = p.emails.filter((e) => EW(e, w).del > 0).length;
            return `${n} email${n === 1 ? "" : "s"} sent`;
          })(),
          false,
          fmt(t.delivered),
        )}
        ${tile("Open rate", `benchmark ${pct(B.open, 0)}`, t.open < B.open * FLAG.open, pct(t.open))}
        ${tile("Click rate", `benchmark ${pct(B.click, 0)}`, t.click < B.click * FLAG.click, pct(t.click, 2))}
        ${tile("Click-to-open", `benchmark ${pct(B.ctor, 0)}`, t.ctor < B.ctor * FLAG.ctor, pct(t.ctor))}
        ${tile("Unsubscribe", `benchmark ≤${pct(B.unsub)}`, t.unsub > B.unsub * FLAG.unsub, pct(t.unsub, 2))}
        ${tile("Bounce", `benchmark ≤${pct(B.bounce, 0)}`, t.bounce > B.bounce * FLAG.bounce, pct(t.bounce))}
      </div>
      ${
        iss.length
          ? `<p class="note2" style="margin:0">${iss.map((i) => ISSUE_TXT[i] || i).join(" · ")}</p>`
          : ""
      }
      ${list ? emailList(p, w) : ""}${buttons ? briefBtns(p) : ""}
    </div>
  `;
}

function emailList(p, w) {
  /* one group per series; event versions are folded into one row per email and track */
  const nrm = (t) =>
    String(t || "")
      .toLowerCase()
      .replace(/[-–\s]+/g, " ")
      .trim();
  const R = p.emails
    .map((e) => {
      const m = EW(e, w),
        pt = emailParts(e.name);
      return { e, m, k: stepKey(e.name), base: pt.base, nb: nrm(pt.base), event: pt.event, track: pt.track };
    })
    .filter((r) => r.m.del > 0);
  if (!R.length) return `<p class="note2" style="margin:0">No emails sent in this time frame.</p>`;
  const nbs = [...new Set(R.map((r) => r.nb))];
  R.forEach((r) => {
    const pre = nbs.find((o) => o !== r.nb && r.nb.endsWith(" " + o));
    if (pre) {
      r.event = [
        r.base
          .slice(0, r.base.length - pre.length)
          .replace(/[\s\-–]+$/, "")
          .trim(),
        r.event,
      ]
        .filter(Boolean)
        .join(" · ");
      r.nb = pre;
      r.base =
        R.find((x) => x.nb === pre && !nbs.some((o) => o !== pre && x.nb.endsWith(" " + o)))?.base || r.base;
    }
    const par = nbs.find((o) => o !== r.nb && r.nb.startsWith(o + " "));
    if (par) {
      const extra =
        r.base
          .split(/\s+[-–]\s+/)
          .slice(1)
          .join(" - ") || r.base.slice(par.length).replace(/^[\s\-–]+/, "");
      r.track = [extra, r.track].filter(Boolean).join(" · ");
      r.nb = par;
      r.base = R.find((x) => x.nb === par)?.base || r.base;
    }
  });
  const groups = {};
  R.forEach((r) => {
    groups[r.nb] = groups[r.nb] || { name: r.base, rows: {} };
    const key = `${r.k ? r.k.join("") : r.e.name}|${nrm(r.track)}|${nrm(r.e.subject)}`;
    const g = groups[r.nb].rows;
    g[key] = g[key] || { k: r.k, e: r.e, track: r.track, m: { del: 0, op: 0, cl: 0, un: 0 }, v: [] };
    ["del", "op", "cl", "un"].forEach((f) => (g[key].m[f] += r.m[f] || 0));
    g[key].v.push({ ev: r.event || "Standard", del: r.m.del });
  });
  const G = Object.values(groups)
    .map((g) => {
      const rs = Object.values(g.rows).sort((a, b) =>
        a.k && b.k
          ? a.k[0] - b.k[0] || a.k[1].localeCompare(b.k[1]) || String(a.track).localeCompare(String(b.track))
          : a.k
            ? -1
            : b.k
              ? 1
              : b.m.del - a.m.del,
      );
      return { c: g.name, rs, del: rs.reduce((t, r) => t + r.m.del, 0) };
    })
    .sort((a, b) => b.del - a.del);
  const multi = G.length > 1,
    enr = enrolledFor(p, w),
    n = R.length;
  const row = (r) => {
    const k = r.k,
      day = String(r.e.name).match(/\bDay\s*(\d+)/i);
    const lbl = k
      ? `Email ${k[0]}${k[1] || ""}${day ? ` · Day ${day[1]}` : ""}${r.track ? ` · ${r.track}` : ""}`
      : multi
        ? "Single send"
        : [r.base, r.event].filter(Boolean).join(" · ");
    const vers =
      r.v.length > 1
        ? markup`
          <div class="note2">
            Versions: ${r.v
              .sort((a, b) => b.del - a.del)
              .map((x) => `${esc(x.ev)} ${fmt(x.del)}`)
              .join(" · ")}
          </div>
        `
        : r.v[0] && r.v[0].ev !== "Standard"
          ? `<div class="note2">Version: ${esc(r.v[0].ev)}</div>`
          : "";
    return markup`
      <tr>
        <td style="text-align:left;white-space:normal">
          <b>${esc(lbl)}</b>${r.e.subject ? `<div class="note2">${esc(r.e.subject)}</div>` : ""}${vers}
        </td>
        <td>${fmt(r.m.del)}</td>
        <td>${pct(r.m.op / r.m.del)}</td>
        <td>${pct(r.m.cl / r.m.del, 2)}</td>
        <td>${pct(r.m.un / r.m.del, 2)}</td>
      </tr>
    `;
  };
  const body = G.map(
    (g) =>
      (multi
        ? markup`
          <tr class="egrp">
            <td colspan="5"><b>${esc(g.c)}</b><span class="note2"> · ${fmt(g.del)} delivered</span></td>
          </tr>
        `
        : "") + g.rs.map(row).join(""),
  ).join("");
  return markup`
    <details>
      <summary class="note2" style="cursor:pointer">
        ${n} email${n === 1 ? "" : "s"} sent in this time frame${multi ? ` across ${G.length} campaigns` : ""}
        ${enr != null ? ` · ${fmt(enr)} contacts enrolled` : ""}
      </summary>
      <div style="overflow-x:auto;margin-top:6px">
        <table class="mt et" style="font-size:12.5px">
          <thead>
            <tr>
              <th style="text-align:left">Email</th>
              <th>Delivered</th>
              <th>Open</th>
              <th>Click</th>
              <th>Unsub</th>
            </tr>
          </thead>
          <tbody>${body}</tbody>
        </table>
        ${!multi && G[0] ? `<p class="note2" style="margin:4px 0 0">${esc(G[0].c)}</p>` : ""}
      </div>
    </details>
  `;
}

function perfBlock(boxId) {
  if (!PERF) return "";
  const list = PERF.programs.filter((p) => p.box === boxId);
  if (!list.length) return "";
  const flagged = list.some((p) => p.issues.some((i) => i !== "low volume"));
  return markup`
    <div style="display:grid;gap:10px">
      <div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline;flex-wrap:wrap">
        <b>Performance</b>
        <span class="note2">refreshed ${esc(PERF.asOf)} · flags and recommendations use 3 months</span>
      </div>
      ${list.map((p) => perfTiles(p, WIN, { pick: true, list: true, buttons: true })).join("")}
    </div>
  `;
}

/* ---- optimize an existing program ---- */
const optBrief = (p, recos, { startEditing, unsaved } = {}) =>
  openSpecModal({
    kind: "optimize",
    title: "Optimize: " + p.name,
    step: parentStep(p.box),
    program: p.key,
    eyebrow: `${p.group ? "Playbook for future sends" : "Optimization brief"} · ${boxLabel(p.box)} · based on the last 3 months`,
    data: recos,
    startEditing,
    unsaved,
  });
/* the empty version, with the last 3 months filled in */
function blankRecos(p) {
  const t = TW(p, "90d"),
    f = IW(p, "90d");
  const { program_name, email_type, ...s } = blankSpec("", "", {
    problem:
      `Data: ${fmt(t.delivered)} delivered, ${pct(t.open)} open, ${pct(t.click, 2)} click` +
      (f.length ? ` (${f.map((i) => ISSUE_TXT[i]).join(", ")})` : ""),
    audience: "Who: " + p.audience,
  });
  return s;
}
function openRecoModal(key) {
  const p = PERF && PERF.programs.find((x) => x.key === key);
  if (!p) return;
  if (!claudeAi) {
    optBrief(p, blankRecos(p), { startEditing: true });
    toast(NO_CLAUDE_BRIEF);
    return;
  }
  let ctl = null;
  const m = ensureModal({ onClose: () => ctl && ctl.abort() });
  m.innerHTML = markup`
    <div class="mbox">
      <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start">
        <div>
          <div class="eyebrow">Optimization brief · ${esc(boxLabel(p.box))}</div>
          <h2 style="margin-top:2px">${esc(p.name)}</h2>
        </div>
        <button class="btn" id="rmClose">Close</button>
      </div>
      <p class="note2" style="margin:0">The brief uses the last 3 months.</p>${perfTiles(p, "90d")}
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn primary" id="rmGo">Build optimization brief</button>
        <button class="btn" id="rmStop" hidden>Stop</button>
      </div>
      <p class="note2" id="rmMsg" style="margin:0">
        Claude reads every email's numbers and fills in the brief. Takes about a minute.
      </p>
    </div>
  `;
  $("#rmClose").onclick = requestClose;
  $("#rmStop").onclick = () => ctl && ctl.abort();
  const go = async () => {
    const msg = $("#rmMsg");
    ctl = new AbortController();
    $("#rmStop").hidden = false;
    $("#rmGo").disabled = true;
    msg.textContent = "Thinking… (about a minute)";
    try {
      const recos = await claudeAi.json(recoPrompt(p), { signal: ctl.signal, onText: writing(msg) });
      if (msg.isConnected) optBrief(p, recos, { unsaved: true });
      return;
    } catch (e) {
      msg.textContent = aiError(e, "Couldn't build the brief. Try again.");
    }
    if (msg.isConnected) {
      $("#rmStop").hidden = true;
      $("#rmGo").disabled = false;
    }
  };
  $("#rmGo").onclick = go;
  $("#rmClose").focus();
  go();
}

/* ---- plays tab: add new ---- */
let NEW_ITEMS = [],
  newSel = null;
function buildNewItems() {
  const own = NEW_ITEMS.filter((x) => x.custom),
    was = newSel != null ? NEW_ITEMS[newSel] : null;
  NEW_ITEMS = [];
  Object.keys(PLAYS).forEach((box) =>
    popList(box).forEach((x) => {
      if (playStatus(x) === "New idea")
        NEW_ITEMS.push({
          label: x.l,
          sub: x.s,
          gen: !!x.gen,
          box,
          step: parentStep(box),
          em: (jb[box] && jb[box].em) || "nurture",
        });
    }),
  );
  BOXES.filter(
    (b) =>
      b.k === "idea" &&
      b.em &&
      !PLAYS[b.id] &&
      !/draft/i.test(b.sub) &&
      !HIDE.has(b.id) &&
      !playDone(b.label),
  ).forEach((b) =>
    NEW_ITEMS.push({ label: b.label, sub: b.sub, box: b.id, step: parentStep(b.id), em: b.em }),
  );
  NEW_ITEMS.push(...own.filter((o) => !NEW_ITEMS.some((x) => x.box === o.box && x.label === o.label)));
  /* the list is rebuilt after every save, so find the selected play again by name */
  const at = was ? NEW_ITEMS.findIndex((x) => x.box === was.box && x.label === was.label) : -1;
  newSel = at < 0 ? null : at;
}
const buFromText = (t) => (Object.entries(LINES).find(([, v]) => v.match && v.match.test(t)) || [null])[0];
const itemBu = (it) => {
  const a = jb[it.box] && jb[it.box].bu;
  if (a && a !== "all") return a;
  const b = jb[it.step] && jb[it.step].bu;
  if (b && b !== "all") return b;
  return buFromText(it.label + " " + it.sub + " " + boxLabel(it.box)) || "all";
};
function renderNewList() {
  stageOptions(
    "#fStep",
    NEW_ITEMS.map((x) => x.step),
  );
  const q = ($("#newSearch").value || "").toLowerCase(),
    fs = $("#fStep").value,
    ft = $("#fType").value,
    fb = $("#fBu").value;
  const groups = {};
  NEW_ITEMS.forEach((it, i) => {
    if (q && !(it.label + " " + it.sub + " " + boxLabel(it.box)).toLowerCase().includes(q)) return;
    if (fs && it.step !== fs) return;
    if (ft && it.em !== ft) return;
    if (fb && itemBu(it) !== fb) return;
    (groups[boxLabel(it.box)] = groups[boxLabel(it.box)] || []).push([it, i]);
  });
  $("#newList").innerHTML =
    savedGroup("new") +
      Object.entries(groups)
        .map(
          ([g, arr]) =>
            `<div class="grp">${esc(g)}</div>` +
            arr
              .map(([it, i]) => {
                const iq = ACTIVE().find(
                  (q) => normL(q.play) === normL(it.label) || normL(q.title) === normL(it.label),
                );
                return markup`
                  <button data-newi="${i}" aria-current="${newSel === i}">
                    ${esc(it.label)}
                    <small>
                      ${
                        iq
                          ? `<b style="color:var(--teal-text)">In queue · ${esc(progLabel(iq.status))}</b> · `
                          : ""
                      }
                      ${esc(it.sub)}
                    </small>
                  </button>
                `;
              })
              .join(""),
        )
        .join("") || `<p class="note2">No matches.</p>`;
}
$("#newSearch").addEventListener("input", renderNewList);
["fStep", "fType", "fBu"].forEach((id) => $("#" + id).addEventListener("change", renderNewList));
$("#newList").addEventListener("click", (e) => {
  const sv = e.target.closest("[data-saved]");
  if (sv) {
    openSaved(sv.dataset.saved);
    return;
  }
  const b = e.target.closest("[data-newi]");
  if (!b) return;
  newSel = +b.dataset.newi;
  renderNewList();
  showNewSpec(NEW_ITEMS[newSel]);
});
$("#newOwn").onclick = () => openIntake(null);

/* what we already know about a play, from the map and the performance data */
function playOverview(it) {
  const box = jb[it.box] || {},
    st = jb[it.step] || {},
    n = st.node && nodeById[st.node],
    flow = inFlow(FLOWS, jb[it.box] || st) || FLOWS[0],
    scored = earnsPoints(it.box);
  const typeName =
    { nurture: "Series (scheduled)", behavioral: "Triggered (sent by an action)", promo: "Scheduled send" }[
      it.em
    ] || it.em;
  const ctx = box.idea || box.info || (n && n.def) || "",
    who = (n && n.def) || st.info || st.sub || "",
    cnt = n && typeof n.count === "number" ? fmt(n.count) + " contacts at this step" : "";
  const progs = PERF ? PERF.programs.filter((p) => p.box === it.box || parentStep(p.box) === it.step) : [];
  const progRows = progs
    .map((p) => {
      const t = TW(p, "180d");
      return markup`
        <li>
          <b>${esc(p.name)}</b> · ${
            t.delivered
              ? `${fmt(t.delivered)} sent · ${pct(t.open)} open · ${pct(t.click, 2)} click (6 months)`
              : "no sends in 6 months"
          }
        </li>
      `;
    })
    .join("");
  const card = (l, v) => (v ? `<div class="ov-card"><span class="lbl">${esc(l)}</span>${v}</div>` : "");
  return (
    markup`
      <div class="ov-grid">
        ${card("Email type", esc(typeName))}${card("Product line", esc(LINES[itemBu(it)].label))}
        ${card("Flow", esc(flow.name) + (scored ? " · still earning points" : ""))}
      </div>
    ` +
    card("Where this fits", esc(ctx)) +
    card(
      "Who it would reach",
      [who !== ctx ? esc(who) : "", cnt ? `<span class="muted">${cnt}</span>` : ""]
        .filter(Boolean)
        .join(" · "),
    ) +
    (scored ? card("Links should earn points", esc(POINT_ACTIONS)) : "") +
    (progRows
      ? card("Already running here", `<ul style="margin:2px 0 0;padding-left:18px">${progRows}</ul>`)
      : "") +
    card(
      "Other plays in " + boxLabel(it.box),
      popList(it.box)
        .filter((x) => x.l !== it.label)
        .slice(0, 6)
        .map((x) => esc(x.l))
        .join(" · "),
    )
  );
}

/* play-specific quick take, written by Claude on click and cached per play */
const QUICK = {};
let quickCtl = null;
async function quickTake(it) {
  const el = $("#ovQuick");
  if (!el) return;
  const key = it.box + "|" + it.label;
  const draw = (q) => {
    if (!$("#ovQuick") || $("#ovQuick").dataset.key !== key) return;
    $("#ovQuick").innerHTML = markup`
      <div class="ov-card" style="border-color:var(--teal-text)">
        <span class="lbl">At a glance · this play</span>
        <div style="font-weight:600;margin:2px 0 4px">${esc(q.summary || "")}</div>
        <div class="ov-grid" style="margin-top:2px">
          ${[
            ["Trigger", q.trigger],
            ["Audience", q.audience],
            ["Emails and timing", q.emails_and_timing],
            ["Main CTA", (q.primary_cta || "") + (q.points ? ` · ${q.points}` : "")],
            ["Measure it by", q.success_metric],
          ]
            .filter((x) => x[1])
            .map(([l, v]) => `<div><span class="lbl">${l}</span><div>${esc(v)}</div></div>`)
            .join("")}
        </div>
      </div>
    `;
  };
  el.dataset.key = key;
  if (QUICK[key]) {
    draw(QUICK[key]);
    return;
  }
  if (!claudeAi) {
    el.innerHTML = "";
    return;
  }
  el.innerHTML = markup`
    <div class="ov-card">
      <span class="lbl">At a glance · this play</span>
      <span class="muted">Claude is sketching this play…</span>
    </div>
  `;
  if (quickCtl) quickCtl.abort();
  quickCtl = new AbortController();
  const st = jb[it.step] || {},
    n = st.node && nodeById[st.node];
  const prompt = `Sketch one email play in a few words per field. Be specific to this play.
PLAY: ${it.label} (${it.sub})
KIND: ${it.em}
PLACE: "${boxLabel(it.box)}", after "${boxLabel(it.step)}" (${(n && n.def) || st.info || st.sub || ""})
${earnsPoints(it.box) ? "The main link must earn points: " + POINT_ACTIONS : "The main link leads to a product or order step, not points."}
Return ONLY JSON: {"summary":"one sentence","trigger":"","audience":"","emails_and_timing":"","primary_cta":"","points":"points earned, or empty","success_metric":"one number to aim for"}`;
  try {
    const q = await claudeAi.json(prompt, { signal: quickCtl.signal, modelTier: "quick" });
    QUICK[key] = q;
    draw(q);
  } catch (e) {
    if (e.code === "cancelled" || e.name === "AbortError") return;
    if ($("#ovQuick") && $("#ovQuick").dataset.key === key)
      $("#ovQuick").innerHTML =
        e.code === "not_granted"
          ? ""
          : markup`
            <div class="ov-card">
              <span class="lbl">At a glance · this play</span>
              <span class="muted">Couldn't sketch this play right now. Build the full spec for details.</span>
            </div>
          `;
  }
}

function showNewSpec(it) {
  const st = jb[it.step],
    n = st && st.node && nodeById[st.node];
  $("#newSpec").innerHTML = markup`
    <div>
      <div class="eyebrow">${esc(boxLabel(it.box))} · branches off ${esc(boxLabel(it.step))}</div>
      <h3>${esc(it.label)}</h3>
      <p class="muted" style="margin:4px 0 0">${esc(it.sub)}</p>
    </div>
    <div id="ovQuick"></div>${playOverview(it)}
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button class="btn primary" id="specGo">${claudeAi ? "Build full spec" : "Start the brief"}</button>
      <button class="btn" id="specStop" hidden>Stop</button>
      <button class="btn" id="specQueue" hidden>Open spec</button>
    </div>
    <p class="note2" id="specMsg" style="margin:0">
      ${
        claudeAi
          ? "Claude fills in the whole brief, including the audience filters. Takes about a minute."
          : "Opens the brief template. With Claude connected, this button fills it in for you."
      }
    </p>
  `;
  quickTake(it);
  let spec = null;
  const open = (startEditing) =>
    openSpecModal({
      kind: "new",
      title: (spec && spec.program_name) || it.label,
      step: it.step,
      play: it.label,
      box: it.box,
      eyebrow: `New email spec · ${boxLabel(it.box)} · branches off ${boxLabel(it.step)}`,
      data: spec,
      startEditing,
    });
  $("#specGo").onclick = async () => {
    if (!claudeAi) {
      spec = blankSpec(it.label, it.em, { problem: it.sub });
      open(true);
      return;
    }
    const msg = $("#specMsg");
    specCtl = new AbortController();
    $("#specStop").hidden = false;
    $("#specGo").disabled = true;
    msg.textContent = "Thinking… (about a minute)";
    try {
      const r = await claudeAi.json(newSpecPrompt(it, n), { signal: specCtl.signal, onText: writing(msg) });
      if (!msg.isConnected) return;
      spec = r;
      msg.textContent = "The spec is ready and open in a pop-up.";
      $("#specQueue").hidden = false;
      $("#specGo").textContent = "Rebuild";
      open();
    } catch (e) {
      if (!msg.isConnected) return;
      msg.textContent = aiError(e, "Couldn't build the spec. Try again.");
    }
    $("#specStop").hidden = true;
    $("#specGo").disabled = false;
  };
  $("#specStop").onclick = () => specCtl && specCtl.abort();
  $("#specQueue").onclick = () => open();
}

/* ---- plays tab: optimize existing ---- */
let optSel = null,
  recoCtl = null;
const progStat = (p, w) => {
  const i = IW(p, w);
  return !i.length ? "ok" : i.every((x) => x === "low volume") ? "low" : "bad";
};
const progType = (p) => (jb[p.box] && jb[p.box].em) || "nurture";
const progBu = (p) => {
  const a = jb[p.box] && jb[p.box].bu;
  if (a && a !== "all") return a;
  const st = jb[parentStep(p.box)];
  if (st && st.bu && st.bu !== "all") return st.bu;
  return buFromText(p.name + " " + p.audience) || "all";
};
function renderOpt() {
  if (!PERF) {
    $("#optAsOf").textContent = "Performance data loads from the weekly refresh.";
    $("#optList").innerHTML = "";
    return;
  }
  stageOptions(
    "#oStep",
    PERF.programs.map((p) => parentStep(p.box)),
  );
  $("#optAsOf").textContent =
    `Showing ${WLAB[WIN].toLowerCase()} (change it on the program card) · refreshed ${PERF.asOf}. Briefs always use 3 months.`;
  const q = ($("#optSearch").value || "").toLowerCase(),
    fs = $("#oStep").value,
    ft = $("#oType").value,
    fb = $("#oBu").value,
    fx = $("#oStat").value;
  const rank = { bad: 0, low: 2, ok: 1 };
  const list = PERF.programs
    .filter((p) => {
      if (
        q &&
        !(
          p.name +
          " " +
          p.audience +
          " " +
          boxLabel(p.box) +
          " " +
          p.emails.map((e) => e.name + " " + e.subject).join(" ")
        )
          .toLowerCase()
          .includes(q)
      )
        return false;
      if (fs && parentStep(p.box) !== fs) return false;
      if (ft && progType(p) !== ft) return false;
      if (fb && progBu(p) !== fb) return false;
      if (fx && progStat(p, WIN) !== fx) return false;
      return true;
    })
    .sort(
      (a, b) =>
        rank[progStat(a, WIN)] - rank[progStat(b, WIN)] || TW(b, WIN).delivered - TW(a, WIN).delivered,
    );
  const groups = {};
  list.forEach((p) => {
    const g = boxLabel(parentStep(p.box));
    (groups[g] = groups[g] || []).push(p);
  });
  $("#optList").innerHTML =
    savedGroup("optimize") +
      Object.entries(groups)
        .map(
          ([g, arr]) =>
            `<div class="grp">${esc(g)}</div>` +
            arr
              .map((p) => {
                const t = TW(p, WIN),
                  st = progStat(p, WIN);
                return markup`
                  <button data-optkey="${p.key}" aria-current="${optSel === p.key}">
                    <span class="dot ${st}" aria-hidden="true"></span>${esc(p.name)}
                    <small>
                      ${briefFor(p.key) ? "Brief ready · " : ""}
                      ${st === "bad" ? "Below benchmark · " : st === "low" ? "Low volume · " : ""}
                      ${p.emails.length} email${p.emails.length === 1 ? "" : "s"} · ${
                        t.delivered
                          ? `${fmt(t.delivered)} sent · ${pct(t.open)} open · ${pct(t.click, 2)} click`
                          : "no sends"
                      }
                    </small>
                  </button>
                `;
              })
              .join(""),
        )
        .join("") || `<p class="note2">No matches.</p>`;
}
$("#ws-opt").addEventListener("click", (e) => {
  const wb = e.target.closest("[data-win]");
  if (wb) {
    WIN = wb.dataset.win;
    renderOpt();
    if (optSel) openOptimize(optSel, false);
  }
});
$("#optList").addEventListener("click", (e) => {
  const sv = e.target.closest("[data-saved]");
  if (sv) {
    openSaved(sv.dataset.saved);
    return;
  }
  const b = e.target.closest("[data-optkey]");
  if (b) openOptimize(b.dataset.optkey, false);
});
$("#optSearch").addEventListener("input", renderOpt);
["oStep", "oType", "oBu", "oStat"].forEach((id) => $("#" + id).addEventListener("change", renderOpt));

function syncOptBrief() {
  const go = $("#recoGo"),
    v = $("#recoView");
  if (!go || !v || !optSel) return;
  const b = briefFor(optSel);
  v.hidden = !b;
  go.textContent = b ? "Build new brief" : "Build optimization brief";
  go.classList.toggle("primary", !b);
  $("#recoWhen").textContent = b ? "Brief " + briefWhen(b) : "";
  if (b) v.onclick = () => viewBrief(b.id);
}

function openOptimize(key) {
  optSel = key;
  showTab("opt");
  renderOpt();
  const p = PERF && PERF.programs.find((x) => x.key === key);
  if (!p) return;
  $("#optDetail").innerHTML = markup`
    <div>
      <div class="eyebrow">${esc(boxLabel(p.box))} · branches off ${esc(boxLabel(parentStep(p.box)))}</div>
      <h3>${esc(p.name)}</h3>
      <p class="muted" style="margin:4px 0 0">${esc(p.audience)}</p>
    </div>
    ${perfTiles(p, WIN, { pick: true })}
    <div style="overflow-x:auto">
      <table class="mt">
        <thead>
          <tr>
            <th>Email</th>
            <th style="text-align:left">Subject line</th>
            <th>Delivered</th>
            <th>Open</th>
            <th>Click</th>
            <th>Unsub</th>
          </tr>
        </thead>
        <tbody>
          ${p.emails
            .map((m0) => {
              const m = EW(m0, WIN);
              return markup`
                <tr>
                  <td>${esc(m0.name)}</td>
                  <td style="text-align:left;white-space:normal">${esc(m0.subject)}</td>
                  <td>${m.del ? fmt(m.del) : "no sends"}</td>
                  <td>${m.del ? pct(m.op / m.del) : "–"}</td>
                  <td>${m.del ? pct(m.cl / m.del, 2) : "–"}</td>
                  <td>${m.del ? pct(m.un / m.del, 2) : "–"}</td>
                </tr>
              `;
            })
            .join("")}
        </tbody>
      </table>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <button class="btn primary" id="recoView" hidden>View brief</button>
      <button class="btn primary" id="recoGo">Build optimization brief</button>
      <button class="btn" id="recoStop" hidden>Stop</button>
      <button class="btn" id="recoQueue" hidden>Open new brief</button>
      <span class="note2" id="recoWhen"></span>
    </div>
    <p class="note2" id="recoMsg" style="margin:0">
      ${
        claudeAi
          ? "Claude reads every email's numbers and fills in the brief. Takes about a minute."
          : "Opens the brief template with this program's numbers filled in. With Claude connected, it writes the rest."
      }
    </p>
  `;
  let recos = null;
  $("#recoGo").onclick = async () => {
    if (!claudeAi) {
      optBrief(p, blankRecos(p), { startEditing: true });
      return;
    }
    const msg = $("#recoMsg");
    recoCtl = new AbortController();
    $("#recoStop").hidden = false;
    $("#recoGo").disabled = true;
    msg.textContent = "Thinking… (about a minute)";
    try {
      const r = await claudeAi.json(recoPrompt(p), { signal: recoCtl.signal, onText: writing(msg) });
      if (!msg.isConnected) return;
      recos = r;
      msg.textContent = "The brief is ready and open in a pop-up.";
      $("#recoQueue").hidden = false;
      optBrief(p, recos);
    } catch (e) {
      if (!msg.isConnected) return;
      msg.textContent = aiError(e, "Couldn't build the brief. Try again.");
    }
    $("#recoStop").hidden = true;
    $("#recoGo").disabled = false;
  };
  $("#recoStop").onclick = () => recoCtl && recoCtl.abort();
  $("#recoQueue").onclick = () => optBrief(p, recos);
  syncOptBrief();
  if (matchMedia("(max-width:820px)").matches)
    $("#optDetail").scrollIntoView({ behavior: "smooth", block: "start" });
}
