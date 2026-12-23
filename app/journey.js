"use strict";

/* ---------------- JOURNEY MAP ---------------- */
let JW = JSIZE.w;
const JW0 = JSIZE.w,
  JH = JSIZE.h;
const BU = Object.fromEntries(Object.entries(LINES).map(([k, v]) => [k, v.css]));
const BOXES = JBOX.map(sizeBox);
const jb = Object.fromEntries(BOXES.map((b) => [b.id, b]));
const JE = JLINES.map((l) => ({
  f: l.f,
  t: l.t,
  label: l.label || "",
  quiet: !!l.quiet,
  col: BU[l.bu || "all"],
  dash: l.dash || "",
  pts: resolvePath(jb[l.f], jb[l.t], l.path),
  lp: l.lp ? { x: l.lp[0], y: l.lp[1] } : null,
}));
const EMT = {
  nurture: ["NURTURE EMAIL", "var(--em-nur)"],
  behavioral: ["BEHAVIORAL EMAIL", "var(--em-beh)"],
  promo: ["PROMOTIONAL EMAIL", "var(--em-pro)"],
};
function emailMark(b) {
  const c = EMT[b.em][1],
    x0 = b.x - b.w / 2,
    ix = x0 + 12,
    iy = b.y - 5;
  return markup`
    <rect x="${ix}" y="${iy}" width="15" height="10" rx="1.5" fill="none" stroke="${c}" stroke-width="1.4"/>
    <path d="M${ix} ${iy} L${ix + 7.5} ${iy + 5.5} L${ix + 15} ${iy}" fill="none" stroke="${c}"
      stroke-width="1.4"/>
  `;
}

/* ---- Stage view (optional): collapse and expand stage columns. Positions only; no boxes, lines or data change. ---- */
let STAGE_VIEW = false,
  COLLAPSED = new Set(),
  B0 = null,
  E0 = null; /* always opens with stage view off, fitted to width */
const CW = 58;
const COLB = (() => {
  const c = JCOLS.map((x) => x[1]);
  const b = [0];
  for (let i = 1; i < c.length; i++) b.push((c[i - 1] + c[i]) / 2);
  b.push(JW0);
  return b;
})();
const colOf = (x) => {
  for (let i = 0; i < JCOLS.length; i++) if (x < COLB[i + 1]) return i;
  return JCOLS.length - 1;
};
function FX(x) {
  if (!STAGE_VIEW || !COLLAPSED.size) return x;
  let off = 0;
  for (let i = 0; i < JCOLS.length; i++) {
    const L = COLB[i],
      R = COLB[i + 1],
      w = R - L,
      nw = COLLAPSED.has(i) ? CW : w;
    if (x <= R || i === JCOLS.length - 1)
      return off + (COLLAPSED.has(i) ? Math.max(0, Math.min(1, (x - L) / w)) * nw : x - L);
    off += nw;
  }
  return x;
}
function applyStageLayout() {
  if (!B0) {
    B0 = {};
    BOXES.forEach((b) => (B0[b.id] = b.x));
    E0 = JE.map((e) => ({
      pts: e.pts.map((p) => ({ x: p.x, y: p.y })),
      lp: e.lp ? { x: e.lp.x, y: e.lp.y } : null,
    }));
  }
  BOXES.forEach((b) => {
    b.x = FX(B0[b.id]);
  });
  JE.forEach((e, i) => {
    e.pts = E0[i].pts.map((p) => ({ x: FX(p.x), y: p.y }));
    if (E0[i].lp) e.lp = { x: FX(E0[i].lp.x), y: E0[i].lp.y };
  });
  JW = FX(JW0);
}
/* an engine box is drawn only while at least one stage it spans is expanded */
const engOn = (x1, x2) => {
  if (!STAGE_VIEW || !COLLAPSED.size) return true;
  for (let i = colOf(x1); i <= colOf(x2); i++) if (!COLLAPSED.has(i)) return true;
  return false;
};
const titleX = (x) => {
  if (!STAGE_VIEW) return x;
  let i = colOf(x);
  if (!COLLAPSED.has(i)) return FX(x);
  while (i < JCOLS.length && COLLAPSED.has(i)) i++;
  return FX(COLB[i] || x) + 10;
};
function stageHide() {
  if (!STAGE_VIEW || !COLLAPSED.size) return;
  BOXES.forEach((b) => {
    if (COLLAPSED.has(colOf(B0[b.id]))) HIDE.add(b.id);
  });
  LIVE.forEach((b) => {
    if (COLLAPSED.has(colOf(b.x0))) HIDE.add(b.id);
  });
}
function setStageView(on) {
  STAGE_VIEW = on;
  if (!on) COLLAPSED.clear();
  relayout();
}
function toggleStage(i) {
  if (!STAGE_VIEW) return;
  COLLAPSED.has(i) ? COLLAPSED.delete(i) : COLLAPSED.add(i);
  relayout();
}
function relayout() {
  redraw();
  drawJHead();
  stageButtons();
  if (STAGE_VIEW && COLLAPSED.size) fitWidth(1.25);
  else setJScale(JSC);
}
function stageButtons() {
  const b = $("#jzStage");
  if (!b) return;
  b.setAttribute("aria-pressed", STAGE_VIEW);
  b.textContent = STAGE_VIEW ? "Stage view: on" : "Stage view";
  $("#jzAll").hidden = !STAGE_VIEW;
  $("#jzNone").hidden = !STAGE_VIEW;
  $("#jzHint").hidden = !STAGE_VIEW;
}
function drawJHead() {
  const sv = $("#jhead");
  sv.setAttribute("viewBox", `0 0 ${JWV || JW} 54`);
  sv.innerHTML = JCOLS.map(([t, x0], i) => {
    const x = FX(x0);
    if (STAGE_VIEW && COLLAPSED.has(i)) {
      const cx = FX(COLB[i]) + CW / 2;
      return markup`
        <g data-col="${i}" style="cursor:pointer">
          <title>Expand ${esc(t)}</title>
          <rect x="${cx - 22}" y="9" width="44" height="36" rx="18" fill="var(--teal)"/>
          <text x="${cx}" y="31.5" text-anchor="middle" font-size="12" font-weight="700"
            fill="var(--teal-ink)" style="font-family:var(--f-mono)">
            ${i + 1} ▸
          </text>
        </g>
      `;
    }
    const w = Math.max(150, t.length * 9 + 56);
    return markup`
      <g data-col="${i}" style="${STAGE_VIEW ? "cursor:pointer" : ""}">
        ${STAGE_VIEW ? `<title>Collapse ${esc(t)}</title>` : ""}
        <rect x="${x - w / 2}" y="9" width="${w}" height="36" rx="18"
          fill="color-mix(in srgb, var(--teal) 10%, var(--surface))" stroke="var(--teal)" stroke-width="1.5"/>
        <circle cx="${x - w / 2 + 18}" cy="27" r="11" fill="var(--teal)"/>
        <text x="${x - w / 2 + 18}" y="31.5" text-anchor="middle" font-size="12" font-weight="700"
          fill="var(--teal-ink)" style="font-family:var(--f-mono)">
          ${i + 1}
        </text>
        <text x="${x + 9}" y="32" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink)"
          style="font-family:var(--f-display)">
          ${esc(t)}
        </text>
        ${
          STAGE_VIEW
            ? markup`
              <text x="${x + w / 2 - 16}" y="32" text-anchor="middle" font-size="12" fill="var(--teal-text)">
                ◂
              </text>
            `
            : ""
        }
      </g>
    `;
  }).join("");
}

