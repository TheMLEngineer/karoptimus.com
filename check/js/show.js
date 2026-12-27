// Draws a report. Every word goes in as text and never as HTML, because a report may come from a stranger's file.
import { match, speed } from "./estimate.js";
import { CATALOG, COMMANDS, HELP, REASONS } from "./generated.js";

/** el("p", {class: "soft"}, "text", child, ...) */
export function el(name, attributes = {}, ...children) {
  const made = document.createElement(name);
  for (const [key, value] of Object.entries(attributes)) made.setAttribute(key, value);
  made.append(...children.filter(child => child !== null && child !== undefined));
  return made;
}

const WORDS = { OK: "OK", NOTE: "Note", FAIL: "Fail", NOT_CHECKED: "Not checked" };
export const status = value => el("span", { class: `status ${value in WORDS ? value : "NOT_CHECKED"}` }, WORDS[value] ?? "Not checked");

const NAMES = {
  "GPU-01": "The card multiplies", "VRAM-04": "The card's memory copies", "CPU-02": "The processor multiplies",
  "RAM-01": "Main memory keeps its bits", "AI-01": "The speed forecast holds", "COOL-01": "Still fast when hot",
};
export const plain_name = test_id => NAMES[test_id] ?? CATALOG.tests.find(test => test.id === test_id)?.name ?? "";

const number = value => typeof value !== "number" ? String(value) : Math.abs(value) >= 100
  ? Math.round(value).toLocaleString("en-US") : String(Number(value.toPrecision(3)));

/** The one or two numbers that matter, in words. */
export function headline(test) {
  const has = Object.fromEntries((test.metrics ?? []).map(metric => [metric.name, metric.value]));
  switch (test.id) {
    case "GPU-01": return "wrong_products" in has ? `${number(has.wrong_products)} wrong of ${number(has.products_checked)}` : "";
    case "VRAM-04": return "measured_gb_s" in has ? `${number(has.measured_gb_s)} GB/s` : "";
    case "CPU-02": return "mismatches" in has ? `${number(has.mismatches)} wrong numbers` : "";
    case "RAM-01": return "mismatched_bits" in has ? `${number(has.mismatched_bits)} wrong bits` : "";
    case "AI-01": return "forecast_ratio" in has ? `${number(100 * has.forecast_ratio)}% of the forecast` : "";
    case "COOL-01": return "hot_speed_ratio" in has ? `${number(100 * has.hot_speed_ratio)}% of the first seconds` : "";
    default: return (test.metrics ?? []).slice(0, 2).map(metric => `${metric.name} ${number(metric.value)}`).join(", ");
  }
}

export function test_row(test) {
  const why = test.status === "NOT_CHECKED" && test.reason_code
    ? `${test.reason_code}: ${REASONS[test.reason_code] ?? "unknown reason"}. ` : "";
  const help = ["NOTE", "FAIL"].includes(test.status) && HELP[test.code] ? `${HELP[test.code].means} ` : "";
  return el("tr", {},
    el("td", {}, plain_name(test.id), el("small", {}, test.id)),
    el("td", {}, status(test.status)),
    el("td", {}, headline(test), el("small", {}, why + help + (test.coverage ?? "").replace(/^[a-z]/, letter => letter.toUpperCase()))));
}

/** The sentence of the app itself, with its next steps. */
export function verdict_box(report) {
  const next = report.verdict.next_steps ?? [];
  const faults = report.detector_proof.faults, real = faults.filter(fault => !fault.simulated);
  return el("div", { class: "official" },
    el("p", { class: "verdict" }, status(report.verdict.status), " ", report.verdict.line),
    el("p", { class: "fine" }, report.detector_proof.verified
      ? `Detector: ${real.filter(fault => fault.caught).length} of ${real.length} real planted faults caught, and the simulated one too.`
      : "The detector missed a planted fault. Nothing here may be trusted."),
    next.length ? el("ul", {}, ...next.map(step => el("li", {}, step))) : null);
}

