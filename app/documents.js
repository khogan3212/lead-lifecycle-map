"use strict";

/* A project written out for somewhere else: Google Docs, Asana rich text and plain text. */
const todayLong = () =>
  new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const cutText = (t, n) => clip(Array.isArray(t) ? t.join("; ") : t, n);

/* the Asana task body: stage, documents, progress and the main points of the brief */
const HIGHLIGHTS = [
  ["Goal", "goals"],
  ["Audience", "audience"],
  ["Action", "action"],
  ["Metrics", "metrics"],
  ["Launch", "launch"],
];
const highlightRows = (b) =>
  HIGHLIGHTS.map(([l, k]) => [l, b[k]]).filter(([, v]) => v && (!Array.isArray(v) || v.length));
const rolesList = (r) =>
  Object.values(r).some(Boolean)
    ? markup`
      <h2>Roles</h2>
      <ul>
        ${ROLES.filter(([k]) => r[k])
          .map(([k, l]) => `<li><strong>${l}:</strong> ${xesc(r[k])}</li>`)
          .join("")}
      </ul>
    `
    : "";
function asanaStageHtml(q, next) {
  const sp = specOf(q),
    det = highlightRows(sp.brief || {});
  const docs = [
    ...(q.sheetUrl ? [["Brief", q.sheetUrl]] : []),
    ...(q.copyDocs || []).map((d) => [`Copy v${d.v}`, d.url]),
  ];
  return (
    `<body><h1>${xesc(q.title)}</h1><strong>Stage:</strong> ${xesc(phaseLabel(qPhase(q)))}${next ? ` · <strong>Next:</strong> ${xesc(next)}` : ""}\n` +
    (docs.length
      ? markup`
        <h2>Documents</h2>
        <ul>
          ${docs.map(([l, u]) => `<li><a href="${xesc(u)}">${xesc(l)}</a></li>`).join("")}
        </ul>
      `
      : "") +
    ((q.log || []).length
      ? markup`
        <h2>Progress</h2>
        <ul>
          ${q.log
            .slice(-12)
            .map((x) => `<li>${xesc(shortDate(x.at))}: ${xesc(x.what)}</li>`)
            .join("")}
        </ul>
      `
      : "") +
    (det.length
      ? markup`
        <h2>Main points</h2>
        <ul>
          ${det.map(([k, v]) => `<li><strong>${k}:</strong> ${xesc(cutText(v, 240))}</li>`).join("")}
        </ul>
      `
      : "") +
    rolesList(sp.roles || {}) +
    `<hr/><em>Kept up to date by the Lead Lifecycle Map. Edit the brief and copy there.</em></body>`
  );
}
const htmlToText = (h) =>
  unxesc(
    h
      .replace(/<li>/g, "\n- ")
      .replace(/<h[12]>/g, "\n\n")
      .replace(/<[^>]+>/g, ""),
  ).trim();

