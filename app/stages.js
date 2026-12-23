"use strict";

/* The panel for the current stage of a project: its steps and what their buttons do. */

/* the panel for the current stage: numbered steps, finished ones ticked, only the next one open */
function stepList(steps) {
  let curSet = false;
  steps = steps.filter(Boolean);
  return markup`
    <ol class="ss">
      ${steps
        .map((x, i) => {
          let st = curSet ? "todo" : x.done ? "done" : ((curSet = true), "cur");
          return markup`
            <li class="ss-${st}">
              <span class="ssn">${st === "done" ? "✓" : i + 1}</span>
              <div class="ssb">
                <div class="sst">
                  <b>${x.t}</b>
                  ${st === "done" && x.doneNote ? `<span class="note2">${x.doneNote}</span>` : ""}
                </div>
                ${st === "cur" && x.hint ? `<div class="note2">${x.hint}</div>` : ""}
                ${st === "todo" ? "" : `<div class="sp-row">${st === "done" ? x.redo || "" : x.body}</div>`}
                ${st === "cur" && x.extra ? x.extra : ""}
              </div>
            </li>
          `;
        })
        .join("")}
    </ol>
  `;
}
const link = (url, text, attrs = "") =>
  `<a class="btn small" ${attrs} href="${esc(safeUrl(url))}" target="_blank" rel="noopener">${text}</a>`;
const asanaTaskUrl = (project, gid) => `https://app.asana.com/0/${project}/${gid}`;
const button = (id, text, primary) =>
  `<button class="btn small${primary ? " primary" : ""}" id="${id}">${text}</button>`;
const bullets = (items) => `<ul class="rd-list">${items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;

/* what every stage needs to know about a project */
function stageContext(q) {
  const v = q.copyVersion || 1,
    lastDoc = (q.copyDocs || []).at(-1);
  return {
    q,
    v,
    lastDoc,
    /* the Doc for the current version of the copy, not an older one */
    copyDoc: lastDoc && lastDoc.v === v ? lastDoc : null,
    hasTask: !!(q.asana && q.asana.gid),
  };
}

/* the "create a Google Doc" step, for the brief or for this version of the copy */
function docStep({ q, v, copyDoc, hasTask }, kind) {
  const isBrief = kind === "brief",
    url = isBrief ? q.sheetUrl : copyDoc && copyDoc.url,
    key = docKey(kind, v),
    sub = subFor(q, key),
    skipped = !!(q.subSkip && q.subSkip[key]),
    name = isBrief ? "brief doc" : `copy doc v${v}`,
    createId = isBrief ? "spAutoBrief" : "spAutoCopy";
  const links =
    (url ? link(url, `${isBrief ? "Brief doc" : `Copy doc v${v}`} ↗`) : "") +
    (sub && sub.gid ? link(asanaTaskUrl(0, esc(sub.gid)), "Subtask ↗") : "");
  const skip = `<button class="btn small" data-subskip="${key}">Skip</button>`;
  const step = {
    t: `Create ${isBrief ? "the brief doc" : name}`,
    done: skipped || (!!url && (!hasTask || !!sub)),
    doneNote: !url ? "Skipped" : sub ? "Doc created · subtask added · task updated" : "Doc created",
    redo: links + button(createId, url ? "New version" : `Create ${name}`),
  };
  if (url)
    return {
      ...step,
      hint: "The Doc exists; push it to the Asana task as a subtask.",
      body: markup`
        ${links}
        <button class="btn small primary" data-subadd="${kind}">Push Doc to Asana</button>
        ${skip}
      `,
    };
  return {
    ...step,
    hint: hasTask
      ? "One click: creates the Doc in your Google Drive, adds it as a subtask under the Asana task " +
        "and updates the task details."
      : "Creates the Doc in your Google Drive with everything already in it.",
    body: button(createId, hasTask ? "Create doc + push to Asana" : `Create ${name}`, true) + skip,
    extra: pasteItYourself(isBrief ? "spBriefDoc" : "spCopyDoc"),
  };
}
const pasteItYourself = (copyId) => markup`
  <details id="spManual" style="width:100%">
    <summary class="note2" style="cursor:pointer">Or copy and paste it yourself</summary>
    <div class="sp-row" style="margin-top:6px">
      ${link("https://docs.new", "Open a blank Doc and copy", `id="${copyId}"`)}
    </div>
    <div class="sp-row" style="width:100%">
      <label class="note2" for="spLink">Then paste the Doc's link</label>
      <input id="spLink" placeholder="https://docs.google.com/document/…"
        style="flex:1;min-width:200px;padding:4px 8px;font-size:12px">
      ${button("spSaveLink", "Save link")}
    </div>
  </details>
