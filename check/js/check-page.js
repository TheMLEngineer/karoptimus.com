// The 30-second check on the page: the button, the calm while it runs, and the verdict in plain words. Everything an
// engineer wants to see goes into the drawer below.
import { Check, Stopped } from "./check.js";
import { ai_words, choice_of_memory, el, models_table, next_step, plain_name, save, speed_words, test_row, tile, verdict_box,
  verdict_words } from "./show.js";

const at = id => document.getElementById(id);
const ORDER = ["GPU-01", "VRAM-04", "CPU-02", "RAM-01", "AI-01", "COOL-01"];
const SHARE = { "GPU-01": 7, "VRAM-04": 7, "CPU-02": 3, "RAM-01": 4, "AI-01": 6, "COOL-01": 70 };
const SHORT = { "GPU-01": "Graphics math", "VRAM-04": "Graphics memory", "CPU-02": "Processor math", "RAM-01": "Memory",
  "AI-01": "Speed forecast", "COOL-01": "Heat" };
const FAULTS = {
  BITFLIP: ["One flipped bit", "in a product of two matrices"],
  STALL: ["A held-up step", "60 ms of standstill among eight equal pieces of work"],
  CORRUPT: ["One changed byte", "in 64 KB, found by its SHA-256"],
  READING: ["A false speed", "four times too high, in the page's own stream"],
};
// ?plain leaves WebAssembly out, ?nogpu the graphics card, ?short makes the heat test short. For tests of this page.
const asked = new URLSearchParams(location.search);
let check = null, earlier = null, curve = null, waiting = {}, ticking = 0;

const mark = (test_id, kind) => el("li", { id: `mark-${test_id}` }, el("span", { class: `status ${kind}` }, SHORT[test_id]));

function show(part) {
  for (const id of ["intro", "live", "report"]) at(id).hidden = id !== part;
}

function begin() {
  at("progress").value = 0;
  at("faults").replaceChildren();
  at("rows").replaceChildren();
  at("six").replaceChildren(...ORDER.map(test_id => mark(test_id, "waiting")));
  at("step").textContent = "Step 1 of 2: Proving that the detector catches real faults";
  at("now").textContent = "This page plants faults in its own work and has to find them.";
  at("curve").hidden = true;
  at("notice").hidden = true;
  show("live");
  const began = performance.now(), tick = () => { at("clock").textContent = `${Math.floor((performance.now() - began) / 1000)} s`; };
  tick();
  ticking = setInterval(tick, 250);
  at("stop").focus({ preventScroll: true });
}

function draw_curve({ speed, at: ms }) {
  curve.points.push([ms, speed]);
  const most = Math.max(...curve.points.map(([, value]) => value)) * 1.12;
  const x = value => 8 + 704 * value / (2 * curve.ms), y = value => 146 - 130 * value / most;
  curve.line.setAttribute("points", curve.points.map(([when, value]) => `${x(when).toFixed(1)},${y(value).toFixed(1)}`).join(" "));
  at("curve-now").textContent = `${Math.round(speed).toLocaleString("en-US")} ${curve.unit} now.`;
}

