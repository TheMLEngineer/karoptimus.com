// The chip with one field for each test. Point at a field, slide a finger over it, or walk with the arrow keys, and the
// line below names its test in plain words and says what it finds out.
import { el, fill } from "./show.js";

const die = document.getElementById("die"), told = document.getElementById("cell-told"), drawing = die.querySelector("svg");
const cells = [...drawing.querySelectorAll(".cell")].map(field => {
  const [x, y, width, height] = ["x", "y", "width", "height"].map(name => Number(field.getAttribute(name)));
  const [name, words] = ["title", "desc"].map(tag => field.querySelector(tag).textContent);
  const { part, test } = field.dataset;
  return { field, x, y, width, height, name, words, part, test, here: Boolean(field.id) };
});
const { width, height } = drawing.viewBox.baseVal;
let at = 0;

function choose(place, focus = false) {
  const { field, name, part, test, words, here } = cells[place];
  if (told.dataset.now !== name) {
    told.dataset.now = name;
    cells[at].field.removeAttribute("data-on");
    cells[at].field.setAttribute("aria-selected", "false");
    cells[at].field.setAttribute("tabindex", "-1");
    at = place;
    field.setAttribute("data-on", "");
    field.setAttribute("aria-selected", "true");
    field.setAttribute("tabindex", "0");
    fill(told, el("strong", {}, name), el("span", { class: "part" }, el("code", { class: "test-id" }, test), part),
      el("span", { class: "words" }, words, here ? el("span", { class: "here" }, "This one runs in your browser too.") : null));
  }
  if (focus) field.focus({ preventScroll: true });
}

/** The nearest field, so that a finger between two of them finds one as well. */
function nearest({ clientX, clientY }) {
  const box = drawing.getBoundingClientRect();
  const x = (clientX - box.left) / box.width * width, y = (clientY - box.top) / box.height * height;
  const far = cell => Math.hypot(Math.max(cell.x - x, 0, x - cell.x - cell.width), Math.max(cell.y - y, 0, y - cell.y - cell.height));
  return cells.reduce((best, cell, place) => far(cell) < far(cells[best]) ? place : best, 0);
}

/** The next field above or below: the closest one of the next row. */
function row(way) {
  const now = cells[at], others = cells.map((cell, place) => ({ place, down: way * (cell.y - now.y),
    aside: Math.abs(cell.x + cell.width / 2 - now.x - now.width / 2) })).filter(({ down }) => down > 1);
  const next = Math.min(...others.map(({ down }) => down));
  return others.filter(({ down }) => down < next + 1).sort((a, b) => a.aside - b.aside)[0]?.place;
}

drawing.setAttribute("role", "listbox");
cells.forEach(({ field, name, part, test, words }, place) => {
  field.setAttribute("role", "option");
  field.setAttribute("aria-selected", "false");
  field.setAttribute("aria-label", `${name}. ${words} ${part}, ${test}.`);
  field.setAttribute("tabindex", place ? "-1" : "0");
  field.replaceChildren();                                    // or the browser's own hint would cover the drawing
  field.addEventListener("focus", () => choose(place));
});
for (const kind of ["pointermove", "pointerdown"]) drawing.addEventListener(kind, event => choose(nearest(event)));
drawing.addEventListener("keydown", event => {
  const next = { ArrowRight: at + 1, ArrowLeft: at - 1, ArrowDown: row(1), ArrowUp: row(-1), Home: 0, End: cells.length - 1 }[event.key];
  if (next === undefined || !cells[next]) return;
  event.preventDefault();
  choose(next, true);
});

// One field breaks and is caught. That plays once, when somebody sees it.
new IntersectionObserver((seen, watcher) => {
  if (!seen.some(one => one.isIntersecting)) return;
  die.classList.add("seen");
  watcher.disconnect();
}, { threshold: 0.35 }).observe(drawing);