`;

function briefSteps(c) {
  const { q, hasTask } = c;
  const projects = markup`
    <select id="pmProj" aria-label="Asana project" style="width:auto;padding:3px 6px;font-size:12px">
      ${ASANA.projects.map(([g, n]) => `<option value="${g}">${esc(n)}</option>`).join("")}
    </select>
  `;
  return [
    {
      t: "Review and edit the brief",
      done: !!q.briefReviewed,
      doneNote: "Brief reviewed",
      hint: "Check every row below. Change anything that isn't right.",
      body: button("spEditBrief", "Edit brief") + button("spBriefOk", "Looks good →", true),
      redo: button("spEditBrief", "Edit brief"),
    },
    docStep(c, "brief"),
    hasTask
      ? null
      : {
          t: "Push to Asana",
          done: !!q.asanaSkipped,
          doneNote: "Skipped for now",
          hint: "Creates the task with the high-level details and the doc link.",
          body: projects + button("pmPush", "Push to Asana", true) + button("spSkipAsana", "Skip Asana"),
          redo: projects + button("pmPush", "Push to Asana"),
        },
    {
      t: "Approve the brief",
      hint: "Locks the brief and moves on to copy. Reviewers should have signed off first.",
      body: button("spApprove", "Approve brief →", true),
    },
  ];
}

function copySteps(c) {
  const { q, v } = c;
  return [
    {
      t: "Draft the copy",
      done: hasCopy(q),
      doneNote: `Copy v${v} saved`,
      hint: claudeAi
        ? "Claude writes every email and page from the approved brief. You can edit before saving."
        : "Opens an empty email to fill in from the approved brief.",
      body:
        (claudeAi ? button("spDraft", "Draft copy with Claude", true) : "") +
        button("spWrite", "Write it yourself", !claudeAi),
      redo: button("spViewCopy", "View / edit copy") + (claudeAi ? button("spDraft", "Redraft") : ""),
    },
    docStep(c, "copy"),
    {
      t: "Send for review",
      hint: "Moves it to Review so stakeholders can comment on the doc.",
      body: button("spToReview", "Send for review →", true),
    },
  ];
}

function reviewSteps(c) {
  const { q, v, copyDoc } = c,
    docSkipped = q.subSkip && q.subSkip[docKey("copy", v)],
    { change_log: changes = [], open_questions: questions = [] } = q.copy || {};
  const whatChanged =
    changes.length && v > 1
      ? markup`
        <details>
          <summary class="note2" style="cursor:pointer">What changed in v${v}</summary>
          ${bullets(changes)}
          ${questions.length ? `<b style="font-size:12px">Open questions</b>${bullets(questions)}` : ""}
        </details>
      `
      : "";
  return [
    copyDoc || docSkipped ? null : docStep(c, "copy"),
    {
      t: "Update from the reviewers' comments",
      done: !!q.reviewClear,
      doneNote: `No more changes to v${v}`,
      hint: copyDoc
        ? `Reviewers comment in copy v${v}'s Google Doc. This reads the comments, applies them, ` +
          `saves v${v + 1} and creates its Doc.`
        : "No Doc is linked to this version. Edit the copy by hand, or say there are no changes.",
      body:
        (copyDoc
          ? link(copyDoc.url, `Open copy doc v${v} ↗`) + button("spFromDoc", "Read comments and update", true)
          : "") + button("spNoChanges", "No changes needed"),
      extra: markup`
        ${whatChanged}
        <details id="spPaste" style="width:100%">
          <summary class="note2" style="cursor:pointer">Or paste feedback yourself</summary>
          <textarea id="spFeedback" rows="3" placeholder="e.g. Email 1: say how long the check takes."
            style="width:100%;margin-top:6px"></textarea>
          <div class="sp-row">
            ${button("spSaveFeedback", "Save feedback")}
            ${claudeAi ? button("spRevise", "Revise with this feedback") : ""}
          </div>
        </details>
      `,
      redo: hasCopy(q) ? button("spViewCopy", "View / edit copy") : "",
    },
    {
      t: "Approve the copy",
      hint: "Locks the copy and creates the build checklist.",
      body: button("spApproveCopy", "Approve copy →", true),
    },
  ];
}

