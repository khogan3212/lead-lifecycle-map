"use strict";

/* ---------------- TEAM IDEAS ---------------- */
const STAGE_OPTS = NODES.map((n) => `<option value="${n.id}">${esc(n.label)}</option>`).join("");
$("#ideaStage").innerHTML = STAGE_OPTS;
$("#ideaFilterStage").insertAdjacentHTML("beforeend", STAGE_OPTS);
const STATUSES = ["new", "exploring", "planned", "live", "parked"];
$("#ideaFilterStatus").insertAdjacentHTML(
  "beforeend",
  STATUSES.map((s) => `<option value="${s}">${s}</option>`).join(""),
);

/* put an idea on the team board, with the form filled in. A title somebody typed is only replaced if they agree */
let filledTitle = "";
async function addTeamIdea(stage, title, gap) {
  showTab("ideas");
  const typed = $("#ideaTitle").value,
    next = (title || "").slice(0, 140),
    keepsTyped = replacesTyped(typed, filledTitle, next);
  $("#ideaForm").scrollIntoView({ block: "center" });
  if (keepsTyped && next) {
    const replace = await ask({
      title: "Replace the idea you're typing?",
      lines: [`Yours: ${typed}`, `Suggested: ${next}`],
      yes: "Use the suggestion",
      no: "Keep mine",
    });
    if (!replace) {
      $("#ideaTitle").focus();
      return;
    }
  }
  $("#ideaStage").value = stage;
  $("#ideaGap").value = gap || "";
  if (next || !keepsTyped) $("#ideaTitle").value = filledTitle = next;
  $("#ideaMsg").textContent = next ? "Check it, then add it to the board." : "";
  $("#ideaTitle").focus();
}
const ideaTyped = () =>
  replacesTyped($("#ideaTitle").value, filledTitle, "") || !!$("#ideaNotes").value.trim();
/* open a play from the map as a new email spec */
function startIdea(place, title) {
  const label = String(title || "")
    .split(": ")[0]
    .trim();
  let i = NEW_ITEMS.findIndex((x) => x.label === label && x.box === place);
  if (i < 0) {
    NEW_ITEMS.push({
      label: title || "New idea",
      sub: "from the map",
      box: place,
      step: parentStep(place),
      em: (jb[place] && jb[place].em) || "nurture",
      custom: true,
    });
    i = NEW_ITEMS.length - 1;
  }
  newSel = i;
  showTab("new");
  renderNewList();
  showNewSpec(NEW_ITEMS[i]);
  window.scrollTo({ top: 0 });
}
function setFormEnabled(on, msg) {
  ["ideaTitle", "ideaStage", "ideaKind", "ideaNotes", "ideaSubmit"].forEach(
    (id) => ($("#" + id).disabled = !on),
  );
  if (msg) $("#ideasStatus").textContent = msg;
}
async function renderIdeas() {
  /* names first: everything after the await uses the newest ideas and filters */
  const ids = [...new Set(ideas.map((i) => i.author).filter(Boolean))];
  let ps = {};
  try {
    if (user && ids.length) ps = await user.profiles(ids);
  } catch (e) {}
  const fs = $("#ideaFilterStage").value,
    fst = $("#ideaFilterStatus").value,
    sort = $("#ideaSort").value;
  let list = ideas.filter((i) => (!fs || i.stage === fs) && (!fst || (i.status || "new") === fst));
  list.sort(
    sort === "votes"
      ? (a, b) => (b.votes || []).length - (a.votes || []).length || (b.created || 0) - (a.created || 0)
      : (a, b) => (b.created || 0) - (a.created || 0),
  );
  const box = $("#ideaList");
  if (!list.length) {
    box.innerHTML = markup`
      <div class="empty-state">
        ${
          ideas.length
            ? "No ideas match these filters."
            : 'No team ideas yet. Add one above, or use "Add idea" on any gap or stage.'
        }
      </div>
    `;
    return;
  }
  box.innerHTML = "";
  list.forEach((i) => {
    const n = nodeById[i.stage];
    const voted = me && (i.votes || []).includes(me);
    const mine = me && i.author === me;
    const d = document.createElement("div");
    d.className = "card idea";
    d.innerHTML = markup`
      <div class="row" style="justify-content:space-between">
        <b class="t"></b>
        <button class="vote ${voted ? "on" : ""}" data-vote="${i.id}"
          ${canWrite === false ? "disabled" : ""} aria-pressed="${!!voted}">
          ▲ ${(i.votes || []).length}
        </button>
      </div>
      <p class="muted nt" style="font-size:13px;white-space:pre-wrap"></p>
      <div class="row">
        ${n ? `<button class="btn small" data-go="${n.id}">${esc(n.label)}</button>` : ""}
        <span class="chip c-muted">${esc(i.kind || "idea")}</span>
        <select data-status="${i.id}" aria-label="Idea status"
          style="width:auto;padding:3px 6px;font-size:12px" ${canWrite === false ? "disabled" : ""}>
          ${STATUSES.map((s) => `<option ${s === (i.status || "new") ? "selected" : ""}>${s}</option>`).join(
            "",
          )}
        </select>
        <span class="note au"></span>
        ${mine || isAdmin ? `<button class="btn small" data-del="${i.id}">Delete</button>` : ""}
      </div>
    `;
    d.querySelector(".t").textContent = i.title || "";
    const nt = d.querySelector(".nt");
    if (i.notes) nt.textContent = i.notes;
    else nt.remove();
    const p = ps[i.author];
    const au = d.querySelector(".au");
    if (p && p.avatarUrl) {
      const img = document.createElement("img");
      img.className = "avatar";
      img.alt = "";
      img.src = p.avatarUrl;
      au.append(img, " ");
    }
    au.append((p && p.name) || "Someone", i.created ? ` · ${shortDate(i.created)}` : "");
    box.appendChild(d);
  });
}
["ideaFilterStage", "ideaFilterStatus", "ideaSort"].forEach((id) =>
  $("#" + id).addEventListener("change", renderIdeas),
);