function copyDocHTML(q, c, v) {
  const C =
    "border:1px solid #000;padding:6px 8px;vertical-align:top;font-family:Arial;font-size:10.5pt;text-align:left";
  const row = (k, x) =>
    markup`
      <tr>
        <td style="${C};width:22%"><b>${k}</b></td>
        <td style="${C}">${xesc(x || "").replace(/\n/g, "<br>")}</td>
      </tr>
    `;
  let h = markup`
    <h1 style="font-family:Arial">${xesc(q.title)}: copy v${v}</h1>
    <p style="font-family:Arial">
      ${xesc(todayLong())} · Stage: ${xesc(phaseLabel(qPhase(q)))}
      ${q.sheetUrl ? ` · <a href="${xesc(q.sheetUrl)}">Brief</a>` : ""}
    </p>
  `;
  if ((c.change_log || []).length)
    h += markup`
      <h2 style="font-family:Arial">What changed in v${v}</h2>
      <ul>
        ${c.change_log.map((x) => `<li style="font-family:Arial">${xesc(x)}</li>`).join("")}
      </ul>
    `;
  const sys = sendSystem(q),
    P = (t) =>
      paras(tokenize(t, sys))
        .map(
          (p) =>
            markup`
              <p style="font-family:Arial;font-size:11pt;line-height:1.5">
                ${xesc(p).replace(/\n/g, "<br>")}
              </p>
            `,
        )
        .join("");
  h += markup`
    <p style="font-family:Arial;color:#666">
      <i>
        Personalization tokens are formatted for ${xesc(sys)}. Copy each field straight into the ${xesc(sys)} editor.
      </i>
    </p>
  `;
  (c.emails || []).forEach((e) => {
    h += markup`
      <h2 style="font-family:Arial">
        Email ${xesc(e.step ?? "")}${e.send_timing ? ` · ${xesc(e.send_timing)}` : ""}
      </h2>
      <table style="border-collapse:collapse;width:100%">
        ${row("Subject line A", tokenize(e.subject_a, sys))}
        ${row("Subject line B", tokenize(e.subject_b, sys))}
        ${row("Preview text", tokenize(e.preview_text, sys))}${row("CTA button", e.cta_text)}
        ${row("CTA links to", e.cta_link)}${row("Earns", e.scored_action)}
      </table>
      <p style="font-family:Arial;font-size:9pt;color:#666;margin-top:10px">BODY COPY</p>${P(e.body_copy)}<hr>
    `;
  });
  pagesOf(c).forEach((d) => {
    h += markup`
      <h2 style="font-family:Arial">Page: ${xesc(d.destination || "")}</h2>
      <table style="border-collapse:collapse;width:100%">
        ${row("Headline", d.headline)}${row("Subhead", d.subhead)}${row("CTA", d.cta)}
      </table>
      <p style="font-family:Arial;font-size:9pt;color:#666;margin-top:10px">BODY COPY</p>${P(d.body)}<hr>
    `;
  });
  if ((c.notes_for_reviewers || []).length)
    h += markup`
      <h2 style="font-family:Arial">Notes for reviewers</h2>
      <ul>
        ${c.notes_for_reviewers.map((x) => `<li style="font-family:Arial">${xesc(x)}</li>`).join("")}
      </ul>
    `;
  return `<meta charset="utf-8">${h}`;
}
async function copyRich(html, fallbackText) {
  try {
    await navigator.clipboard.write([
      new ClipboardItem({
        "text/html": new Blob([html], { type: "text/html" }),
        "text/plain": new Blob([fallbackText || ""], { type: "text/plain" }),
      }),
    ]);
    return true;
  } catch (e) {
    try {
      await navigator.clipboard.writeText(fallbackText || "");
    } catch (_) {}
    return false;
  }
}

/* ---- project as Asana rich text, a Google Doc and plain text ---- */
function htmlVal(v) {
  if (v == null || v === "") return "";
  if (Array.isArray(v))
    return v.length
      ? markup`
        <ul>
          ${v.map((x) => `<li>${typeof x === "object" ? htmlObj(x) : xesc(x)}</li>`).join("")}
        </ul>
      `
      : "";
  if (typeof v === "object")
    return markup`
      <ul>
        ${Object.entries(v)
          .map(([k, x]) => `<li><strong>${xesc(hum(k))}:</strong> ${htmlVal(x)}</li>`)
          .join("")}
      </ul>
    `;
  return xesc(v);
}
function htmlObj(o) {
  return Object.entries(o)
    .filter(([, x]) => x !== "" && x != null)
    .map(([k, x]) =>
      typeof x === "object"
        ? `<strong>${xesc(hum(k))}:</strong>${htmlVal(x)}`
        : `<strong>${xesc(hum(k))}:</strong> ${xesc(x)}`,
    )
    .join(" · ");
}
function asanaHtml(q) {
  const sp = specOf(q);
  const b = sp.brief,
    r = sp.roles,
    d = destinationsOf(sp);
  let h = `<body><h1>${xesc(q.title)}</h1><strong>Type:</strong> ${xesc(KIND[q.kind] || "Idea")} · <strong>Step:</strong> ${xesc(boxLabel(q.step))} · <strong>Progress:</strong> ${xesc(progLabel(q.status))}\n`;
  if (q.sheetUrl) h += `<strong>Brief doc:</strong> <a href="${xesc(q.sheetUrl)}">Open the Google Doc</a>\n`;
  if (r) h += rolesList(r);
  if (b)
    h += markup`
      <h2>Overview</h2>
      <ul>
        ${BRIEF_ROWS.filter(([k]) => b[k] != null && b[k] !== "")
          .map(
            ([k, l]) =>
              markup`
                <li>
                  <strong>${l}:</strong> ${
                    k === "audience_filters" && Array.isArray(b[k])
                      ? markup`
                        <ul>
                          ${b[k]
                            .filter(fFilled)
                            .map((x) => `<li>${xesc(filterLine(x))}</li>`)
                            .join("")}
                        </ul>
                      `
                      : htmlVal(b[k])
                  }
                </li>
              `,
          )
          .join("")}
      </ul>
    `;
  if (d.length)
    h += markup`
      <h2>What we'll build</h2>
      <ol>
        ${d
          .map(
            (x) => markup`
              <li>
                <strong>${xesc(x.type || "Destination")}${x.name ? " · " + xesc(x.name) : ""}</strong>
                ${x.purpose ? " · " + xesc(x.purpose) : ""}
                ${
                  Array.isArray(x.must_include) && x.must_include.length
                    ? `<ul>${x.must_include.map((y) => `<li>${xesc(y)}</li>`).join("")}</ul>`
                    : ""
                }
                ${x.owner ? `<ul><li><em>Owner: ${xesc(x.owner)}</em></li></ul>` : ""}
              </li>
            `,
          )
          .join("")}
      </ol>
    `;
  const rest = b || r ? [] : Object.entries(sp).filter(([k]) => !BRIEF_KEYS.includes(k));
  if (rest.length)
    h +=
      `<h2>Execution details</h2>` +
      rest
        .map(
          ([k, v]) =>
            `<strong>${xesc(hum(k))}</strong>${typeof v === "object" ? htmlVal(v) : "\n" + xesc(v) + "\n"}`,
        )
        .join("\n");
  if (q.notes) h += `<h2>Answers to the spec questions</h2>${xesc(q.notes)}`;
  return h + `<hr/><em>Created from the Lead Lifecycle Map queue.</em></body>`;
}