const buildSteps = ({ q }) => [
  ...(q.checklist || []).map((x, i) => ({
    t: esc(x.t),
    done: x.done,
    body: `<button class="btn small primary" data-ckdo="${i}">Done</button>`,
    redo: `<button class="btn small" data-ckundo="${i}">Undo</button>`,
  })),
  {
    t: "Mark it live",
    hint: addsToMap(q)
      ? "Moves it to Live and adds it to the map."
      : "Moves it to Live. The program it improves is already on the map.",
    body: button("spLive", "Mark live", true),
  },
];

const STAGE_STEPS = { brief: briefSteps, copy: copySteps, review: reviewSteps, build: buildSteps };

/* links and buttons under the steps */
function stageFoot({ q, lastDoc }) {
  const feedback = q.feedback || [];
  return {
    brief: () => "",
    copy: () => button("spBack", "← Reopen brief"),
    review: () =>
      (feedback.length
        ? markup`
          <details style="width:100%">
            <summary class="note2" style="cursor:pointer">Feedback so far (${feedback.length})</summary>
            <ul class="rd-list">
              ${feedback.map((f) => `<li><b>v${f.v}:</b> ${esc(f.text)}</li>`).join("")}
            </ul>
          </details>
        `
        : "") + button("spViewCopy2", hasCopy(q) ? "View / edit copy" : "Write the copy"),
    build: () =>
      button("spViewCopy2", hasCopy(q) ? "View copy" : "Write the copy") +
      (lastDoc ? link(lastDoc.url, "Final copy doc ↗") : "") +
      button("spBackReview", "← Back to review"),
    live: () =>
      (q.sheetUrl ? link(q.sheetUrl, "Brief doc ↗") : "") +
      (lastDoc ? link(lastDoc.url, "Final copy ↗") : ""),
  }[qPhase(q)]();
}
function asanaButtons(q) {
  const ph = qPhase(q),
    stage = (q.stageTasks || {})[ph];
  const task = link(asanaTaskUrl(esc(q.asana.project), esc(q.asana.gid)), "Open Asana task ↗");
  if (ph === "live") return task;
  return markup`
    ${task}
    ${
      stage && stage.gid
        ? link(asanaTaskUrl(0, esc(stage.gid)), `${phaseLabel(ph)} subtask ↗`)
        : button("spStageTasks", `Add ${phaseLabel(ph)} steps to Asana`)
    }
    <button class="btn small" id="spAsana"
      title="Re-sends the stage, doc links and details to the Asana task">
      Refresh Asana task
    </button>
  `;
}
function askClaudeBar(q) {
  const ph = qPhase(q),
    isBrief = ph === "brief";
  if (!claudeAi || ph === "live" || !(isBrief || q.copy)) return "";
  const example = isBrief ? "e.g. Leave out anyone with a booked visit" : "e.g. Make email 1 half as long",
    canUndo = isBrief ? q.aiUndoBrief : q.aiUndoCopy;
  return markup`
    <div class="ai-wrap">
      <b style="font-size:13px">✦ Ask Claude to change the ${isBrief ? "brief" : "copy"}</b>
      ${aiBar("spAi", example)}
      ${canUndo ? `<button class="btn tiny" id="spAiUndo">Undo last Claude edit</button>` : ""}
    </div>
  `;
}
function historyList(q) {
  const log = q.log || [];
  if (!log.length) return "";
  return markup`
    <details>
      <summary class="note2" style="cursor:pointer">History (${log.length})</summary>
      ${bullets(log.map((x) => `${shortDate(x.at)}: ${x.what}`).reverse())}
    </details>
  `;
}
function stagePanel(q) {
  const ph = qPhase(q),
    c = stageContext(q);
  const since = q.completed ? ` since ${esc(shortDate(q.completed))}` : "";
  const body =
    ph === "live"
      ? `<p class="note2" style="margin:0">Live${since}. ${liveNote(q)}</p>`
      : stepList(STAGE_STEPS[ph](c));
  return markup`
    <div class="stage-panel">
      <div class="eyebrow">Step ${phaseIdx(ph) + 1} of ${PHASES.length} · ${esc(phaseLabel(ph))}</div>
      ${body}
      ${askClaudeBar(q)}
      <div class="sp-row">${stageFoot(c)}${c.hasTask ? asanaButtons(q) : ""}</div>
      ${historyList(q)}
    </div>
  `;
}