let JTAGX = 0,
  JRIGHT = 0,
  JWV = 0;
function drawJourney() {
  stageHide();
  const sv = $("#jmap");
  {
    const vis = BOXES.filter((b) => !HIDE.has(b.id)).concat(LIVE.filter((b) => !HIDE.has(b.id)));
    let r = Math.max(...vis.map((b) => b.x + (b.k === "dec" ? 66 : b.w / 2)));
    if (STAGE_VIEW)
      COLLAPSED.forEach((i) => {
        r = Math.max(r, FX(COLB[i]) + CW);
      });
    JTAGX = r + 22;
    JRIGHT = r + 36;
    JWV = Math.max(JW, JRIGHT);
  }
  sv.setAttribute("viewBox", `0 0 ${JWV} ${JH}`);
  const cols = [...new Set(JE.map((e) => e.col))];
  let o = markup`
    <defs>
      ${cols
        .map(
          (c, i) => markup`
            <marker id="jm${i}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7"
              orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill="${c}"/>
            </marker>
          `,
        )
        .join("")}
    </defs>
  `;
  FLOWS.forEach((f) => {
    o += markup`
      <rect x="0" y="${f.y}" width="${JWV}" height="${f.h}"
        fill="color-mix(in srgb, ${f.css} 6%, var(--surface))"/>
    `;
  });
  BANDS.filter((b) => engOn(b.x1, b.x2)).forEach((b) => {
    const tx = titleX(b.x1 + 20);
    /* with its first stage collapsed an engine has less room: drop the subtitle, and lift the title above the engine if a box would cover it */
    const tight = STAGE_VIEW && COLLAPSED.has(colOf(b.x1 + 20)),
      hit =
        tight &&
        BOXES.some(
          (x) =>
            !HIDE.has(x.id) &&
            x.x - x.w / 2 < tx + b.title.length * 11 &&
            x.x + x.w / 2 > tx &&
            x.y - 30 < b.y + 30 &&
            x.y + 30 > b.y,
        ),
      ty = hit ? b.y - 6 : b.y + 27;
    o += markup`
      <rect x="${FX(b.x1)}" y="${b.y}" width="${FX(b.x2) - FX(b.x1)}" height="${b.h}" rx="14"
        fill="color-mix(in srgb, ${b.css} 7%, var(--surface))" stroke="${b.css}" stroke-width="1.5"
        stroke-dasharray="3 5"/>
    `;
    o += markup`
      <text x="${tx}" y="${ty}" font-size="19" font-weight="800" fill="var(--ink)"
        style="font-family:var(--f-display)">
        ${esc(b.title)}
      </text>
      ${
        tight
          ? ""
          : markup`
            <text x="${tx + (b.subRight || 0)}" y="${b.y + (b.subRight ? 27 : 45)}" font-size="11"
              fill="var(--muted)">
              ${esc(b.sub)}
            </text>
          `
      }
    `;
  });
  /* flow names: small vertical tags just right of the drawn boxes, so collapsing stages never covers them */
  FLOWS.forEach((f) => {
    o += markup`
      <text transform="translate(${JTAGX} ${f.y + f.h / 2}) rotate(90)" text-anchor="middle"
        font-size="${f.h < 250 ? 9 : 10.5}" font-weight="700" letter-spacing=".05em" fill="${f.css}"
        style="font-family:var(--f-mono)">
        ${esc(f.tag)}
      </text>
    `;
  });
  if (STAGE_VIEW)
    COLLAPSED.forEach((i) => {
      const x = FX(COLB[i]);
      o += markup`
        <g data-col="${i}" style="cursor:pointer">
          <title>Expand ${esc(JCOLS[i][0])}</title>
          <rect x="${x + 4}" y="60" width="${CW - 8}" height="${JH - 70}" rx="10"
            fill="color-mix(in srgb, var(--teal) 10%, var(--surface))" stroke="var(--teal)"
            stroke-dasharray="3 4"/>
          <text transform="translate(${x + CW / 2 + 5} 90) rotate(90)" font-size="14" font-weight="700"
            fill="var(--teal-text)" style="font-family:var(--f-display)">
            ${i + 1} · ${esc(JCOLS[i][0])} ▸
          </text>
        </g>
      `;
    });
  o += `<g class="jedges">`;
  [...JE, ...LIVE_E]
    .filter((e) => !HIDE.has(e.t) && !HIDE.has(e.f))
    .forEach((e) => {
      const mi = cols.indexOf(e.col) < 0 ? 0 : cols.indexOf(e.col);
      o += markup`
        <path class="jedge" data-f="${e.f}" data-t="${e.t}" d="${roundPath(e.pts, 14)}" fill="none"
          stroke="${e.col}" stroke-width="2" ${e.dash ? `stroke-dasharray="${e.dash}"` : ""}
          marker-end="url(#jm${mi})" opacity=".8">
        ${e.label ? `<title>${esc(e.label)}</title>` : ""}</path>
      `;
    });
  o += `</g>`;
  JE.filter((e) => e.label && !e.quiet && !HIDE.has(e.t) && !HIDE.has(e.f)).forEach((e) => {
    let bi = 0,
      bl = 0;
    for (let i = 0; i < e.pts.length - 1; i++) {
      const l = Math.hypot(e.pts[i + 1].x - e.pts[i].x, e.pts[i + 1].y - e.pts[i].y);
      if (l > bl) {
        bl = l;
        bi = i;
      }
    }
    const m = e.lp || { x: (e.pts[bi].x + e.pts[bi + 1].x) / 2, y: (e.pts[bi].y + e.pts[bi + 1].y) / 2 },
      tw = e.label.length * 6 + 14;
    o += markup`
      <g class="jlab" data-f="${e.f}" data-t="${e.t}">
        <rect x="${m.x - tw / 2}" y="${m.y - 9}" width="${tw}" height="18" rx="9" fill="var(--surface)"
          stroke="${e.col}"/>
        <text x="${m.x}" y="${m.y + 4}" text-anchor="middle" font-size="10.5" fill="var(--ink)">
          ${esc(e.label)}
        </text>
      </g>
    `;
  });
  [...BOXES, ...LIVE]
    .filter((b) => !HIDE.has(b.id))
    .forEach((b) => {
      const attrs = `class="jnode" data-jid="${b.id}" tabindex="0" role="button" aria-label="${esc(b.label)}. ${esc(b.sub)}"`;
      if (b.k === "dec") {
        o += markup`
          <g ${attrs}>
            <rect x="${b.x - 46}" y="${b.y - 46}" width="92" height="92"
              transform="rotate(45 ${b.x} ${b.y})" fill="color-mix(in srgb, var(--teal) 18%, var(--surface))"
              stroke="var(--teal)" stroke-width="2.5"/>
            <text x="${b.x}" y="${b.y - 2}" text-anchor="middle" font-size="15" font-weight="800"
              fill="var(--ink)">
              ${esc(b.label)}
            </text>
            <text x="${b.x}" y="${b.y + 15}" text-anchor="middle" font-size="9.5" fill="var(--muted)">
              ${esc(b.sub)}
            </text>
          </g>
        `;
        return;
      }
      const c = b.em ? EMT[b.em][1] : b.k === "out" ? "var(--risk)" : BU[b.bu];
      const dash = b.em ? 'stroke-dasharray="3 3"' : "";
      const rx = b.em ? 4 : b.k === "nurt" ? b.h / 2 : b.k === "stage" || b.k === "hub" ? 9 : 5;
      const small = b.h <= 44,
        n = b.node && nodeById[b.node],
        cnt =
          !small && !b.nocount && b.k !== "idea" && b.k !== "gap" && b.k !== "hub"
            ? typeof b.count === "number"
              ? fmt(b.count) + (b.countUnit ? " " + b.countUnit : "")
              : n && typeof n.count === "number"
                ? fmt(n.count)
                : ""
            : "";
      const nPlays = PLAYS[b.id] ? popList(b.id).length : 0,
        drop = small ? 6 : 0; /* flat boxes: the badge sits lower so it clears the subtitle */
      o += markup`
        <g ${attrs}>
          <rect x="${b.x - b.w / 2}" y="${b.y - b.h / 2}" width="${b.w}" height="${b.h}" rx="${rx}"
            fill="${
              b.em
                ? `color-mix(in srgb, ${c} 9%, var(--surface))`
                : `color-mix(in srgb, ${c} ${b.k === "src" ? 8 : 15}%, var(--surface))`
            }"
            stroke="${c}" stroke-width="${b.k === "stage" ? 2.4 : b.em ? 2.6 : 1.8}" ${dash}/>
          <text x="${b.x + (b.em ? 10 : 0)}" y="${b.y - (small ? 2 : 4)}" text-anchor="middle"
            font-size="${small ? 12 : 13.5}" font-weight="700" fill="var(--ink)">
            ${esc(b.label)}
          </text>
          <text x="${b.x + (b.em ? 10 : 0)}" y="${b.y + (small ? 12 : 13)}" text-anchor="middle"
            font-size="${small ? 9.5 : 10.5}" fill="var(--muted)">
            ${esc(b.sub)}
          </text>
          ${b.em ? emailMark(b) : ""}
          ${
            nPlays
              ? markup`
                <rect x="${b.x - 42}" y="${b.y + b.h / 2 - 9 + drop}" width="84" height="18" rx="9"
                  fill="var(--entry)"/>
                <text x="${b.x}" y="${b.y + b.h / 2 + 4 + drop}" text-anchor="middle" font-size="10.5"
                  font-weight="700" fill="var(--surface)">
                  +${nPlays} ${nPlays === 1 ? "play" : "plays"}
                </text>
              `
              : ""
          }
          ${
            FLAGS.has(b.id)
              ? markup`
                <g>
                  <circle cx="${b.x + b.w / 2 - 4}" cy="${b.y - b.h / 2 + 2}" r="11" fill="var(--gap)"/>
                  <text x="${b.x + b.w / 2 - 4}" y="${b.y - b.h / 2 + 6.5}" text-anchor="middle"
                    font-size="13" font-weight="800" fill="var(--surface)">
                    !
                  </text>
                </g>
              `
              : ""
          }
          ${
            b.live
              ? markup`
                <text x="${b.x - b.w / 2 + 8}" y="${b.y - b.h / 2 - 5}" font-size="9" font-weight="700"
                  letter-spacing=".08em" fill="var(--stage)" style="font-family:var(--f-mono)">
                  LIVE · FROM QUEUE
                </text>
              `
              : ""
          }
          ${
            cnt
              ? markup`
                <rect x="${b.x - cnt.length * 3.6 - 8}" y="${b.y + b.h / 2 - 9}"
                  width="${cnt.length * 7.2 + 16}" height="18" rx="9" fill="${c}"/>
                <text x="${b.x}" y="${b.y + b.h / 2 + 4}" text-anchor="middle" font-size="11"
                  font-weight="600" fill="var(--surface)" style="font-family:var(--f-mono)">
                  ${cnt}
                </text>
              `
              : ""
          }
        </g>
      `;
    });
  sv.innerHTML = o;
  /* keep every box's title and subtitle inside the box and clear of the email icon */
  sv.querySelectorAll(".jnode").forEach((g) => {
    const b = jb[g.dataset.jid];
    if (!b || b.k === "dec") return;
    const L = b.x - b.w / 2 + (b.em ? 35 : 8),
      R = b.x + b.w / 2 - 8,
      mid = (L + R) / 2,
      room = R - L;
    [...g.querySelectorAll("text")].slice(0, 2).forEach((t) => {
      t.setAttribute("x", mid);
      let w = 0;
      try {
        w = t.getBBox().width;
      } catch (e) {}
      if (w > room) {
        const fs = parseFloat(t.getAttribute("font-size"));
        t.setAttribute("font-size", Math.max(8.5, (fs * room) / w).toFixed(2));
      }
    });
  });
}
let LIVE = [],
  LIVE_E = [],
  FLAGS = new Set(),
  HIDE = new Set(),
  DONE_PLAYS = new Set();
