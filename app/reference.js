"use strict";

/* ---------------- ALIGNMENT ---------------- */
{
  const cell = (v) => {
    const s = typeof v === "number" ? fmt(v) : String(v),
      q = s.startsWith("?");
    return markup`
      <td>
        <span class="cell-pill">${esc(q ? s.slice(1) : s)}</span>
        ${q ? ` <span class="chip c-entry">confirm</span>` : ""}
      </td>
    `;
  };
  $("#matrix").innerHTML = markup`
    <thead><tr><th></th>${STAGE_COLS.map((c) => `<th>${esc(c.h)}</th>`).join("")}</tr></thead>
    <tbody>
      ${[...MATRIX, MATRIX_COUNTS]
        .map(
          ([row, cells]) =>
            markup`
              <tr>
                <td>${esc(row)}</td>
                ${STAGE_COLS.map((c) =>
                  cells[c.k] != null ? cell(cells[c.k]) : `<td class="empty">·</td>`,
                ).join("")}
              </tr>
            `,
        )
        .join("")}
    </tbody>
  `;
  $("#actionList").innerHTML = ACTIONS.map(([t, d]) => `<li><b>${esc(t)}.</b> ${esc(d)}</li>`).join("");
  $("#proposedList").innerHTML = PROPOSED.map((p) => `<span class="chip c-stage">${esc(p)}</span>`).join("");
  $("#proposedNote").textContent = PROPOSED_NOTE;
}

/* ---------------- SCORING ---------------- */
$("#scoreEyebrow").textContent = SCORING_RULES.eyebrow;
$("#scoreHead").textContent = `${APP.passLabel} = Ready`;
$("#scoreWho").innerHTML = SCORING_RULES.who.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("");
$("#scoreDecay").innerHTML = SCORING_RULES.decay.map((x) => `<li>${esc(x)}</li>`).join("");
$("#scoreAfter").textContent = SCORING_RULES.after;
$("#tiers").innerHTML = TIERS.map(
  (t) =>
    markup`
      <div class="tier">
        <div class="pts">${t.pts}<small>${esc(t.note)}</small></div>
        <div>${esc(t.items)}</div>
      </div>
    `,
).join("");
$("#behTable").innerHTML = markup`
  <thead><tr><th>Behavior</th><th>Source</th><th>Points</th><th>Status</th><th>Note</th></tr></thead>
  <tbody>
    ${BEHAVIORS.map(
      (b) =>
        markup`
          <tr>
            <td>${esc(b[0])}</td>
            <td>${esc(b[1])}</td>
            <td class="mono num">${esc(b[2] || "–")}</td>
            <td>${statusChip(b[3])}</td>
            <td class="muted">${esc(b[4])}</td>
          </tr>
        `,
    ).join("")}
  </tbody>
`;
$("#sigTable").innerHTML = markup`
  <thead><tr><th>Site signal</th><th>Source</th><th>How we use it (no points)</th></tr></thead>
  <tbody>
    ${SIGNALS.map(
      (s) =>
        `<tr><td>${esc(s[0])}</td><td>${esc(s[1])}</td><td>${esc(s[2])} ${statusChip("Proposed")}</td></tr>`,
    ).join("")}
  </tbody>
`;

/* ---------------- DATABASE ---------------- */
{
  const bars = (rows, max) =>
    rows
      .map(
        ([l, v, c]) =>
          markup`
            <div class="bar">
              <span class="lbl" title="${esc(l)}">${esc(l)}</span>
              <div class="track">
                <div class="fill" style="width:${Math.max(0.3, (v / max) * 100)}%;background:var(--${c})"></div>
              </div>
              <span class="v">${fmt(v)}</span>
            </div>
          `,
      )
      .join("");
  const { status, mail, sync, ages } = DB_VIEW;
  $("#dbTotal").textContent = fmt(status.reduce((a, r) => a + r[1], 0));
  $("#statusBars").innerHTML = bars(status, Math.max(...status.map((r) => r[1])));
  $("#mailBars").innerHTML = bars(mail, Math.max(...mail.map((r) => r[1])));
  $("#syncBars").innerHTML =
    bars(sync.rows, sync.total) +
    `<p style="margin:8px 0 0"><b class="mono">${fmt(sync.other.n)}</b> ${esc(sync.other.text)}</p>`;
  $("#syncNote").textContent = sync.note;
  $("#ageBars").innerHTML = ages
    .map(([l, o, n, d]) => {
      const t = o + n;
      return markup`
        <div class="bar">
          <span class="lbl">${esc(l)}</span>
          <div class="track" title="${fmt(o)} ${esc(d)}">
            <div class="fill" style="width:${(o / t) * 100}%;background:var(--muted)"></div>
            <div class="fill" style="width:${(n / t) * 100}%;background:var(--stage)"></div>
          </div>
          <span class="v">${Math.round((o / t) * 100)}% old</span>
        </div>
      `;
    })
    .join("");
  $("#ageNote").textContent = "Old means: " + ages.map(([l, , , d]) => `${l}, ${d}`).join("; ") + ".";
  $("#segCards").innerHTML = SEGMENTS.map(
    (s) =>
      markup`
        <div class="card">
          <div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline">
            <h3>${esc(s.t)}</h3><span class="chip c-${s.c}">${esc(s.tag)}</span>
          </div>
          <div class="mono num" style="font-size:20px;font-weight:600">${fmt(s.n)}</div>
          <p class="muted" style="font-size:12px">${esc(s.who)}</p>
          <p>${esc(s.play)}</p>
        </div>
      `,
  ).join("");
}

