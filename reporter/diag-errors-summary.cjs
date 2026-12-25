/**
 * Writes a table to the GitHub Actions job summary that shows WHAT the
 * "DIAG errors / warnings" are: message, type, how often and in which tests.
 * Similar messages (same text, different numbers) are counted as one row.
 *
 * Usage: node reporter/diag-errors-summary.cjs <folder> <title>
 * Reads every shard-*.json below <folder>. Reporting only: never fails the job.
 */
const fs = require("fs");
const path = require("path");

const MAX_ROWS = 30;
const [root = "diagnostics", title = "Shard"] = process.argv.slice(2);

const TYPES = [
  [/^http-response/, "Backend returned an HTTP error"],
  [/^network-request/, "Network request failed"],
  [/^browser-console/, "Browser console message"],
  [/^pageerror/, "JavaScript error on the page"],
  [/^page-crash/, "Page crashed"],
  [/^playwright-test/, "Test failure"],
];
const typeOf = (source) =>
  (TYPES.find(([re]) => re.test(source || "")) || [null, "Reported by the test code"])[1];

function findFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return findFiles(full);
    return /^shard-\d+.*\.json$/.test(entry.name) && entry.name !== "shard-metrics.json" ? [full] : [];
  });
}

/** Diagnostic entries at any nesting level. */
function collect(value, out) {
  if (Array.isArray(value)) value.forEach((v) => collect(v, out));
  else if (value && typeof value === "object") {
    if (typeof value.severity === "string" && "message" in value) out.push(value);
    else Object.values(value).forEach((v) => collect(v, out));
  }
}

/** One line, no colour codes, no URL query strings (they may carry tokens). */
const clean = (text) =>
  String(text || "")
    .replace(/\u001b\[[0-9;]*m/g, "")
    .replace(/(https?:\/\/[^\s?"')]+)\?[^\s"')]*/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
const cell = (text, max) => {
  const short = text.length > max ? `${text.slice(0, max - 1)}…` : text;
  return short.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\|/g, "\\|");
};
const testId = (name) => (String(name || "").match(/SD-TC-[\w.-]+/) || [clean(name) || "UNKNOWN"])[0];

function build() {
  const entries = [];
  const unreadable = [];
  const files = findFiles(root);
  for (const file of files) {
    try {
      collect(JSON.parse(fs.readFileSync(file, "utf8")), entries);
    } catch (error) {
      unreadable.push(`${path.basename(file)}: ${error.message}`);
    }
  }

  const groups = new Map();
  const totals = { error: 0, warning: 0 };
  for (const entry of entries) {
    if (!(entry.severity in totals)) continue;
    totals[entry.severity] += 1;
    const message = clean(entry.message);
    const type = typeOf(entry.source);
    const key = `${entry.severity}|${type}|${message.replace(/\d+/g, "#")}`;
    const group = groups.get(key) || { severity: entry.severity, type, message, count: 0, tests: new Set() };
    group.count += 1;
    group.tests.add(testId(entry.testName));
    groups.set(key, group);
  }

  const lines = [`## 🔎 DIAG errors and warnings — ${title}`, ""];
  if (!files.length) {
    lines.push("⚠️ No diagnostics files found (the tests may not have started).");
  } else if (!groups.size) {
    lines.push("✅ No DIAG errors or warnings recorded.");
  } else {
    const rows = [...groups.values()].sort(
      (a, b) => (a.severity === b.severity ? b.count - a.count : a.severity === "error" ? -1 : 1)
    );
    lines.push(
      `**${totals.error}** errors, **${totals.warning}** warnings. These are messages recorded while the tests ran. They do not fail a test by themselves.`,
      "",
      "| Level | Count | Type | Message (example) | Tests |",
      "|---|---:|---|---|---|"
    );
    for (const row of rows.slice(0, MAX_ROWS)) {
      const tests = [...row.tests].sort();
      const shown = tests.slice(0, 6).join(", ") + (tests.length > 6 ? ` +${tests.length - 6} more` : "");
      lines.push(
        `| ${row.severity === "error" ? "🔴 Error" : "🟡 Warning"} | ${row.count} | ${row.type} | ${cell(row.message, 300)} | ${cell(shown, 200)} |`
      );
    }
    if (rows.length > MAX_ROWS) lines.push("", `${rows.length - MAX_ROWS} more message types are in the diagnostics files.`);
  }
  if (unreadable.length) lines.push("", `⚠️ Could not read: ${cell(unreadable.join("; "), 400)}`);
  return `${lines.join("\n")}\n\n`;
}

try {
  const markdown = build();
  console.log(markdown);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
} catch (error) {
  console.log(`::warning::DIAG summary could not be created: ${error.message}`);
}