const playDone = (l) => DONE_PLAYS.has(normL(l));
let PLAYMODS = []; /* saved changes: {box,l,s,generated:true} or {box,l,removed:true} */
const pkey = (box, l) => box + "|" + normL(l);
const isRemoved = (box, l) => PLAYMODS.some((m) => m.removed && pkey(m.box, m.l) === pkey(box, l));
const addedPlays = (box) =>
  PLAYMODS.filter((m) => m.generated && !m.removed && m.box === box).map((m) => ({
    l: m.l,
    s: m.s || "",
    gen: true,
    mid: m.id,
  }));
const popList = (id) =>
  [...(PLAYS[id] || []), ...addedPlays(id)].filter((x) => !playDone(x.l) && !isRemoved(id, x.l));
const removedList = (id) =>
  [
    ...(PLAYS[id] || []),
    ...PLAYMODS.filter((m) => m.generated && m.box === id).map((m) => ({ l: m.l, s: m.s || "" })),
  ].filter((x) => isRemoved(id, x.l));

const playStatus = (x) => x.st || "New idea";

function openIdeaList(id) {
  const b = jb[id],
    list = popList(id),
    gone = removedList(id);
  openId = null;
  $("#dEyebrow").textContent = (b.em ? EMT[b.em][0] + " plays · " : "Plays · ") + list.length;
  $("#dTitle").textContent = b.label;
  $("#dBody").innerHTML =
    `<p class="muted" style="margin:0">${esc(b.idea || b.info || b.sub)}</p>` +
    list
      .map((x) => {
        const st = playStatus(x),
          isNew = st === "New idea";
        return markup`
          <div class="card"
            style="padding:10px 12px;display:flex;gap:10px;align-items:center;justify-content:space-between">
            <div style="min-width:0">
              <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
                <b>${esc(x.l)}</b>${statusChip(st)}
              </div>
              <div class="muted" style="font-size:12.5px">${esc(x.s)}</div>
            </div>
            <div style="display:flex;gap:6px;flex:none">
              ${
                isNew
                  ? markup`
                    <button class="btn small primary" data-ideanode="${id}"
                      data-ideatext="${esc(x.l + ": " + x.s)}">
                      Build spec
                    </button>
                  `
                  : ""
              }
              <button class="btn small" data-rmplay="${esc(x.l)}" data-box="${id}"
                aria-label="Remove ${esc(x.l)}">
                Remove
              </button>
            </div>
          </div>
        `;
      })
      .join("") +
    (b.k === "idea" && b.idea
      ? markup`
        <div>
          <button class="btn small" data-ideanode="${id}" data-ideatext="${esc(b.idea)}">
            Build spec for the main idea
          </button>
        </div>
      `
      : "") +
    (!claudeAi
      ? ""
      : markup`
        <div class="card" style="padding:10px 12px;display:grid;gap:8px">
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <button class="btn small primary" data-genplays="${id}">Generate more ideas</button>
            <button class="btn small" id="genStop" hidden>Stop</button>
            <span class="note2" id="genMsg">
              Claude suggests 5 new plays for this step. They're added here and to the Plays tab.
            </span>
          </div>
        </div>
      `) +
    (gone.length
      ? markup`
        <details>
          <summary class="note2" style="cursor:pointer">Removed (${gone.length})</summary>
          <div style="display:grid;gap:6px;margin-top:6px">
            ${gone
              .map(
                (x) => markup`
                  <div
                    style="display:flex;gap:8px;align-items:center;justify-content:space-between;font-size:13px">
                    <span>${esc(x.l)}</span>
                    <button class="btn small" data-restoreplay="${esc(x.l)}" data-box="${id}">Restore</button>
                  </div>
                `,
              )
              .join("")}
          </div>
        </details>
      `
      : "");
  if (b.node && nodeById[b.node])
    $("#dBody").insertAdjacentHTML(
      "beforeend",
      markup`
        <div>
          <button class="btn small" data-go="${b.node}">Open ${esc(nodeById[b.node].label)} details</button>
        </div>
      `,
    );
  drawer.hidden = false;
  $("#dClose").focus();
}
function playsChanged() {
  buildNewItems();
  if (newSel != null && !NEW_ITEMS[newSel]) newSel = null;
  renderNewList();
  redraw();
  if (!drawer.hidden && lastJ && PLAYS[lastJ]) openJ(lastJ);
}
async function removePlay(box, l, btn) {
  if (!db || !confirmed(btn, "Confirm remove")) return;
  try {
    const gen = PLAYMODS.find((m) => m.generated && pkey(m.box, m.l) === pkey(box, l));
    if (gen) await db.collection("plays").doc(gen.id).update({ removed: true });
    else await db.collection("plays").add({ box, l, removed: true, author: me, created: Date.now() });
    toast("Removed from the map and the Plays tab");
  } catch (e) {
    toast("Couldn't remove. Try again.");
  }
}
async function restorePlay(box, l) {
  if (!db) return;
  try {
    for (const m of PLAYMODS.filter((m) => m.removed && pkey(m.box, m.l) === pkey(box, l))) {
      if (m.generated) await db.collection("plays").doc(m.id).update({ removed: false });
      else await db.collection("plays").doc(m.id).delete();
    }
    toast("Restored");
  } catch (e) {
    toast("Couldn't restore.");
  }
}
let genCtl = null;
async function generatePlays(box) {
  const b = jb[box],
    step = parentStep(box),
    msg = $("#genMsg");
  if (!claudeAi || !db) return;
  const all = [...(PLAYS[box] || []), ...PLAYMODS.filter((m) => m.box === box)].map((x) => x.l);
  const go = $("#dBody").querySelector("[data-genplays]");
  go.disabled = true;
  $("#genStop").hidden = false;
  msg.textContent = "Thinking…";
  genCtl = new AbortController();
  const prompt = `Suggest 5 new email plays for one spot in ${APP.company}'s customer lifecycle.

SPOT: "${b.label}" (${b.sub || ""}), which follows the "${boxLabel(step)}" step. ${b.idea || b.info || ""}
KIND OF EMAIL: ${b.em || "nurture"}
ALREADY THERE OR TURNED DOWN (don't repeat or reword): ${all.map((x) => `"${x}"`).join(", ")}

${lifecycleContext()}

Each play needs its own trigger or audience, and a reason it would move people to the next step.
Return ONLY JSON: {"plays":[{"title":"under 45 characters","why":"under 70 characters: the trigger or angle"}]}`;
  try {
    const r = await claudeAi.json(prompt, { signal: genCtl.signal, onText: writing(msg) });
    const seen = new Set(all.map(normL));
    const plays = ((r && r.plays) || []).filter((x) => x && x.title && !seen.has(normL(x.title))).slice(0, 5);
    for (const x of plays)
      await db.collection("plays").add({
        box,
        l: String(x.title).slice(0, 80),
        s: String(x.why || "").slice(0, 140),
        generated: true,
        removed: false,
        author: me,
        created: Date.now(),
      });
    toast(
      plays.length
        ? `Added ${plays.length} ideas here and in the Plays tab`
        : "No new ideas came back. Try again.",
    );
  } catch (e) {
    if ($("#genMsg")) $("#genMsg").textContent = aiError(e, "Couldn't generate ideas. Try again.");
  }
  if (go.isConnected) {
    go.disabled = false;
    $("#genStop").hidden = true;
  }
}

