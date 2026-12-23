"use strict";

/* ---------------- FLOW DIAGRAM ---------------- */
const W = MAP_SIZE.w,
  H = MAP_SIZE.h,
  svg = $("#map"),
  NS = "http://www.w3.org/2000/svg";
svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
function el(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}

function drawMap() {
  svg.innerHTML = "";
  const defs = el("defs", {}, svg);
  [
    ["solid", "var(--muted)"],
    ["fast", "var(--entry)"],
    ["back", "var(--risk)"],
    ["play", "var(--play)"],
    ["dashed", "var(--gap)"],
  ].forEach(([k, c]) => {
    const m = el(
      "marker",
      {
        id: "ar-" + k,
        viewBox: "0 0 10 10",
        refX: "9",
        refY: "5",
        markerWidth: "7",
        markerHeight: "7",
        orient: "auto-start-reverse",
      },
      defs,
    );
    el("path", { d: "M0,0 L10,5 L0,10 z", fill: c }, m);
  });
  // column bands
  COLS.forEach((c, i) => {
    el("rect", { x: c.x, y: 0, width: c.w, height: H, fill: i % 2 ? "var(--surface)" : "var(--sunk)" }, svg);
    const t = el(
      "text",
      {
        x: c.x + c.w / 2,
        y: 30,
        "text-anchor": "middle",
        "font-size": "15",
        "font-weight": "700",
        fill: "var(--teal-ink)",
      },
      svg,
    );
    el("rect", { x: c.x + 6, y: 10, width: c.w - 12, height: 30, rx: 4, fill: "var(--teal)" }, svg);
    svg.appendChild(t);
    t.textContent = c.label.toLowerCase();
    t.setAttribute("style", "font-family:var(--f-display)");
  });
  LANES.forEach((l) => {
    el(
      "rect",
      { x: 0, y: l.y, width: W, height: l.h, fill: "none", stroke: "var(--line)", "stroke-dasharray": "2 4" },
      svg,
    );
    const t = el(
      "text",
      { x: 10, y: l.y + 14, "font-size": "10", "letter-spacing": "1.2", fill: "var(--muted)" },
      svg,
    );
    t.textContent = l.label;
    t.setAttribute("style", "font-family:var(--f-mono)");
  });
  OWNERS.forEach((o) => {
    el(
      "rect",
      { x: o.x + 6, y: H - 46, width: o.w - 12, height: 30, rx: 4, fill: "none", stroke: "var(--stage)" },
      svg,
    );
    const t = el(
      "text",
      {
        x: o.x + o.w / 2,
        y: H - 26,
        "text-anchor": "middle",
        "font-size": "12",
        "font-weight": "600",
        fill: "var(--stage)",
      },
      svg,
    );
    t.textContent = "Owner: " + o.label;
  });
  // edges
  const eg = el("g", {}, svg),
    lg = el("g", {}, svg);
  EDGES.forEach(([f, t, label, style, o = {}]) => {
    const a = nodeById[f],
      b = nodeById[t];
    const [p, q] = anchor(a, b, o);
    const pts = route(p, q, o);
    const col = {
      solid: "var(--muted)",
      fast: "var(--entry)",
      back: "var(--risk)",
      play: "var(--play)",
      dashed: "var(--gap)",
    }[style];
    const path = el(
      "path",
      {
        class: "edge",
        d: roundPath(pts, 16),
        fill: "none",
        stroke: col,
        "stroke-width": style === "solid" ? 2.2 : 1.8,
        "stroke-dasharray": style === "dashed" ? "6 5" : style === "back" ? "1 0" : "",
        "marker-end": `url(#ar-${style})`,
        opacity: style === "solid" ? 0.9 : 0.75,
      },
      eg,
    );
    path.dataset.f = f;
    path.dataset.t = t;
    if (label) {
      const m = labelAt(pts, o);
      if (p.dir[1] === 0 && Math.abs(q.y - p.y) < 4 && Math.abs(q.x - p.x) < 120) {
        m.y = p.y + 46;
        el(
          "line",
          {
            x1: m.x,
            y1: p.y + 3,
            x2: m.x,
            y2: m.y - 9,
            stroke: col,
            "stroke-width": 1,
            "stroke-dasharray": "2 2",
          },
          lg,
        ).dataset.f = f;
      }
      const g = el("g", { class: "elabel" }, lg);
      g.dataset.f = f;
      g.dataset.t = t;
      const tw = label.length * 5.9 + 12;
      el(
        "rect",
        {
          x: m.x - tw / 2,
          y: m.y - 9,
          width: tw,
          height: 18,
          rx: 9,
          fill: "var(--surface)",
          stroke: col,
          "stroke-width": 1,
        },
        g,
      );
      const tx = el(
        "text",
        { x: m.x, y: m.y + 4, "text-anchor": "middle", "font-size": "10.5", fill: "var(--ink)" },
        g,
      );
      tx.textContent = label;
    }
  });
  // nodes
  const ng = el("g", {}, svg);
  NODES.forEach((n) => {
    const g = el(
      "g",
      {
        class: "node",
        tabindex: "0",
        role: "button",
        "aria-label": `${n.label}. ${KLABEL[n.kind]}. Open details`,
      },
      ng,
    );
    g.dataset.id = n.id;
    const col = KCOLOR[n.kind];
    el(
      "rect",
      {
        class: "body",
        x: n.x - n.w / 2,
        y: n.y - n.h / 2,
        width: n.w,
        height: n.h,
        rx:
          n.kind === "stage"
            ? 10
            : n.kind === "program" || n.kind === "missing" || n.kind === "segment"
              ? 4
              : 22,
        fill: n.kind === "missing" ? "var(--surface)" : `color-mix(in srgb, ${col} 13%, var(--surface))`,
        stroke: col,
        "stroke-width": 2,
        "stroke-dasharray": n.kind === "missing" ? "6 4" : "",
      },
      g,
    );
    const t = el(
      "text",
      {
        x: n.x,
        y: n.y - (n.sub ? 4 : -4),
        "text-anchor": "middle",
        "font-size": n.track ? "12" : "13.5",
        "font-weight": "700",
        fill: "var(--ink)",
      },
      g,
    );
    t.textContent = n.label;
    if (n.sub) {
      const s = el(
        "text",
        { x: n.x, y: n.y + 14, "text-anchor": "middle", "font-size": "11", fill: "var(--muted)" },
        g,
      );
      s.textContent = n.sub;
    }
    if (typeof n.count === "number") {
      const txt = fmt(n.count),
        tw = txt.length * 7 + 14;
      el("rect", { x: n.x - tw / 2, y: n.y + n.h / 2 - 9, width: tw, height: 18, rx: 9, fill: col }, g);
      const c = el(
        "text",
        {
          x: n.x,
          y: n.y + n.h / 2 + 4,
          "text-anchor": "middle",
          "font-size": "11",
          "font-weight": "600",
          fill: "var(--surface)",
        },
        g,
      );
      c.textContent = txt;
      c.setAttribute("style", "font-family:var(--f-mono)");
    }
    const gc = gapsFor(n.id).length;
    if (gc) {
      el("circle", { cx: n.x + n.w / 2 - 2, cy: n.y - n.h / 2 + 2, r: 10, fill: "var(--gap)" }, g);
      const c = el(
        "text",
        {
          x: n.x + n.w / 2 - 2,
          y: n.y - n.h / 2 + 6,
          "text-anchor": "middle",
          "font-size": "11",
          "font-weight": "700",
          fill: "var(--surface)",
        },
        g,
      );
      c.textContent = gc;
    }
    const ib = el("g", { class: "ibadge" }, g);
    ib.dataset.id = n.id;
    g.addEventListener("click", () => openNode(n.id));
    g.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openNode(n.id);
      }
    });
  });
  updateIdeaBadges();
}
function updateIdeaBadges() {
  svg.querySelectorAll("g.ibadge").forEach((b) => {
    b.innerHTML = "";
    const n = nodeById[b.dataset.id];
    const c = ideas.filter((i) => i.stage === n.id).length;
    if (!c) return;
    el("circle", { cx: n.x - n.w / 2 + 2, cy: n.y - n.h / 2 + 2, r: 10, fill: "var(--play)" }, b);
    const t = el(
      "text",
      {
        x: n.x - n.w / 2 + 2,
        y: n.y - n.h / 2 + 6,
        "text-anchor": "middle",
        "font-size": "11",
        "font-weight": "700",
        fill: "var(--surface)",
      },
      b,
    );
    t.textContent = c;
  });
  $("#ideaCountTab").textContent = ideas.length ? `(${ideas.length})` : "";
}
drawMap();
$("#focusSel").insertAdjacentHTML(
  "beforeend",
  [...PATHS, ["gaps", "Only stages with gaps"]]
    .map(([k, l]) => `<option value="${k}">${esc(l)}</option>`)
    .join(""),
);

