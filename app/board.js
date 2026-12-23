"use strict";

/* The project board: columns, cards and moves between stages. */

/* ---- project board ---- */
const KCOL = { new: "var(--em-nur)", optimize: "var(--entry)", idea: "var(--play)" };
async function renderQueue() {
  /* names first: everything after the await uses the newest queue */
  let ps = {};
  try {
    const ids = [
      ...new Set(
        ACTIVE()
          .map((q) => q.author)
          .filter(Boolean),
      ),
    ];
    if (user && ids.length) ps = await user.profiles(ids);
  } catch (e) {}
  const QL = ACTIVE();
  $("#qCount").textContent = QL.length ? `(${QL.length})` : "";
  const PCOL = {
    brief: "var(--muted)",
    copy: "var(--play)",
    review: "var(--entry)",
    build: "var(--seg)",
    live: "var(--stage)",
  };
  $("#qList").innerHTML = PHASES.map(([k, l]) => {
    const c = PCOL[k];
    const cards = QL.filter((q) => qPhase(q) === k);
    return markup`
      <div class="kcol" data-col="${k}">
        <div class="kh">
          <span class="dot" style="background:${c}"></span>${esc(l)}<span class="n">${cards.length}</span>
        </div>
        ${
          cards
            .map((q) => {
              const au = ps[q.author];
              const linked = !!(q.asana && q.asana.gid);
              return markup`
                <div class="kcard" data-qopen="${q.id}" draggable="${!onBoard(q)}"
                  style="border-left-color:${KCOL[q.kind] || "var(--play)"}" tabindex="0" role="button"
                  aria-label="Open ${esc(q.title || "project")}">
                  <div class="km">
                    <span>${esc(KIND[q.kind] || "Idea")}</span><span>· ${esc(boxLabel(q.step))}</span>
                  </div>
                  <div class="kt">${esc(q.title || "Untitled")}</div>
                  <div class="km">
                    ${
                      linked
                        ? `<span class="asb" title="Follows its Asana task">Asana ⇄</span>`
                        : q.asana
                          ? `<span class="asb">Asana</span>`
                          : ""
                    }
                    ${
                      k === "live" && addsToMap(q)
                        ? `<span class="chip" style="color:var(--stage)">live on map</span>`
                        : ""
                    }
                    <span style="margin-left:auto">
                      ${esc((au && au.name) || "")}${q.created ? " · " + shortDate(q.created) : ""}
                    </span>
                  </div>
                </div>
              `;
            })
            .join("") ||
          markup`
            <div class="kempty">
              ${
                k === "brief" && !QL.length
                  ? "Click + New idea, or add a play or brief from the map or the Plays tab."
                  : "Drop cards here"
              }
            </div>
          `
        }
      </div>
    `;
  }).join("");
}

/* drag and drop */
let dragId = null;
$("#qList").addEventListener("dragstart", (e) => {
  const c = e.target.closest(".kcard");
  if (!c || c.getAttribute("draggable") !== "true") return;
  dragId = c.dataset.qopen;
  c.classList.add("dragging");
  e.dataTransfer.effectAllowed = "move";
  try {
    e.dataTransfer.setData("text/plain", dragId);
  } catch (_) {}
});
$("#qList").addEventListener("dragend", (e) => {
  e.target.closest?.(".kcard")?.classList.remove("dragging");
  document.querySelectorAll(".kcol.over").forEach((x) => x.classList.remove("over"));
  dragId = null;
});
$("#qList").addEventListener("dragover", (e) => {
  const col = e.target.closest(".kcol");
  if (!col || !dragId) return;
  e.preventDefault();
  document.querySelectorAll(".kcol.over").forEach((x) => x !== col && x.classList.remove("over"));
  col.classList.add("over");
});
$("#qList").addEventListener("drop", (e) => {
  const col = e.target.closest(".kcol");
  if (!col || !dragId) return;
  e.preventDefault();
  col.classList.remove("over");
  const q = QUEUE.find((x) => x.id === dragId);
  const ph = col.dataset.col;
  if (!q || qPhase(q) === ph) return;
  moveCard(q, ph);
});

/* A move that skips work asks first. Returns what is skipped (an empty list if nothing), or null for "no" */
async function confirmMove(q, to) {
  const skipped = skippedSteps(q, to);
  if (!skipped.length) return skipped;
  const sure = await ask({
    title: `Move to ${phaseLabel(to)} anyway?`,
    lines: skipped,
    yes: `Move to ${phaseLabel(to)}`,
    no: `Keep in ${phaseLabel(qPhase(q))}`,
  });
  return sure ? skipped : null;
}
const withSkipped = (what, skipped) => what + (skipped.length ? " with steps skipped" : "");
/* Move a card to another stage; true if it moved. Tasks on the linked board are moved in Asana instead */
async function moveCard(q, to) {
  if (to === qPhase(q)) return false;
  if (onBoard(q)) {
    toast("Move this one on the Asana board. The queue follows it on the next sync.");
    return false;
  }
  const skipped = await confirmMove(q, to);
  if (!skipped) return false;
  const sharesProgress = q.asana && q.asana.gid && ASANA.progressProjects.includes(String(q.asana.project));
  if (sharesProgress && !(await moveInAsana(q, PHASE_STATUS[to]))) return false;
  const what = withSkipped(`Moved to ${phaseLabel(to)}`, skipped);
  await advance(q, to, what, NEXT[to], { stepDone: !skipped.length });
  return true;
}

/* set the progress field in Asana; true if it worked */
async function moveInAsana(q, st) {
  if (!mcp) {
    toast(NEEDS.asana);
    return false;
  }
  try {
    await mcp.callTool("Asana", "asana_update_task", {
      task_id: String(q.asana.gid),
      custom_fields: JSON.stringify({ [ASANA.progressField]: ASANA.progressOption[st] }),
    });
    return true;
  } catch (err) {
    toast(
      err && err.code === "server_not_connected"
        ? NEEDS.asana
        : err && err.code === "tool_error"
          ? "Asana didn't accept it. Check that the project has the progress field."
          : "Couldn't reach Asana. The card didn't move.",
    );
    return false;
  }
}

/* open a card */
$("#qList").addEventListener("click", (e) => {
  const c = e.target.closest("[data-qopen]");
  if (c) openProject(c.dataset.qopen);
});
$("#qList").addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    const c = e.target.closest("[data-qopen]");
    if (c) {
      e.preventDefault();
      openProject(c.dataset.qopen);
    }
  }
});
