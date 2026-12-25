/**
 * Builds the full QA report that email-reporter.cjs sends after every run
 * (to FAILURE_ALERT_EMAILS).
 *
 *  All passed            → results of every test + complete logs.
 *  Failure/warning/error → the same, plus messages, screenshots and videos of those tests.
 *  Files that do not fit into one email go into follow-up emails.
 *
 * Body: one row per test (File | Test Case | Status | Artifacts) with its log, tests with
 * problems first. Gmail cuts long emails after ~102 KB and shows "View entire message",
 * so the unshortened logs are also attached as an HTML file.
 */
const fs = require("fs");
const path = require("path");

const MB = 1024 * 1024;
// Base64 adds ~37%: 17 MB of files is about 23.5 MB on the wire (Gmail limit: 25 MB).
const MAX_MAIL_BYTES = (Number(process.env.EMAIL_MAX_ATTACHMENT_MB) || 17) * MB;
const MAX_EMAILS = Number(process.env.EMAIL_MAX_PARTS) || 6;
const MAX_BODY_BYTES = 1.5 * MB;
const MAX_LINE_CHARS = 300; // log lines in the email body; complete in the attached report
const MAX_LOG_CHARS = 200_000; // per test, in the attached report
const MAX_ALL_SHARD_LOGS = 6 * MB; // shared by all shards

const esc = (s) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const secs = (ms) => (!ms ? "—" : ms < 60000 ? `${(ms / 1000).toFixed(1)}s` : `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`);
const sizeMb = (bytes) => (bytes < MB ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / MB).toFixed(1)} MB`);
const firstLines = (text, max, chars = 1500) => {
  const lines = String(text || "").split("\n").filter((l) => l.trim());
  const out = lines.slice(0, max).join("\n");
  return out.length > chars ? `${out.slice(0, chars)}…` : lines.length > max ? `${out}\n…` : out;
};

const STATUS = {
  FAIL: { label: "FAILED", color: "#DC2626", bg: "#FEF2F2", line: "#FECACA" },
  FLAKY: { label: "PASS ON RETRY", color: "#B45309", bg: "#FFFBEB", line: "#FDE68A" },
  WARNING: { label: "PASS + WARN", color: "#B45309", bg: "#FFFBEB", line: "#FDE68A" },
  ERROR: { label: "PASS + ERROR", color: "#B45309", bg: "#FFFBEB", line: "#FDE68A" },
  SKIPPED: { label: "SKIPPED", color: "#6D28D9", bg: "#F5F3FF", line: "#DDD6FE" },
  PASS: { label: "PASSED", color: "#059669", bg: "#ECFDF5", line: "#A7F3D0" },
};
const ORDER = ["FAIL", "FLAKY", "WARNING", "ERROR", "SKIPPED", "PASS"];

/** Same message several times → one entry with a count. */
function groupMessages(entries) {
  const groups = new Map();
  for (const e of entries) {
    const message = String(e.message || "").replace(/\s+/g, " ").trim();
    const key = `${e.source}|${message.replace(/\d+/g, "#")}`;
    const g = groups.get(key) || { message, source: e.source, count: 0 };
    g.count += 1;
    groups.set(key, g);
  }
  return [...groups.values()];
}

function runUrl() {
  const { GITHUB_SERVER_URL, GITHUB_REPOSITORY, GITHUB_RUN_ID } = process.env;
  return GITHUB_REPOSITORY && GITHUB_RUN_ID
    ? `${GITHUB_SERVER_URL || "https://github.com"}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}`
    : null;
}

/** Shards whose results never arrived (job cancelled / runner lost). */
function findMissingShards() {
  const root = "shard-results";
  const total = Number(process.env.TOTAL_SHARDS) || 0;
  if (!total || !fs.existsSync(root)) return [];
  const missing = [];
  for (let n = 1; n <= total; n++) {
    const blob = path.join(root, `playwright-results-shard-${n}`, "blob-report");
    if (!fs.existsSync(blob) || !fs.readdirSync(blob).some((f) => f.endsWith(".zip"))) missing.push(n);
  }
  return missing;
}

/** Complete console log of every shard. */
function findShardLogs() {
  const total = Number(process.env.TOTAL_SHARDS) || 0;
  const maxBytes = Math.floor(MAX_ALL_SHARD_LOGS / Math.max(total, 1));
  return Array.from({ length: total }, (_, i) => i + 1).flatMap((n) => {
    const file = path.join("shard-results", `playwright-results-shard-${n}`, `shard-${n}.log`);
    if (!fs.existsSync(file)) return [];
    let data = fs.readFileSync(file);
    if (data.length > maxBytes) {
      data = Buffer.concat([Buffer.from("... (start of the log removed, too large for email)\n"), data.subarray(-maxBytes)]);
    }
    const text = data.toString("utf8").replace(/\u001b\[[0-9;]*[a-zA-Z]/g, "");
    return [{ filename: `shard-${n}-full-log.txt`, content: Buffer.from(text), contentType: "text/plain; charset=utf-8" }];
  });
}

// ── Pieces of the email body ────────────────────────────────────────────────

const FONT = "font-family:'Segoe UI',Arial,sans-serif;";
/** Log block in the "TESTCASE STARTED … ENDED" format, one per attempt. */
function attemptLog(item, attempt, maxLines) {
  const line = "======================================";
  const status = attempt.status.toUpperCase() + (item.attempts.length > 1 ? ` (attempt ${attempt.number} of ${item.attempts.length})` : "");
  let lines = attempt.log.split("\n").filter((l) => l.trim());
  if (lines.length > maxLines) {
    const half = Math.floor(maxLines / 2);
    lines = [...lines.slice(0, half), `... (${lines.length - 2 * half} lines are only in the attached report) ...`, ...lines.slice(-half)];
  }
  return {
    count: lines.length,
    text: [
      "========== TESTCASE STARTED ==========", `Title : ${item.title}`, `Status: ${status}`, `Duration: ${secs(attempt.duration)}`, line, "",
      ...lines.map((l) => (l.length > MAX_LINE_CHARS ? `${l.slice(0, MAX_LINE_CHARS)}…` : l)), "",
      "========== TESTCASE ENDED ============", `Result: ${status}`, line,
    ].join("\n"),
  };
}

/** Coloured box inside a test row: Error / Warnings / Skipped Steps. */
function detailBox(title, color, bg, line, inner) {
  return `