const on = {
  path: path => { at("machine").textContent = `Processor work ran as ${path}.`; },
  card: name => { at("machine").textContent += name ? ` Graphics card through WebGPU: ${name}.` : " No graphics card through WebGPU."; },
  fault: ({ class: name, ms }) => {
    const [title, where] = FAULTS[name];
    waiting[name] = el("span", { class: "status running" }, "planted");
    at("faults").append(el("li", {}, waiting[name], el("span", {}, title, el("small", {}, `${where}, ${ms.toFixed(0)} ms`))));
    at("progress").value += 0.75;
  },
  proof: proof => {
    for (const { class: name, caught } of proof) waiting[name].replaceWith(el("span", { class: `status ${caught ? "OK" : "FAIL"}` },
      caught ? "caught" : "missed"));
    const real = proof.filter(fault => fault.class !== "READING"), caught = real.filter(fault => fault.caught).length;
    at("proof-line").textContent = `${caught}/${real.length} browser detector checks ${caught === real.length ? "VERIFIED" : "NOT VERIFIED"}. `
      + "The fourth fault of the app is a false temperature. A browser has no sensor, so a false speed stands in for it.";
  },
  begin: test_id => {
    at("step").textContent = "Step 2 of 2: Checking math, memory and heat";
    at("now").textContent = `${plain_name(test_id)} (${test_id})`;
    at(`mark-${test_id}`).replaceWith(mark(test_id, "running"));
  },
  end: test => {
    at(`mark-${test.id}`).replaceWith(mark(test.id, test.status));
    at("rows").append(test_row(test));
    at("progress").value = 3 + ORDER.slice(0, ORDER.indexOf(test.id) + 1).reduce((sum, name) => sum + SHARE[name], 0);
  },
  heat: ({ ms, device, unit }) => {
    curve = { ms, unit, points: [], line: at("line") };
    curve.line.setAttribute("points", "");
    at("curve").hidden = false;
    at("curve-title").textContent = `Full work on the ${device}, the first ${ms / 1000} s against the next ${ms / 1000}.`;
  },
  sample: sample => {
    draw_curve(sample);
    at("progress").value = 30 + SHARE["COOL-01"] * Math.min(1, sample.at / (2 * curve.ms));
  },
};

function finish(report) {
  const text = () => JSON.stringify(report, null, 2) + "\n", first = text(), stream = check.stream();
  const button = (name, id, words, action) => {
    const made = el("button", { class: `pill${id === "save" ? "" : " quiet"}`, type: "button", id }, words);
    made.addEventListener("click", action);
    return made;
  };
  const { title, line, scope } = verdict_words(report);
  at("verdict").replaceChildren(el("h3", {}, title), line && el("p", {}, line), el("p", { class: "fine" }, scope));
  const faults = report.detector_proof.faults.filter(fault => !fault.simulated);
  const ai = tile(...ai_words(report)), fill = told => {
    report.match = told;
    ai.querySelector("strong").textContent = ai_words(report)[0];
    ai.querySelector("p").textContent = ai_words(report)[1];
    at("models").replaceChildren(models_table(report));
    at("raw").textContent = text();
  };
  if (report.match) ai.append(choice_of_memory(report, fill));
  at("tiles").replaceChildren(tile(`${faults.filter(fault => fault.caught).length} / ${faults.length}`,
    "planted faults caught before anything was tested"), tile(...speed_words(report)), ai);
  at("next").replaceChildren(...next_step(report.machine.os));
  at("official").replaceChildren(verdict_box(report));
  at("models").replaceChildren(models_table(report));
  at("files").replaceChildren(button("web_report.json", "save", "Download web_report.json", () => save("web_report.json", text())),
    button("telemetry.jsonl", "save-lines", "Download telemetry.jsonl", () => save("telemetry.jsonl", stream, "application/jsonl")));
  at("raw").textContent = first;
  show("report");
  at("report").focus({ preventScroll: true });
  at("module").scrollIntoView({ block: "start" });
  globalThis.karoptimus = { report, telemetry: stream, lines: check.lines, text: first };     // for tests and the curious
}

async function start() {
  begin();
  try {
    check = new Check({ show: (what, value) => on[what]?.(value), earlier, plain: asked.has("plain"),
      graphics: !asked.has("nogpu"), ...(asked.has("short") ? { heat_ms: 1000 } : {}) });
    const report = await check.run();
    if (check.speeds.card) earlier = { card: check.speeds.card };
    finish(report);
  } catch (error) {
    at("notice").textContent = error instanceof Stopped || check?.stopped ? "Stopped by you. Nothing was judged."
      : `The check broke off, and nothing was judged: ${error.message}.`;
    at("notice").hidden = false;
    show("intro");
    at("start").focus({ preventScroll: true });
    globalThis.karoptimus = { error: String(error.message) };
  } finally {
    clearInterval(ticking);
  }
}

at("start").addEventListener("click", start);
at("again").addEventListener("click", start);
at("stop").addEventListener("click", () => check?.stop());
at("start").disabled = false;
