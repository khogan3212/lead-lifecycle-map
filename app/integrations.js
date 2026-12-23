"use strict";

/* Google Drive and Asana, reached through connectors. Asana is written to only after a click, and only on
   tasks this page created. */
const onBoard = (q) => !!(q.asana && q.asana.gid && String(q.asana.project) === ASANA.board);

/* tries rich text, then plain text, then plain text without the stage field */
async function asanaUpdate(q, next) {
  if (!(q.asana && q.asana.gid)) return false;
  if (!mcp) {
    toast(NEEDS.asana);
    return false;
  }
  const call = (args) => mcp.callTool("Asana", "asana_update_task", args),
    html = asanaStageHtml(q, next),
    args = { task_id: String(q.asana.gid), html_notes: html };
  if (onBoard(q)) args.custom_fields = JSON.stringify({ [ASANA.stageField]: ASANA.stageOption[qPhase(q)] });
  try {
    await call(args);
  } catch (e) {
    if (!(e && e.code === "tool_error")) throw e;
    delete args.html_notes;
    args.notes = htmlToText(html);
    try {
      await call(args);
    } catch (e2) {
      if (!args.custom_fields) throw e2;
      delete args.custom_fields;
      await call(args);
      toast("Asana didn't accept the stage field. The description still updated.");
    }
  }
  await qPatch(q, { asanaUpdated: Date.now() });
  return true;
}

