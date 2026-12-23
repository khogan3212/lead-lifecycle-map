"use strict";

/* Briefs: the pop-up that shows and edits one, the new idea form, and the queue they are saved to. */

/* ---- queue ---- */
async function queueAdd(item, status = "queued") {
  if (!db) {
    toast("Not connected yet. Try again in a moment.");
    return false;
  }
  try {
    await db.collection("queue").add({
      kind: item.kind || "idea",
      title: String(item.title || "Untitled").slice(0, 160),
      step: item.step || APP.home,
      notes: item.notes || "",
      spec: item.spec || null,
      recos: item.recos || null,
      program: item.program || null,
      intake: item.intake || null,
      play: item.play || null,
      box: item.box || null,
      status,
      author: me,
      created: Date.now(),
    });
    toast(status === "saved" ? "Saved for later on the Plays tab" : "Added to the Queue tab");
    if (!drawer.hidden && status !== "saved") $("#dClose").click();
    return true;
  } catch (e) {
    toast(
      e && e.code === "invalid_argument"
        ? "Your access level can't add to the queue."
        : "Couldn't save. Try again.",
    );
    return false;
  }
}
const ACTIVE = () => QUEUE.filter((q) => q.status !== "saved");
const SAVED = (kind) => QUEUE.filter((q) => q.status === "saved" && (!kind || q.kind === kind));

/* ---- spec pop-up: add to queue / edit / save for later / cancel ---- */
function renderEdit(v, path) {
  const ta = (val, pp, rows) =>
    markup`
      <textarea class="ed" data-path="${esc(JSON.stringify(pp))}"
        rows="${rows || Math.min(8, Math.max(1, Math.ceil(String(val ?? "").length / 80)))}">
        ${esc(val ?? "")}
      </textarea>
    `;
  if (Array.isArray(v)) {
    if (!v.length || typeof v[0] !== "object")
      return (
        `<div class="note2">One per line</div>` +
        ta(v.join("\n"), [...path, "[]"], Math.min(10, Math.max(2, v.length + 1)))
      );
    return v.map((o, i) => `<div class="obj">${renderEdit(o, [...path, i])}</div>`).join("");
  }
  if (v && typeof v === "object")
    return markup`
      <dl class="kv">
        ${Object.entries(v)
          .map(([k, x]) => `<dt>${esc(hum(k))}</dt><dd>${renderEdit(x, [...path, k])}</dd>`)
          .join("")}
      </dl>
    `;
  return ta(v, path);
}
function readEdits(root, obj) {
  const out = JSON.parse(JSON.stringify(obj));
  root.querySelectorAll("textarea.ed").forEach((t) => {
    const pp = JSON.parse(t.dataset.path);
    let o = out;
    const last = pp[pp.length - 1];
    if (last === "[]") {
      const keys = pp.slice(0, -1);
      for (let i = 0; i < keys.length - 1; i++) o = o[keys[i]];
      o[keys[keys.length - 1]] = t.value
        .split("\n")
        .map((x) => x.trim())
        .filter(Boolean);
      return;
    }
    for (let i = 0; i < pp.length - 1; i++) o = o[pp[i]];
    o[last] = typeof o[last] === "number" && t.value.trim() !== "" && !isNaN(+t.value) ? +t.value : t.value;
  });
  return out;
}
/* opts: {kind:"new"|"optimize", title, step, program, eyebrow, data, savedId}
   unsaved: true when closing would lose a brief that can't be opened again */