/* fit criteria, shown when a "Fits?" diamond is clicked */
function openFit(id) {
  openId = null;
  $("#dEyebrow").textContent = jb[id].label;
  $("#dTitle").textContent = "How we decide";
  $("#dBody").innerHTML =
    (FIT_ROUTES[id] ? `<p style="margin:0"><b>This check:</b> ${esc(FIT_ROUTES[id])}</p>` : "") +
    FIT_DEFS.filter((d) => (!d.only || d.only.includes(id)) && !(d.hide || []).includes(id))
      .map(
        (d) =>
          markup`
            <div class="ov-card" style="gap:6px">
              <b>${esc(d.title)}</b><span class="note2">${esc(d.lead)}</span>
              <ol style="margin:0;padding-left:20px;display:grid;gap:3px;font-size:13px">
                ${d.items.map((x) => `<li>${esc(x)}</li>`).join("")}
              </ol>
            </div>
          `,
      )
      .join("");
  drawer.hidden = false;
  $("#dClose").focus();
}
function openBox(id) {
  const b = jb[id],
    n = b.node && nodeById[b.node];
  if (b.k === "dec") {
    openFit(id);
    return;
  }
  if (PLAYS[id]) {
    openIdeaList(id);
    return;
  }
  if (!b.em && n && !b.info) {
    openNode(b.node);
    return;
  }
  const st = !b.em
    ? ""
    : b.k === "idea" || b.k === "gap"
      ? /draft/i.test(b.sub)
        ? "Draft"
        : "New idea"
      : "Existing";
  openId = null;
  $("#dEyebrow").textContent = b.em ? EMT[b.em][0] : LINES[b.bu].label;
  $("#dTitle").textContent = b.label;
  $("#dBody").innerHTML =
    (st ? `<div>${statusChip(st)}</div>` : "") +
    `<p style="margin:0">${esc(b.info || b.idea || (n && n.def) || b.sub)}</p>` +
    (b.em ? `<p class="muted" style="margin:0">${esc(b.sub)}</p>` : "") +
    (typeof b.count === "number"
      ? markup`
        <dl>
          <dt>Count</dt>
          <dd class="mono">${fmt(b.count)} <span class="muted">(${esc(b.countSrc)}, ${esc(SNAP)})</span></dd>
        </dl>
      `
      : "") +
    (st === "New idea"
      ? markup`
        <div>
          <button class="btn small primary" data-ideanode="${id}" data-ideatext="${esc(b.idea || b.label)}">
            Build spec
          </button>
        </div>
      `
      : "") +
    (n
      ? `<div><button class="btn small" data-go="${b.node}">Open ${esc(n.label)} details</button></div>`
      : "");
  drawer.hidden = false;
  $("#dClose").focus();
}
/* open a box, with its email numbers when it has any */
let lastJ = null,
  DTAB = "perf";