<table width="100%" cellpadding="0" cellspacing="0" style="margin-top:6px;border-collapse:collapse;"><tr><td class="r-detail-pad" style="background:${bg};border-left:3px solid ${color};padding:8px 10px;border-radius:0 6px 6px 0;${FONT}">
<div style="font-size:8px;font-weight:800;color:${color};margin-bottom:3px;letter-spacing:1px;text-transform:uppercase;">${title}</div>${inner}</td></tr></table>`;
}
const detailLine = (text, color, line) =>
  `<div style="font-size:8px;color:${color};padding:2px 0 2px 10px;border-left:2px solid ${line};margin-top:3px;line-height:1.4;word-break:break-word;">${esc(text)}</div>`;
const chip = (text, color, bg, line) =>
  `<span style="display:inline-block;background:${bg};color:${color};padding:2px 6px;border-radius:4px;font-size:7px;margin:1px;font-family:monospace;border:1px solid ${line};word-break:break-all;">${esc(text)}</span>`;
const withCount = (g) => `${g.count > 1 ? `${g.count}× ` : ""}${firstLines(g.message, 3, 400)}`;

/** One test, same layout as the Datastore report: File | Test Case | Status | Artifacts. */
function testRow(item, level, B) {
  const s = STATUS[item.state];
  const rowBg = { FAIL: "#FFFBFB", SKIPPED: "#FBFAFF", PASS: "#FFFFFF" }[item.state] || "#FFFDF7";
  const fileName = item.spec.replace(/:\d+$/, "");
  const td = `border-bottom:1px solid ${B.line};`;

  const details = item.attempts.filter((a) => a.errors.length).map((a) => {
    const text = firstLines(a.errors.map((e) => [e.message, e.stack.replace(e.message, "").replace(/^Error:\s*/, "").trim()].filter(Boolean).join("\n")).join("\n\n"), level.errorLines, 3000);
    return detailBox(item.attempts.length > 1 ? `Error (attempt ${a.number} of ${item.attempts.length})` : "Error", B.danger, B.dangerBg, B.dangerLine,
      `<pre style="margin:0;font-size:8px;white-space:pre-wrap;word-break:break-word;color:${B.bodyText};font-family:'Courier New',monospace;background:#fff;padding:6px 8px;border-radius:4px;border:1px solid ${B.dangerLine};line-height:1.4;">${esc(text)}</pre>`);
  });
  if (item.warnings.length) {
    details.push(detailBox(`Warnings (${item.warnings.length})`, B.warning, B.warningBg, B.warningLine,
      item.warnings.slice(0, level.messages).map((w) => detailLine(withCount(w), B.warning, B.warningLine)).join("")));
  }
  if (item.diagErrors.length) {
    details.push(detailBox(`Browser / backend errors (${item.diagErrors.length})`, B.danger, B.dangerBg, B.dangerLine,
      item.diagErrors.slice(0, level.messages).map((e) => detailLine(`${withCount(e)} [${e.source}]`, B.danger, B.dangerLine)).join("")));
  }
  if (item.skippedSteps.length) {
    details.push(detailBox(`Skipped Steps (${item.skippedSteps.length})`, B.skip, B.skipBg, B.skipLine,
      item.skippedSteps.map((step) => detailLine(step, B.skip, B.skipLine)).join("")));
  }

  const logs = item.attempts.map((a) => attemptLog(item, a, level.logLines));
  const logCount = logs.reduce((n, l) => n + l.count, 0);
  const logsHtml = logCount ? `