/* ---- what the buttons do ---- */
/* run fn(button) on click; anything it doesn't handle itself is a failed save */
function onClick(selector, fn) {
  document.querySelectorAll(selector).forEach((b) =>
    b.addEventListener("click", async () => {
      working++;
      try {
        await fn(b);
      } catch (e) {
        console.error(e);
        toast(saveProblem(e));
      }
      working--;
      popup.refresh();
    }),
  );
}
/* save a change with a line in the history, then show it */
async function saveAndShow(q, change, what) {
  await qPatch(q, change, what);
  refreshProject(q.id);
}
const briefField = (q) => (q.kind === "optimize" ? "recos" : "spec");
const asanaProblem = (e, rejected) =>
  e && e.code === "tool_error"
    ? `${rejected}: ${(e.message || "").slice(0, 100)}`
    : "Couldn't reach Asana. Try again.";

function wireStage(q) {
  wireBrief(q);
  wireDocs(q);
  wireCopy(q);
  wireMoves(q);
  wireAsana(q);
  wireClaudeBar(q);
  onClick("[data-ckdo],[data-ckundo]", async (b) => {
    const i = +(b.dataset.ckdo ?? b.dataset.ckundo),
      done = b.dataset.ckdo != null,
      name = q.checklist[i].t;
    await saveAndShow(
      q,
      (now) => ({ checklist: setStep(now.checklist || [], i, name, done) }),
      done && "Build: " + name,
    );
    if (done) completeStep(q, "build", (t) => t === name);
  });
}

function wireBrief(q) {
  onClick("#spEditBrief", () =>
    openSpecModal({
      kind: q.kind,
      title: q.title,
      step: q.step,
      program: q.program,
      eyebrow: "Edit brief · " + boxLabel(q.step),
      data: specOf(q),
      savedId: q.id,
      editOnly: true,
      onSaved: () => openProject(q.id),
    }),
  );
  onClick("#spBriefOk", async () => {
    await saveAndShow(q, { briefReviewed: true }, "Brief reviewed");
    completeStep(q, "brief", "Review and edit");
  });
}

function wireDocs(q) {
  const ph = qPhase(q),
    v = q.copyVersion || 1;
  onClick("#spAutoBrief", (b) => autoDoc(q, "brief", b));
  onClick("#spAutoCopy", (b) => autoDoc(q, "copy", b));
  onClick("#spFromDoc", (b) => updateFromDoc(q, b));
  onClick("[data-subadd]", (b) => addDocSubtask(q, b.dataset.subadd, b));
  onClick("[data-subskip]", (b) =>
    saveAndShow(q, (now) => ({ subSkip: { ...now.subSkip, [b.dataset.subskip]: true } })),
  );
  onClick("#spBriefDoc", async () => {
    const ok = await copyRich(docHTML(q), asanaText(q));
    toast(
      ok
        ? "Brief copied. Paste it into the new Google Doc, then paste the Doc's link here."
        : "Couldn't copy it. Use Copy text instead.",
    );
  });
  onClick("#spCopyDoc", async () => {
    const copy = q.copy || {},
      ok = await copyRich(copyDocHTML(q, copy, v), JSON.stringify(copy, null, 1));
    toast(
      ok
        ? `Copy v${v} copied. Paste it into the new Doc, then paste the Doc's link here.`
        : "Couldn't copy. Try again.",
    );
  });
  onClick("#spSaveLink", async () => {
    const url = $("#spLink").value.trim();
    if (!/^https:\/\/docs\.google\.com\//.test(url)) {
      toast("Paste a docs.google.com link.");
      return;
    }
    if (ph === "brief") await qPatch(q, { sheetUrl: url }, "Brief doc created");
    else await qPatch(q, withCopyDoc(v, url), `Copy doc v${v} created`);
    if (q.asana && q.asana.gid) {
      await addDocSubtask(q, ph === "brief" ? "brief" : "copy", null);
      return;
    }
    toast("Doc linked");
    refreshProject(q.id);
  });
}

