// The reveal can run before the deferred localization scripts have initialized.
function journalMotionOff() {
  const requested = new URLSearchParams(location.search).get("motion");
  if (requested === "on" || requested === "off") return requested === "off";
  try { return localStorage.getItem("little-corner.motion") === "off"; }
  catch { return false; }
}

function setJournalTransition(event, activation) {
  const transition = event.viewTransition;
  if (!transition) return;
  if (journalMotionOff() || matchMedia("(prefers-reduced-motion: reduce)").matches ||
      activation?.navigationType === "traverse") {
    transition.ready.catch(() => {});
    transition.skipTransition();
    return;
  }
  const destination = new URL(activation?.entry?.url || location.href);
  const fromScene = ["valley", "about", "room", "base"].includes(destination.searchParams.get("from"));
  const toScene = destination.pathname.endsWith("/index.html") && ["#valley", "#room", "#base"].includes(destination.hash);
  if (!fromScene && !toScene) return;
  transition.types?.add("scene");
  const origin = new URL(activation?.from?.url || location.href);
  const trigger = (fromScene ? destination : origin).searchParams.get("trigger") || "";
  if (trigger.startsWith("frame-") || trigger.startsWith("wall-")) transition.types?.add("frame");
  else if (trigger === "base-postcard") transition.types?.add("postcard");
  else if (trigger.startsWith("base-")) transition.types?.add("notebook");
  if (toScene) transition.types?.add("return");
}

window.addEventListener("pageswap", event => setJournalTransition(event, event.activation));
window.addEventListener("pagereveal", event => setJournalTransition(event, window.navigation?.activation));