/* used when a Doc exists: the main points only, with a link */
function asanaSummaryHtml(q) {
  const sp = specOf(q),
    b = sp.brief || {},
    d = destinationsOf(sp);
  const rows = [
    ...highlightRows(b),
    ["Budget", b.budget],
    ["What we'll build", d.map((x) => [x.type, x.name].filter(Boolean).join(": ")).join("; ")],
  ].filter(([, v]) => v && v.length);
  return (
    `<body><h1>${xesc(q.title)}</h1><strong>Full brief:</strong> <a href="${xesc(q.sheetUrl)}">Open the Google Doc</a>\n<strong>Type:</strong> ${xesc(KIND[q.kind] || "Idea")} · <strong>Step:</strong> ${xesc(boxLabel(q.step))}\n` +
    (rows.length
      ? markup`
        <h2>Main points</h2>
        <ul>
          ${rows.map(([k, v]) => `<li><strong>${k}:</strong> ${xesc(cutText(v, 260))}</li>`).join("")}
        </ul>
      `
      : "") +
    rolesList(sp.roles || {}) +
    `<hr/><em>Created from the Lead Lifecycle Map queue.</em></body>`
  );
}

/* the brief as HTML with inline styles, so headings and tables survive a paste into Google Docs */
function docHTML(q) {
  const sp = specOf(q),
    b = sp.brief || {},
    r = sp.roles || {},
    d = destinationsOf(sp);
  const C =
    "border:1px solid #000;padding:6px 8px;vertical-align:top;font-family:Arial;font-size:10.5pt;text-align:left";
  const val = (v) => {
    if (typeof v === "string" && bulletize(v)) v = bulletize(v);
    return v == null || v === ""
      ? ""
      : Array.isArray(v)
        ? typeof v[0] === "object"
          ? v
              .filter(fFilled)
              .map((x) => xesc(filterLine(x)))
              .join("<br>")
          : markup`
            <ul style="margin:0;padding-left:18px">
              ${v
                .map((x) => {
                  const m = String(x).match(/^([A-Z][^:]{1,38}):\s+(.*)$/s);
                  return `<li>${m ? `<b>${xesc(m[1])}:</b> ${xesc(m[2])}` : xesc(x)}</li>`;
                })
                .join("")}
            </ul>
          `
        : typeof v === "object"
          ? Object.entries(v)
              .map(([k, x]) => `<b>${xesc(hum(k))}:</b> ${xesc(Array.isArray(x) ? x.join("; ") : x)}`)
              .join("<br>")
          : xesc(v);
  };
  const flt = (f) => {
    if (!(Array.isArray(f) && f.length && typeof f[0] === "object")) return val(f);
    const sy = [...new Set(f.map((x) => x.system).filter(Boolean))];
    const g = (m, l) => {
      const L = f.filter((x) => fMatch(x) === m);
      return L.length
        ? markup`
          <p style="font-family:Arial;margin:6px 0 2px">
            <b style="color:${m === "include" ? "#2f8f5f" : "#c2410c"}">${l}</b>
          </p>
          <ul style="margin:0;padding-left:18px">
            ${L.map(
              (x) => markup`
                <li style="font-family:Arial">
                  <span style="font-family:Courier New">${xesc(x.property || "")}</span> ${xesc(x.operator || "")} <b>${xesc(x.value || "")}</b>
                  ${sy.length > 1 && x.system ? ` (${xesc(x.system)})` : ""}
                  ${fWhy(x) ? ` <i style="color:#666">· ${xesc(fWhy(x))}</i>` : ""}
                </li>
              `,
            ).join("")}
          </ul>
        `
        : "";
    };
    return `${sy.length === 1 ? `<i style="color:#666">Build in ${xesc(sy[0])}</i>` : ""}${g("include", "Include contacts where ALL of these are true")}${g("exclude", "Exclude anyone who matches ANY of these")}`;
  };
  let h = markup`
    <h1 style="font-family:Arial">${xesc(q.title)}</h1>
    <p style="font-family:Arial">${xesc(todayLong())} · ${xesc(r.responsible || "No owner yet")}</p>
  `;
  h += markup`
    <table style="border-collapse:collapse;width:100%">
      <tr>${ROLES.map(([, l]) => `<th style="${C}">${l}</th>`).join("")}</tr>
      <tr>
        ${ROLES.map(([k]) => `<td style="${C};height:40px">${xesc(r[k] || "")}</td>`).join("")}
      </tr>
    </table>
  `;
  h += markup`
    <h2 style="font-family:Arial">Overview</h2>
    <table style="border-collapse:collapse;width:100%">
      ${BRIEF_ROWS.map(
        ([k, l, qq]) => markup`
          <tr>
            <td style="${C};width:34%"><b>${l}</b><br><i style="color:#666">${qq}</i></td>
            <td style="${C}">${k === "audience_filters" ? flt(b[k]) : val(b[k])}</td>
          </tr>
        `,
      ).join("")}
    </table>
  `;
  if (d.length)
    h += markup`
      <h2 style="font-family:Arial">What we'll build</h2>
      ${d
        .map(
          (x) => markup`
            <p style="font-family:Arial">
              <b>${xesc(x.type || "Destination")}${x.name ? " · " + xesc(x.name) : ""}</b>
              ${x.purpose ? "<br>" + xesc(x.purpose) : ""}
              ${x.owner ? `<br><i>Owner: ${xesc(x.owner)}</i>` : ""}
            </p>
            ${
              Array.isArray(x.must_include) && x.must_include.length
                ? markup`
                  <ul>
                    ${x.must_include.map((y) => `<li style="font-family:Arial">${xesc(y)}</li>`).join("")}
                  </ul>
                `
                : ""
            }
          `,
        )
        .join("")}
    `;
  return `<meta charset="utf-8">${h}`;
}

function asanaText(q) {
  const L = [
    q.title,
    "",
    `Type: ${KIND[q.kind] || "Idea"} · Step: ${boxLabel(q.step)} · Progress: ${progLabel(q.status)}`,
  ];
  const flat = (o, ind = "") => {
    if (o == null) return;
    if (Array.isArray(o))
      o.forEach((x) => {
        if (typeof x === "object") {
          L.push(
            ind +
              "- " +
              Object.values(x)
                .filter((v) => typeof v !== "object")
                .join(" | "),
          );
        } else L.push(ind + "- " + x);
      });
    else if (typeof o === "object")
      Object.entries(o).forEach(([k, v]) => {
        if (typeof v === "object") {
          L.push("", ind + k.replace(/_/g, " ").toUpperCase());
          flat(v, ind);
        } else L.push(ind + k.replace(/_/g, " ") + ": " + v);
      });
    else L.push(ind + o);
  };
  if (q.spec) flat(q.spec);
  if (q.recos) flat(q.recos);
  if (q.notes) L.push("", q.notes);
  return L.join("\n");
}