const nextVersion = (q) => (q.copy ? (q.copyVersion || 1) + 1 : 1);
const withFeedback = (now, text) => ({
  feedback: [...(now.feedback || []), { v: now.copyVersion || 1, text, at: Date.now() }],
});
/* A new version replaces the copy on the page. Ask if that copy isn't the one this version started from */
async function confirmNewVersion(q, startedFrom) {
  const now = latestProject(q);
  if (same(now.copy || null, startedFrom || null)) return true;
  return ask({
    title: "The copy changed while you were working",
    lines: [
      `Copy v${now.copyVersion || 1} was saved somewhere else after you started. Yours would replace it as v${nextVersion(now)}.`,
    ],
    yes: `Save mine as v${nextVersion(now)}`,
    no: "Keep the saved copy",
  });
}
/* feedback typed but not saved, by project id */
const feedbackDrafts = new Map();

/* the onSave functions below return false when nothing was saved, which keeps the pop-up open */
function wireCopy(q) {
  const v = q.copyVersion || 1,
    startedFrom = q.copy;
  const shown = (message) => {
    closeReco();
    toast(message);
    openProject(q.id);
  };
  const saveVersion = async (copy, verb, more = () => ({})) => {
    if (!(await confirmNewVersion(q, startedFrom))) return false;
    const next = nextVersion(latestProject(q));
    await qPatch(q, (now) => ({ ...newCopyVersion(now, copy), ...more(now) }), `Copy v${next} ${verb}`);
    return next;
  };
  const draftCopy = (options) =>
    openCopyModal(q, {
      ...options,
      saveLabel: `Save copy v${nextVersion(q)}`,
      onSave: async (copy) => {
        const saved = await saveVersion(copy, "drafted");
        if (!saved) return false;
        shown(`Copy v${saved} saved.`);
        completeStep(q, "copy", "Draft the copy");
      },
    });
  const write = () => draftCopy({ eyebrow: "Write the copy", edit: true, data: q.copy || emptyCopy(q) });
  onClick("#spDraft", () =>
    draftCopy({ eyebrow: "Draft copy · from the approved brief", prompt: copyPrompt(q) }),
  );
  onClick("#spWrite", write);
  onClick("#spViewCopy,#spViewCopy2", () => {
    if (!hasCopy(q)) {
      write();
      return;
    }
    openCopyModal(q, {
      eyebrow: `Copy v${v}`,
      data: q.copy,
      followsStore: true,
      saveLabel: "Save changes",
      onSave: async (copy, base) => {
        const merged = await mergeWithStored(q, { copy: base }, { copy });
        if (!merged) return false;
        await qPatch(q, merged, `Copy v${v} edited`);
        shown("Saved.");
      },
    });
  });
  onClick("#spNoChanges", async () => {
    await saveAndShow(q, { reviewClear: true }, `Reviewers had no changes to v${v}`);
    completeStep(q, "review", "Update from the Doc");
  });

  const box = $("#spFeedback");
  if (!box) return;
  box.value = feedbackDrafts.get(q.id) || "";
  $("#spPaste").open = !!box.value;
  box.addEventListener("input", () => {
    if (box.value.trim()) feedbackDrafts.set(q.id, box.value);
    else feedbackDrafts.delete(q.id);
  });
  const typedFeedback = () => {
    const text = box.value.trim();
    if (!text) toast("Paste the reviewers' feedback first.");
    return text;
  };
  onClick("#spSaveFeedback", async () => {
    const text = typedFeedback();
    if (!text) return;
    await qPatch(q, (now) => withFeedback(now, text), `Feedback on copy v${v} saved`);
    feedbackDrafts.delete(q.id);
    box.value = "";
    toast("Feedback saved.");
    refreshProject(q.id);
  });
  onClick("#spRevise", () => {
    const text = typedFeedback();
    if (!text) return;
    openCopyModal(q, {
      eyebrow: "Revised copy · with reviewer feedback",
      prompt: revisePrompt(q, text),
      saveLabel: `Save as v${nextVersion(q)}`,
      onSave: async (copy) => {
        const saved = await saveVersion(copy, "revised from feedback", (now) => withFeedback(now, text));
        if (!saved) return false;
        feedbackDrafts.delete(q.id);
        shown(`Copy v${saved} saved. Next: create the copy doc v${saved}.`);
      },
    });
  });
}