/* open a stage from another tab */
function goNode(id) {
  showTab("map");
  openNode(id);
}
/* ---------------- PROGRAMS ---------------- */
{
  const sysSel = $("#progSys"),
    stSel = $("#progStatus");
  [...new Set(PROGRAMS.map((p) => p.sys))].forEach((s) =>
    sysSel.insertAdjacentHTML("beforeend", `<option>${esc(s)}</option>`),
  );
  [...new Set(PROGRAMS.map((p) => p.status))].forEach((s) =>
    stSel.insertAdjacentHTML("beforeend", `<option>${esc(s)}</option>`),
  );
  const order = Object.fromEntries(NODES.map((n, i) => [n.id, n.x * 10 + i]));
  function render() {
    const rows = PROGRAMS.filter(
      (p) => (!sysSel.value || p.sys === sysSel.value) && (!stSel.value || p.status === stSel.value),
    ).sort((a, b) => order[a.stage] - order[b.stage]);
    $("#progTable").innerHTML = markup`
      <thead>
        <tr><th>Stage</th><th>Program</th><th>System</th><th>Type</th><th>Audience</th><th>Status</th></tr>
      </thead>
      <tbody>
        ${rows
          .map(
            (p) =>
              markup`
                <tr>
                  <td>
                    <button class="btn small" data-go="${p.stage}">${esc(nodeById[p.stage].label)}</button>
                  </td>
                  <td><b>${esc(p.name)}</b></td>
                  <td>${esc(p.sys)}</td>
                  <td class="muted">${esc(p.type)}</td>
                  <td class="mono" style="font-size:12px">${esc(p.aud)}</td>
                  <td>${statusChip(p.status)}</td>
                </tr>
              ` +
              (p.tracks
                ? TRACKS.map(
                    (t) =>
                      markup`
                        <tr>
                          <td></td>
                          <td style="padding-left:24px">
                            ↳ ${esc(t.name)}
                            <div class="muted" style="font-size:12px">
                              Segment: ${esc(t.rule)} (${esc(t.src)})
                            </div>
                          </td>
                          <td></td>
                          <td class="muted">Track</td>
                          <td class="mono" style="font-size:12px">${esc(t.aud)}<br>${esc(t.status)}</td>
                          <td><span class="chip c-play">${fmt(t.active)} active</span></td>
                        </tr>
                      `,
                  ).join("")
                : ""),
          )
          .join("")}
      </tbody>
    `;
  }
  sysSel.onchange = stSel.onchange = render;
  render();
  $("#progTable").addEventListener("click", (e) => {
    const g = e.target.closest("[data-go]");
    if (g) {
      goNode(g.dataset.go);
    }
  });
}

/* ---------------- GAPS ---------------- */
function renderGaps() {
  const sev = $("#gapSev").value;
  $("#gapList").innerHTML = GAPS.filter((g) => !sev || g.sev === sev)
    .map(
      (g) => markup`
        <div class="card gap sev-${g.sev}">
          <div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline;flex-wrap:wrap">
            <h3>${esc(g.title)}</h3>
            <span class="chip ${g.sev === "high" ? "c-gap" : g.sev === "med" ? "c-entry" : "c-muted"}">
              ${g.sev === "med" ? "medium" : g.sev}
            </span>
          </div>
          <p class="muted" style="font-size:13px">${esc(g.ev)}</p>
          <div style="display:flex;flex-wrap:wrap;gap:6px">
            ${g.nodes
              .map((id) => `<button class="btn small" data-go="${id}">${esc(nodeById[id].label)}</button>`)
              .join("")}
          </div>
          <div class="eyebrow" style="margin-top:4px">Starter ideas</div>
          <ul>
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
    .join("");
}
$("#gapSev").onchange = renderGaps;
renderGaps();
$("#gapList").addEventListener("click", (e) => {
  const go = e.target.closest("[data-go]");
  if (go) {
    goNode(go.dataset.go);
    return;
  }
  const s = e.target.closest("[data-seed]");
  if (s) {
    const g = GAPS.find((x) => x.id === s.dataset.seed);
    addTeamIdea(g.nodes[0], g.ideas[+s.dataset.i], g.id);
  }
});