export function tests_table(report) {
  return el("div", { class: "scroll" }, el("table", { class: "tests stack" },
    el("thead", {}, el("tr", {}, ...["Test", "Verdict", "Result"].map(head => el("th", { scope: "col" }, head)))),
    el("tbody", {}, ...report.tests.map(test_row))));
}

// ---- The verdict in everyday words ----

const PARTS = { "GPU-01": "graphics card", "CPU-02": "processor", "RAM-01": "memory" };
const and = words => words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
const value_of = (report, test_id, name) =>
  report.tests.find(test => test.id === test_id)?.metrics?.find(metric => metric.name === name)?.value;

/** One headline, one sentence about speed, and how much was looked at. An OK never says more than that. */
export function verdict_words(report) {
  const of = Object.fromEntries(report.tests.map(test => [test.id, test.status]));
  const right = Object.keys(PARTS).filter(test_id => of[test_id] === "OK").map(test_id => PARTS[test_id]);
  const wrong = Object.keys(PARTS).filter(test_id => of[test_id] === "FAIL").map(test_id => PARTS[test_id]);
  const seconds = report.tests.reduce((sum, test) => sum + (test.seconds ?? 0), 0);
  const parts = [value_of(report, "GPU-01", "products_checked"), report.tests.find(test => test.id === "CPU-02")?.coverage?.match(/^\d+/)?.[0],
    value_of(report, "RAM-01", "gb_tested")];
  const looked = and([parts[0] && `${parts[0]} large products on the graphics card`, parts[1] && `${parts[1]}${parts[0] ? "" : " large products"} on the processor`,
    parts[2] && `${number(1000 * parts[2])} MB of memory`].filter(Boolean));
  const scope = `Looked at in ${Math.round(seconds)} seconds: ${looked || "very little"}. A browser sees no more than that, so this isn't the whole machine.`;
  if (!report.detector_proof.verified) {
    return { title: "The detector missed a planted fault.", line: "So nothing it says about this device counts. Close other programs and run it again.", scope };
  }
  if (wrong.length) {
    return { title: `Your ${and(wrong)} gave wrong results.`, line: "Run the check again. If it comes back, don't trust this device with an AI or with anything important, and have it repaired.", scope };
  }
  if (!right.length) return { title: "This browser didn't let us check enough.", line: "Try another browser, or use the app.", scope };
  const slow = [["COOL-01", "it got slower during 20 seconds of full work"], ["VRAM-04", "its graphics memory was slower than in the run before"],
    ["AI-01", "it didn't reach its forecast speed, so another program may be using it"]]
    .filter(([test_id]) => ["NOTE", "FAIL"].includes(of[test_id])).map(([, words]) => words);
  return { title: `Your ${and(right)} calculated accurately.`, scope,
    line: slow.length ? `But ${and(slow)}.` : of["COOL-01"] === "OK" ? "And it kept its speed during 20 seconds of full work." : null };
}

export function tile(big, words) {
  return el("div", {}, el("strong", {}, big), el("p", {}, words));
}

export function speed_words(report) {
  const card = value_of(report, "VRAM-04", "measured_gb_s"), memory = value_of(report, "RAM-01", "mb_s");
  if (card) return [`${number(card)} GB/s`, "measured inside your graphics memory. This speed decides how fast an AI writes"];
  if (memory) return [`${number(memory / 1000)} GB/s`, "copied by one core of your processor. Without a graphics card, the app measures the rest"];
  return ["–", "No memory speed could be measured"];
}