/* buttons that move the project to another stage */
function wireMoves(q) {
  const v = q.copyVersion || 1;
  /* same check as dragging the card, so a stage can't be passed with nothing in it */
  const moveOn = async (to, what, next) => {
    const skipped = await confirmMove(latestProject(q), to);
    if (skipped) await advance(q, to, withSkipped(what, skipped), next, { stepDone: !skipped.length });
  };
  onClick("#spApprove", () => moveOn("copy", "Brief approved", "Draft the copy"));
  onClick("#spBack", () => advance(q, "brief", "Brief reopened for edits", "Approve the brief"));
  onClick("#spToReview", () =>
    moveOn("review", `Copy v${v} sent for review`, "Review the copy and leave feedback"),
  );
  onClick("#spApproveCopy", () => moveOn("build", `Copy v${v} approved`, "Build and launch"));
  onClick("#spBackReview", () => advance(q, "review", "Moved back to review", "Review the copy"));
  onClick("#spLive", () => moveOn("live", "Marked live", ""));
  /* stepper: click a finished stage twice to go back to it */
  onClick("[data-gostage]", async (b) => {
    const to = b.dataset.gostage,
      hint = b.querySelector(".st-back");
    if (b.dataset.c === "1") {
      await advance(q, to, `Moved back to ${phaseLabel(to)}`, NEXT[to]);
      return;
    }
    b.dataset.c = "1";
    hint.textContent = "Click again to go back";
    setTimeout(() => {
      b.dataset.c = "";
      hint.textContent = "← Go back here";
    }, 3000);
  });
}

function wireAsana(q) {
  const ph = qPhase(q);
  onClick("#spSkipAsana", () => saveAndShow(q, { asanaSkipped: true }, "Skipped Asana for now"));
  onClick("#pmPush", async (b) => {
    if (!(await pushAsana(q, $("#pmProj").value, b))) return;
    await qPatch(q, { asanaUpdated: Date.now() }, "Pushed to Asana");
    try {
      await ensureStageTasks(q, ph);
    } catch (e) {
      console.warn("Asana subtasks weren't added", e);
    }
    if (q.asana.gid && q.sheetUrl && !subFor(q, "brief")) await addDocSubtask(q, "brief", null);
    else refreshProject(q.id);
  });
  onClick("#spStageTasks", async (b) => {
    b.disabled = true;
    b.textContent = "Adding to Asana…";
    try {
      const added = await ensureStageTasks(q, ph);
      toast(added ? "Stage and steps added as subtasks in Asana." : "Couldn't add them.");
    } catch (e) {
      toast(asanaProblem(e, "Asana didn't accept it"));
    }
    refreshProject(q.id);
  });
  onClick("#spAsana", async (b) => {
    b.disabled = true;
    b.textContent = "Updating…";
    try {
      if (await asanaUpdate(q, NEXT[ph])) toast("Asana task updated");
    } catch (e) {
      toast(asanaProblem(e, "Asana didn't accept the update"));
    }
    refreshProject(q.id);
  });
}

function wireClaudeBar(q) {
  const isBrief = qPhase(q) === "brief",
    field = isBrief ? briefField(q) : "copy",
    undoField = isBrief ? "aiUndoBrief" : "aiUndoCopy",
    v = q.copyVersion || 1;
  onClick("#spAiGo", async (b) => {
    const instruction = $("#spAiIn").value.trim();
    if (!instruction) {
      toast("Type what you'd like changed.");
      return;
    }
    b.disabled = true;
    const before = q[field] || {},
      r = await runAiEdit(isBrief ? "brief" : "copy", before, instruction, q, $("#spAiMsg"));
    b.disabled = false;
    if (!r) return;
    const updated = isBrief ? { ...before, ...r.updated } : r.updated,
      merged = await mergeWithStored(q, { [field]: before }, { [field]: updated });
    if (!merged) return;
    const what = isBrief ? "Claude edit (brief): " : `Claude edit (copy v${v}): `;
    await qPatch(
      q,
      (now) => ({ ...merged, [undoField]: now[field] }),
      what + (r.summary || instruction).slice(0, 120),
    );
    if ($("#spAiIn")) $("#spAiIn").value = "";
    toast("Updated: " + (r.summary || "done"));
    refreshProject(q.id);
  });
  if ($("#spAiIn"))
    $("#spAiIn").addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      $("#spAiGo").click();
    });
  onClick("#spAiUndo", async () => {
    await saveAndShow(
      q,
      (now) => ({ [field]: now[undoField], [undoField]: null }),
      `Undid Claude edit (${isBrief ? "brief" : "copy"})`,
    );
    toast("Undone");
  });
}