<div class="log-container" style="margin-top:6px;"><details style="border:1px solid ${B.navySoft};border-radius:6px;overflow:hidden;">
<summary style="cursor:pointer;font-size:8px;color:#93C5FD;${FONT}letter-spacing:1px;padding:5px 8px;background:${B.navy};text-transform:uppercase;font-weight:600;">Logs (${logCount})</summary>
<pre class="log-pre" style="background:${B.navyDark};color:#B7C4D6;padding:10px;max-height:220px;font-size:7px;font-family:'Courier New',monospace;margin:0;line-height:1.5;border-top:1px solid ${B.navySoft};">${esc(logs.map((l) => l.text).join("\n\n"))}</pre></details></div>`
    : `<div style="margin-top:4px;"><span style="font-size:8px;color:${B.faint};font-style:italic;">No logs captured</span></div>`;

  const artifacts = [
    ...item.evidence.map((e) => (e.kind === "video"
      ? chip(`VIDEO ${sizeMb(e.size)}`, B.skip, B.skipBg, B.skipLine)
      : chip(`IMG ${e.name.replace(`${item.id}_`, "")}`, B.accent, B.accentSoft, "#BFDBFE")) +
      (e.where ? `<div style="${FONT}font-size:7px;color:${B.muted};margin:0 1px 3px;">${esc(e.where)}</div>` : "")),
    ...item.notes.map((n) => `<div style="${FONT}font-size:7px;color:${B.warning};margin:1px;">${esc(n)}</div>`),
  ].join("") || `<span style="color:${B.faint};font-size:10px;">— none —</span>`;

  return `
<tr style="background:${rowBg};">
<td class="resp-hide" style="padding:12px 10px;vertical-align:top;${td}width:95px;${FONT}">
<div style="font-size:8px;color:${B.muted};font-family:'Courier New',monospace;background:${B.neutralBg};padding:3px 5px;border-radius:3px;border:1px solid ${B.line};word-break:break-all;">${esc(fileName)}</div>
<div style="color:${B.faint};margin-top:5px;font-size:8px;font-weight:600;">${secs(item.duration)}</div></td>
<td class="resp-full r-td" style="padding:12px;vertical-align:top;${td}${FONT}">
<div class="resp-show" style="display:none;margin-bottom:4px;"><span class="r-file-chip" style="font-size:7px;color:${B.muted};font-family:'Courier New',monospace;background:${B.neutralBg};padding:2px 5px;border-radius:3px;border:1px solid ${B.line};">${esc(fileName)}</span> <span style="font-size:7px;color:${B.faint};">${secs(item.duration)}</span></div>
<div class="r-test-name" style="font-size:11px;font-weight:700;color:${B.ink};line-height:1.4;">${esc(item.title)}</div>${details.join("")}${logsHtml}</td>
<td class="resp-center r-td" style="padding:12px 6px;vertical-align:middle;text-align:center;${td}width:80px;">
<div style="display:inline-block;padding:4px 8px;border-radius:14px;background:${s.bg};color:${s.color};font-weight:800;font-size:8px;letter-spacing:0.3px;white-space:nowrap;${FONT}border:1px solid ${s.line};">${s.label}</div></td>
<td class="resp-hide" style="padding:12px 10px;vertical-align:top;${td}width:115px;">${artifacts}</td>
</tr>`;
}

function resultsTable(items, level, B) {
  const th = (text, cls, width, align = "left") =>
    `<th class="${cls}" style="padding:10px;text-align:${align};${FONT}font-size:8px;color:${B.muted};text-transform:uppercase;letter-spacing:1.2px;font-weight:700;border-bottom:2px solid ${B.line};${width}">${text}</th>`;
  return `<table width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:10px 12px 8px;">