/** The largest model that fits. Its size stands in its name, such as qwen3-8b. */
export function ai_words(report) {
  if (report.verdict.ai_setup !== "allowed") return ["Not yet", "First clear up what this check found. A machine that calculates wrong gets no AI"];
  const best = report.match?.candidates.find(one => one.fits);
  if (!best) return ["App first", "The browser doesn't tell enough about your memory. Choose it here, or let the app measure it"];
  const name = best.model.replace(/-(instruct|q\d).*$/, ""), size = best.model.match(/(\d+(?:\.\d+)?b)(?![a-z])/i)?.[1].toUpperCase();
  return [size ?? "Yes", `the largest private AI that should fit: ${name}. By estimate ${best.forecast_tok_s === null
    ? "only, its speed is measured when it first runs" : `about ${best.forecast_tok_s.toFixed(0)} tokens per second`}`];
}

const SIZES = [2, 3, 4, 6, 8, 10, 12, 16, 20, 24, 32, 48, 64, 96, 128];

/** The browser hides how much memory there is, so the person can say it. `on_change` gets the new estimate. */
export function choice_of_memory(report, on_change) {
  const found = report.match, on_card = report.machine.gpus.length > 0, least = found.fast_memory_free_gb;
  const choice = el("select", { id: "memory" }, el("option", { value: String(least) },
    least ? `at least ${number(least)} GB` : "unknown"), ...SIZES.map(gb => el("option", { value: String(gb) }, `${gb} GB`)));
  choice.addEventListener("change", () => on_change(match(Number(choice.value), found.bandwidth_gb_s, on_card)));
  return el("label", {}, on_card ? "Your graphics memory " : "Your free memory ", choice);
}

export function models_table(report) {
  if (!report.match) return el("p", { class: "fine" }, "No memory speed was measured, so there is no estimate.");
  return el("div", {}, el("p", { class: "fine" }, report.machine.gpus.length
    ? `An estimate from the ${number(report.match.bandwidth_gb_s)} GB/s measured above. No language model ran in this page.`
    : "What fits is an estimate. How fast it would write is unknown until a model has really run on this processor."),
  el("div", { class: "scroll" }, el("table", { class: "stack" },
    el("thead", {}, el("tr", {}, ...["Model", "Needs", "Speed"].map(head => el("th", { scope: "col" }, head)))),
    el("tbody", {}, ...report.match.candidates.map(one => el("tr", {}, el("td", {}, one.model),
      el("td", { class: "number" }, `${(one.weights_gb + one.kv_gb).toFixed(1)} GB with its chat`), el("td", {}, speed(one))))))));
}

// ---- Copy, the next step, files ----

/** Older browsers, and pages without https, have no clipboard for scripts. The old command still works there. */
async function copied(text, line) {
  try {
    await navigator.clipboard.writeText(text);
    return "Copied ✓";
  } catch {
    getSelection().selectAllChildren(line);
    let done = false;
    try { done = document.execCommand("copy"); } catch { /* then it stays selected */ }
    return done ? "Copied ✓" : "Selected";
  }
}

/** A command with a button that copies it. */
export function command(text) {
  const button = el("button", { type: "button", "aria-live": "polite" }, "Copy"), line = el("pre", {}, el("code", {}, text));
  button.addEventListener("click", async () => {
    button.textContent = await copied(text, line);
    setTimeout(() => { button.textContent = "Copy"; }, 1800);
  });
  return el("div", { class: "command" }, line, button);
}

/** The way on from here, for this system. */
export function next_step(os) {
  const line = COMMANDS[{ Linux: "linux", Windows: "windows", macOS: "macos" }[os]];
  return [el("h3", {}, "Want all 71 tests and Karo, your offline AI?"),
    el("p", {}, line ? `The app also reads temperatures, error counters and the drive. One line for ${os}, and nothing stays installed:`
      : os === "Android" ? "The Android app goes into closed testing next. On a computer you can run it today."
        : "The app runs on Linux, Windows and macOS."),
    line ? command(line) : null, el("a", { class: "more", href: "#get" }, line ? "All ways to get the app" : "Get the app")].filter(Boolean);
}

export function save(name, text, type = "application/json") {
  const address = URL.createObjectURL(new Blob([text], { type })), link = el("a", { href: address, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(address), 10000);
}
