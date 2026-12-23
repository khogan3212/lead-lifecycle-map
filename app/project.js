"use strict";

/* A project and its way through the pipeline: Brief → Copy → Review → Build → Live. Each step can end with a
   Google Doc and an update to the same Asana task, so reviewers see every step. */
const KIND = { new: "New email", optimize: "Optimize", idea: "Idea" };
const NEXT = {
  brief: "Approve the brief",
  copy: "Draft the copy",
  review: "Review the copy",
  build: "Build and launch",
  live: "",
};
/* the project as it is stored now, which another tab or person may have changed since it was drawn */
function latestProject(q) {
  refreshStore();
  const now = QUEUE.find((x) => x.id === q.id);
  if (!now) throw { code: "not_found" };
  return now;
}
const saveProblem = (e) =>
  e && e.code === "not_found" ? "This project was deleted. Nothing was saved." : "Couldn't save. Try again.";
/* Change a project. The change is worked out from the stored project, so pass a function when it builds on what
   is there. Saves first, so a failed save leaves the project on screen as it was */
async function qPatch(q, change, what) {
  const now = latestProject(q),
    patch = { ...(typeof change === "function" ? change(now) : change) };
  if (what) patch.log = logEntry(now, what);
  const full = withChecklist(now, patch);
  await db.collection("queue").doc(q.id).update(full);
  Object.assign(q, now, full);
}
/* Fields edited in a pop-up, combined with what was saved since it opened. Asks when both changed the same
   field. Null means the person chose to keep editing */
async function mergeWithStored(q, base, mine) {
  for (;;) {
    const now = latestProject(q),
      theirs = Object.fromEntries(Object.keys(mine).map((k) => [k, now[k]])),
      { value, conflicts } = mergeEdits(base, mine, theirs);
    if (!conflicts.length) return value;
    const quote = (x) =>
      x == null ? "removed" : `"${clip(typeof x === "string" ? x : JSON.stringify(x), 80)}"`;
    const useMine = await ask({
      title: "Someone else changed this too",
      lines: conflicts.map(
        (c) =>
          `${c.path.map((k) => hum(String(k))).join(", ")}: saved ${quote(c.theirs)}, yours ${quote(c.mine)}`,
      ),
      yes: "Save mine over it",
      no: "Keep editing",
    });
    if (!useMine) return null;
    const after = latestProject(q);
    if (Object.keys(mine).every((k) => same(after[k], theirs[k]))) return value;
  }
}
function logEntry(q, what) {
  return [...(q.log || []), { what, at: Date.now(), by: me || null }].slice(-40);
}

function stepperHTML(q) {
  const cur = phaseIdx(qPhase(q));
  return markup`
    <div class="stepper">
      ${PHASES.map(([k, l, d], i) =>
        i < cur
          ? markup`
            <button type="button" class="st done" data-gostage="${k}" title="Go back to ${l}">
              <span class="sn">✓</span>
              <span><b>${l}</b><small>${d}</small><small class="st-back">← Go back here</small></span>
            </button>
          `
          : markup`
            <div class="st ${i === cur ? "cur" : ""}"
              ${i > cur ? `title="Finish the current stage first"` : ""}>
              <span class="sn">${i + 1}</span><span><b>${l}</b><small>${d}</small></span>
            </div>
          `,
      ).join("")}
    </div>
  `;
}

const isShowing = (id) => {
  const m = $("#recoModal");
  return !!m && !m.hidden && m.dataset.pid === id;
};
/* redraw a project after a change, unless it was closed in the meantime. Keeps typing, open sections, focus and
   scroll position */
function refreshProject(id) {
  if (!isShowing(id)) return;
  const m = $("#recoModal"),
    typed = [...m.querySelectorAll("input[id],textarea[id]")].map((el) => [el.id, el.value]),
    label = (d) => d.querySelector("summary").textContent.trim(),
    open = new Set([...m.querySelectorAll("details[open]")].map(label)),
    focus = document.activeElement.id,
    top = m.scrollTop;
  openProject(id);
  typed.forEach(([key, value]) => {
    if ($("#" + key)) $("#" + key).value = value;
  });
  m.querySelectorAll("details").forEach((d) => {
    if (open.has(label(d))) d.open = true;
  });
  if (focus && m.contains(document.getElementById(focus))) document.getElementById(focus).focus();
  m.scrollTop = top;
}
/* The stored projects changed, perhaps in another tab. A project with a button at work waits until that is done */
let working = 0;
function followStore(q) {
  if (working || advancing.has(q.id) || !isShowing(q.id)) return;
  const now = QUEUE.find((x) => x.id === q.id);
  if (!now) {
    closeReco();
    toast("This project was deleted.");
  } else if (!same(now, q)) refreshProject(q.id);
}

/* tick the step that was just finished before the next stage appears */
async function showStepDone(to) {
  const step = $(".stage-panel .ss-cur");
  if (!step) return;
  step.className = "ss-done ss-flash";
  step.querySelector(".ssn").textContent = "✓";
  step.querySelectorAll("button").forEach((b) => (b.disabled = true));
  const main = step.querySelector(".btn.primary");
  if (main) main.textContent = "✓ Done";
  const msg = to === "live" ? "Marking it live…" : `Loading the ${phaseLabel(to)} stage…`;
  step
    .querySelector(".ssb")
    .insertAdjacentHTML("beforeend", `<div class="ss-loading"><span class="spin"></span>${msg}</div>`);
  await new Promise((r) => setTimeout(r, 1100));
}