function openSpecModal(o) {
  const field = o.kind === "optimize" ? "recos" : "spec";
  let data = JSON.parse(JSON.stringify(o.data || {})),
    title = o.title,
    editing = !!(o.editOnly || o.startEditing),
    changed = !!o.unsaved,
    drawn = "";
  /* a saved brief as it was when opened, to combine with changes made elsewhere */
  const storedFields = () => {
    const now = o.savedId && QUEUE.find((x) => x.id === o.savedId);
    return now ? { title: now.title, [field]: now[field] } : null;
  };
  let base = storedFields();
  const isDirty = () => changed || (editing && typedValues(m) !== drawn);
  const m = ensureModal({
    isDirty,
    refresh: () => {
      const now = storedFields();
      if (!now || isDirty() || same(now, base)) return;
      base = now;
      title = now.title;
      data = JSON.parse(JSON.stringify(now[field] || {}));
      draw();
    },
  });
  const sync = () => {
    if (!editing) return;
    if (typedValues(m) !== drawn) changed = true;
    data = readEdits($("#smBody"), data);
    title = $("#smTitle").value.trim() || title;
    if (field === "spec" && data.program_name != null) data.program_name = title;
  };
  const newItem = () => ({
    kind: o.kind,
    program: o.program || null,
    notes: o.notes || "",
    ...briefPayload(o, title, data),
  });
  /* false if somebody else changed the same field and the person chose to keep editing */
  const saveTo = async (patch) => {
    const project = { id: o.savedId },
      merged = await mergeWithStored(project, base, { title, [field]: data });
    if (!merged) return false;
    await qPatch(project, { ...patch, ...merged });
    base = merged;
    ({ title } = merged);
    data = JSON.parse(JSON.stringify(merged[field]));
    return true;
  };
  const finish = () => {
    closeReco();
    if (o.onDone) o.onDone();
  };

  async function addToQueue(btn) {
    sync();
    btn.disabled = true;
    if (!o.savedId) {
      if (await queueAdd(newItem())) finish();
      else btn.disabled = false;
      return;
    }
    try {
      const saved = await saveTo({
        ...briefPayload(o, title, data),
        status: "queued",
        created: Date.now(),
      });
      if (!saved) {
        btn.disabled = false;
        return;
      }
      toast("Added to the Queue tab");
      finish();
    } catch (e) {
      btn.disabled = false;
      toast(saveProblem(e));
    }
  }
  async function save(btn) {
    sync();
    btn.disabled = true;
    if (!o.savedId) {
      if (await queueAdd(newItem(), "saved")) finish();
      else btn.disabled = false;
      return;
    }
    try {
      if (!(await saveTo(o.editOnly ? {} : briefPayload(o, title, data)))) {
        btn.disabled = false;
        return;
      }
      toast("Saved");
      changed = false;
      if (o.onDone) o.onDone();
      if (o.onSaved) {
        closeReco();
        o.onSaved();
        return;
      }
      editing = false;
      draw();
    } catch (e) {
      btn.disabled = false;
      toast(saveProblem(e));
    }
  }
  async function deleteDraft(btn) {
    if (!confirmed(btn, "Confirm delete")) return;
    try {
      await db.collection("queue").doc(o.savedId).delete();
      toast("Draft deleted");
      closeReco();
    } catch (e) {
      toast("Couldn't delete.");
    }
  }

  function draw() {
    m.innerHTML = markup`
      <div class="mbox">
        <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start">
          <div style="flex:1;min-width:0">
            <div class="eyebrow">${esc(o.eyebrow || "")}${o.savedId ? " · saved for later" : ""}</div>
            ${
              editing
                ? markup`
                  <input id="smTitle" maxlength="160"
                    style="font:600 20px/1.3 var(--f-display);width:100%;margin-top:4px">
                `
                : `<h2 style="margin-top:2px" id="smH"></h2>`
            }
          </div>
          <button class="btn" id="smX" aria-label="Close">✕</button>
        </div>
        ${
          o.notes && !editing
            ? markup`
              <details>
                <summary class="note2" style="cursor:pointer">Your answers to the spec questions</summary>
                <div class="sp-card" style="margin-top:6px">${renderIntake(o.notes)}</div>
              </details>
            `
            : ""
        }
        <div class="spec" id="smBody">
          ${
            editing
              ? Object.entries(data)
                  .filter(([k]) => k !== "program_name")
                  .map(([k, v]) => `<div><h4>${esc(hum(k))}</h4>${renderEdit(v, [k])}</div>`)
                  .join("")
              : renderSpec(data)
          }
        </div>
        <div class="mbar">
          ${
            o.editOnly
              ? markup`
                <button class="btn primary" id="smSave">Save brief</button>
                <button class="btn" id="smCancel">Cancel</button>
              `
              : markup`
                <button class="btn primary" id="smQueue">Add to queue</button>
                ${
                  editing
                    ? `<button class="btn" id="smDone">Done editing</button>`
                    : `<button class="btn" id="smEdit">Edit</button>`
                }
                <button class="btn" id="smSave">${o.savedId ? "Save changes" : "Save for later"}</button>
                <button class="btn" id="smCancel">Cancel</button>
                ${
                  o.savedId
                    ? `<button class="btn" id="smDel" style="margin-left:auto">Delete draft</button>`
                    : ""
                }
              `
          }
        </div>
      </div>
    `;
    if (editing) $("#smTitle").value = title;
    else $("#smH").textContent = title;
    drawn = typedValues(m);
    $("#smX").onclick = $("#smCancel").onclick = async () => {
      if ((await requestClose()) && o.onSaved) o.onSaved();
    };
    $("#smSave").onclick = (e) => save(e.currentTarget);
    if (o.editOnly) return;
    $("#smQueue").onclick = (e) => addToQueue(e.currentTarget);
    if (o.savedId) $("#smDel").onclick = (e) => deleteDraft(e.currentTarget);
    if (editing)
      $("#smDone").onclick = () => {
        sync();
        editing = false;
        draw();
      };
    else
      $("#smEdit").onclick = () => {
        editing = true;
        draw();
        $("#smTitle").focus();
      };
  }
  draw();
  $("#smX").focus();
}