function openJ(id) {
  if (id.startsWith("live_")) {
    const q = QUEUE.find((x) => "live_" + x.id === id);
    if (!q) return;
    lastJ = id;
    openId = null;
    $("#dEyebrow").textContent = "Live program · from the queue";
    $("#dTitle").textContent = q.title;
    $("#dBody").innerHTML = markup`
      <div>${statusChip("Existing")}</div>
      <p class="muted" style="margin:0">
        ${q.completed ? `Live since ${esc(shortDate(q.completed))} · ` : ""}${esc(boxLabel(q.step))}
      </p>
      ${q.spec ? renderSpec(q.spec) : `<p>${esc(q.notes || "")}</p>`}
    `;
    drawer.hidden = false;
    $("#dClose").focus();
    return;
  }
  openBox(id);
  lastJ = id;
  const pb = perfBlock(id);
  if (pb && PLAYS[id]) {
    /* both: split into tabs so neither needs a long scroll */
    const plays = $("#dBody").innerHTML,
      n = popList(id).length;
    $("#dBody").innerHTML = markup`
      <div class="dtabs" role="tablist">
        <button role="tab" data-dtab="perf" aria-selected="${DTAB === "perf"}">Performance</button>
        <button role="tab" data-dtab="ideas" aria-selected="${DTAB === "ideas"}">Plays (${n})</button>
      </div>
      <div data-dpane="perf" ${DTAB === "perf" ? "" : "hidden"} style="display:grid;gap:12px">${pb}</div>
      <div data-dpane="ideas" ${DTAB === "ideas" ? "" : "hidden"} style="display:grid;gap:10px">${plays}</div>
    `;
  } else if (pb) $("#dBody").insertAdjacentHTML("afterbegin", pb);
}

