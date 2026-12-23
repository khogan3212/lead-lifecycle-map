"use strict";

/* ---------------- STAGE EXPLORER: segments and plays per stage ----------------
   run = running today · idea = suggestion · gap = exists but empty or missing */
const PK = {
  run: { c: "var(--play)", tag: "RUNNING" },
  idea: { c: "var(--entry)", tag: "IDEA", dash: "5 4" },
  gap: { c: "var(--gap)", tag: "EMPTY / MISSING", dash: "5 4" },
};
function fbox({ x, y, w, h, col, dash, fill = 12, lines, sub, tag, attrs = "", bold = true }) {
  let o = markup`
    <g ${attrs}>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7"
      fill="${dash ? "var(--surface)" : `color-mix(in srgb, ${col} ${fill}%, var(--surface))`}"
      stroke="${col}" stroke-width="1.8" ${dash ? `stroke-dasharray="${dash}"` : ""}/>
  `;
  const n = lines.length + (sub ? 1 : 0),
    lh = 13.5,
    y0 = y + h / 2 - (n * lh) / 2 + 10.5;
  lines.forEach((l, i) => {
    o += markup`
      <text x="${x + 10}" y="${y0 + i * lh}" font-size="12" ${bold ? 'font-weight="650"' : ""}
        fill="var(--ink)">
        ${esc(l)}
      </text>
    `;
  });
  if (sub)
    o += markup`
      <text x="${x + 10}" y="${y0 + lines.length * lh}" font-size="10.5" fill="var(--muted)">
        ${esc(sub)}
      </text>
    `;
  if (tag)
    o += markup`
      <text x="${x + w - 8}" y="${y - 4}" font-size="9" font-weight="700" letter-spacing=".08em"
        text-anchor="end" fill="${col}" style="font-family:var(--f-mono)">
        ${tag}
      </text>
    `;
  return o + `</g>`;
}
function fpath(pts, col, dash, mk) {
  return markup`
    <path d="${roundPath(pts, 12)}" fill="none" stroke="${col}" stroke-width="1.7"
      ${dash ? `stroke-dasharray="${dash}"` : ""} ${mk ? `marker-end="url(#${mk})"` : ""} opacity=".85"/>
  `;
}
function stageFlow(i) {
  const focus = NODES.filter(
    (n) => phaseOf(n) === i && !n.track && (n.kind === "stage" || n.kind === "exit"),
  );
  if (!focus.length) return "";
  const X = { inp: 4, stg: 196, seg: 418, play: 640, out: 880 },
    W = { inp: 150, stg: 180, seg: 186, play: 200, out: 116 },
    RH = 56,
    BH = 44;
  const mk = "fa" + i;
  let y = 16,
    o = "";
  const outPill = (id, x, yc) => {
    const t = nodeById[id];
    return fbox({
      x,
      y: yc - 15,
      w: W.out,
      h: 30,
      col: KCOLOR[t.kind],
      fill: 10,
      lines: [clip("→ " + t.label, 17)],
      bold: false,
      attrs: `data-jump="${t.id}" style="cursor:pointer" role="button" tabindex="0"`,
    });
  };
  focus.forEach((n, gi) => {
    const ins = [
      ...new Set(
        EDGES.filter((e) => e[1] === n.id && !["program", "missing"].includes(nodeById[e[0]].kind)).map(
          (e) => e[0],
        ),
      ),
    ];
    const rows = SEGMAP[n.id]
      ? SEGMAP[n.id]
      : [
          ...progsFor(n).map((p) => ({
            p: p.name,
            k: p.status === "Proposed" ? "idea" : p.status === "Empty" ? "gap" : "run",
          })),
          ...gapsFor(n.id).map((g) => ({ p: g.ideas[0], k: "idea" })),
        ];
    const covered = new Set(rows.filter((r) => r.to).map((r) => r.to));
    const outsE = [
      ...new Set(
        EDGES.filter(
          (e) =>
            e[0] === n.id && !["program", "missing"].includes(nodeById[e[1]].kind) && !nodeById[e[1]].track,
        ).map((e) => e[1]),
      ),
    ].filter((t) => !covered.has(t));
    const nR = Math.max(rows.length, ins.length, 1),
      top = y,
      gh = nR * RH,
      cy = top + gh / 2,
      col = KCOLOR[n.kind];
    if (gi)
      o += markup`
        <line x1="0" x2="1000" y1="${top - 10}" y2="${top - 10}" stroke="var(--line)" stroke-dasharray="2 4"/>
      `;
    ins.forEach((id, k) => {
      const iy = top + (gh - ins.length * RH) / 2 + k * RH + RH / 2,
        t = nodeById[id];
      o += fpath(
        [
          { x: X.inp + W.inp, y: iy },
          { x: (X.inp + W.inp + X.stg) / 2, y: iy },
          { x: (X.inp + W.inp + X.stg) / 2, y: cy },
          { x: X.stg, y: cy },
        ],
        "var(--muted)",
        "",
        mk,
      );
      o += fbox({
        x: X.inp,
        y: iy - 15,
        w: W.inp,
        h: 30,
        col: KCOLOR[t.kind],
        fill: 10,
        lines: [clip(t.label, 21)],
        bold: false,
        attrs: `data-jump="${t.id}" style="cursor:pointer" role="button" tabindex="0"`,
      });
    });
    rows.forEach((r, k) => {
      const ry = top + k * RH + RH / 2,
        pk = PK[r.k] || PK.run;
      const px = r.l ? X.play : X.seg,
        pw = r.l ? W.play : W.seg + W.play + (X.play - X.seg - W.seg);
      o += fpath(
        [
          { x: X.stg + W.stg, y: cy },
          { x: X.stg + W.stg + 18, y: cy },
          { x: X.stg + W.stg + 18, y: ry },
          { x: r.l ? X.seg : px, y: ry },
        ],
        col,
        "",
        mk,
      );
      if (r.l) {
        o += fbox({
          x: X.seg,
          y: ry - BH / 2,
          w: W.seg,
          h: BH,
          col: "var(--seg)",
          lines: [clip(r.l, 25)],
          sub: r.s ? clip(r.s, 31) : "",
        });
        o += fpath(
          [
            { x: X.seg + W.seg, y: ry },
            { x: X.play, y: ry },
          ],
          pk.c,
          pk.dash,
          mk,
        );
      }
      const ideaAttr =
        r.k === "idea"
          ? `data-ideanode="${n.id}" data-ideatext="${esc(r.p)}" style="cursor:pointer" role="button" tabindex="0"`
          : "";
      o += fbox({
        x: px,
        y: ry - BH / 2,
        w: pw,
        h: BH,
        col: pk.c,
        dash: pk.dash,
        lines: wrap2(r.p, r.l ? 29 : 58),
        tag: k === 0 || rows[k - 1].k !== r.k ? pk.tag : "",
        attrs: ideaAttr,
        bold: false,
      });
      if (r.to && nodeById[r.to]) {
        o += fpath(
          [
            { x: px + pw, y: ry },
            { x: X.out - 6, y: ry },
          ],
          pk.c,
          pk.dash,
          mk,
        );
        o += outPill(r.to, X.out, ry);
      }
    });
    // stage box drawn last so connectors tuck under it
    o += fbox({
      x: X.stg,
      y: cy - 30,
      w: W.stg,
      h: 60,
      col,
      fill: 16,
      lines: [clip(n.label, 24)],
      sub: typeof n.count === "number" ? fmt(n.count) + " contacts" : clip(n.sub, 28),
      attrs: `data-jump="${n.id}"`,
    });
    y = top + gh;
    if (outsE.length) {
      const sx = X.stg + W.stg / 2;
      let by = y + 22;
      for (let c = 0; c < outsE.length; c += 4) {
        const chunk = outsE.slice(c, c + 4),
          lastX = X.seg + (chunk.length - 1) * 150 + W.out / 2;
        o += fpath(
          [
            { x: sx, y: cy + 30 },
            { x: sx, y: by },
            { x: lastX, y: by },
          ],
          "var(--muted)",
          "",
          "",
        );
        if (c === 0)
          o += markup`
            <text x="${sx + 8}" y="${by - 6}" font-size="10" fill="var(--muted)"
              style="font-family:var(--f-mono)">
              ALSO FLOWS TO
            </text>
          `;
        chunk.forEach((id, j) => {
          o += outPill(id, X.seg + j * 150, by);
        });
        by += 40;
      }
      y = by - 10;
    }
    y += 26;
  });
  const defs = markup`
    <defs>
      <marker id="${mk}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6"
        orient="auto-start-reverse">
        <path d="M0,0 L10,5 L0,10 z" fill="var(--muted)"/>
      </marker>
    </defs>
  `;
  const heads = [
    ["From", X.inp],
    ["Stage", X.stg],
    ["Segments", X.seg],
    ["Play for each segment", X.play],
    ["Goes to", X.out],
  ]
    .map(
      ([t, x]) =>
        markup`
          <text x="${x}" y="10" font-size="9.5" letter-spacing=".1em" fill="var(--muted)"
            style="font-family:var(--f-mono)">
            ${t.toUpperCase()}
          </text>
        `,
    )
    .join("");
  return markup`
    <svg class="sflow" viewBox="0 0 1000 ${y}" width="100%" style="min-width:820px;display:block" role="img"
      aria-label="Segments and flows for ${esc(COLS[i].label)}">
      ${defs}${heads}${o}
    </svg>
  `;
}
const FLOW_LEGEND = markup`
  <div class="legend" style="margin-bottom:6px">
    <span><i style="border-color:var(--seg)"></i>Segment</span>
    <span><i style="border-color:var(--play)"></i>Running today</span>
    <span><i style="border-color:var(--entry);border-style:dashed"></i>Idea (click to add to the board)</span>
    <span><i style="border-color:var(--gap);border-style:dashed"></i>Empty or missing</span>
  </div>
`;