function openSaved(id) {
  const q = QUEUE.find((x) => x.id === id);
  if (!q) return;
  if (q.kind === "new" && !q.spec && q.intake) {
    openIntake(q);
    return;
  }
  openSpecModal({
    kind: q.kind,
    title: q.title,
    step: q.step,
    program: q.program,
    eyebrow: (q.kind === "optimize" ? "Optimization spec · " : "New email spec · ") + boxLabel(q.step),
    data: specOf(q),
    notes: q.notes,
    savedId: q.id,
  });
}
const savedGroup = (kind) => {
  const L = SAVED(kind);
  return L.length
    ? `<div class="grp">Saved for later</div>` +
        L.map(
          (q) =>
            markup`
              <button data-saved="${q.id}">
                ${esc(q.title)}
                <small>
                  ${q.kind === "new" && !q.spec ? "questions only" : "draft spec"} · ${esc(boxLabel(q.step))}
                  ${q.created ? " · " + shortDate(q.created) : ""}
                </small>
              </button>
            `,
        ).join("")
    : "";
};

/* ---- new idea: the spec questions ---- */
let intakeSavedId = null;
const INTAKE_IDS = [
  "qTitle",
  "qStep",
  "qType",
  "qAud",
  "qTrig",
  "qGoal",
  "qMsg",
  "qCad",
  "qDelay",
  "qExcl",
  "qKpi",
  "qWhen",
  "qNotes",
];
function intakeValues() {
  const o = {};
  INTAKE_IDS.forEach((id) => (o[id] = $("#" + id).value));
  o.bu = [...$("#qBu").querySelectorAll("input:checked")].map((x) => x.value);
  return o;
}
function fillIntake(values) {
  INTAKE_IDS.forEach((id) => {
    if (values[id] != null) $("#" + id).value = values[id];
  });
  $("#qBu")
    .querySelectorAll("input")
    .forEach((x) => (x.checked = (values.bu || []).includes(x.value)));
}
/* Answers typed but not saved, by saved idea or "new". Closing the form keeps them; Cancel drops them */
const intakeDrafts = new Map();
let intakeAsOpened = "";
const intakeChanged = () => JSON.stringify(intakeValues()) !== intakeAsOpened;
const intakeKey = () => intakeSavedId || "new";
function openIntake(q) {
  resetIntake();
  intakeSavedId = q ? q.id : null;
  if (q && q.intake) fillIntake(q.intake);
  intakeAsOpened = JSON.stringify(intakeValues());
  const draft = intakeDrafts.get(intakeKey());
  if (draft) {
    fillIntake(draft.values);
    intakeAsOpened = draft.asOpened;
  }
  $("#qStat").textContent = draft ? "Your unsaved answers are still here." : "";
  $("#intakeEy").textContent = intakeSavedId ? "Saved idea · draft" : "New idea";
  $("#intakeModal").hidden = false;
  $("#qTitle").focus();
}
function closeIntake() {
  if (intakeCtl) intakeCtl.abort();
  if (intakeChanged()) intakeDrafts.set(intakeKey(), { values: intakeValues(), asOpened: intakeAsOpened });
  else intakeDrafts.delete(intakeKey());
  $("#intakeModal").hidden = true;
}
/* the answers were saved or given up, so there is nothing to keep */
function dropIntake() {
  closeIntake();
  intakeDrafts.delete(intakeKey());
  resetIntake();
}
$("#qAddBtn").onclick = () => openIntake(null);
$("#qX").onclick = closeIntake;
$("#qCancel").onclick = dropIntake;
$("#intakeModal").addEventListener("click", (e) => {
  if (e.target.id === "intakeModal") closeIntake();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("#intakeModal").hidden) {
    closeIntake();
    e.stopImmediatePropagation();
  }
});
$("#qSave").onclick = async () => {
  const t = $("#qTitle").value.trim();
  if (!t) {
    $("#qStat").textContent = "Give the idea a name first.";
    $("#qTitle").focus();
    return;
  }
  const doc = () => ({
    title: $("#qTitle").value.trim(),
    step: $("#qStep").value,
    notes: intakeBrief(),
    intake: intakeValues(),
  });
  if (intakeSavedId) {
    const project = { id: intakeSavedId };
    try {
      const merged = await mergeWithStored(
        project,
        { intake: JSON.parse(intakeAsOpened) },
        { intake: intakeValues() },
      );
      if (!merged) return;
      fillIntake(merged.intake);
      await qPatch(project, doc());
      toast("Saved for later on the Plays tab");
      dropIntake();
    } catch (e) {
      toast(saveProblem(e));
    }
    return;
  }
  if (await queueAdd({ kind: "new", ...doc() }, "saved")) {
    dropIntake();
  }
};
const INTAKE = [
  ["qAud", "Audience"],
  ["qTrig", "Trigger"],
  ["qGoal", "Goal"],
  ["qMsg", "Key message, offer, content"],
  ["qCad", "Number of emails and cadence"],
  ["qDelay", "Time delays and waiting periods"],
  ["qExcl", "Exclusions and overlaps"],
  ["qKpi", "Success metric and target"],
  ["qWhen", "Target launch"],
  ["qNotes", "Other notes"],
];
function intakeBrief() {
  const bu = [...$("#qBu").querySelectorAll("input:checked")].map((x) => x.value);
  return [
    `Email type: ${$("#qType").value}`,
    `Product lines: ${bu.join(", ") || "not specified"}`,
    ...INTAKE.map(([id, l]) => {
      const v = $("#" + id).value.trim();
      return v ? `${l}: ${v}` : null;
    }).filter(Boolean),
  ].join("\n");
}
function resetIntake() {
  $("#qAddForm").reset();
  $("#qStat").textContent = "";
  intakeSavedId = null;
}