// zoom & pan
let zoom = 1;
const box = $("#mapbox");
let diagramFitted = false;
function setZoom(z) {
  zoom = Math.max(0.35, Math.min(1.6, z));
  svg.style.width = W * zoom + "px";
  svg.style.height = H * zoom + "px";
}
function fit() {
  setZoom(Math.max(0.55, (box.clientWidth - 4) / W));
}
$("#zIn").onclick = () => setZoom(zoom * 1.2);
$("#zOut").onclick = () => setZoom(zoom / 1.2);
$("#zFit").onclick = fit;
{
  let d = null;
  box.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".node")) return;
    d = { x: e.clientX, y: e.clientY, l: box.scrollLeft, t: box.scrollTop };
    box.classList.add("dragging");
    box.setPointerCapture(e.pointerId);
  });
  box.addEventListener("pointermove", (e) => {
    if (!d) return;
    box.scrollLeft = d.l - (e.clientX - d.x);
    box.scrollTop = d.t - (e.clientY - d.y);
  });
  const end = () => {
    d = null;
    box.classList.remove("dragging");
  };
  box.addEventListener("pointerup", end);
  box.addEventListener("pointercancel", end);
}
// focus/highlight
function highlight(ids) {
  const set = new Set(ids || []);
  svg.classList.toggle("dim", !!ids);
  svg.querySelectorAll(".node").forEach((g) => g.classList.toggle("hl", set.has(g.dataset.id)));
  svg
    .querySelectorAll("path.edge, g.elabel")
    .forEach((p) => p.classList.toggle("hl", set.has(p.dataset.f) && set.has(p.dataset.t)));
}
$("#focusSel").addEventListener("change", (e) => {
  const v = e.target.value;
  if (!v) return highlight(null);
  if (v === "gaps")
    return highlight(NODES.filter((n) => gapsFor(n.id).length || n.kind === "missing").map((n) => n.id));
  highlight(NODES.filter((n) => (n.groups || []).includes(v)).map((n) => n.id));
});

