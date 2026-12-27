// The place to get the app: one tab for each system, this one first, and buttons that copy. Without this script all
// systems stand below each other.
import { machine_of_this_page } from "./check.js";
import { command, el } from "./show.js";

const tabs = document.getElementById("tabs"), panels = [...document.querySelectorAll(".panel[data-system]")];

function choose(place, focus = false) {
  panels.forEach((panel, at) => { panel.hidden = at !== place; });
  [...tabs.children].forEach((tab, at) => {
    tab.setAttribute("aria-selected", String(at === place));
    tab.tabIndex = at === place ? 0 : -1;
  });
  if (focus) tabs.children[place].focus();
}

panels.forEach((panel, place) => {
  const tab = el("button", { type: "button", role: "tab", id: `tab-${panel.id}`, "aria-controls": panel.id }, panel.dataset.system);
  tab.addEventListener("click", () => choose(place));
  tabs.append(tab);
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

for (const block of document.querySelectorAll(".command")) block.replaceWith(command(block.textContent.trim()));