/* without Claude the same pop-up opens on an empty brief, filled in with whatever is already known */
function blankSpec(name, em, known = {}) {
  const b = Object.fromEntries(BRIEF_ROWS.map(([k]) => [k, known[k] ? [known[k]] : []]));
  b.audience_filters = [
    { match: "include", system: "HubSpot", property: "", operator: "is", value: "", why: "" },
  ];
  b.budget = "";
  return {
    program_name: name,
    email_type: em,
    brief: b,
    roles: Object.fromEntries(ROLES.map(([k]) => [k, ""])),
    destinations: [],
  };
}
const NO_CLAUDE_BRIEF = "Claude isn't connected, so this is a blank brief to fill in.";
let intakeCtl = null;
$("#qAddForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if ($("#qBuild").disabled) return;
  const val = (id) => $("#" + id).value.trim(),
    miss = [
      ["qTitle", "idea name"],
      ["qAud", "who gets it"],
      ["qTrig", "trigger"],
      ["qGoal", "goal"],
    ].filter(([id]) => !val(id));
  if (miss.length) {
    $("#qStat").textContent = "Fill in: " + miss.map((x) => x[1]).join(", ") + ".";
    $("#" + miss[0][0]).focus();
    return;
  }
  const step = $("#qStep").value,
    st = jb[step],
    n = st && st.node && nodeById[st.node];
  const it = {
    label: val("qTitle"),
    sub: "team idea",
    box: step,
    step,
    em: $("#qType").value,
    brief: intakeBrief(),
  };
  const key = intakeKey();
  const show = (spec, startEditing) => {
    closeIntake();
    openSpecModal({
      kind: "new",
      title: (spec && spec.program_name) || it.label,
      step,
      eyebrow: `New email spec · branches off ${boxLabel(step)}`,
      data: spec,
      notes: it.brief,
      intake: intakeValues(),
      savedId: intakeSavedId,
      onDone: () => intakeDrafts.delete(key),
      startEditing,
      unsaved: !startEditing,
    });
  };
  if (!claudeAi) {
    show(
      blankSpec(it.label, it.em, {
        audience: val("qAud"),
        message: val("qMsg"),
        action: "Starts when: " + val("qTrig"),
        goals: val("qGoal"),
        metrics: val("qKpi"),
        launch: val("qWhen") && "Launch: " + val("qWhen"),
      }),
      true,
    );
    toast(NO_CLAUDE_BRIEF);
    return;
  }
  intakeCtl = new AbortController();
  $("#qBuild").disabled = true;
  $("#qStop").hidden = false;
  $("#qStat").textContent = "Thinking… (about a minute)";
  try {
    const spec = await claudeAi.json(newSpecPrompt(it, n), {
      signal: intakeCtl.signal,
      onText: writing($("#qStat")),
    });
    $("#qStat").textContent = "";
    show(spec);
  } catch (err) {
    $("#qStat").textContent = aiError(err, "Couldn't build the spec. Try again.");
  }
  $("#qBuild").disabled = false;
  $("#qStop").hidden = true;
});
$("#qStop").onclick = () => intakeCtl && intakeCtl.abort();

