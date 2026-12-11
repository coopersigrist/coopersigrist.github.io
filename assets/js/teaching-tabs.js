(() => {
  const tabs = Array.from(document.querySelectorAll("[data-teaching-tab]"));
  const panels = Array.from(document.querySelectorAll("[data-teaching-panel]"));
  if (!tabs.length || !panels.length) return;

  const ids = tabs.map((tab) => tab.getAttribute("data-teaching-tab"));

  const show = (id, updateHash) => {
    if (!ids.includes(id)) id = "umass";
    tabs.forEach((tab) => {
      const on = tab.getAttribute("data-teaching-tab") === id;
      tab.classList.toggle("is-active", on);
      tab.setAttribute("aria-pressed", on ? "true" : "false");
    });
    panels.forEach((panel) => {
      panel.hidden = panel.getAttribute("data-teaching-panel") !== id;
    });
    if (updateHash) {
      const url = new URL(window.location.href);
      url.hash = id;
      history.replaceState(null, "", url);
    }
  };

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => show(tab.getAttribute("data-teaching-tab"), true));
  });

  window.addEventListener("hashchange", () => show((location.hash || "#umass").slice(1), false));
  show((location.hash || "#umass").slice(1), false);
})();