/* ---------------- DETAILS DRAWER ---------------- */
const drawer = $("#drawer");
let openId = null;
function openNode(id) {
  openId = id;
  lastJ = null;
  const n = nodeById[id];
  svg.querySelectorAll(".node").forEach((g) => g.classList.toggle("sel", g.dataset.id === id));
  $("#dEyebrow").textContent = KLABEL[n.kind];
  $("#dTitle").textContent = n.label;
  renderDrawer();
  drawer.hidden = false;
  $("#dClose").focus();
}
function renderDrawer() {
  if (!openId) return;
  const n = nodeById[openId];
  const progs = (n.programs || []).map((p) => progById[p]).filter(Boolean);
  const gaps = gapsFor(n.id);
  const myIdeas = ideas.filter((i) => i.stage === n.id);
  const linked = EDGES.filter((e) => e[0] === n.id || e[1] === n.id).map((e) =>
    e[0] === n.id ? ["→", e[1], e[2]] : ["←", e[0], e[2]],
  );
  $("#dBody").innerHTML = markup`
    <p style="margin:0">${esc(n.def)}</p>
    <dl>
      ${
        n.count != null
          ? markup`
            <dt>Contacts</dt>
            <dd class="mono">
              ${typeof n.count === "number" ? fmt(n.count) : esc(n.count)} <span class="muted">(${SNAP})</span>
            </dd>
          `
          : ""
      }
      ${n.entry ? `<dt>Enters when</dt><dd>${esc(n.entry)}</dd>` : ""}
      ${n.exit ? `<dt>Leaves when</dt><dd>${esc(n.exit)}</dd>` : ""}
      ${n.owner ? `<dt>Owner</dt><dd>${esc(n.owner)}</dd>` : ""}
      ${n.scoring ? `<dt>Scoring</dt><dd>${esc(n.scoring)}</dd>` : ""}
      ${
        n.listenC
          ? markup`
            <dt>Listen: contact</dt>
            <dd>${esc(n.listenC)}</dd>
            <dt>Listen: site</dt>
            <dd>${esc(n.listenA)}</dd>
          `
          : ""
      }
    </dl>
    ${n.showTracks ? trackTree() : ""}
    ${
      linked.length
        ? markup`
          <div class="sect">
            <h3>Connected to</h3>
            <div style="display:flex;flex-wrap:wrap;gap:6px">
              ${linked
                .map(
                  ([d, id, l]) => markup`
                    <button class="btn small" data-go="${id}">
                      ${d} ${esc(nodeById[id].label)}${l ? ` <span class="muted">· ${esc(l)}</span>` : ""}
                    </button>
                  `,
                )
                .join("")}
            </div>
          </div>
        `
        : ""
    }
    ${
      progs.length
        ? markup`
          <div class="sect">
            <h3>Programs here</h3>
            <ul>
              ${progs
                .map(
                  (p) => markup`
                    <li>
                      <b>${esc(p.name)}</b> <span class="muted">· ${esc(p.sys)} · ${esc(p.aud)}</span> ${statusChip(p.status)}
                    </li>
                  `,
                )
                .join("")}
            </ul>
          </div>
        `
        : n.kind === "stage" || n.kind === "exit"
          ? `<div class="sect"><h3>Programs here</h3><p class="muted" style="margin:0">None found.</p></div>`
          : ""
    }
    ${
      gaps.length
        ? markup`
          <div class="sect">
            <h3>Gaps</h3>
            ${gaps
              .map(
                (g) => markup`
                  <div class="card gap sev-${g.sev}" style="padding:10px 12px">
                    <b>${esc(g.title)}</b>
                    <p class="muted" style="font-size:13px">${esc(g.ev)}</p>
                  </div>
                `,
              )
              .join("")}
          </div>
        `
        : ""
    }
    <div class="sect">
      <h3>Team ideas (${myIdeas.length})</h3>
      ${
        myIdeas.length
          ? myIdeas
              .map(
                (i) => markup`
                  <div style="font-size:13px">• <b>${esc(i.title)}</b> ${statusChip(i.status || "new")}</div>
                `,
              )
              .join("")
          : `<p class="muted" style="margin:0">No ideas for this stage yet.</p>`
      }
      <div><button class="btn primary small" data-addidea="${n.id}">Add an idea for this stage</button></div>
    </div>
  `;
}
$("#dBody").addEventListener("click", (e) => {
  const dt = e.target.closest("[data-dtab]");
  if (dt) {
    DTAB = dt.dataset.dtab;
    $("#dBody")
      .querySelectorAll("[data-dtab]")
      .forEach((b) => b.setAttribute("aria-selected", String(b === dt)));
    $("#dBody")
      .querySelectorAll("[data-dpane]")
      .forEach((p) => {
        p.hidden = p.dataset.dpane !== DTAB;
      });
    return;
  }
  const wb = e.target.closest("[data-win]");
  if (wb) {
    WIN = wb.dataset.win;
    if (lastJ) openJ(lastJ);
    renderOpt();
    return;
  }
  const vb = e.target.closest("[data-viewbrief]");
  if (vb) {
    viewBrief(vb.dataset.viewbrief);
    return;
  }
  const op = e.target.closest("[data-optimize]");
  if (op) {
    openRecoModal(op.dataset.optimize);
    return;
  }
  const rp = e.target.closest("[data-rmplay]");
  if (rp) {
    removePlay(rp.dataset.box, rp.dataset.rmplay, rp);
    return;
  }
  const rs = e.target.closest("[data-restoreplay]");
  if (rs) {
    restorePlay(rs.dataset.box, rs.dataset.restoreplay);
    return;
  }
  const gp = e.target.closest("[data-genplays]");
  if (gp) {
    generatePlays(gp.dataset.genplays);
    return;
  }
  if (e.target.id === "genStop") {
    genCtl && genCtl.abort();
    return;
  }
  const it = e.target.closest("[data-ideatext]");
  if (it) {
    startIdea(it.dataset.ideanode, it.dataset.ideatext);
    return;
  }
  const go = e.target.closest("[data-go]");
  if (go) return openNode(go.dataset.go);
  const add = e.target.closest("[data-addidea]");
  if (add) addTeamIdea(add.dataset.addidea);
});

function closeDrawer() {
  drawer.hidden = true;
  openId = null;
  lastJ = null;
  svg.querySelectorAll(".node.sel").forEach((g) => g.classList.remove("sel"));
  focusJ(null);
}
$("#dClose").onclick = closeDrawer;
const modalOpen = () => !!document.querySelector(".modal:not([hidden])");
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !drawer.hidden && !modalOpen()) {
    closeDrawer();
    e.stopImmediatePropagation();
  }
});