// highlight a box's incoming and outgoing connectors; click empty space to clear
function focusJ(id) {
  const sv = $("#jmap");
  sv.classList.toggle("jfocus", !!id);
  const linked = new Set(id ? [id] : []);
  sv.querySelectorAll(".jedge,.jlab").forEach((el) => {
    const on = !!id && (el.dataset.f === id || el.dataset.t === id);
    el.classList.toggle("hl", on);
    el.classList.toggle("hl-in", on && el.dataset.t === id);
    el.classList.toggle("hl-out", on && el.dataset.f === id);
    if (on) {
      linked.add(el.dataset.f);
      linked.add(el.dataset.t);
      if (el.classList.contains("jedge")) el.parentNode.appendChild(el);
    }
  });
  sv.querySelectorAll(".jnode").forEach((g) => {
    g.classList.toggle("hl", linked.has(g.dataset.jid));
    g.classList.toggle("sel", g.dataset.jid === id);
  });
}
$("#jmap").addEventListener("click", (e) => {
  const g = e.target.closest("[data-jid]");
  if (g) {
    focusJ(g.dataset.jid);
    openJ(g.dataset.jid);
  }
});
$("#jmap").addEventListener("keydown", (e) => {
  const g = e.target.closest("[data-jid]");
  if (g && (e.key === "Enter" || e.key === " ")) {
    e.preventDefault();
    focusJ(g.dataset.jid);
    openJ(g.dataset.jid);
  }
});
const jbx = $("#jbox"),
  jw = $("#journeyWrap"),
  fsb = $("#jzFull");