const phaseOf = (n) => n.phase ?? COLS.findIndex((c) => n.x >= c.x && n.x < c.x + c.w);
const ownerOf = (c) =>
  OWNERS.filter((o) => c.x < o.x + o.w && c.x + c.w > o.x)
    .map((o) => o.label)
    .join(" · ");
const XW = { collapsed: "46px", normal: "230px", expanded: "600px" };
let xstate = COLS.map((_, i) => (i === 1 ? "expanded" : "normal"));
try {
  const s = JSON.parse(store.get("explorer") || "null");
  if (Array.isArray(s) && s.length === COLS.length && s.every((x) => XW[x])) xstate = s;
} catch (e) {}
const xgrid = $("#xgrid"),
  xbox = $("#xbox");
const saveX = () => store.set("explorer", JSON.stringify(xstate));
function progsFor(n) {
  const ids = new Set(n.programs || []);
  PROGRAMS.forEach((p) => {
    if (p.stage === n.id) ids.add(p.id);
  });
  return [...ids].map((id) => progById[id]).filter(Boolean);
}
function cardDetail(n) {
  const outs = EDGES.filter((e) => e[0] === n.id),
    ins = EDGES.filter((e) => e[1] === n.id);
  const progs = progsFor(n),
    gaps = gapsFor(n.id),
    my = ideas.filter((i) => i.stage === n.id);
  const flow = (e, dir) => {
    const id = dir === "out" ? e[1] : e[0];
    return markup`
      <button class="btn small" data-jump="${id}">
        ${dir === "out" ? "→" : "←"} ${esc(nodeById[id].label)}
        ${e[2] ? ` <span class="muted">· ${esc(e[2])}</span>` : ""}
      </button>
    `;
  };
  return markup`
    <div class="xd">
      <p>${esc(n.def)}</p>
      <dl>
        ${
          n.count != null
            ? markup`
              <dt>Contacts</dt>
              <dd class="mono">${typeof n.count === "number" ? fmt(n.count) : esc(n.count)}</dd>
            `
            : ""
        }
        ${n.entry ? `<dt>Enters when</dt><dd>${esc(n.entry)}</dd>` : ""}
        ${n.exit ? `<dt>Leaves when</dt><dd>${esc(n.exit)}</dd>` : ""}
        ${n.owner ? `<dt>Owner</dt><dd>${esc(n.owner)}</dd>` : ""}
        ${n.scoring ? `<dt>Scoring</dt><dd>${esc(n.scoring)}</dd>` : ""}
        ${n.mail ? `<dt>HubSpot</dt><dd>${n.mail}</dd>` : ""}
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
        ins.length || outs.length
          ? markup`
            <div>
              <h4>Flows</h4>
              <div class="xflows">
                ${ins.map((e) => flow(e, "in")).join("")}${outs.map((e) => flow(e, "out")).join("")}
              </div>
            </div>
          `
          : ""
      }
      ${
        n.kind !== "program" && n.kind !== "missing"
          ? markup`
            <div>
              <h4>Programs (${progs.length})</h4>
              ${
                progs.length
                  ? markup`
                    <ul>
                      ${progs
                        .map(
                          (p) => markup`
                            <li>
                              <b>${esc(p.name)}</b> <span class="muted">· ${esc(p.sys)} · ${esc(p.aud)}</span> ${statusChip(p.status)}
                              ${p.tracks ? trackTree() : ""}
                            </li>
                          `,
                        )
                        .join("")}
                    </ul>
                  `
                  : `<p class="muted">None found.</p>`
              }
            </div>
          `
          : ""
      }
      ${
        gaps.length
          ? markup`
            <div style="display:grid;gap:6px">
              <h4>Gaps (${gaps.length})</h4>
              ${gaps
                .map(
                  (g) => markup`
                    <div class="xgap sev-${g.sev}">
                      <b>${esc(g.title)}</b>
                      <p class="muted" style="font-size:12.5px">${esc(g.ev)}</p>
                      <ul style="font-size:12.5px">
                        ${g.ideas
                          .map(
                            (t, i) => markup`
                              <li>
                                ${esc(t)} <button class="btn small" data-seed="${g.id}" data-i="${i}">Add idea</button>
                              </li>
                            `,
                          )
                          .join("")}
                      </ul>
                    </div>
                  `,
                )
                .join("")}
            </div>
          `
          : ""
      }
      <div>
        <h4>Team ideas (${my.length})</h4>
        ${my
          .map(
            (i) => markup`
              <div>
                • ${esc(i.title)} ${statusChip(i.status || "new")} <span class="muted">▲ ${(i.votes || []).length}</span>
              </div>
            `,
          )
          .join("")}
        <div style="margin-top:4px">
          <button class="btn small primary" data-addidea="${n.id}">Add an idea here</button>
        </div>
      </div>
    </div>
  `;
}
function trackTree() {
  return markup`
    <div class="vtree">
      <div class="vroot">${esc(SERIES_NAME)}</div>
      <ul>
        ${TRACKS.map(
          (t) => markup`
            <li>
              <div><b>${esc(t.name)}</b> <span class="chip c-play">${fmt(t.active)} active</span></div>
              <div class="muted">
                Segment: ${esc(t.rule)} <span class="chip ${t.src === "inferred" ? "c-entry" : "c-stage"}">${esc(t.src)}</span>
              </div>
              <div class="mono" style="font-size:11.5px">${esc(t.aud)} · ${esc(t.status)}</div>
            </li>
          `,
        ).join("")}
      </ul>
    </div>
  `;
}
function renderExplorer() {
  const sl = xbox.scrollLeft,
    st = xbox.scrollTop;
  // expanded stages share the room left after collapsed strips, leaving the next stage peeking in
  const nc = xstate.filter((s) => s === "collapsed").length,
    ne = xstate.filter((s) => s === "expanded").length || 1;
  const room = (xbox.clientWidth || 1000) - 32 - nc * 46 - (xstate.some((s) => s === "normal") ? 200 : 0);
  const ew = Math.round(Math.max(380, Math.min(1120, room / ne)));
  xgrid.style.gridTemplateColumns =
    "32px " + xstate.map((s) => (s === "expanded" ? ew + "px" : XW[s])).join(" ");
  let h = `<div class="xcorner"></div>`;
  COLS.forEach((c, i) => {
    const s = xstate[i],
      nodes = NODES.filter((n) => phaseOf(n) === i && !n.track);
    const g = new Set(nodes.flatMap((n) => gapsFor(n.id).map((x) => x.id))).size;
    const cnt = nodes
      .filter((n) => n.y === CORE_Y && typeof n.count === "number")
      .reduce((a, n) => a + n.count, 0);
    if (s === "collapsed") {
      h += markup`
        <div class="xhead collapsed" data-col="${i}" title="Expand ${esc(c.label)}">
          <button class="ttl" data-act="focus" data-col="${i}">${esc(c.label)}</button>
        </div>
      `;
      return;
    }
    h += markup`
      <div class="xhead" data-col="${i}">
        <button class="ttl" data-act="${s === "expanded" ? "shrink" : "focus"}" data-col="${i}"
          aria-expanded="${s === "expanded"}">
          ${esc(c.label)}
        </button>
        <div class="own">${esc(ownerOf(c))}</div>
        <div class="sum">
          ${cnt ? fmt(cnt) + " contacts · " : ""}${nodes.length} ${nodes.length === 1 ? "box" : "boxes"}
          ${g ? ` · ${g} ${g === 1 ? "gap" : "gaps"}` : ""}
        </div>
        <div class="acts">
          ${
            s === "expanded"
              ? markup`
                ${
                  i > 0 && xstate.slice(0, i).some((x) => x !== "collapsed")
                    ? `<button data-act="collapseLeft" data-col="${i}">◀ Collapse earlier</button>`
                    : ""
                }
                <button data-act="shrink" data-col="${i}">Shrink</button>
                ${i < COLS.length - 1 ? `<button data-act="next" data-col="${i}">Next stage →</button>` : ""}
              `
              : markup`
                <button data-act="focus" data-col="${i}">Expand</button>
                ${
                  i > 0
                    ? `<button data-act="collapseLeftOnly" data-col="${i}">◀ Collapse earlier</button>`
                    : ""
                }
              `
          }
        </div>
      </div>
    `;
  });
  h += `<div class="lanelbl"><span>Stage flow</span></div>`;
  COLS.forEach((c, i) => {
    const s = xstate[i],
      alt = i % 2 ? "" : " alt";
    if (s === "collapsed") h += `<div class="xcell collapsed${alt}" data-act="focus" data-col="${i}"></div>`;
    else if (s === "expanded")
      h += markup`
        <div class="xcell flowcell${alt}">
          ${FLOW_LEGEND}
          <div style="overflow-x:auto">
            ${stageFlow(i) || '<p class="muted">No stages here, only entry points.</p>'}
          </div>
        </div>
      `;
    else
      h += markup`
        <div class="xcell${alt}">
          <button class="btn small" data-act="focus" data-col="${i}">Show segments &amp; flows</button>
        </div>
      `;
  });
  XLANES.forEach((l, li) => {
    h += `<div class="lanelbl"><span>${esc(l.label)}</span></div>`;
    COLS.forEach((c, i) => {
      const s = xstate[i],
        nodes = NODES.filter((n) => phaseOf(n) === i && !n.track && l.ys.includes(n.y));
      const alt = i % 2 ? "" : " alt";
      if (s === "collapsed") {
        h += markup`
          <div class="xcell collapsed${alt}" data-act="focus" data-col="${i}">
            ${nodes
              .map(
                (n) => markup`
                  <span class="xdot ${n.kind === "missing" ? "missing" : ""}" style="--k:${KCOLOR[n.kind]}"
                    title="${esc(n.label)}"></span>
                `,
              )
              .join("")}
          </div>
        `;
        return;
      }
      h += markup`
        <div class="xcell${alt}${s === "expanded" ? " exp" : ""}">
          ${nodes
            .map((n) => {
              const gc = gapsFor(n.id).length,
                ic = ideas.filter((x) => x.stage === n.id).length;
              const meta = markup`
                <div class="xmeta">
                  ${
                    typeof n.count === "number"
                      ? `<span class="chip" style="color:${KCOLOR[n.kind]}">${fmt(n.count)}</span>`
                      : ""
                  }
                  ${gc ? `<span class="chip c-gap">● ${gc} gap${gc > 1 ? "s" : ""}</span>` : ""}
                  ${ic ? `<span class="chip c-play">✎ ${ic}</span>` : ""}
                </div>
              `;
              const head = markup`
                <div class="lab">${esc(n.label)}</div>
                <div class="sub">${esc(n.sub || "")}</div>${meta}
              `;
              const cls = `xcard ${n.kind === "missing" ? "missing" : ""}`,
                sty = `--k:${KCOLOR[n.kind]}`;
              return s === "expanded"
                ? `<div class="${cls}" style="${sty}" data-node="${n.id}">${head}${cardDetail(n)}</div>`
                : markup`
                  <button class="${cls}" style="${sty}" data-node="${n.id}" data-act="focusNode">
                    ${head}
                  </button>
                `;
            })
            .join("")}
        </div>
      `;
    });
  });
  xgrid.innerHTML = h;
  xbox.scrollLeft = sl;
  xbox.scrollTop = st;
}
function scrollToCol(i) {
  setTimeout(() => {
    const hd = xgrid.querySelector(`.xhead[data-col="${i}"]`);
    if (hd)
      xbox.scrollTo({
        left: Math.max(
          0,
          hd.offsetLeft - 32 - xstate.slice(0, i).filter((s) => s === "collapsed").length * 46,
        ),
        behavior: "smooth",
      });
  }, 340);
}
function focusCol(i) {
  xstate = xstate.map((_, j) => (j < i ? "collapsed" : j === i ? "expanded" : "normal"));
  saveX();
  renderExplorer();
  scrollToCol(i);
}
function focusNodeX(id) {
  const n = nodeById[id];
  const i = phaseOf(n);
  focusCol(i);
  setTimeout(() => {
    const c = xgrid.querySelector(`.xcard[data-node="${id}"]`);
    if (!c) return;
    c.classList.add("flash");
    const top = c.offsetTop - 60;
    xbox.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    setTimeout(() => c.classList.remove("flash"), 1600);
  }, 360);
}
xgrid.addEventListener("click", (e) => {
  const seed = e.target.closest("[data-seed]");
  if (seed) {
    const g = GAPS.find((x) => x.id === seed.dataset.seed);
    addTeamIdea(g.nodes[0], g.ideas[+seed.dataset.i], g.id);
    return;
  }
  const add = e.target.closest("[data-addidea]");
  if (add) {
    addTeamIdea(add.dataset.addidea);
    return;
  }
  const idn = e.target.closest("[data-ideatext]");
  if (idn) {
    addTeamIdea(idn.dataset.ideanode, idn.dataset.ideatext);
    return;
  }
  const j = e.target.closest("[data-jump]");
  if (j) {
    focusNodeX(j.dataset.jump);
    return;
  }
  const a = e.target.closest("[data-act]");
  if (!a) return;
  const i = +a.dataset.col,
    act = a.dataset.act;
  if (act === "focus") focusCol(i);
  else if (act === "focusNode") focusNodeX(a.dataset.node);
  else if (act === "shrink") {
    xstate[i] = "normal";
    saveX();
    renderExplorer();
  } else if (act === "next") focusCol(i + 1);
  else if (act === "collapseLeft" || act === "collapseLeftOnly") {
    xstate = xstate.map((s, j) => (j < i ? "collapsed" : s));
    saveX();
    renderExplorer();
    scrollToCol(i);
  }
});
function curFocus() {
  const e = xstate.indexOf("expanded");
  return e < 0 ? -1 : e;
}
$("#xNext").onclick = () => focusCol(Math.min(COLS.length - 1, curFocus() + 1));
$("#xPrev").onclick = () => focusCol(Math.max(0, (curFocus() < 0 ? 1 : curFocus()) - 1));
$("#xAll").onclick = () => {
  xstate = COLS.map(() => "normal");
  saveX();
  renderExplorer();
  xbox.scrollTo({ left: 0, behavior: "smooth" });
};
function setView(v) {
  $("#vJourney").setAttribute("aria-pressed", String(v === "j"));
  $("#vExplorer").setAttribute("aria-pressed", String(v === "x"));
  $("#vDiagram").setAttribute("aria-pressed", String(v === "d"));
  $("#journeyWrap").hidden = v !== "j";
  $("#explorerWrap").hidden = v !== "x";
  $("#xCtl").hidden = v !== "x";
  $("#diagramWrap").hidden = v !== "d";
  store.set("view", v);
  mapShown();
}
$("#vJourney").onclick = () => setView("j");
$("#vExplorer").onclick = () => setView("x");
$("#vDiagram").onclick = () => setView("d");
{
  let t;
  addEventListener("resize", () => {
    clearTimeout(t);
    t = setTimeout(mapShown, 150);
  });
}
// flow boxes are SVG groups with role=button, so they need their own keyboard handler
xgrid.addEventListener("keydown", (e) => {
  if ((e.key === "Enter" || e.key === " ") && e.target.matches("g[role=button]")) {
    e.preventDefault();
    e.target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  }
});