/* ---- Google Docs, created only after a click. The HTML is converted to a Doc on upload ---- */
function driveLink(r) {
  const d = toolData(r) || {};
  const t = JSON.stringify(r || "");
  const link =
    d.webViewLink ||
    d.alternateLink ||
    (t.match(/https:\/\/docs\.google\.com\/document\/d\/[A-Za-z0-9_-]+[^"\\\s]*/) || [])[0];
  const id = d.id || d.fileId || (t.match(/"(?:id|fileId)"\s*:\s*"([A-Za-z0-9_-]{20,})"/) || [])[1];
  return link || (id ? `https://docs.google.com/document/d/${id}/edit` : null);
}
async function driveCreateDoc(title, html) {
  if (!mcp) throw { code: "no_mcp" };
  const r = await mcp.callTool("Google Drive", "create_file", {
    title,
    textContent: markup`
      <!doctype html><html>
        <head><meta charset="utf-8"></head><body>${html.replace(/^<meta charset="utf-8">/, "")}</body>
      </html>
    `,
    contentMimeType: "text/html",
  });
  const u = driveLink(r);
  if (!u) throw { code: "no_link" };
  return u;
}
/* the change that links a Doc to one version of the copy */
const withCopyDoc = (v, url) => (now) => ({
  copyDocs: [...(now.copyDocs || []).filter((d) => d.v !== v), { v, url, at: Date.now() }],
});
async function autoDoc(q, kind, btn) {
  const v = q.copyVersion || 1,
    title = kind === "brief" ? `${q.title} · Brief` : `${q.title} · Copy v${v}`,
    html = kind === "brief" ? docHTML(q) : copyDocHTML(q, q.copy || {}, v);
  const t = btn.textContent;
  btn.disabled = true;
  btn.textContent = "Creating the Doc…";
  try {
    const u = await driveCreateDoc(title, html);
    if (kind === "brief")
      await qPatch(q, { sheetUrl: u, briefReviewed: true }, "Brief doc created in Google Drive");
    else await qPatch(q, withCopyDoc(v, u), `Copy doc v${v} created in Google Drive`);
    if (q.asana && q.asana.gid) {
      btn.textContent = "Pushing to Asana…";
      await addDocSubtask(q, kind, null);
      return;
    }
    toast("Google Doc created.");
    refreshProject(q.id);
  } catch (e) {
    btn.disabled = false;
    btn.textContent = t;
    const why =
      e && (e.code === "server_not_connected" || e.code === "no_mcp")
        ? NEEDS.drive
        : e && e.code === "no_link"
          ? "The Doc was created but no link came back. Check your Drive."
          : "Google Drive didn't create the Doc.";
    toast(why + " You can copy and paste it yourself instead.");
    const m = $("#spManual");
    if (m) m.open = true;
  }
}

/* ---- Asana: parent task, one subtask per stage, one per step inside it. Made when a stage starts, never twice ---- */
function stageStepTitles(q, ph) {
  const v = q.copyVersion || 1;
  if (ph === "brief")
    return ["Review and edit the brief", "Create the brief doc and push it to Asana", "Approve the brief"];
  if (ph === "copy")
    return ["Draft the copy", `Create copy doc v${v} and push it to Asana`, "Send for review"];
  if (ph === "review") return ["Update from the Doc's comments", "Approve the copy"];
  if (ph === "build")
    return [
      ...(q.checklist && q.checklist.length ? q.checklist : buildChecklist(q)).map((x) => x.t),
      "Mark it live",
    ];
  return [];
}
async function ensureStageTasks(q, ph) {
  if (!(q.asana && q.asana.gid) || !mcp || ph === "live") return null;
  const st = (q.stageTasks || {})[ph];
  if (st && st.gid) return st.gid;
  const steps = stageStepTitles(q, ph),
    n = phaseIdx(ph) + 1;
  const r = await mcp.callTool("Asana", "asana_create_task", {
    parent: String(q.asana.gid),
    name: `Stage ${n} · ${phaseLabel(ph)}: ${q.title}`,
    html_notes: `<body><strong>${xesc(phaseLabel(ph))} stage</strong>\n<ol>${steps.map((t) => `<li>${xesc(t)}</li>`).join("")}</ol><em>Tracked in the Lead Lifecycle Map.</em></body>`,
  });
  const gid = findGid(r);
  if (!gid) return null;
  const kids = [];
  for (const t of steps) {
    try {
      const rr = await mcp.callTool("Asana", "asana_create_task", { parent: String(gid), name: t });
      kids.push({ t, gid: findGid(rr) || "" });
    } catch (e) {
      kids.push({ t, gid: "" });
    }
  }
  await qPatch(
    q,
    (now) => ({ stageTasks: { ...now.stageTasks, [ph]: { gid, steps: kids, at: Date.now() } } }),
    `Added the ${phaseLabel(ph)} stage and its ${kids.length} steps to Asana`,
  );
  return gid;
}

/* tick subtasks as steps finish: only ever sets completed on subtasks this page created */
async function asanaComplete(gid) {
  if (!gid || !mcp) return false;
  try {
    await mcp.callTool("Asana", "asana_update_task", { task_id: String(gid), completed: true });
    return true;
  } catch (e) {
    return false;
  }
}
async function completeStep(q, ph, match) {
  const st = (q.stageTasks || {})[ph];
  if (!st || !st.steps) return;
  const i = st.steps.findIndex(
    (x) => !x.done && x.gid && (typeof match === "function" ? match(x.t) : x.t.startsWith(match)),
  );
  if (i < 0) return;
  if (await asanaComplete(st.steps[i].gid)) await markDone(q, ph, [st.steps[i].gid]);
}
async function completeStage(q, ph) {
  const st = (q.stageTasks || {})[ph];
  if (!st || !st.gid || st.done) return;
  const finished = [];
  for (const x of st.steps || []) if (!x.done && x.gid && (await asanaComplete(x.gid))) finished.push(x.gid);
  await markDone(q, ph, finished, { done: await asanaComplete(st.gid) });
}
const markDone = (q, ph, gids, stage = {}) =>
  qPatch(q, (now) => {
    const st = (now.stageTasks || {})[ph] || {},
      steps = (st.steps || []).map((x) => (gids.includes(x.gid) ? { ...x, done: true } : x));
    return { stageTasks: { ...now.stageTasks, [ph]: { ...st, steps, ...stage } } };
  });

/* add a Google Doc to the project's task as a subtask */
const docKey = (kind, v) => (kind === "brief" ? "brief" : `copy-v${v}`);
const subFor = (q, key) => (q.subtasks || []).find((x) => x.key === key);
async function addDocSubtask(q, kind, btn) {
  if (!(q.asana && q.asana.gid)) return;
  if (!mcp) {
    toast(NEEDS.asana);
    return;
  }
  const v = q.copyVersion || 1,
    key = docKey(kind, v),
    url = kind === "brief" ? q.sheetUrl : ((q.copyDocs || []).find((d) => d.v === v) || {}).url;
  if (!url) return;
  const ph = qPhase(q),
    name =
      kind === "brief"
        ? `Review the brief: ${q.title}`
        : ph === "review"
          ? `Review copy v${v}: ${q.title}`
          : `Copy v${v}: ${q.title}`;
  const ask =
    kind === "brief"
      ? "Read the brief and leave comments in the Doc. Approve it in the Lead Lifecycle Map when it's right."
      : `Read every email and page in the Doc and leave comments. Feedback goes into the next version.`;
  const t = btn ? btn.textContent : "";
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Adding…";
  }
  let parent = String(q.asana.gid);
  try {
    const sg = await ensureStageTasks(q, qPhase(q));
    if (sg) parent = String(sg);
  } catch (_) {}
  try {
    const r = await mcp.callTool("Asana", "asana_create_task", {
      parent,
      name,
      html_notes: `<body><strong>Doc:</strong> <a href="${xesc(url)}">${xesc(kind === "brief" ? "Brief" : "Copy v" + v)}</a>\n${xesc(ask)}</body>`,
    });
    const gid = findGid(r);
    await qPatch(
      q,
      (now) => ({
        subtasks: [
          ...(now.subtasks || []).filter((x) => x.key !== key),
          { key, gid: gid || "", url, at: Date.now() },
        ],
      }),
      `Added ${kind === "brief" ? "brief doc" : "copy doc v" + v} to Asana as a subtask`,
    );
    let upd = false;
    try {
      upd = await asanaUpdate(
        q,
        kind === "brief"
          ? "Approve the brief"
          : ph === "review"
            ? "Review the copy"
            : "Send the copy for review",
      );
    } catch (_) {}
    toast(upd ? "Doc added as a subtask and the task details updated." : "Subtask added in Asana.");
    refreshProject(q.id);
    completeStep(q, ph, kind === "brief" ? "Create the brief doc" : "Create copy doc");
    return true;
  } catch (e) {
    if (btn) {
      btn.disabled = false;
      btn.textContent = t;
    }
    toast(
      e && e.code === "tool_error"
        ? "Asana didn't accept the subtask: " + (e.message || "").slice(0, 100)
        : "Couldn't reach Asana. Try again.",
    );
  }
}

async function updateFromDoc(q, btn) {
  const v = q.copyVersion || 1,
    doc = (q.copyDocs || []).find((d) => d.v === v),
    id = doc && docId(doc.url);
  if (!id) {
    toast("This version doesn't have a Google Doc yet.");
    return;
  }
  if (!mcp || !claudeAi) {
    toast(mcp ? NEEDS.claude : NEEDS.drive);
    return;
  }
  const say = (t) => {
    btn.textContent = t;
  };
  btn.disabled = true;
  const t0 = btn.textContent,
    read = q.copy;
  try {
    say("Reading the Doc and comments…");
    const r = await mcp.callTool("Google Drive", "read_file_content", { fileId: id, includeComments: true });
    const d = r && (r.payload !== undefined ? r.payload : r);
    let text =
      typeof d === "string"
        ? d
        : Array.isArray(d && d.content)
          ? d.content.map((x) => x.text || "").join("\n")
          : JSON.stringify(d);
    if (!text || text.length < 20) {
      throw { code: "empty" };
    }
    say("Claude is applying the comments…");
    const c = await claudeAi.json(docRevisePrompt(q, text), {
      onText: ({ text }) => say(`Applying… ${Math.round(text.length / 100) / 10}k`),
    });
    if (!c || c.no_changes) {
      await qPatch(q, { reviewClear: true }, `No comments on copy v${v}`);
      toast("No comments or edits found in the Doc.");
      refreshProject(q.id);
      completeStep(q, "review", "Update from the Doc");
      return;
    }
    if (!(await confirmNewVersion(q, read))) {
      btn.disabled = false;
      btn.textContent = t0;
      return;
    }
    const comments = "From Google Doc comments: " + (c.change_log || []).join("; ").slice(0, 600);
    await qPatch(
      q,
      (now) => ({ ...newCopyVersion(now, c), ...withFeedback(now, comments) }),
      `Copy v${nextVersion(latestProject(q))} made from the v${v} Doc comments`,
    );
    const nv = q.copyVersion;
    say(`Creating copy doc v${nv}…`);
    await autoDoc(q, "copy", btn);
  } catch (e) {
    btn.disabled = false;
    btn.textContent = t0;
    toast(
      e && e.code === "server_not_connected"
        ? NEEDS.drive
        : e && e.code === "empty"
          ? "Couldn't read anything from the Doc."
          : e && e.code === "tool_error"
            ? "Google Drive couldn't read the Doc: " + (e.message || "").slice(0, 100)
            : "Couldn't finish the update. Try again, or paste the feedback yourself.",
    );
  }
}

/* ---- Asana sync: reads each linked task and follows it ---- */
let syncing = false;
async function syncAsana(manual) {
  if (syncing) return;
  const linked = ACTIVE().filter((q) => q.asana && q.asana.gid);
  if (!mcp || !db) {
    if (manual) $("#qSyncMsg").textContent = NEEDS.asana;
    return;
  }
  if (!linked.length) {
    if (manual) $("#qSyncMsg").textContent = "No cards have been pushed to Asana yet.";
    return;
  }
  syncing = true;
  $("#qSync").disabled = true;
  let moved = 0,
    failed = 0,
    offline = false;
  for (const q of linked) {
    $("#qSyncMsg").textContent = `Checking Asana… ${linked.indexOf(q) + 1} of ${linked.length}`;
    try {
      const r = await mcp.callTool("Asana", "asana_get_task", {
        task_id: q.asana.gid,
        opt_fields:
          "completed,custom_fields.gid,custom_fields.name,custom_fields.display_value,memberships.section.name,memberships.project.gid",
      });
      const d = toolData(r);
      if (!d) {
        failed++;
        continue;
      }
      const now = latestProject(q),
        { moveTo, status, seen } = followAsana(now, d, ASANA),
        patch = { ...seen };
      if (moveTo)
        Object.assign(
          patch,
          stagePatch(now, moveTo, logEntry(now, `Moved to ${phaseLabel(moveTo)} in Asana`)),
        );
      if (status) patch.status = status;
      if (moveTo || status) {
        patch.asanaSync = Date.now();
        moved++;
      }
      if (Object.keys(patch).length) await db.collection("queue").doc(q.id).update(patch);
    } catch (err) {
      failed++;
      if (err && err.code === "server_not_connected") {
        offline = true;
        break;
      }
    }
  }
  syncing = false;
  $("#qSync").disabled = false;
  $("#qSyncMsg").textContent = offline
    ? NEEDS.asana
    : `Synced with Asana ${new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}: ${moved} moved${failed ? `, ${failed} couldn't be read` : ""}.`;
}
$("#qSync").onclick = () => syncAsana(true);
/* every 5 minutes while the page is visible, and when someone comes back to the tab */
let lastAsanaSync = 0;
const autoSync = () => {
  if (document.hidden || !mcp || !QUEUE.some((q) => q.asana && q.asana.gid)) return;
  lastAsanaSync = Date.now();
  syncAsana(false);
};
setInterval(autoSync, 5 * 60 * 1000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && Date.now() - lastAsanaSync > 2 * 60 * 1000) autoSync();
});