let JSC = 1,
  journeyFitted = false;
function setJScale(sc) {
  sc = Math.max(0.12, Math.min(1.6, sc));
  JSC = sc;
  $("#jmap").style.width = JWV * sc + "px";
  $("#jmap").style.height = JH * sc + "px";
  $("#jhead").style.width = JWV * sc + "px";
  $("#jhead").style.height = 54 * sc + "px";
  $("#jmap").style.marginTop = -54 * sc + "px";
  $("#jzLbl").textContent = Math.round(sc * 100) + "%";
}
function setFull(on) {
  jw.classList.toggle("fs", on);
  document.body.classList.toggle("fs-on", on);
  fsb.setAttribute("aria-pressed", on);
  fsb.textContent = on ? "Exit full screen" : "Full screen";
  setTimeout(() => {
    if (on) fitWidth();
    else setJScale(JSC);
  }, 30);
}
fsb.onclick = () => setFull(!jw.classList.contains("fs"));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && jw.classList.contains("fs") && drawer.hidden && !modalOpen()) setFull(false);
});
$("#jzIn").onclick = () => setJScale(JSC * 1.15);
$("#jzOut").onclick = () => setJScale(JSC / 1.15);
$("#jzReset").onclick = () => setJScale(0.66);
function fitWidth(max = 1.6) {
  /* fit the drawn content, not the empty canvas edges; re-measure once the scrollbar settles */
  const vis = BOXES.filter((b) => !HIDE.has(b.id)).concat(
    LIVE.filter((b) => !HIDE.has(b.id)),
  ); /* bounds = visible boxes + collapsed stage strips; with everything collapsed there are no boxes, so the strips set the width */
  const ls = vis.map((b) => b.x - (b.k === "dec" ? 66 : b.w / 2)),
    rs = vis.map((b) => b.x + (b.k === "dec" ? 66 : b.w / 2));
  if (STAGE_VIEW)
    COLLAPSED.forEach((i) => {
      ls.push(FX(COLB[i]));
      rs.push(FX(COLB[i]) + CW);
    });
  const W = JWV;
  const L = ls.length ? Math.max(0, Math.min(...ls) - 24) : 0,
    R = rs.length ? Math.min(W, Math.max(JRIGHT, Math.max(...rs) + 24)) : W;
  const go = () => {
    if (jbx.clientWidth < 50) return;
    const sc = Math.min(max, (jbx.clientWidth - 2) / (R - L));
    setJScale(sc);
    jbx.scrollLeft = L * JSC;
  };
  go();
  requestAnimationFrame(() => requestAnimationFrame(go));
}
$("#jzFit").onclick = () => fitWidth();
$("#jzStage").onclick = () => setStageView(!STAGE_VIEW);
$("#jzAll").onclick = () => {
  COLLAPSED.clear();
  relayout();
};
$("#jzNone").onclick = () => {
  JCOLS.forEach((_, i) => COLLAPSED.add(i));
  relayout();
};
$("#jhead").addEventListener("click", (e) => {
  const g = e.target.closest("[data-col]");
  if (g) toggleStage(+g.dataset.col);
});
$("#jmap").addEventListener(
  "click",
  (e) => {
    const g = e.target.closest("g[data-col]");
    if (g) {
      e.stopPropagation();
      toggleStage(+g.dataset.col);
    }
  },
  true,
);
{
  let d = null;
  jbx.addEventListener("pointerdown", (e) => {
    if (e.target.closest("[data-jid],[data-col]")) return;
    d = { x: e.clientX, y: e.clientY, l: jbx.scrollLeft, t: jbx.scrollTop };
    jbx.classList.add("dragging");
    jbx.setPointerCapture(e.pointerId);
  });
  jbx.addEventListener("pointermove", (e) => {
    if (!d) return;
    jbx.scrollLeft = d.l - (e.clientX - d.x);
    jbx.scrollTop = d.t - (e.clientY - d.y);
  });
  const end = () => {
    d = null;
    jbx.classList.remove("dragging");
  };
  /* the captured pointer sends its click to the box, not the svg, so a press without a drag clears the highlight here */
  jbx.addEventListener("pointerup", (e) => {
    if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4) focusJ(null);
    end();
  });
  jbx.addEventListener("pointercancel", end);
}

