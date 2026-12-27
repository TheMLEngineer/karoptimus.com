// The place to get the app: one choice for each system, this one first, and buttons that copy. Without this script all
// systems stand below each other.
import { machine_of_this_page } from "./check.js";
import { copies, el, put } from "./show.js";

const tabs = document.getElementById("tabs"), panels = [...document.querySelectorAll(".panel[data-system]")];
const lines = root => root.querySelectorAll(".command").forEach(block => {
  const button = el("button", { type: "button" }, "Copy"), line = block.querySelector("pre");
  block.querySelector("button")?.remove();
  copies(button, line.textContent.trim(), line);
  put(block, button);
});

function choose(place, focus = false) {
  panels.forEach((panel, at) => { panel.hidden = at !== place; });
  [...tabs.children].forEach((tab, at) => {
    tab.setAttribute("aria-selected", String(at === place));
    tab.tabIndex = at === place ? 0 : -1;
  });
  if (focus) tabs.children[place].focus();
}

/** The download for this system once more, for the end of the check. A phone gets the way to the other systems. */
export function offer() {
  const { os } = machine_of_this_page(), here = panels.find(panel => panel.dataset.system === os)?.querySelector(".offer");
  const made = here ? here.cloneNode(true) : el("div", { class: "offer" },
    el("a", { class: "pill large", href: "#get" }, "Get KarOptimus for your computer"));
  lines(made);
  return made;
}

panels.forEach((panel, place) => {
  const { system, state } = panel.dataset;
  const tab = el("button", { type: "button", role: "tab", id: `tab-${panel.id}`, "aria-controls": panel.id }, system,
    state && el("small", {}, state));
  tab.addEventListener("click", () => choose(place));
  put(tabs, tab);
  panel.setAttribute("role", "tabpanel");
  panel.setAttribute("aria-labelledby", tab.id);
});
tabs.addEventListener("keydown", event => {
  const now = [...tabs.children].indexOf(document.activeElement), last = panels.length - 1;
  const next = { ArrowRight: now === last ? 0 : now + 1, ArrowLeft: now === 0 ? last : now - 1, Home: 0, End: last }[event.key];
  if (next === undefined || now < 0) return;
  event.preventDefault();
  choose(next, true);
});
const { os } = machine_of_this_page();
choose(Math.max(0, panels.findIndex(panel => panel.dataset.system === os)));
tabs.hidden = false;
lines(document);

// For somebody who stands in front of a seller's laptop: the address of this page, ready to be sent there.
const link = document.getElementById("copy-link");
copies(link, document.querySelector('link[rel="canonical"]').href);
link.hidden = false;