async function pushAsana(q, proj, btn) {
  if (!mcp) {
    toast(NEEDS.asana);
    return;
  }
  btn.disabled = true;
  btn.textContent = "Pushing…";
  try {
    const args = {
      project_id: proj,
      name: q.title,
      html_notes: q.sheetUrl ? asanaSummaryHtml(q) : asanaHtml(q),
    };
    if (String(proj) === ASANA.board) {
      args.section_id = ASANA.phaseSection[qPhase(q)];
      args.custom_fields = JSON.stringify({ [ASANA.stageField]: ASANA.stageOption[qPhase(q)] });
    } /* lands in the column for its current stage, Status set to match */
    let r;
    try {
      r = await mcp.callTool("Asana", "asana_create_task", args);
    } catch (e) {
      if (!(e && e.code === "tool_error")) throw e;
      delete args.html_notes;
      args.notes =
        asanaText(q) +
        (q.sheetUrl ? "\n\nBrief doc: " + q.sheetUrl : "") +
        "\n\nCreated from the Lead Lifecycle Map queue.";
      r = await mcp.callTool("Asana", "asana_create_task", args);
    } /* plain-text fallback if Asana rejects the formatting */
    const gid = findGid(r);
    await qPatch(q, { asana: { project: proj, gid: gid || "", pushedAt: Date.now() } });
    toast("Task created in Asana. This board follows it.");
    return true;
  } catch (err) {
    btn.disabled = false;
    btn.textContent = "Push to Asana";
    toast(
      err && err.code === "server_not_connected"
        ? NEEDS.asana
        : err && err.code === "tool_error"
          ? "Asana rejected the task: " + (err.message || "").slice(0, 120)
          : "Couldn't reach Asana. Try again.",
    );
  }
}