/* switch the stage on screen right away, then save and sync Asana in the background */
const advancing = new Set();
async function advance(q, to, what, next, { stepDone = true } = {}) {
  if (advancing.has(q.id)) return;
  advancing.add(q.id);
  try {
    if (phaseIdx(to) > phaseIdx(qPhase(q)) && stepDone && isShowing(q.id)) await showStepDone(to);
    q = latestProject(q);
    const from = qPhase(q);
    if (from === to) {
      refreshProject(q.id);
      return;
    }
    const patch = stagePatch(q, to, logEntry(q, what)),
      before = Object.fromEntries(Object.keys(patch).map((k) => [k, q[k]]));
    Object.assign(q, patch);
    refreshProject(q.id);
    if (isShowing(q.id) && q.asana && q.asana.gid)
      $(".stage-panel .eyebrow").insertAdjacentHTML(
        "beforeend",
        ` <span class="note2" style="text-transform:none;letter-spacing:0">· syncing to Asana…</span>`,
      );
    try {
      await db.collection("queue").doc(q.id).update(patch);
    } catch (e) {
      Object.assign(q, before);
      refreshProject(q.id);
      toast("Couldn't save the stage. Check your connection.");
      return;
    }
    const synced = await syncStage(q, from, to, next);
    toast(what + (to === "live" ? ". " + liveNote(q) : "") + synced);
    refreshProject(q.id);
  } finally {
    advancing.delete(q.id);
  }
}
/* returns what to add to the message about the move */
async function syncStage(q, from, to, next) {
  try {
    if (!(await asanaUpdate(q, next))) return "";
  } catch (e) {
    return " · Asana didn't update. Use Refresh Asana task to retry";
  }
  /* subtasks are a convenience: the task itself is already right */
  try {
    if (phaseIdx(to) > phaseIdx(from)) await completeStage(q, from);
    if (to !== "live") await ensureStageTasks(q, to);
  } catch (e) {
    console.warn("Asana subtasks weren't updated", e);
  }
  return " · Asana task updated";
}

function openProject(id) {
  const q = QUEUE.find((x) => x.id === id);
  if (!q) return;
  const m = ensureModal({
    /* typed feedback is kept as a draft, so it isn't lost by closing */
    isDirty: () => ["spAiIn", "spLink"].some((k) => $("#" + k) && $("#" + k).value.trim()),
    refresh: () => followStore(q),
  });
  m.dataset.pid = id;
  m.innerHTML = markup`
    <div class="mbox">
      <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start">
        <div>
          <div class="eyebrow">
            ${esc(KIND[q.kind] || "Project")} · ${esc(boxLabel(q.step))} · ${esc(progLabel(q.status))}
          </div>
          <h2 style="margin-top:2px">${esc(q.title)}</h2>
        </div>
        <button class="btn" id="pmClose">Close</button>
      </div>
      <div id="pmActions" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"></div>
      ${stepperHTML(q)}${stagePanel(q)}
      <details ${qPhase(q) === "brief" ? "open" : ""}>
        <summary class="note2" style="cursor:pointer;font-weight:600">
          ${qPhase(q) === "brief" ? "Brief" : "Approved brief"}
        </summary>
        <div class="spec">
          ${renderSpec(q.spec)}${renderSpec(q.recos)}
          ${
            q.notes
              ? markup`
                <details>
                  <summary class="note2" style="cursor:pointer">Answers to the spec questions</summary>
                  <div class="sp-card" style="margin-top:6px">${renderIntake(q.notes)}</div>
                </details>
              `
              : ""
          }
          ${!q.spec && !q.recos && !q.notes ? `<p class="muted">No spec saved for this project yet.</p>` : ""}
        </div>
      </details>
    </div>
  `;
  const linked = !!(q.asana && q.asana.gid);
  $("#pmActions").innerHTML =
    (linked
      ? markup`
        <span class="chip" style="color:var(--teal-text)">
          ${esc(progLabel(q.status))} · synced with Asana
        </span>
      `
      : markup`
        <label class="note2" for="pmStat">Board column</label>
        <select id="pmStat" style="width:auto;padding:3px 6px;font-size:12px">
          ${PHASES.map(
            ([k, l]) => `<option value="${k}" ${k === qPhase(q) ? "selected" : ""}>${l}</option>`,
          ).join("")}
        </select>
      `) +
    markup`
      <button class="btn small" id="pmCopy">Copy text</button>
      <button class="btn small" id="pmDel">Delete</button>
    `;
  if (!linked)
    $("#pmStat").onchange = async (e) => {
      const picker = e.target;
      if (!(await moveCard(q, picker.value))) picker.value = qPhase(q);
    };
  wireStage(q);
  $("#pmCopy").onclick = async (e) => {
    const txt = asanaText(q);
    try {
      await navigator.clipboard.writeText(txt);
      toast("Copied.");
    } catch (err) {
      const ta = document.createElement("textarea");
      ta.value = txt;
      ta.rows = 8;
      ta.style.width = "100%";
      $("#pmActions").after(ta);
      ta.select();
    }
  };
  $("#pmDel").onclick = async (e) => {
    if (!confirmed(e.currentTarget, "Confirm delete")) return;
    try {
      await db.collection("queue").doc(q.id).delete();
      feedbackDrafts.delete(q.id);
      closeReco();
    } catch (err) {
      toast("Couldn't delete.");
    }
  };
  $("#pmClose").onclick = requestClose;
  $("#pmClose").focus();
}
