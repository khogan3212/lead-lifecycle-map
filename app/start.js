"use strict";

/* ---------------- START-UP ---------------- */
document.title = APP.company + " · " + APP.title;
setFormEnabled(false, "Connecting…");
drawJourney();
setJScale(0.66);
drawJHead();
stageButtons();
buildNewItems();
renderNewList();
renderQueue();
renderOpt();
renderIdeas();
{
  const v = store.get("view");
  setView(["j", "x", "d"].includes(v) ? v : "j");
  showTab((location.hash || "").slice(1) || store.get("tab") || "map");
}
addEventListener("hashchange", () => showTab(location.hash.slice(1)));
if (document.fonts) document.fonts.ready.then(redraw);
/* reloading or closing the page asks first while something typed isn't saved */
addEventListener("beforeunload", (e) => {
  const intakeOpen = !$("#intakeModal").hidden && intakeChanged();
  if (popup.isDirty() || intakeOpen || intakeDrafts.size || feedbackDrafts.size || ideaTyped())
    e.preventDefault();
});
let synced = false;
(async () => {
  const backend = await connectBackend(SAMPLE_STORE, SAMPLE_PEOPLE, APP.store + ":data");
  ({ db, user, mcp } = backend);
  claudeAi = backend.sample;
  if (user) {
    try {
      me = await user.id();
      isAdmin = await user.canEdit();
      canWrite = await user.can("data.write");
    } catch (e) {}
  }
  if (!db) {
    setFormEnabled(false, "Sign in to see and add team ideas.");
    return;
  }
  const rows = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() })),
    lost = () => toast("Lost the connection. Reload the page.");
  if (canWrite === false)
    setFormEnabled(false, "You can read the board, but your access level doesn't allow adding ideas.");
  else
    setFormEnabled(
      true,
      backend.local
        ? "Saved in this browser only. Vote with ▲ and set a status as an idea moves along."
        : "Shared with everyone who opens this page. Vote with ▲ and set a status as an idea moves along.",
    );
  if (backend.local) {
    refreshStore = backend.refresh;
    $("#resetData").hidden = false;
    $("#resetData").onclick = (e) => {
      if (!confirmed(e.currentTarget, "Click again to reset")) return;
      closeReco();
      intakeDrafts.clear();
      feedbackDrafts.clear();
      backend.reset();
      toast("Sample data restored");
    };
    backend.onSave((saved) => ($("#notSaved").hidden = saved));
    $("#qSyncMsg").textContent =
      "Drag cards between stages, or open one to work through its steps. Asana sync is off outside a Claude artifact.";
  }
  db.doc("snapshots/perf").onSnapshot((d) => {
    PERF = d.exists ? d.data() : null;
    renderOpt();
    redraw();
  }, lost);
  db.doc("snapshots/audience").onSnapshot((d) => {
    AUD = d.exists ? d.data() : null;
    applyAudience();
  }, lost);
  db.collection("ideas")
    .orderBy("created", "desc")
    .limit(500)
    .onSnapshot((s) => {
      ideas = rows(s);
      updateIdeaBadges();
      renderIdeas();
      renderDrawer();
      renderExplorer();
    }, lost);
  db.collection("plays")
    .limit(1000)
    .onSnapshot((s) => {
      PLAYMODS = rows(s);
      playsChanged();
    }, lost);
  db.collection("queue")
    .orderBy("created", "desc")
    .limit(500)
    .onSnapshot((s) => {
      QUEUE = rows(s);
      redraw();
      buildNewItems();
      renderQueue();
      renderNewList();
      renderOpt();
      syncOptBrief();
      popup.refresh();
      if (!synced && mcp) {
        synced = true;
        setTimeout(() => syncAsana(false), 800);
      }
      if (!drawer.hidden && lastJ && PERF && PERF.programs.some((p) => p.box === lastJ)) openJ(lastJ);
    }, lost);
})();