<table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${B.line};border-radius:10px;overflow:hidden;">
<tr style="background:${B.neutralBg};">${th("File", "resp-hide r-th", "width:95px;")}${th("Test Case", "r-th", "")}${th("Status", "r-th resp-center", "width:80px;", "center")}${th("Artifacts", "resp-hide r-th", "width:115px;")}</tr>
${items.map((i) => testRow(i, level, B)).join("")}</table></td></tr></table>`;
}

const notice = (html, color = "#B45309", bg = "#FFFBEB") =>
  `<table width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:10px 24px;" class="resp-pad"><div style="${FONT}font-size:12px;line-height:1.5;color:${color};background:${bg};padding:10px 12px;border-radius:6px;">${html}</div></td></tr></table>`;

// ── Attached report: every test with its complete log ───────────────────────

function buildFullReport(items, { project, time, counts, missingShards, url }) {
  const clip = (t) => (t.length > MAX_LOG_CHARS ? `${t.slice(0, MAX_LOG_CHARS / 2)}\n\n... (middle of the log removed) ...\n\n${t.slice(-MAX_LOG_CHARS / 2)}` : t);
  const block = (title, text, open) => text ? `<details${open ? " open" : ""}><summary>${esc(title)}</summary><pre>${esc(text)}</pre></details>` : "";
  const sections = items.map((i) => `
    <section class="t" data-s="${i.state}" id="${esc(i.id)}">
      <h2><span class="b ${i.state}">${STATUS[i.state].label}</span> ${esc(i.title)}</h2>
      <p>${esc(i.spec)} · ${secs(i.duration)}${i.attempts.length > 1 ? ` · ${i.attempts.length} attempts` : ""}</p>
      ${i.warnings.map((w) => `<div class="m w">Warning${w.count > 1 ? ` ×${w.count}` : ""}: ${esc(w.message)}</div>`).join("")}
      ${i.diagErrors.map((e) => `<div class="m e">Error${e.count > 1 ? ` ×${e.count}` : ""}: ${esc(e.message)} <small>[${esc(e.source)}]</small></div>`).join("")}
      ${i.skippedSteps.map((t) => `<div class="m w">Skipped step: ${esc(t)}</div>`).join("")}
      ${i.attempts.map((a) => {
        const name = i.attempts.length > 1 ? `Attempt ${a.number} (${a.status}, ${secs(a.duration)}): ` : "";
        return block(name ? `${name}error and stack trace` : "Error and stack trace", a.errors.map((e) => [e.message, e.snippet, e.stack].filter(Boolean).join("\n\n")).join("\n\n──────────\n\n"), true) +
          block(name ? `${name}complete log` : "Complete log", clip(a.log || "No console output was captured."), i.state === "FAIL");
      }).join("")}
      ${block("Browser and backend messages", clip(i.diagnostics.map((d) => `${d.timestamp || ""} [${String(d.severity).toUpperCase()}] ${d.source || ""}: ${d.message}${d.severity === "error" && d.stackTrace ? `\n    ${String(d.stackTrace).replace(/\n/g, "\n    ")}` : ""}`).join("\n")), false)}
      ${i.evidence.length ? `<p>Files: ${i.evidence.map((e) => esc(e.name)).join(", ")}</p>` : ""}
      ${i.notes.map((n) => `<p class="w">${esc(n)}</p>`).join("")}
    </section>`).join("");
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(project)} – full test report</title><style>
body{font:14px/1.5 'Segoe UI',Arial,sans-serif;color:#0F172A;background:#F8FAFC;margin:0;padding:24px;max-width:1100px;margin:auto}
h1{font-size:22px;margin:0 0 4px}h2{font-size:15px;margin:0}p{color:#475569;margin:4px 0}
.t{background:#fff;border:1px solid #E2E8F0;border-radius:8px;padding:14px 16px;margin:12px 0}
.b{font-size:11px;padding:2px 8px;border-radius:10px;margin-right:6px}
.FAIL{background:#FEF2F2;color:#B91C1C}.PASS{background:#ECFDF5;color:#047857}.SKIPPED{background:#F5F3FF;color:#6D28D9}.WARNING,.FLAKY,.ERROR{background:#FFFBEB;color:#B45309}
.m{padding:6px 10px;margin:6px 0;word-break:break-word}.e{background:#FEF2F2;color:#991B1B}.w{background:#FFFBEB;color:#92400E}
pre{background:#0B1E36;color:#DCE6F2;padding:12px;font:12px/1.5 Consolas,monospace;white-space:pre-wrap;word-break:break-word;max-height:600px;overflow:auto;border-radius:6px}
summary{cursor:pointer;padding:6px 0;font-weight:600}nav{margin:14px 0}button{font:inherit;padding:6px 12px;margin:0 6px 6px 0;border:1px solid #CBD5E1;border-radius:6px;background:#fff;cursor:pointer}button[aria-pressed=true]{background:#0B1E36;color:#fff}
</style></head><body><h1>${esc(project)} – full test report</h1>
<p>${esc(time.local)} · ${items.length} tests · ${esc(counts)}</p>
${url ? `<p><a href="${esc(url)}">Open this run on GitHub Actions</a></p>` : ""}
${missingShards.length ? `<div class="m e">No results from shard ${missingShards.join(", ")}. Tests in it are not in this report.</div>` : ""}
<nav>${["ALL", ...ORDER.filter((s) => items.some((i) => i.state === s))].map((s) => `<button data-f="${s}" aria-pressed="${s === "ALL"}">${s === "ALL" ? "All" : STATUS[s].label} (${s === "ALL" ? items.length : items.filter((i) => i.state === s).length})</button>`).join("")}</nav>
${sections}
<script>document.querySelectorAll('button').forEach(b=>b.onclick=()=>{document.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));document.querySelectorAll('.t').forEach(t=>t.hidden=b.dataset.f!=='ALL'&&t.dataset.s!==b.dataset.f)})</script>
</body></html>`;
}

// ── Splitting the evidence over emails ──────────────────────────────────────

/** Screenshots first, then one video per test, then the remaining videos. */
function planEvidence(alerts, usedBytes) {
  const all = alerts.flatMap((i) => i.evidence);
  const queue = [
    ...all.filter((e) => e.kind === "image"),
    ...alerts.flatMap((i) => i.evidence.filter((e) => e.kind === "video").slice(-1)),
    ...alerts.flatMap((i) => i.evidence.filter((e) => e.kind === "video").slice(0, -1)),
  ];
  const mails = [{ size: usedBytes, files: [] }];
  for (const e of queue) {
    if (e.size > MAX_MAIL_BYTES) {
      e.where = "too large for email, see the run on GitHub";
      continue;
    }
    let index = mails.findIndex((m) => m.size + e.size <= MAX_MAIL_BYTES);
    if (index === -1 && mails.length < MAX_EMAILS) index = mails.push({ size: 0, files: [] }) - 1;
    if (index === -1) {
      e.where = "not sent, email limit reached, see the run on GitHub";
      continue;
    }
    mails[index].size += e.size;
    mails[index].files.push(e);
    e.where = index ? `in email ${index + 1}` : "";
  }
  return mails;
}

/**
 * @param items one entry per test (see toReportItem in email-reporter.cjs)
 * @param ui    { brand, wrapBody, header, stats, sectionTitle, footer } from email-reporter.cjs
 * @returns     [{ subject, html, attachments }] — always at least one
 */
function buildReportEmails(allItems, { project, time, stats, ui }) {
  const page = (inner) => ui.wrapBody(`<tr><td style="background:#FFFFFF;">${inner}</td></tr>`);
  const missingShards = findMissingShards();
  const items = [...allItems].sort((a, b) =>
    ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || a.title.localeCompare(b.title, "en", { numeric: true }));
  const alerts = items.filter((i) => ["FAIL", "FLAKY", "WARNING", "ERROR"].includes(i.state) || i.skippedSteps.length);

  const count = (state) => items.filter((i) => i.state === state).length;
  const counts = [
    [count("FAIL"), "failed"], [count("FLAKY"), "passed on retry"], [count("WARNING"), "passed with warning"],
    [count("ERROR"), "passed with error"],
    [count("SKIPPED"), "skipped"], [count("PASS"), "passed"],
  ].filter(([n, text]) => n || text === "passed").map(([n, t]) => `${n} ${t}`).join(" · ");
  const url = runUrl();
  const context = { project, time, counts, missingShards, url };

  const logs = findShardLogs();
  // Size first (file locations are not part of the attached report), so one build is enough.
  const report = { filename: "full-test-report.html", content: Buffer.from(buildFullReport(items, context)), contentType: "text/html; charset=utf-8" };
  const mails = planEvidence(alerts, [report, ...logs].reduce((sum, f) => sum + f.content.length, 0));

  const attach = (e) => ({ filename: e.name, path: e.path, contentType: e.contentType });

  const icon = count("FAIL") || missingShards.length ? "❌" : alerts.length ? "⚠️" : "✅";
  const passedNote = [[count("FLAKY"), "on retry"], [count("ERROR"), "with error"]].filter(([n]) => n).map(([n, t]) => `${n} ${t}`).join(", ");
  const subject =
    `${icon}[${project} QA] Detailed Report — ${stats.passed} Passed${passedNote ? ` (${passedNote})` : ""}, ${stats.passed_with_warning} Pass+Warn, ` +
    `${stats.failed} Failed, ${stats.skipped + stats.skipped_logic_tests} Skipped${missingShards.length ? `, shard ${missingShards.join(", ")} missing` : ""}`;
  const attached = mails[0].files.reduce((sum, e) => sum + e.size, 0);
  const body = (level) => page(`
    ${ui.header}${ui.stats}
    ${missingShards.length ? notice(`<b>No results from shard ${missingShards.join(", ")}.</b> It was cancelled or stopped, so its tests are not counted below.`, "#991B1B", "#FEF2F2") : ""}
    ${mails.length > 1 ? notice(`The files are too large for one email, so this report comes in ${mails.length} emails.`) : ""}
    ${ui.sectionTitle("Test Results")}${resultsTable(items, level, ui.brand)}
    <div class="r-footer" style="${FONT}font-size:8px;line-height:1.7;color:${ui.brand.muted};text-align:center;padding:2px 20px 12px;">
    ${sizeMb(attached)} of screenshots and videos attached &nbsp;·&nbsp; Passed rows: logs only &nbsp;·&nbsp; Failed / Warning / Error / Retry rows include screenshots and video where available<br>
    Complete logs: ${[report, ...logs].map((f) => f.filename).join(", ")}${url ? ` &nbsp;·&nbsp; <a href="${esc(url)}" style="color:${ui.brand.accent};">Open this run on GitHub Actions</a>` : ""}</div>
    ${ui.footer}`);

  // Only a run with very many long failures needs the shorter level.
  let html = body({ errorLines: 25, messages: 8, logLines: 400 });
  if (Buffer.byteLength(html) > MAX_BODY_BYTES) html = body({ errorLines: 6, messages: 3, logLines: 60 });

  return mails.map((mail, index) => index === 0
    ? { subject, html, attachments: [report, ...logs, ...mail.files.map(attach)] }
    : {
        subject: `${subject} (files ${index + 1} of ${mails.length})`,
        html: page(`${ui.header}${ui.sectionTitle(`Files ${index + 1} of ${mails.length}`)}${notice(
          alerts.filter((i) => mail.files.some((f) => i.evidence.includes(f))).map((i) =>
            `<b>${esc(i.title)}</b> (${STATUS[i.state].label})<br>${mail.files.filter((f) => i.evidence.includes(f)).map((f) => `${esc(f.name)} (${sizeMb(f.size)})`).join("<br>")}`).join("<br><br>"), "#334155", "#F1F5F9")}${ui.footer}`),
        attachments: mail.files.map(attach),
      });
}

module.exports = { buildReportEmails, groupMessages };
