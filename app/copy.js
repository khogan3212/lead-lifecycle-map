"use strict";

/* The copy of a project: reading, editing, and asking Claude to write or change it. */

/* copy view: a copy button per field, personalization tokens for the sending system, body as paragraphs */
let CP_SYS = "HubSpot";
const cpBtn = (kind, payload) =>
  markup`
    <button class="btn tiny cpb" data-cp="${kind}" data-v="${esc(encodeURIComponent(payload))}" title="Copy">
      Copy
    </button>
  `;
function copyHTML(c, sys) {
  sys = sys || CP_SYS;
  if (!c) return `<p class="muted">No copy yet.</p>`;
  const fld = (lbl, val) =>
    val
      ? markup`
        <div class="cpf">
          <span class="cpl">${lbl}</span><span class="cpv">${esc(tokenize(val, sys))}</span>
          ${cpBtn("text", tokenize(val, sys))}
        </div>
      `
      : "";
  const em = (c.emails || [])
    .map(
      (e) => markup`
        <div class="cp-email">
          <div class="cp-h">
            <b>Email ${esc(e.step ?? "")}</b><span class="note2">${esc(e.send_timing || "")}</span>
            <button class="btn tiny" data-cpall="${esc(encodeURIComponent(JSON.stringify(e)))}">
              Copy whole email
            </button>
          </div>
          ${fld("Subject A", e.subject_a)}${fld("Subject B", e.subject_b)}
          ${fld("Preview text", e.preview_text)}
          <div class="cpf cpf-body">
            <span class="cpl">Body</span>
            <div class="cpv cp-body">${bodyHTML(e.body_copy, sys)}</div>
            ${cpBtn("html", bodyHTML(e.body_copy, sys))}
          </div>
          ${fld("CTA button", e.cta_text)}
          ${
            e.cta_link
              ? markup`
                <div class="cpf">
                  <span class="cpl">Links to</span><span class="cpv">${esc(e.cta_link)}</span>
                </div>
              `
              : ""
          }
          ${
            e.scored_action
              ? markup`
                <div class="cpf">
                  <span class="cpl">Earns</span><span class="cpv">${esc(e.scored_action)}</span>
                </div>
              `
              : ""
          }
        </div>
      `,
    )
    .join("");
  const ds = pagesOf(c)
    .map(
      (d) =>
        markup`
          <div class="cp-email">
            <div class="cp-h"><b>${esc(d.destination || "Page")}</b></div>${fld("Headline", d.headline)}
            ${fld("Subhead", d.subhead)}
            <div class="cpf cpf-body">
              <span class="cpl">Body</span>
              <div class="cpv cp-body">${bodyHTML(d.body, sys)}</div>${cpBtn("html", bodyHTML(d.body, sys))}
            </div>
            ${fld("CTA", d.cta)}
          </div>
        `,
    )
    .join("");
  const nr = (c.notes_for_reviewers || []).length
    ? markup`
      <h4>Notes for reviewers</h4>
      <ul class="rd-list">${c.notes_for_reviewers.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
    `
    : "";
  const cl = (c.change_log || []).length
    ? markup`
      <h4>What changed</h4>
      <ul class="rd-list">${c.change_log.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
    `
    : "";
  return markup`
    <p class="note2" style="margin:0">
      Formatted for ${esc(sys)}: personalization tokens are <code>${esc((TOKENS[sys] || TOKENS.HubSpot)[0])}</code>. Copy buttons paste straight into the ${esc(sys)} editor.
    </p>
    ${cl}
    <h4>Emails</h4>${em || `<p class="muted">–</p>`}${ds ? `<h4>Pages</h4>${ds}` : ""}${nr}
  `;
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-cp],[data-cpall]");
  if (!b) return;
  let html, txt;
  if (b.dataset.cpall) {
    const em = JSON.parse(decodeURIComponent(b.dataset.cpall));
    txt = `Subject A: ${tokenize(em.subject_a, CP_SYS)}\nSubject B: ${tokenize(em.subject_b, CP_SYS)}\nPreview: ${tokenize(em.preview_text, CP_SYS)}\n\n${tokenize(em.body_copy, CP_SYS)}\n\n[${em.cta_text || ""}]`;
    html = markup`
      <p>
        <b>Subject A:</b> ${xesc(tokenize(em.subject_a, CP_SYS))}<br>
        <b>Subject B:</b> ${xesc(tokenize(em.subject_b, CP_SYS))}<br>
        <b>Preview:</b> ${xesc(tokenize(em.preview_text, CP_SYS))}
      </p>
      ${bodyHTML(em.body_copy, CP_SYS)}
      <p><b>[${xesc(em.cta_text || "")}]</b></p>
    `;
  } else {
    const v = decodeURIComponent(b.dataset.v);
    if (b.dataset.cp === "html") {
      html = v;
      txt = unxesc(
        v
          .replace(/<\/p><p>/g, "\n\n")
          .replace(/<br>/g, "\n")
          .replace(/<[^>]+>/g, ""),
      );
    } else txt = v;
  }
  let ok = false;
  try {
    if (html) ok = await copyRich(html, txt);
    else {
      await navigator.clipboard.writeText(txt);
      ok = true;
    }
  } catch (_) {}
  const t = b.textContent;
  b.textContent = ok ? "Copied" : "Couldn't copy";
  setTimeout(() => {
    b.textContent = t;
  }, 1400);
});