$("#ideaList").addEventListener("click", async (e) => {
  const go = e.target.closest("[data-go]");
  if (go) {
    goNode(go.dataset.go);
    return;
  }
  if (!db) return;
  const v = e.target.closest("[data-vote]");
  if (v) {
    if (!me) return;
    refreshStore();
    const i = ideas.find((x) => x.id === v.dataset.vote);
    if (!i) return;
    const s = new Set(i.votes || []);
    s.has(me) ? s.delete(me) : s.add(me);
    v.disabled = true;
    try {
      await db
        .collection("ideas")
        .doc(i.id)
        .update({ votes: [...s] });
    } catch (err) {
      writeFailed(err);
    }
    v.disabled = false;
    return;
  }
  const del = e.target.closest("[data-del]");
  if (del) {
    if (!confirmed(del, "Confirm delete")) return;
    try {
      await db.collection("ideas").doc(del.dataset.del).delete();
    } catch (err) {
      writeFailed(err);
    }
  }
});
$("#ideaList").addEventListener("change", async (e) => {
  const s = e.target.closest("[data-status]");
  if (!s || !db) return;
  try {
    await db.collection("ideas").doc(s.dataset.status).update({ status: s.value });
  } catch (err) {
    writeFailed(err);
  }
});
function writeFailed(err) {
  if (err && err.code === "invalid_argument") {
    canWrite = false;
    setFormEnabled(
      false,
      "You can read the board, but your access level doesn't allow adding ideas. Ask the owner for Contributor access.",
    );
    renderIdeas();
  } else if (err && err.code === "quota_exceeded") {
    $("#ideaMsg").textContent = "The board is full. Delete old ideas to add new ones.";
  } else {
    $("#ideaMsg").textContent = "Couldn't save. Try again in a moment.";
  }
}
$("#ideaForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!db) return;
  const title = $("#ideaTitle").value.trim();
  if (!title) return;
  const doc = {
    title,
    notes: $("#ideaNotes").value.trim(),
    stage: $("#ideaStage").value,
    kind: $("#ideaKind").value,
    status: "new",
    author: me || null,
    created: Date.now(),
    votes: me ? [me] : [],
  };
  if ($("#ideaGap").value) doc.gap = $("#ideaGap").value;
  $("#ideaSubmit").disabled = true;
  $("#ideaMsg").textContent = "Saving…";
  try {
    await db.collection("ideas").add(doc);
    $("#ideaTitle").value = "";
    $("#ideaNotes").value = "";
    $("#ideaGap").value = "";
    $("#ideaMsg").textContent = "Added to the board.";
  } catch (err) {
    writeFailed(err);
  }
  $("#ideaSubmit").disabled = false;
});