/* ---- brief rendering ---- */
/* read view mirrors the edit layout: section header, label column, value column */
function renderRead(v) {
  if (v == null || v === "") return `<span class="muted">–</span>`;
  if (Array.isArray(v)) {
    if (!v.length) return `<span class="muted">–</span>`;
    if (typeof v[0] !== "object")
      return `<ul class="rd-list">${v.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
    return v.map((o) => `<div class="obj">${renderRead(o)}</div>`).join("");
  }
  if (typeof v === "object")
    return markup`
      <dl class="kv">
        ${Object.entries(v)
          .map(([k, x]) => `<dt>${esc(hum(k))}</dt><dd>${renderRead(x)}</dd>`)
          .join("")}
      </dl>
    `;
  return `<div class="rd-val">${esc(v)}</div>`;
}

const BRIEF_KEYS = ["program_name", "email_type", "brief", "roles", "destinations"];
const lbl = (x) => {
  const m = String(x).match(/^([A-Z][^:]{1,38}):\s+(.*)$/s);
  return m ? `<b>${esc(m[1])}:</b> ${esc(m[2])}` : esc(x);
};
function briefCell(v) {
  if (v == null || v === "") return `<span class="muted">–</span>`;
  const arr = Array.isArray(v) ? v : bulletize(v) || null;
  if (arr && arr.length && typeof arr[0] !== "object")
    return `<ul class="rd-list bl">${arr.map((x) => `<li>${lbl(x)}</li>`).join("")}</ul>`;
  return renderRead(v);
}
/* audience filters read like a filter builder: include and exclude groups, one rule per line */
function filtersHTML(f) {
  if (Array.isArray(f)) f = f.filter(fFilled);
  if (!Array.isArray(f) || !f.length) return `<span class="muted">–</span>`;
  if (typeof f[0] !== "object") return renderRead(f);
  const systems = [...new Set(f.map((x) => x.system).filter(Boolean))];
  const grp = (m, lbl) => {
    const L = f.filter((x) => fMatch(x) === m);
    return L.length
      ? markup`
        <div class="fg">
          <div class="fgh ${m}">${lbl}</div>
          <ul class="fl">
            ${L.map(
              (x) => markup`
                <li>
                  <code>${esc(x.property || "")}</code> <span class="fop">${esc(x.operator || "")}</span> <b>${esc(x.value || "")}</b>
                  ${systems.length > 1 && x.system ? ` <span class="chip">${esc(x.system)}</span>` : ""}
                  ${fWhy(x) ? `<span class="fwhy">${esc(fWhy(x))}</span>` : ""}
                </li>
              `,
            ).join("")}
          </ul>
        </div>
      `
      : "";
  };
  return `${
    systems.length === 1
      ? `<div class="note2" style="margin-bottom:4px">Build in <b>${esc(systems[0])}</b></div>`
      : ""
  }${grp("include", "Include · all must be true")}${grp("exclude", "Exclude · if any match")}`;
}
function briefHTML(sp) {
  const b = sp.brief || {},
    r = sp.roles || {},
    d = destinationsOf(sp);
  return markup`
    <div class="bf">
      <div class="note2">${esc(todayLong())} · Responsible: ${esc(r.responsible || "–")}</div>
      <table class="roles">
        <thead><tr>${ROLES.map(([, l]) => `<th>${l}</th>`).join("")}</tr></thead>
        <tbody><tr>${ROLES.map(([k]) => `<td>${esc(r[k] || "")}</td>`).join("")}</tr></tbody>
      </table>
      <h3>Overview</h3>
      <table class="ov">
        <tbody>
          ${BRIEF_ROWS.map(
            ([k, l, q]) => markup`
              <tr>
                <td><b>${l}</b><i>${q}</i></td>
                <td>${k === "audience_filters" ? filtersHTML(b[k]) : briefCell(b[k])}</td>
              </tr>
            `,
          ).join("")}
        </tbody>
      </table>
      ${
        d.length
          ? markup`
            <h3>What we'll build</h3>
            <p class="note2" style="margin:0">The pages these emails link to.</p>
            ${d
              .map(
                (x) => markup`
                  <div class="dest">
                    <b>${esc(x.type || "Destination")}${x.name ? ` · ${esc(x.name)}` : ""}</b>
                    ${x.purpose ? `<div>${esc(x.purpose)}</div>` : ""}
                    ${
                      Array.isArray(x.must_include) && x.must_include.length
                        ? markup`
                          <ul class="rd-list">${x.must_include.map((y) => `<li>${esc(y)}</li>`).join("")}</ul>
                        `
                        : ""
                    }
                    ${x.owner ? `<div class="note2">Owner: ${esc(x.owner)}</div>` : ""}
                  </div>
                `,
              )
              .join("")}
          `
          : ""
      }
    </div>
  `;
}
function renderSpec(sp) {
  if (!sp || typeof sp !== "object") return "";
  const hasBrief = sp.brief || sp.roles || sp.destinations;
  const rest = Object.entries(sp)
    .filter(([k]) => !BRIEF_KEYS.includes(k))
    .map(([k, v]) => `<div><h4>${esc(hum(k))}</h4>${renderRead(v)}</div>`)
    .join("");
  return hasBrief ? briefHTML(sp) : rest;
}
function renderIntake(notes) {
  if (!notes) return "";
  const rows = String(notes)
    .split("\n")
    .map((l) => {
      const i = l.indexOf(": ");
      return i > 0 ? [l.slice(0, i), l.slice(i + 2)] : ["", l];
    });
  return `<dl class="kv">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>`;
}