/* the maps can only be measured while visible, so the first fit happens when each one is shown */
function mapShown() {
  if ($("#p-map").hidden) return;
  if (!$("#journeyWrap").hidden && !journeyFitted && jbx.clientWidth > 50) {
    journeyFitted = true;
    if (jbx.clientWidth < 700) setJScale(0.5);
    else fitWidth();
  }
  if (!$("#diagramWrap").hidden && !diagramFitted && box.clientWidth > 50) {
    diagramFitted = true;
    fit();
  }
  if (!$("#explorerWrap").hidden) renderExplorer();
}

/* ---- finished projects become live boxes on the map ---- */
function overlaps(x, y, w, h) {
  return (
    [...BOXES, ...LIVE].some(
      (b) => Math.abs(b.x - x) < (b.w + w) / 2 + 8 && Math.abs(b.y - y) < (b.h + h) / 2 + 8,
    ) ||
    BANDS.some(
      (b) => x + w / 2 > FX(b.x1) && x - w / 2 < FX(b.x1) + 360 && y + h / 2 > b.y && y - h / 2 < b.y + 50,
    )
  );
} /* keeps clear of band titles */
const doneBuilds = () => QUEUE.filter((q) => q.status !== "saved" && addsToMap(q) && isDone(q));
function computeDone() {
  DONE_PLAYS = new Set(doneBuilds().flatMap((q) => [q.play, q.title].filter(Boolean).map(normL)));
}
function buildLive() {
  computeDone();
  LIVE.forEach((b) => delete jb[b.id]);
  LIVE = [];
  LIVE_E = [];
  HIDE = new Set();
  /* a running series with no sends in the last 6 months is left off the map */
  if (PERF && PERF.programs) {
    const sent = new Set(
      PERF.programs
        .filter(
          (p) =>
            ((p.windows && p.windows["180d"] && p.windows["180d"].totals) || p.totals || {}).delivered > 0,
        )
        .map((p) => p.box),
    );
    BOXES.forEach((b) => {
      if (b.em && b.k === "nurt" && !sent.has(b.id) && !b.always) HIDE.add(b.id);
    });
  }
  doneBuilds().forEach((q) => {
    const em =
      q.spec && /behav/i.test(q.spec.email_type || "")
        ? "behavioral"
        : q.spec && /promo/i.test(q.spec.email_type || "")
          ? "promo"
          : "nurture";
    /* a standalone idea box becomes the live program in the same spot */
    const ib = BOXES.find(
      (x) =>
        x.k === "idea" &&
        !PLAYS[x.id] &&
        !HIDE.has(x.id) &&
        (x.id === q.box || normL(x.label) === normL(q.play) || normL(x.label) === normL(q.title)),
    );
    if (ib) {
      HIDE.add(ib.id);
      const b = {
        ...ib,
        id: "live_" + q.id,
        k: "nurt",
        em: ib.em || em,
        label: (q.title || ib.label).slice(0, 32),
        sub: "live · built from queue",
        live: true,
        qid: q.id,
      };
      LIVE.push(b);
      jb[b.id] = b;
      JE.filter((e) => e.t === ib.id).forEach((e) => LIVE_E.push({ ...e, t: b.id, label: "" }));
      JE.filter((e) => e.f === ib.id).forEach((e) => LIVE_E.push({ ...e, f: b.id, label: "" }));
      return;
    }
    const step = jb[q.step];
    if (!step) return;
    const w = 200,
      h = 40;
    let y = step.y + step.h / 2 + 60,
      tries = 0;
    while (overlaps(step.x, y, w, h) && tries < 12) {
      y += 50;
      tries++;
    }
    const b = {
      id: "live_" + q.id,
      x: step.x,
      y,
      w,
      h,
      label: (q.title || "").slice(0, 30),
      sub: "live · built from queue",
      k: "nurt",
      bu: "all",
      em,
      live: true,
      qid: q.id,
    };
    LIVE.push(b);
    jb[b.id] = b;
    LIVE_E.push({
      f: q.step,
      t: b.id,
      label: "",
      col: "var(--muted)",
      dash: "2 5",
      pts: [side(step, "B"), side(b, "T")],
    });
  });
}

function redraw() {
  applyStageLayout();
  computeFlags();
  buildLive();
  drawJourney();
  if (!drawer.hidden && lastJ) focusJ(lastJ);
}