let copyCtl = null;
/* the edit form: every email with a way to remove it, a way to add one, then the rest of the copy */
function copyForm(copy) {
  const emails = copy.emails || [];
  return Object.entries({ emails, ...copy })
    .map(([k, v]) => {
      const fields =
        k === "emails"
          ? emails
              .map(
                (e, i) => markup`
                  <div class="obj">
                    ${renderEdit(e, [k, i])}
                    ${
                      emails.length > 1
                        ? markup`
                          <button class="btn tiny" data-rmemail="${i}">Remove email ${esc(e.step ?? i + 1)}</button>
                        `
                        : ""
                    }
                  </div>
                `,
              )
              .join("") + `<button class="btn small" id="cmAdd">+ Add email</button>`
          : renderEdit(v, [k]);
      return `<div><h4>${esc(hum(k))}</h4>${fields}</div>`;
    })
    .join("");
}
/* Editable pop-up for the copy (also shows Claude drafting / revising). followsStore: it shows the saved copy, so
   it redraws when that changes. onSave(copy, base) returns false if nothing was saved */
function openCopyModal(q, o) {
  const copyOf = (x) => (x ? JSON.parse(JSON.stringify(x)) : null);
  let data = copyOf(o.data),
    base = copyOf(o.data),
    editing = !!o.edit,
    busy = false,
    changed = !!o.prompt,
    drawn = "",
    closed = false;
  const typed = () => typedValues($("#cmBody"));
  const isDirty = () => !busy && !!data && (changed || (editing && typed() !== drawn));
  const m = ensureModal({
    isDirty,
    refresh: () => {
      const now = QUEUE.find((x) => x.id === q.id);
      if (!o.followsStore || !now || isDirty() || same(now.copy, base)) return;
      base = copyOf(now.copy);
      data = copyOf(now.copy);
      draw();
    },
    onClose: () => {
      closed = true;
      if (copyCtl) copyCtl.abort();
      if (aiCtl) aiCtl.abort();
    },
  });
  const sync = () => {
    if (!editing) return;
    if (typed() !== drawn) changed = true;
    data = readEdits($("#cmBody"), data);
  };
  const draw = () => {
    m.innerHTML = markup`
      <div class="mbox">
        <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start">
          <div>
            <div class="eyebrow">${esc(o.eyebrow || "Copy")}</div>
            <h2 style="margin-top:2px">${esc(q.title)}</h2>
          </div>
          <button class="btn" id="cmX" aria-label="Close">✕</button>
        </div>
        ${
          !busy && data && !editing && claudeAi
            ? markup`
              <div class="ai-wrap ai-top">
                <b style="font-size:13px">✦ Ask Claude to change this copy</b>
                ${aiBar("cmAi", "e.g. Shorten email 2 and make subject B more playful")}
              </div>
            `
            : ""
        }
        <p class="note2" id="cmMsg" style="margin:0">
          ${
            busy
              ? "Claude is writing…"
              : editing
                ? "Edit any field, then save."
                : "Check the copy, edit anything that's off, then save."
          }
        </p>
        <div class="spec" id="cmBody">
          ${
            busy
              ? ""
              : data
                ? editing
                  ? copyForm(data)
                  : ((CP_SYS = sendSystem(q)), copyHTML(data, CP_SYS))
                : ""
          }
        </div>
        <div class="mbar">
          ${
            busy
              ? `<button class="btn" id="cmStop">Stop</button>`
              : markup`
                <button class="btn primary" id="cmSave" ${data ? "" : "disabled"}>
                  ${o.saveLabel || "Save copy"}
                </button>
                ${
                  editing
                    ? `<button class="btn" id="cmDone">Done editing</button>`
                    : `<button class="btn" id="cmEdit" ${data ? "" : "disabled"}>Edit</button>`
                }
                <button class="btn" id="cmCancel">Cancel</button>
              `
          }
        </div>
      </div>
    `;
    drawn = typed();
    $("#cmX").onclick = requestClose;
    if (busy) {
      $("#cmStop").onclick = () => {
        if (copyCtl) copyCtl.abort();
      };
      return;
    }
    $("#cmCancel").onclick = async () => {
      if (await requestClose()) openProject(q.id);
    };
    if (editing) {
      const change = (update) => {
        sync();
        data = update(data);
        changed = true;
        const top = m.scrollTop;
        draw();
        m.scrollTop = top;
      };
      $("#cmAdd").onclick = () => {
        change(addEmail);
        const added = [...m.querySelectorAll("#cmBody .obj")][data.emails.length - 1];
        added.scrollIntoView({ block: "center" });
        added.querySelector("textarea").focus();
      };
      m.querySelectorAll("[data-rmemail]").forEach(
        (b) =>
          (b.onclick = () => {
            if (confirmed(b, "Confirm remove")) change((copy) => removeEmail(copy, +b.dataset.rmemail));
          }),
      );
      $("#cmDone").onclick = () => {
        sync();
        editing = false;
        draw();
      };
    } else if ($("#cmEdit"))
      $("#cmEdit").onclick = () => {
        editing = true;
        draw();
      };
    if ($("#cmAiGo")) {
      const go = async () => {
        const instr = ($("#cmAiIn").value || "").trim();
        if (!instr) return;
        $("#cmAiGo").disabled = true;
        const r = await runAiEdit("copy", data, instr, q, $("#cmAiMsg"));
        if (closed) return;
        if (r) {
          changed = true;
          data = r.updated;
          data.change_log = [...(data.change_log || []), r.summary || instr].slice(-12);
          const msg = r.summary;
          draw();
          $("#cmMsg").textContent = "Updated: " + (msg || "done") + ". Save to keep it.";
        } else $("#cmAiGo").disabled = false;
      };
      $("#cmAiGo").onclick = go;
      $("#cmAiIn").addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          go();
        }
      });
    }
    $("#cmSave").onclick = async () => {
      sync();
      const b = $("#cmSave");
      b.disabled = true;
      try {
        if ((await o.onSave(data, base)) === false) b.disabled = false;
      } catch (e) {
        b.disabled = false;
        toast(saveProblem(e));
      }
    };
  };
  if (o.prompt) {
    if (!claudeAi) {
      closeReco();
      toast(NEEDS.claude);
      openProject(q.id);
      return;
    }
    busy = true;
    draw();
    copyCtl = new AbortController();
    claudeAi
      .json(o.prompt, { signal: copyCtl.signal, onText: (progress) => writing($("#cmMsg"))(progress) })
      .then((r) => {
        if (closed) return;
        data = r;
        busy = false;
        draw();
      })
      .catch((e) => {
        if (closed) return;
        busy = false;
        draw();
        const el = $("#cmMsg");
        if (el) el.textContent = aiError(e, "Claude couldn't write the copy. Try again.");
      });
  } else draw();
}

let aiCtl = null;
async function runAiEdit(kind, obj, instr, q, msgEl) {
  if (!claudeAi) {
    toast(NEEDS.claude);
    return null;
  }
  if (aiCtl) aiCtl.abort();
  aiCtl = new AbortController();
  msgEl.textContent = "Claude is updating…";
  try {
    const r = await claudeAi.json(aiEditPrompt(kind, obj, instr, q), {
      signal: aiCtl.signal,
      onText: writing(msgEl, "Updating"),
    });
    if (!r || !r.updated || typeof r.updated !== "object") {
      msgEl.textContent = "Claude didn't return an update. Try rewording.";
      return null;
    }
    msgEl.textContent = r.summary || "Updated.";
    return r;
  } catch (e) {
    msgEl.textContent = aiError(e, "Couldn't reach Claude. Try again.");
    return null;
  }
}
const aiBar = (id, ph) =>
  markup`
    <div class="aibar">
      <input id="${id}In" placeholder="${ph}" aria-label="Ask Claude to change this">
      <button class="btn small primary" id="${id}Go">Update with Claude</button>
    </div>
    <div class="note2" id="${id}Msg"></div>
  `;
