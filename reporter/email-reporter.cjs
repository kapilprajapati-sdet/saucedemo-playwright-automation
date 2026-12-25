require("dotenv/config");
const fs = require("fs");
const path = require("path");
const nodemailer = require("nodemailer");
const { buildReportEmails, groupMessages } = require("./failure-report.cjs");

function resolveLogoPath() {
  const candidates = [
    path.join(__dirname, "..", "assets", "logo.png"),
    path.join(process.cwd(), "assets", "logo.png"),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return candidates[0]; // keep original expected path for the warning message
}
const LOGO_PATH = resolveLogoPath();
const LOGO_CID = "logo_cid";

// Project identity shown in the email header and subject
const PROJECT_NAME = process.env.PROJECT_NAME || "Swag Labs (SauceDemo)";
const PROJECT_SUBTITLE = process.env.PROJECT_SUBTITLE || "www.saucedemo.com · Playwright E2E";
const REPORT_TIMEZONE = process.env.REPORT_TIMEZONE || "Asia/Kolkata";

const DIAG_DIR = path.join(process.cwd(), "diagnostics");

// EMAIL_DRY_RUN=true → build every email exactly as it would be sent, but write
// it to EMAIL_PREVIEW_DIR as .eml (+ manifest.json) instead of using SMTP.
const EMAIL_DRY_RUN = process.env.EMAIL_DRY_RUN === "true";
const EMAIL_PREVIEW_DIR = path.resolve(
  process.env.EMAIL_PREVIEW_DIR || path.join("test-results", "email-preview"),
);

// ============================================================
// BRAND PALETTE — professional QA theme
// ============================================================

const BRAND = {
  navy: "#0B1E36",
  navyDark: "#081527",
  navySoft: "#132B4A",
  accent: "#2563EB",
  accentSoft: "#DBEAFE",
  teal: "#0E9488",
  ink: "#0F172A",
  bodyText: "#334155",
  muted: "#64748B",
  faint: "#94A3B8",
  line: "#E2E8F0",
  bg: "#EEF2F6",
  card: "#FFFFFF",
  success: "#059669",
  successBg: "#ECFDF5",
  successLine: "#A7F3D0",
  danger: "#DC2626",
  dangerBg: "#FEF2F2",
  dangerLine: "#FECACA",
  warning: "#B45309",
  warningBg: "#FFFBEB",
  warningLine: "#FDE68A",
  skip: "#6D28D9",
  skipBg: "#F5F3FF",
  skipLine: "#DDD6FE",
  neutral: "#64748B",
  neutralBg: "#F1F5F9",
  neutralLine: "#E2E8F0",
};

// ============================================================
// ANSI STRIPPING
// ============================================================

function stripAnsi(str) {
  if (!str) return "";
  return String(str)
    .replace(/\x1b\[[0-9;]*[a-zA-Z]/g, "")
    .replace(/\x1b\][^\x07]*\x07/g, "")
    .replace(/\[(?:\d{1,3}(?:;\d{1,3})*)m/g, "")
    .trim();
}

// ============================================================
// TERMINAL OUTPUT EXTRACTOR
// ============================================================

function extractTerminalOutput(result) {
  const parts = [];
  if (result.output) {
    const raw = Buffer.isBuffer(result.output)
      ? result.output.toString("utf-8")
      : String(result.output || "");
    const cleaned = stripAnsi(raw);
    if (cleaned) parts.push(cleaned);
  }
  if (result.stdout) {
    const raw = [].concat(result.stdout).map(String).join("");
    const cleaned = stripAnsi(raw);
    if (cleaned) parts.push(cleaned);
  }
  if (result.stderr) {
    const raw = [].concat(result.stderr).map(String).join("");
    const cleaned = stripAnsi(raw);
    if (cleaned) parts.push(cleaned);
  }
  return parts.join("\n");
}

// ============================================================
// TEXT TRUNCATION
// ============================================================

function truncateText(text, maxLines = 250) {
  if (!text) return text;
  const lines = text.split("\n");
  if (lines.length <= maxLines) return text;
  const kept = lines.slice(0, maxLines);
  const truncated = lines.length - maxLines;
  return kept.join("\n") + `\n\n... (${truncated} more lines truncated)`;
}

// ============================================================
// TIME HELPERS
// ============================================================

function formatCompletionTime(date) {
  const local = new Intl.DateTimeFormat("en-IN", {
    timeZone: REPORT_TIMEZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(date);

  const utc =
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "UTC",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(date) + " UTC";

  return { local, utc };
}

function formatDuration(ms) {
  if (!ms || ms <= 0) return "—";
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  if (minutes === 0) return `${seconds}s`;
  return `${minutes}m ${seconds}s`;
}

// ============================================================
// LOG EXTRACTORS
// ============================================================

function escapeHtml(s = "") {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function extractTestLogs(logs) {
  const text = logs || "";
  const lines = text.split("\n");
  const startIdx = lines.findIndex((l) => l.includes("--- Test Started:"));
  const endIdx = lines.findIndex((l) => l.includes("--- Test Finished:"));
  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx)
    return lines.slice(startIdx, endIdx + 1).join("\n");
  return text;
}

function extractErrorDetails(logs) {
  const text = logs || "";
  const lines = text.split("\n");
  const failIdx = lines.findIndex((l) => l.includes("[FAILURE]"));
  if (failIdx !== -1)
    return lines
      .slice(failIdx, Math.min(lines.length, failIdx + 40))
      .join("\n");
  const errIdx = lines.findIndex((l) => l.includes("[ERROR]"));
  if (errIdx !== -1)
    return lines.slice(errIdx, Math.min(lines.length, errIdx + 20)).join("\n");
  const errLine = lines.findIndex(
    (l) => l.includes("Error:") || l.includes("TEST FAILED"),
  );
  if (errLine !== -1)
    return lines
      .slice(Math.max(0, errLine - 2), Math.min(lines.length, errLine + 15))
      .join("\n");
  return null;
}

function extractAllWarnings(logs, testTitle = null) {
  const text = logs || "";
  const lines = text.split("\n");
  const warnings = new Set();
  for (const line of lines) {
    if (testTitle && line.includes("(") && line.includes(")")) {
      if (!line.includes(`(${testTitle})`)) {
        continue;
      }
    }
    if (
      line.includes("[DIAG-DEBUG]") &&
      testTitle &&
      !line.includes(testTitle)
    ) {
      continue;
    }

    let msg = null;
    if (line.includes("[WARNING]")) {
      const parts = line.split(" - ");
      msg = parts.length > 1 ? parts.slice(1).join(" - ").trim() : line.trim();
    } else if (/^\s*Warning:\s/i.test(line)) {
      msg = line.replace(/^\s*Warning:\s*/i, "").trim();
    }
    if (msg && msg.length > 0) warnings.add(msg);
  }
  return [...warnings];
}

// ============================================================
// TERMINAL LOG FILTER — isolates logs for a specific test
// ============================================================

function filterTerminalLogsForTest(terminalOutput, testTitle) {
  if (!terminalOutput || !testTitle) return terminalOutput || "";

  const lines = terminalOutput.split("\n");
  const filtered = [];

  let testStartIdx = -1;
  let testEndIdx = -1;

  for (let i = 0; i < lines.length; i++) {
    if (
      lines[i].includes("--- Test Started:") &&
      lines[i].includes(testTitle)
    ) {
      testStartIdx = i;
      break;
    }
  }
  if (testStartIdx !== -1) {
    for (let i = testStartIdx + 1; i < lines.length; i++) {
      if (lines[i].includes("--- Test Finished:")) {
        testEndIdx = i;
        break;
      }
    }
  }

  if (testStartIdx !== -1 && testEndIdx !== -1) {
    return lines.slice(testStartIdx, testEndIdx + 1).join("\n");
  }

  const escapedTitle = testTitle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const testPattern = new RegExp(`\\(${escapedTitle}\\)`);

  for (const line of lines) {
    const trimmed = line.trim();

    if (trimmed.includes("[DIAG-DEBUG]") && !trimmed.includes(testTitle)) {
      continue;
    }

    if (!trimmed) continue;

    if (testPattern.test(line)) {
      filtered.push(line);
      continue;
    }

    if (!trimmed.match(/\[P\d+\].*—/) && !trimmed.match(/\([^\)]*—[^\)]*\)/)) {
      const otherTestMatch = trimmed.match(/\((\[P\d+\][^)]+)\)/);
      if (!otherTestMatch) {
        filtered.push(line);
      }
    }
  }

  return filtered.join("\n");
}

// ============================================================
// TC EVIDENCE — mapped strictly from the test's own attachments
// ============================================================
//
// Every screenshot / video comes from result.attachments of that exact test
// result (Playwright test identity). Nothing is searched for by file name in
// test-results/, so another TC's evidence can never be picked up.

const MIN_VIDEO_BYTES = 50 * 1024; // smaller files are unfinished recordings

function parseTcTitle(title) {
  const match = String(title || "").match(/^(SD-TC-[\w.-]+)\s*\|\s*(.+)$/);
  return match
    ? { tcId: match[1], tcName: match[2].trim() }
    : { tcId: "", tcName: String(title || "").trim() };
}

function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/** Size of a finished file: exists, non-empty and not growing; otherwise 0. */
function finalizedSize(filePath) {
  try {
    let size = fs.statSync(filePath).size;
    for (let i = 0; i < 10; i++) {
      sleepSync(300);
      const next = fs.statSync(filePath).size;
      if (next === size) return size;
      size = next;
    }
    return 0;
  } catch {
    return 0;
  }
}

function safeFilePart(text) {
  return String(text || "")
    .replace(/[^\w.-]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
}

/**
 * Screenshots and videos attached to this test result.
 * unavailable: human-readable notes for evidence that could not be attached.
 */
function collectTcEvidence(result, tcKey) {
  const images = [];
  const videos = [];
  const unavailable = [];
  const seen = new Set();

  for (const att of result.attachments || []) {
    if (!att.path) continue;
    const type = String(att.contentType || "");
    const isImage = type.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(att.path);
    const isVideo = type.startsWith("video/") || /\.(webm|mp4|mkv)$/i.test(att.path);
    if (!isImage && !isVideo) continue;
    const resolved = path.resolve(att.path);
    if (seen.has(resolved)) continue;
    seen.add(resolved);

    const size = finalizedSize(resolved);
    if (size <= 0) {
      unavailable.push(`${att.name}: file missing, empty or still being written`);
      continue;
    }
    if (isVideo && size < MIN_VIDEO_BYTES) {
      unavailable.push(`${att.name}: video recording incomplete (${size} bytes)`);
      continue;
    }
    const ext = path.extname(resolved) || (isVideo ? ".webm" : ".png");
    const base = safeFilePart(att.name.replace(new RegExp(`${ext.replace(".", "\\.")}$`, "i"), ""));
    const entry = {
      name: `${tcKey}_${base}${ext}`,
      path: resolved,
      contentType: type || (isVideo ? "video/webm" : "image/png"),
      size,
      source: att.name,
    };
    (isVideo ? videos : images).push(entry);
  }

  if (!videos.length && !unavailable.some((note) => /video/i.test(note))) {
    unavailable.push("Video recording: not available for this test case");
  }
  if (!images.length) {
    unavailable.push("Screenshots: none captured for this test case");
  }
  return { images, videos, unavailable };
}

// ============================================================
// DIAGNOSTICS — with fallback lookup
// ============================================================

function readDiagnostics(testId, testTitle) {
  if (testTitle && fs.existsSync(DIAG_DIR)) {
    const events = [];
    for (const file of fs.readdirSync(DIAG_DIR).filter((name) => /^shard-\d+\.json$/.test(name))) {
      try {
        const records = JSON.parse(fs.readFileSync(path.join(DIAG_DIR, file), "utf-8"));
        if (Array.isArray(records)) {
          events.push(...records.filter((record) =>
            record.testName === testTitle || record.testName?.endsWith(` › ${testTitle}`) || record.testName?.endsWith(testTitle)
          ));
        }
      } catch (error) {
        console.warn(`[REPORTER] Failed to parse shard diagnostics: ${file}`, error.message);
      }
    }
    if (events.length) {
      const convert = (event) => ({
        time: event.timestamp,
        test: testTitle,
        flow: event.source,
        message: event.message,
        meta: { source: event.source, stackTrace: event.stackTrace },
      });
      return {
        testcase: testTitle,
        infos: events.filter((event) => event.severity === "info").map(convert),
        warnings: events.filter((event) => event.severity === "warning").map(convert),
        errors: events.filter((event) => event.severity === "error").map(convert),
        skippedSteps: [],
        browserConsole: events.filter((event) => event.source?.includes("console")).map((event) =>
          `[${event.severity.toUpperCase()}] ${event.timestamp} ${event.source}: ${event.message}`
        ),
      };
    }
  }

  if (testId) {
    const safeId = String(testId)
      .replace(/[:/\\<>?"|*]/g, "_")
      .replace(/\s+/g, "_")
      .replace(/_+/g, "_")
      .substring(0, 150);
    const filePath = path.join(DIAG_DIR, `${safeId}.json`);
    if (fs.existsSync(filePath)) {
      try {
        const data = JSON.parse(fs.readFileSync(filePath, "utf-8"));
        console.log(
          `[REPORTER] Diagnostics found by testId: ${safeId} (warnings=${data.warnings?.length || 0}, skipped=${data.skippedSteps?.length || 0})`,
        );
        return data;
      } catch (e) {
        console.warn(
          `[REPORTER] Failed to parse diagnostics file: ${filePath}`,
          e.message,
        );
      }
    }
  }

  if (testTitle) {
    const safeTitle = String(testTitle)
      .replace(/[:/\\<>?"|*]/g, "_")
      .replace(/\s+/g, "_")
      .replace(/_+/g, "_")
      .substring(0, 150);
    const filePath = path.join(DIAG_DIR, `${safeTitle}.json`);
    if (fs.existsSync(filePath)) {
      try {
        const data = JSON.parse(fs.readFileSync(filePath, "utf-8"));
        console.log(
          `[REPORTER] Diagnostics found by title: ${safeTitle} (warnings=${data.warnings?.length || 0}, skipped=${data.skippedSteps?.length || 0})`,
        );
        return data;
      } catch (e) {}
    }
  }

  if (testTitle && fs.existsSync(DIAG_DIR)) {
    try {
      const files = fs.readdirSync(DIAG_DIR).filter((f) => f.endsWith(".json"));
      for (const file of files) {
        try {
          const data = JSON.parse(
            fs.readFileSync(path.join(DIAG_DIR, file), "utf-8"),
          );
          if (data.testcase === testTitle) {
            console.log(
              `[REPORTER] Diagnostics found by search: ${file} (warnings=${data.warnings?.length || 0}, skipped=${data.skippedSteps?.length || 0})`,
            );
            return data;
          }
        } catch (e) {}
      }
    } catch (e) {}
  }

  console.warn(
    `[REPORTER] No diagnostics found for testId="${testId}" title="${testTitle}"`,
  );
  return null;
}

function formatInfosAsLogs(infos, testTitle = null) {
  if (!infos || infos.length === 0) return "";
  const lines = infos
    .filter((info) => {
      if (!testTitle || !info.test) return true;
      return info.test === testTitle;
    })
    .map((info) => {
      const meta =
        info.meta && Object.keys(info.meta).length > 0
          ? " " + JSON.stringify(info.meta)
          : "";
      const testPart = info.test ? `(${info.test})` : "";
      const flowPart = info.flow ? `[${info.flow}]` : "";
      return `[INFO] ${info.time} ${testPart} ${flowPart} - ${info.message}${meta}`;
    });
  return lines.join("\n");
}

/**
 * Build a clear start→finish log block for one testcase so the email is easy to scan.
 */
function buildStructuredTestLog({ title, status, retry, durationMs, rawLogs, errorDetails, warnings }) {
  const statusUpper = String(status || "unknown").toUpperCase();
  const retryNote = retry > 0 ? (status === "passed" ? ` (passed on retry #${retry})` : ` (after ${retry} retries)`) : "";
  const dur =
    typeof durationMs === "number" && durationMs > 0
      ? `${(durationMs / 1000).toFixed(1)}s`
      : "n/a";
  const header = [
    `========== TESTCASE STARTED ==========`,
    `Title : ${title}`,
    `Status: ${statusUpper}${retryNote}`,
    `Duration: ${dur}`,
    `======================================`,
  ].join("\n");

  const body = (rawLogs || "").trim();

  const footerParts = [
    `========== TESTCASE ENDED ============`,
    `Result: ${statusUpper}${retryNote}`,
  ];
  if (warnings && warnings.length) {
    footerParts.push(`Warnings (${warnings.length}): ${warnings.slice(0, 5).join(" | ")}`);
  }
  if (errorDetails) {
    footerParts.push(`Error: ${String(errorDetails).split("\n")[0].slice(0, 200)}`);
  }
  footerParts.push(`======================================`);

  return [header, body, footerParts.join("\n")].filter(Boolean).join("\n\n");
}

// ============================================================
// DIAGNOSTICS FOLDER MANAGEMENT
// ============================================================

function clearDiagnosticsFolder() {
  if (!fs.existsSync(DIAG_DIR)) {
    fs.mkdirSync(DIAG_DIR, { recursive: true });
    return;
  }
  try {
    const files = fs.readdirSync(DIAG_DIR);
    let removed = 0;
    for (const file of files) {
      const filePath = path.join(DIAG_DIR, file);
      try {
        if (fs.lstatSync(filePath).isDirectory()) {
          fs.rmSync(filePath, { recursive: true, force: true });
        } else {
          fs.unlinkSync(filePath);
        }
        removed++;
      } catch (e) {
        console.warn(`  ⚠️ Could not remove ${file}: ${e.message}`);
      }
    }
    if (removed > 0) {
      console.log(
        `🧹 Diagnostics cleared: ${removed} stale file${removed !== 1 ? "s" : ""} from previous run`,
      );
    }
  } catch (err) {
    console.warn("⚠️ Failed to clear diagnostics folder:", err.message);
  }
}

// ============================================================
// CSS — clean, professional, email-client-safe
// ============================================================

function getReportStyles() {
  return `
    <style type="text/css">
        body, table, td, div, p, a { -webkit-text-size-adjust:100%; -ms-text-size-adjust:100%; }
        img { -ms-interpolation-mode: bicubic; }

        @keyframes fadeInUp {
            from { opacity: 0; transform: translateY(6px); }
            to   { opacity: 1; transform: translateY(0); }
        }
        .anim-row { animation: fadeInUp 0.35s ease-out both; }

        details summary::-webkit-details-marker { display: none; }
        details summary { list-style: none; }

        .log-container { width: 100% !important; max-width: 100% !important; overflow: visible; }
        .log-container pre.log-pre {
            white-space: pre !important;
            overflow-x: auto !important;
            overflow-y: auto !important;
            word-break: break-all;
            -webkit-overflow-scrolling: touch;
            min-width: 0;
            width: 100%;
            tab-size: 4;
        }

        @media only screen and (max-width: 520px) {
            .resp-hide { display: none !important; width: 0 !important; padding: 0 !important; font-size: 0 !important; line-height: 0 !important; max-height: 0 !important; overflow: hidden !important; }
            .resp-show { display: block !important; width: 100% !important; max-width: 100% !important; overflow: visible !important; }
            .resp-stack { display: block !important; width: 100% !important; float: left !important; }
            .resp-full { width: 100% !important; max-width: 100% !important; display: block !important; }
            .resp-center { text-align: center !important; }
            .resp-pad { padding-left: 14px !important; padding-right: 14px !important; }
            .resp-pad-sm { padding-left: 10px !important; padding-right: 10px !important; }
            .r-header-pad { padding-top: 22px !important; padding-bottom: 18px !important; }
            .r-title { font-size: 16px !important; letter-spacing: 1px !important; }
            .r-sub { font-size: 9px !important; letter-spacing: 0.5px !important; }
            .r-url { font-size: 9px !important; }
            .r-time-val { font-size: 13px !important; }
            .r-time-lbl { font-size: 8px !important; }
            .r-meta { font-size: 8px !important; }
            .r-metric-val { font-size: 14px !important; }
            .r-metric-lbl { font-size: 7px !important; }
            .r-metric-sub { font-size: 7px !important; }
            .r-card-pad { padding: 10px 8px !important; }
            .r-stat-num { font-size: 20px !important; }
            .r-stat-emoji { font-size: 15px !important; }
            .r-stat-lbl { font-size: 8px !important; letter-spacing: 0.5px !important; }
            .r-stat-pct { font-size: 10px !important; }
            .r-stat-pad { padding-top: 10px !important; padding-bottom: 10px !important; }
            .r-section { font-size: 11px !important; padding-left: 14px !important; padding-right: 14px !important; }
            .r-th { font-size: 7px !important; padding: 8px 10px !important; }
            .r-td { padding: 8px 10px !important; }
            .r-test-name { font-size: 10px !important; }
            .r-file-chip { font-size: 7px !important; }
            .r-pre { font-size: 7px !important; padding: 8px !important; }
            .r-detail-pad { padding: 8px !important; }
            .r-legend { font-size: 7px !important; }
            .r-footer { font-size: 7px !important; letter-spacing: 0.3px !important; }
            .log-container details { margin-left: 0 !important; margin-right: 0 !important; padding-left: 0 !important; padding-right: 0 !important; }
            .log-container details summary { padding-left: 6px !important; padding-right: 6px !important; font-size: 7px !important; }
            .log-container details[open] pre { max-height: 300px !important; font-size: 6.5px !important; padding: 6px !important; }
        }
    </style>`;
}

// ============================================================
// HTML BUILDERS
// ============================================================

function buildHeader(logoCid) {
  return `
    <table width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND.navy};">
        <tr>
            <td align="center" style="padding:30px 20px 0 20px;" class="r-header-pad">
                <img src="cid:${logoCid}" alt="${PROJECT_NAME}" width="56" style="width:56px; height:auto; border:0; border-radius:10px; display:block;" />
            </td>
        </tr>
        <tr>
            <td align="center" style="padding:16px 20px 0 20px;">
                <div style="font-family:'Segoe UI',Arial,sans-serif; font-size:10px; font-weight:700; color:#7DD3C0; letter-spacing:3px; text-transform:uppercase;">QA Automation Report</div>
            </td>
        </tr>
        <tr>
            <td align="center" style="padding:6px 20px 0 20px;">
                <h1 class="r-title" style="margin:0; font-family:'Segoe UI',Arial,sans-serif; font-size:20px; font-weight:700; color:#FFFFFF; letter-spacing:0.2px;">
                    ${PROJECT_NAME}
                </h1>
            </td>
        </tr>
        <tr>
            <td align="center" style="padding:6px 20px 0 20px;">
                <div class="r-url" style="font-family:'Segoe UI',Arial,sans-serif; font-size:11px; color:#93C5FD;">${PROJECT_SUBTITLE}</div>
            </td>
        </tr>
        <tr>
            <td align="center" style="padding:16px 20px 0 20px;">
                <p class="anim-row r-sub" style="margin:0; font-family:'Segoe UI',Arial,sans-serif; font-size:10px; color:#9FB2C8; letter-spacing:1.5px;">
                    END-TO-END VALIDATION &nbsp;·&nbsp; PLAYWRIGHT &nbsp;·&nbsp; NODE.JS
                </p>
            </td>
        </tr>
        <tr>
            <td align="center" style="padding:16px 20px 0 20px;">
                <table cellpadding="0" cellspacing="0"><tr>
                    <td style="width:48px; height:3px; background:${BRAND.teal}; border-radius:3px;"></td>
                </tr></table>
            </td>
        </tr>
        <tr><td style="height:24px; line-height:24px; font-size:1px;">&nbsp;</td></tr>
    </table>`;
}

function buildTimeBar(time, wallClock, totalDuration, totalTests, workers) {
  const savings =
    wallClock !== "—" && totalDuration !== "—"
      ? (() => {
          const wcMatch = wallClock.match(/(\d+)m\s*(\d+)s/);
          const tdMatch = totalDuration.match(/(\d+)m\s*(\d+)s/);
          if (wcMatch && tdMatch) {
            const wcSec = parseInt(wcMatch[1]) * 60 + parseInt(wcMatch[2]);
            const tdSec = parseInt(tdMatch[1]) * 60 + parseInt(tdMatch[2]);
            const diff = tdSec - wcSec;
            return diff > 0 ? formatDuration(diff * 1000) : null;
          }
          return null;
        })()
      : null;

  return `
    <table width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND.card}; border-bottom:1px solid ${BRAND.line};">
        <tr>
            <td style="padding:20px 24px;" class="resp-pad">
                <table width="100%" cellpadding="0" cellspacing="0">
                    <tr>
                        <td width="50%" valign="top" class="resp-stack">
                            <table cellpadding="0" cellspacing="0" width="100%">
                                <tr><td style="font-family:'Segoe UI',Arial,sans-serif; font-size:10px; color:${BRAND.faint}; text-transform:uppercase; letter-spacing:1.5px; padding-bottom:6px;" class="r-time-lbl">Run Completed</td></tr>
                                <tr><td style="font-family:'Segoe UI',Arial,sans-serif; font-size:16px; color:${BRAND.ink}; font-weight:700;" class="r-time-val">${time.local}</td></tr>
                                <tr><td style="font-family:'Segoe UI',Arial,sans-serif; font-size:10px; color:${BRAND.faint}; padding-top:3px;" class="r-meta">${time.utc}</td></tr>
                            </table>
                        </td>
                        <td width="50%" valign="top" align="right" class="resp-stack resp-center">
                            <table cellpadding="0" cellspacing="0" width="100%">
                                <tr><td style="font-family:'Segoe UI',Arial,sans-serif; font-size:10px; color:${BRAND.faint}; text-transform:uppercase; letter-spacing:1.5px; padding-bottom:6px;" class="r-time-lbl">Duration</td></tr>
                                <tr><td style="font-family:'Segoe UI',Arial,sans-serif; font-size:16px; color:${BRAND.ink}; font-weight:700;" class="r-time-val">${wallClock}</td></tr>
                                <tr><td style="font-family:'Segoe UI',Arial,sans-serif; font-size:10px; color:${BRAND.faint}; padding-top:3px;" class="r-meta">
                                    ${totalTests} test${totalTests !== 1 ? "s" : ""} &nbsp;·&nbsp; ${workers} worker${workers !== 1 ? "s" : ""}
                                    ${savings ? ` &nbsp;·&nbsp; <span style="color:${BRAND.success}; font-weight:600;">saved ${savings}</span>` : ""}
                                </td></tr>
                            </table>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
        ${
          totalDuration !== "—"
            ? `
        <tr>
            <td style="padding:0 24px 18px 24px;" class="resp-pad">
                <table width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND.neutralBg}; border-radius:10px; border:1px solid ${BRAND.line}; overflow:hidden;">
                    <tr>
                        <td width="33%" valign="middle" style="padding:12px 14px;" class="r-card-pad">
                            <div style="font-family:'Segoe UI',Arial,sans-serif; font-size:9px; color:${BRAND.faint}; text-transform:uppercase; letter-spacing:1.5px; margin-bottom:3px;" class="r-metric-lbl">Wall-Clock</div>
                            <div style="font-family:'Segoe UI',Arial,sans-serif; font-size:15px; color:${BRAND.ink}; font-weight:700;" class="r-metric-val">${wallClock}</div>
                            <div style="font-family:'Segoe UI',Arial,sans-serif; font-size:8px; color:${BRAND.faint}; margin-top:2px;" class="r-metric-sub">Actual elapsed</div>
                        </td>
                        <td width="34%" valign="middle" style="padding:12px 14px; border-left:1px solid ${BRAND.line}; border-right:1px solid ${BRAND.line};" align="center" class="r-card-pad">
                            <div style="font-family:'Segoe UI',Arial,sans-serif; font-size:9px; color:${BRAND.faint}; text-transform:uppercase; letter-spacing:1.5px; margin-bottom:3px;" class="r-metric-lbl">Cumulative</div>
                            <div style="font-family:'Segoe UI',Arial,sans-serif; font-size:15px; color:${BRAND.accent}; font-weight:700;" class="r-metric-val">${totalDuration}</div>
                            <div style="font-family:'Segoe UI',Arial,sans-serif; font-size:8px; color:${BRAND.faint}; margin-top:2px;" class="r-metric-sub">Sum of all tests</div>
                        </td>
                        <td width="33%" valign="middle" style="padding:12px 14px;" align="right" class="r-card-pad">
                            <div style="font-family:'Segoe UI',Arial,sans-serif; font-size:9px; color:${BRAND.faint}; text-transform:uppercase; letter-spacing:1.5px; margin-bottom:3px;" class="r-metric-lbl">Parallelism</div>
                            <div style="font-family:'Segoe UI',Arial,sans-serif; font-size:15px; color:${BRAND.ink}; font-weight:700;" class="r-metric-val">${workers}x</div>
                            <div style="font-family:'Segoe UI',Arial,sans-serif; font-size:8px; color:${BRAND.faint}; margin-top:2px;" class="r-metric-sub">Concurrent workers</div>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>`
            : ""
        }
    </table>`;
}

function buildStatsBar(stats, totalTests) {
  // Director summary: Passed | Passed with Warning | Failed | Skipped
  const cleanPassed = stats.passed || 0;
  const passWarn = stats.passed_with_warning || 0;
  const failed = stats.failed || 0;
  const skipped = (stats.skipped || 0) + (stats.skipped_logic_tests || 0);

  const pPct = totalTests > 0 ? Math.round((cleanPassed / totalTests) * 100) : 0;
  const pwPct = totalTests > 0 ? Math.round((passWarn / totalTests) * 100) : 0;
  const fPct = totalTests > 0 ? Math.round((failed / totalTests) * 100) : 0;
  const sPct = totalTests > 0 ? Math.round((skipped / totalTests) * 100) : 0;

  function statCard(num, label, pct, color, bgColor, borderColor, active) {
    const dc = BRAND.faint;
    const dbg = BRAND.neutralBg;
    const dbc = BRAND.line;
    const c = active ? color : dc;
    const bg = active ? bgColor : dbg;
    const bc = active ? borderColor : dbc;
    return `
        <td width="25%" align="center" valign="top" style="padding:0 3px;">
            <table width="100%" cellpadding="0" cellspacing="0" style="background:${bg}; border:1px solid ${bc}; border-radius:10px; overflow:hidden;">
                <tr><td align="center" style="padding-top:14px; padding-bottom:4px;"><div style="width:8px; height:8px; border-radius:50%; background:${c}; margin:0 auto; display:inline-block;" class="r-stat-emoji"></div></td></tr>
                <tr><td align="center" style="padding-bottom:1px;"><div class="r-stat-num" style="display:inline-block; font-family:'Segoe UI',Arial,sans-serif; font-size:24px; font-weight:800; color:${c}; line-height:1.2;">${num}</div></td></tr>
                <tr><td align="center" style="padding-bottom:1px;"><span style="font-family:'Segoe UI',Arial,sans-serif; font-size:8px; color:${c}; text-transform:uppercase; letter-spacing:0.8px; font-weight:700;" class="r-stat-lbl">${label}</span></td></tr>
                <tr><td align="center" style="padding-bottom:12px;" class="r-stat-pad"><span style="font-family:'Segoe UI',Arial,sans-serif; font-size:11px; color:${c}; font-weight:600;" class="r-stat-pct">${pct}%</span></td></tr>
            </table>
        </td>`;
  }

  const bars = [];
  if (pPct > 0)
    bars.push(`<div style="height:100%; width:${pPct}%; background:${BRAND.success}; float:left;"></div>`);
  if (pwPct > 0)
    bars.push(`<div style="height:100%; width:${pwPct}%; background:${BRAND.warning}; float:left;"></div>`);
  if (fPct > 0)
    bars.push(`<div style="height:100%; width:${fPct}%; background:${BRAND.danger}; float:left;"></div>`);
  if (sPct > 0)
    bars.push(`<div style="height:100%; width:${sPct}%; background:${BRAND.neutral}; float:left;"></div>`);

  return `
    <table width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND.card}; border-bottom:1px solid ${BRAND.line};">
        <tr><td style="padding:18px 16px 8px 16px;" class="resp-pad-sm">
            <table width="100%" cellpadding="0" cellspacing="0"><tr>
                ${statCard(cleanPassed, "Passed", pPct, BRAND.success, BRAND.successBg, BRAND.successLine, cleanPassed > 0)}
                ${statCard(passWarn, "Pass + Warn", pwPct, BRAND.warning, BRAND.warningBg, BRAND.warningLine, passWarn > 0)}
                ${statCard(failed, "Failed", fPct, BRAND.danger, BRAND.dangerBg, BRAND.dangerLine, failed > 0)}
                ${statCard(skipped, "Skipped", sPct, BRAND.neutral, BRAND.neutralBg, BRAND.neutralLine, skipped > 0)}
            </tr></table>
        </td></tr>
        <tr><td style="padding:4px 20px 18px 20px;" class="resp-pad-sm">
            <table width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND.neutralBg}; border-radius:6px; overflow:hidden; height:8px;">
                <tr><td style="padding:0; border:none;"><div style="height:8px; width:100%; position:relative; overflow:hidden; border-radius:6px;">${bars.join("")}</div></td></tr>
            </table>
            <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:6px;">
                <tr>
                    <td style="font-family:'Segoe UI',Arial,sans-serif; font-size:8px; color:${BRAND.faint};" class="r-legend">
                        <span style="color:${BRAND.success};">■</span> Pass &nbsp; <span style="color:${BRAND.warning};">■</span> Pass+Warn &nbsp; <span style="color:${BRAND.danger};">■</span> Fail &nbsp; <span style="color:${BRAND.neutral};">■</span> Skip
                    </td>
                    <td align="right" style="font-family:'Segoe UI',Arial,sans-serif; font-size:8px; color:${BRAND.faint};" class="r-legend">${totalTests} total</td>
                </tr>
            </table>
        </td></tr>
    </table>`;
}

function buildSectionTitle(title) {
  return `
    <table width="100%" cellpadding="0" cellspacing="0">
        <tr><td style="padding:20px 24px 10px 24px; font-family:'Segoe UI',Arial,sans-serif; font-size:11px; font-weight:800; color:${BRAND.ink}; text-transform:uppercase; letter-spacing:1.5px; border-bottom:2px solid ${BRAND.navy}; " class="r-section">${title}</td></tr>
    </table>`;
}

function buildFooter() {
  return `
    <table width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND.navy};">
        <tr><td style="height:1px; line-height:1px; font-size:1px; background:${BRAND.teal};">&nbsp;</td></tr>
        <tr><td align="center" style="padding:18px 20px 4px 20px; font-family:'Segoe UI',Arial,sans-serif; font-size:11px; color:#E2E8F0; font-weight:600;">${PROJECT_NAME} QA</td></tr>
        <tr><td align="center" style="padding:0 20px 2px 20px; font-family:'Segoe UI',Arial,sans-serif; font-size:9px; color:#93C5FD;">${PROJECT_SUBTITLE}</td></tr>
        <tr><td align="center" style="padding:6px 20px 4px 20px; font-family:'Segoe UI',Arial,sans-serif; font-size:9px; color:#8CA0B8; letter-spacing:1px;" class="r-footer">AUTOMATED E2E &nbsp;·&nbsp; PLAYWRIGHT &nbsp;·&nbsp; NODE.JS</td></tr>
        <tr><td align="center" style="padding:4px 20px 18px 20px; font-family:'Segoe UI',Arial,sans-serif; font-size:8px; color:#5E7391;" class="r-footer">This is an automated message — please do not reply.</td></tr>
    </table>`;
}

function wrapBody(inner) {
  return `
    <!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">${getReportStyles()}</head>
    <body style="margin:0; padding:0; background-color:${BRAND.bg}; -webkit-text-size-adjust:100%; -ms-text-size-adjust:100%;">
        <div style="background:${BRAND.bg}; padding:16px 6px; font-family:'Segoe UI',Arial,sans-serif;">
            <table width="100%" cellpadding="0" cellspacing="0" align="center">
                <tr><td align="center">
                    <table width="100%" cellpadding="0" cellspacing="0" style="max-width:820px; background:${BRAND.card}; border-radius:12px; overflow:hidden; border:1px solid ${BRAND.line}; box-shadow:0 2px 14px rgba(15,23,42,0.06);">
                        ${inner}
                    </table>
                </td></tr>
            </table>
        </div>
    </body></html>`;
}

// ============================================================
// FULL REPORT — input for failure-report.cjs
// ============================================================

/** Every diagnostics record of this test (all attempts), without memory snapshots. */
function readRawDiagnostics(title) {
  if (!fs.existsSync(DIAG_DIR)) return [];
  return fs
    .readdirSync(DIAG_DIR)
    .filter((name) => /^shard-\d+\.json$/.test(name))
    .flatMap((name) => {
      try {
        const records = JSON.parse(fs.readFileSync(path.join(DIAG_DIR, name), "utf-8"));
        return Array.isArray(records) ? records : [];
      } catch {
        return []; // already reported by readDiagnostics()
      }
    })
    .filter((r) => r.testName?.endsWith(title) && !/browser-memory/i.test(`${r.source} ${r.message}`));
}

function toReportItem(item, results, outputs) {
  const { test, tcInfo } = item;
  const attempts = results.map((result, index) => ({
    number: index + 1,
    result,
    status: result.status,
    duration: result.duration || 0,
    errors: (result.errors?.length ? result.errors : [result.error].filter(Boolean)).map((e) => ({
      message: stripAnsi(e.message || e.value || "Unknown error"),
      stack: stripAnsi(e.stack || ""),
      snippet: stripAnsi(e.snippet || ""),
    })),
    log: stripAnsi(outputs.get(result)?.join("") || extractTerminalOutput(result)),
  }));
  const diagnostics = readRawDiagnostics(test.title);
  // "playwright-test" repeats the test's own error, which is already shown.
  const diagErrors = groupMessages(
    diagnostics.filter((d) => d.severity === "error" && d.source !== "playwright-test"),
  );
  const state = item.isFailure
    ? "FAIL"
    : item.isTestSkipped || item.hasSkippedLogic
      ? "SKIPPED"
      : item.hadRetry
        ? "FLAKY"
        : item.hasWarning
          ? "WARNING"
          : diagErrors.length
            ? "ERROR"
            : "PASS";

  const evidence = [];
  const notes = [];
  if (state !== "PASS" && !item.isTestSkipped) {
    const key = safeFilePart(tcInfo.tcId || test.title).slice(0, 60);
    // Failing attempts show the problem; warnings / errors of a passed test are in its last attempt.
    const relevant = attempts.filter((a) => a.status !== "passed" || (a === attempts.at(-1) && (state !== "FLAKY" || item.hasWarning)));
    const used = new Set();
    for (const attempt of relevant) {
      const prefix = attempts.length > 1 ? `${key}_attempt-${attempt.number}` : key;
      const found = collectTcEvidence(attempt.result, prefix);
      for (const [kind, files] of [["image", found.images], ["video", found.videos]]) {
        for (const file of files) {
          let name = file.name;
          for (let n = 2; used.has(name); n++) name = file.name.replace(/(\.\w+)$/, `-${n}$1`);
          used.add(name);
          evidence.push({ ...file, name, kind });
        }
      }
      notes.push(...found.unavailable.map((n) => (attempts.length > 1 ? `Attempt ${attempt.number}: ${n}` : n)));
    }
  }

  return {
    id: tcInfo.tcId || test.title,
    title: test.title,
    spec: test.location ? `${path.basename(test.location.file)}:${test.location.line}` : "—",
    state,
    duration: attempts.reduce((sum, a) => sum + a.duration, 0),
    attempts,
    warnings: groupMessages(item.allWarnings.map((message) => ({ message, source: "" }))),
    diagErrors,
    skippedSteps: item.allSkippedSteps.map((step) => `${step.reason || step}${step.flow ? ` [${step.flow}]` : ""}`),
    diagnostics,
    evidence,
    notes,
  };
}

// ============================================================
// REPORTER
// ============================================================

class EmailReporter {
  constructor() {
    this.testRuns = new Map();
    this.outputs = new Map();
    this.stats = {
      passed: 0,                 // clean pass (incl. retry→pass, no real warnings)
      passed_with_warning: 0,    // Playwright passed + real product warnings
      failed: 0,
      skipped: 0,
      skipped_logic_tests: 0,
    };
    this.workers = 1;
  }

  onBegin(config, suite) {
    this.workers = config.workers || 1;
    if (!process.env.CI) clearDiagnosticsFolder();
    if (EMAIL_DRY_RUN) fs.rmSync(EMAIL_PREVIEW_DIR, { recursive: true, force: true });
  }

  onTestEnd(test, result) {
    const run = this.testRuns.get(test.id) || { test, results: [] };
    run.results.push(result); // every attempt: a retry must not hide the first error
    run.result = result;
    this.testRuns.set(test.id, run);
  }

  // stdout and stderr in the order they were printed
  onStdOut(chunk, test, result) {
    if (!result) return;
    if (!this.outputs.has(result)) this.outputs.set(result, []);
    this.outputs.get(result).push(String(chunk));
  }

  onStdErr(chunk, test, result) {
    this.onStdOut(chunk, test, result);
  }

  async onEnd() {
    const emailFailures = [];
    const allTests = [];
    for (const { test, result } of this.testRuns.values()) {
      const diag = readDiagnostics(test.testId, test.title);

      // Prefer real step logs (test-step / terminal) over browser-memory snapshots
      // so QA sees Step N / ✅ checks — same style as the reference project email.
      let rawLogs = "";

      const isUsefulInfo = (info) => {
        const src = String(info?.meta?.source || info?.flow || "");
        const msg = String(info?.message || "");
        if (/browser-memory/i.test(src) || /browser-memory/i.test(msg)) return false;
        if (/JSHeapUsedSize|phase":"page-open"|phase":"test-end"/i.test(msg)) return false;
        return true;
      };

      if (diag && Array.isArray(diag.infos) && diag.infos.length > 0) {
        const stepInfos = diag.infos.filter(isUsefulInfo);
        if (stepInfos.length > 0) {
          rawLogs = stripAnsi(formatInfosAsLogs(stepInfos, test.title));
        }
      }

      const terminalOut = extractTerminalOutput(result);
      if (terminalOut) {
        const filtered = stripAnsi(
          filterTerminalLogsForTest(terminalOut, test.title),
        );
        const terminalUseful = filtered
          .split("\n")
          .filter((line) => {
            if (/browser-memory/i.test(line)) return false;
            if (/JSHeapUsedSize|phase":"page-open"|phase":"test-end"/i.test(line))
              return false;
            return true;
          })
          .join("\n")
          .trim();

        if (terminalUseful) {
          const terminalLines = terminalUseful.split("\n").filter((l) => l.trim());
          const diagLines = rawLogs ? rawLogs.split("\n").filter((l) => l.trim()) : [];
          if (terminalLines.length >= diagLines.length) {
            rawLogs = terminalUseful;
          } else if (diagLines.length > 0) {
            const seen = new Set(diagLines.map((l) => l.trim()));
            const extra = terminalLines.filter((l) => !seen.has(l.trim()));
            if (extra.length) rawLogs = rawLogs + "\n" + extra.join("\n");
          } else {
            rawLogs = terminalUseful;
          }
        }
      }

      if (
        diag &&
        diag.browserConsole &&
        diag.browserConsole.length > 0 &&
        (diag.errors?.length > 0 || diag.warnings?.length > 0)
      ) {
        const browserLogs = stripAnsi(
          diag.browserConsole
            .filter((line) => {
              if (/browser-memory/i.test(line)) return false;
              if (/backtrace\.io|fonts\.(googleapis|gstatic)/i.test(line))
                return false;
              return true;
            })
            .join("\n"),
        );
        if (browserLogs.trim()) {
          rawLogs = rawLogs
            ? rawLogs + "\n\n[BROWSER CONSOLE]\n" + browserLogs
            : "[BROWSER CONSOLE]\n" + browserLogs;
        }
      }

      let errorDetails = null;
      if (result.error) {
        errorDetails = "Error: " + result.error.message;
        if (result.error.stack) errorDetails += "\n\n" + result.error.stack;
      } else if (
        result.status !== "passed" &&
        diag &&
        diag.errors &&
        diag.errors.length > 0
      ) {
        // Only surface DIAG errors when the final status is not a clean pass.
        errorDetails = diag.errors
          .map((e) => {
            const meta = e.meta ? " " + JSON.stringify(e.meta) : "";
            return `[ERROR] ${e.time} - ${e.message}${meta}`;
          })
          .join("\n");
      }
      if (errorDetails) errorDetails = stripAnsi(errorDetails);

      // Structured start→finish block so each testcase is easy to read in the email.
      const structured = buildStructuredTestLog({
        title: test.title,
        status: result.status,
        retry: result.retry || 0,
        durationMs: result.duration,
        rawLogs: stripAnsi(rawLogs),
        errorDetails,
        warnings: [], // filled after realWarnings is computed; re-applied below
      });
      // Keep generous per-test logs (start banner + body + end banner).
      let logs = truncateText(structured, 900);
      const logLineCount = logs
        ? logs.split("\n").filter((l) => l.trim()).length
        : 0;

      let allWarnings = diag
        ? [...new Set(diag.warnings.map((w) => w.message))]
        : [];
      if (allWarnings.length === 0) {
        const terminalOut = extractTerminalOutput(result);
        if (terminalOut) {
          const terminalWarnings = extractAllWarnings(terminalOut, test.title);
          if (terminalWarnings.length > 0) {
            allWarnings = terminalWarnings;
            console.log(
              `[REPORTER] Using ${terminalWarnings.length} warnings from terminal fallback for: ${test.title}`,
            );
          }
        }
      }

      let allSkippedSteps = diag && diag.skippedSteps ? diag.skippedSteps : [];
      if (allSkippedSteps.length === 0) {
        const terminalOut = extractTerminalOutput(result);
        if (terminalOut) {
          const lines = terminalOut.split("\n");
          const skippedFromTerminal = [];
          for (const line of lines) {
            if (
              test.title &&
              line.includes("(") &&
              !line.includes(`(${test.title})`)
            ) {
              continue;
            }
            const m = line.match(/\[SKIPPED\].*?-\s*(.+)/);
            if (m)
              skippedFromTerminal.push({ reason: m[1].trim(), flow: null });
          }
          if (skippedFromTerminal.length > 0) {
            allSkippedSteps = skippedFromTerminal;
            console.log(
              `[REPORTER] Using ${skippedFromTerminal.length} skipped steps from terminal fallback for: ${test.title}`,
            );
          }
        }
      }

      // Final status priority: FAILED → SKIPPED → PASSED WITH WARNING → PASSED
      // Retry recovered (fail then pass) counts as PASSED for director; hadRetry for QA only.
      const isFailure =
        ["failed", "timedOut", "interrupted"].includes(result.status);
      const isTestSkipped = result.status === "skipped";
      const isPassedFinal = result.status === "passed";
      const hadRetry = (result.retry || 0) > 0;

      // Infrastructure / tooling noise — never becomes product warnings.
      const NOISE_WARN = [
        /backtrace\.io/i,
        /fonts\.(googleapis|gstatic)\.com/i,
        /Tracing has been already started/i,
        /save video/i,
        /Must start tracing/i,
        /Target page, context or browser has been closed/i,
        /No target with given id/i,
        /Memory snapshot unavailable/i,
        /newCDPSession/i,
        /Protocol error/i,
        /net::ERR_ABORTED/i,
        /browser-memory/i,
        /JSHeapUsedSize/i,
      ];
      const realWarnings = (allWarnings || []).filter(
        (w) => !NOISE_WARN.some((re) => re.test(String(w))),
      );
      allWarnings = realWarnings;

      const hasWarning = realWarnings.length > 0;
      const hasSkippedLogic = allSkippedSteps.length > 0;

      console.log(
        `[REPORTER] ${test.title}: status=${result.status} retry=${result.retry || 0} failure=${isFailure} hasWarning=${hasWarning}(${realWarnings.length}) hasSkippedLogic=${hasSkippedLogic}(${allSkippedSteps.length}) diag=${diag ? "found" : "NULL"}`,
      );

      // Director counts — mutually exclusive buckets.
      if (isFailure) {
        this.stats.failed++;
      } else if (isTestSkipped || hasSkippedLogic) {
        if (isTestSkipped) this.stats.skipped++;
        else this.stats.skipped_logic_tests++;
      } else if (isPassedFinal && hasWarning) {
        this.stats.passed_with_warning++;
      } else if (isPassedFinal) {
        this.stats.passed++; // includes retry→pass (hadRetry internal only)
      } else if (hasWarning) {
        this.stats.passed_with_warning++;
      } else {
        this.stats.skipped++;
      }

      // Rebuild structured log with final status + real warnings.
      logs = truncateText(
        buildStructuredTestLog({
          title: test.title,
          status: result.status,
          retry: result.retry || 0,
          durationMs: result.duration,
          rawLogs: stripAnsi(rawLogs),
          errorDetails,
          warnings: allWarnings,
        }),
        900,
      );
      const logLineCountFinal = logs
        ? logs.split("\n").filter((l) => l.trim()).length
        : 0;

      const tcInfo = parseTcTitle(test.title);

      allTests.push({
        test,
        result,
        tcInfo,
        logs,
        logLineCount: logLineCountFinal,
        errorDetails,
        allWarnings,
        allSkippedSteps,
        hasWarning,
        hasSkippedLogic,
        isFailure,
        isTestSkipped,
        isPassedFinal,
        hadRetry,
        // Director / badge: final Playwright status only.
        isPassed: isPassedFinal,
        duration: result.duration || 0,
      });
    }

    // ============================================================
    // TIME CALCULATIONS
    // ============================================================
    const completionDate = new Date();
    const time = formatCompletionTime(completionDate);
    const totalTests =
      this.stats.passed +
      this.stats.passed_with_warning +
      this.stats.failed +
      this.stats.skipped_logic_tests +
      this.stats.skipped;

    let earliestStart = Infinity;
    let latestEnd = 0;
    let totalMs = 0;
    for (const item of allTests) {
      totalMs += item.duration;
      const start = item.result.startTime
        ? new Date(item.result.startTime).getTime()
        : 0;
      const end = start + item.duration;
      if (start > 0 && start < earliestStart) earliestStart = start;
      if (end > latestEnd) latestEnd = end;
    }
    const wallClockMs =
      earliestStart < Infinity && latestEnd > 0
        ? latestEnd - earliestStart
        : totalMs;
    const wallClock = formatDuration(wallClockMs);
    const totalDuration = formatDuration(totalMs);
    const workers = this.workers;

    // Inbox status emoji — priority: fail > warn > skip > all-pass
    // so the subject line is scannable in Gmail / Outlook without opening.
    const skippedTotal =
      (this.stats.skipped || 0) + (this.stats.skipped_logic_tests || 0);
    const statusEmoji =
      this.stats.failed > 0
        ? "❌"
        : this.stats.passed_with_warning > 0
          ? "⚠️"
          : skippedTotal > 0
            ? "⏭️"
            : "✅";

    // ============================================================
    // EMAIL 1: Daily Summary
    // ============================================================
    if (process.env.DAILY_REPORT_EMAILS?.trim()) {
      let summaryLabel, summaryColor, summaryBg, summaryLine;
      if (this.stats.failed > 0) {
        summaryLabel = "Failures Detected";
        summaryColor = BRAND.danger;
        summaryBg = BRAND.dangerBg;
        summaryLine = BRAND.dangerLine;
      } else if (this.stats.passed_with_warning > 0) {
        summaryLabel = "Passed With Warnings";
        summaryColor = BRAND.warning;
        summaryBg = BRAND.warningBg;
        summaryLine = BRAND.warningLine;
      } else if (skippedTotal > 0) {
        summaryLabel = "Skipped Steps Found";
        summaryColor = BRAND.skip;
        summaryBg = BRAND.skipBg;
        summaryLine = BRAND.skipLine;
      } else {
        summaryLabel = "All Tests Passed";
        summaryColor = BRAND.success;
        summaryBg = BRAND.successBg;
        summaryLine = BRAND.successLine;
      }

      const subject =
        this.stats.failed > 0
          ? `${statusEmoji}[${PROJECT_NAME} QA] ${this.stats.failed} Failed · ${this.stats.passed_with_warning} Pass+Warn · ${skippedTotal} Skipped`
          : this.stats.passed_with_warning > 0
            ? `${statusEmoji}[${PROJECT_NAME} QA] ${this.stats.passed_with_warning} Passed with Warning · ${this.stats.passed} Passed`
            : skippedTotal > 0
              ? `${statusEmoji}[${PROJECT_NAME} QA] ${skippedTotal} Skipped · ${this.stats.passed} Passed`
              : `${statusEmoji}[${PROJECT_NAME} QA] All ${this.stats.passed} Tests Passed`;

      const html = wrapBody(`
                ${buildHeader(LOGO_CID)}
                ${buildTimeBar(time, wallClock, totalDuration, totalTests, workers)}
                ${buildStatsBar(this.stats, totalTests)}
                <table width="100%" cellpadding="0" cellspacing="0">
                    <tr><td style="padding:14px 20px 22px 20px;" class="resp-pad">
                        <table width="100%" cellpadding="0" cellspacing="0" style="background:${summaryBg}; border:1px solid ${summaryLine}; border-radius:10px; overflow:hidden;">
                            <tr><td align="center" style="padding:16px 16px; font-family:'Segoe UI',Arial,sans-serif;">
                                <div style="font-size:12px; font-weight:800; color:${summaryColor}; letter-spacing:1.5px; text-transform:uppercase;">${summaryLabel}</div>
                                <div style="font-size:9px; color:${BRAND.muted}; margin-top:6px;">
                                    ${this.stats.passed} passed &nbsp;·&nbsp; ${this.stats.passed_with_warning} passed with warning &nbsp;·&nbsp; ${this.stats.failed} failed &nbsp;·&nbsp; ${skippedTotal} skipped
                                </div>
                            </td></tr>
                        </table>
                    </td></tr>
                </table>
                ${buildFooter()}
            `);

      try {
        await this._sendMail(
          process.env.DAILY_REPORT_EMAILS,
          subject,
          "",
          html,
          [],
        );
        console.log(`📧 Daily summary sent`);
      } catch (err) {
        console.error("❌ Failed daily summary:", err);
        emailFailures.push({ type: "daily-summary", error: err.message || String(err) });
      }
    }

    // ============================================================
    // EMAIL 2: Full report — sent after EVERY run. All passed: results + logs.
    // Failure / warning / error: also messages, screenshots and videos.
    // Extra emails only when screenshots / videos do not fit into one.
    // ============================================================
    if (process.env.FAILURE_ALERT_EMAILS?.trim() || EMAIL_DRY_RUN) {
      let emails = [];
      try {
        const items = allTests.map((item) =>
          toReportItem(item, this.testRuns.get(item.test.id).results, this.outputs),
        );
        emails = buildReportEmails(items, {
          project: PROJECT_NAME,
          time,
          stats: this.stats,
          ui: {
            brand: BRAND,
            wrapBody,
            header: buildHeader(LOGO_CID),
            stats: buildTimeBar(time, wallClock, totalDuration, totalTests, workers) + buildStatsBar(this.stats, totalTests),
            sectionTitle: buildSectionTitle,
            footer: buildFooter(),
          },
        });
      } catch (err) {
        console.error("❌ Failed detailed report (could not be built):", err);
        emailFailures.push({ type: "full-report", error: err.message || String(err) });
      }
      for (const { subject, html, attachments } of emails) {
        try {
          await this._sendMail(process.env.FAILURE_ALERT_EMAILS, subject, "", html, attachments);
          console.log(`📧 Detailed report sent: ${subject} — ${attachments.length} file(s)`);
        } catch (err) {
          console.error(`❌ Failed detailed report "${subject}":`, err);
          emailFailures.push({ type: "full-report", error: err.message || String(err) });
        }
      }
    }

    if (emailFailures.length) {
      console.error(`❌ Email reporter finished with ${emailFailures.length} delivery failure(s).`);
      // Non-zero exit so CI can surface the failure in job status if desired.
      process.exitCode = 1;
    }
  }

  async _sendMail(to, subject, text, html, attachments = []) {
    // Defensive trim: GitHub Actions secrets frequently acquire trailing newlines
    // when pasted in the UI. nodemailer then fails DNS with EBADNAME / hostname "host\n".
    const smtpHost = (process.env.SMTP_HOST || "").trim();
    const smtpPort = (process.env.SMTP_PORT || "587").trim();
    const smtpUser = (process.env.SMTP_USER || "").trim();
    const smtpPass = (process.env.SMTP_PASS || "").trim();
    const smtpFrom = (process.env.SMTP_FROM || "").trim() || smtpUser;
    const smtpSecure = (process.env.SMTP_SECURE || "").trim().toLowerCase() === "true";
    const recipients = String(to || "")
      .split(/[,;]+/)
      .map((addr) => addr.trim())
      .filter(Boolean)
      .join(", ");

    if (!EMAIL_DRY_RUN) {
      if (!recipients) throw new Error("No email recipients configured");
      if (!smtpHost || !smtpUser || !smtpPass) {
        throw new Error("SMTP_HOST, SMTP_USER, and SMTP_PASS are required (after trim)");
      }
    }

    const transporter = EMAIL_DRY_RUN
      ? nodemailer.createTransport({ streamTransport: true, buffer: true })
      : nodemailer.createTransport({
          host: smtpHost,
          port: Number(smtpPort) || 587,
          secure: smtpSecure,
          auth: { user: smtpUser, pass: smtpPass },
        });

    const finalAttachments = [...attachments];

    if (fs.existsSync(LOGO_PATH)) {
      finalAttachments.push({
        filename: path.basename(LOGO_PATH),
        path: LOGO_PATH,
        cid: LOGO_CID,
        contentDisposition: "inline",
      });
      console.log(`[REPORTER] Logo attached from ${LOGO_PATH}`);
    } else {
      console.warn(`⚠️ Logo not found at ${LOGO_PATH}`);
    }

    console.log(
      `[REPORTER] Sending mail via ${smtpHost}:${smtpPort} (secure=${smtpSecure}) from=${smtpFrom} to=${recipients}`
    );

    if (EMAIL_DRY_RUN) {
      const info = await transporter.sendMail({
        from: smtpFrom || "dry-run@localhost",
        to: recipients || "dry-run@localhost",
        subject,
        text,
        html,
        attachments: finalAttachments,
      });
      fs.mkdirSync(EMAIL_PREVIEW_DIR, { recursive: true });
      const manifestPath = path.join(EMAIL_PREVIEW_DIR, "manifest.json");
      const manifest = fs.existsSync(manifestPath)
        ? JSON.parse(fs.readFileSync(manifestPath, "utf-8"))
        : [];
      const file = `${String(manifest.length + 1).padStart(2, "0")}-${safeFilePart(subject).slice(0, 80)}.eml`;
      fs.writeFileSync(path.join(EMAIL_PREVIEW_DIR, file), info.message);
      manifest.push({
        file,
        subject,
        attachments: attachments.map((a) => ({
          filename: a.filename,
          source: a.path || "generated",
          bytes: a.path ? fs.statSync(a.path).size : a.content.length,
        })),
      });
      fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
      console.log(`[REPORTER] DRY RUN — email written to ${path.join(EMAIL_PREVIEW_DIR, file)}`);
      return info;
    }

    try {
      const info = await transporter.sendMail({
        from: smtpFrom,
        to: recipients,
        subject,
        text,
        html,
        attachments: finalAttachments,
      });
      console.log(`[REPORTER] Mail accepted: ${info.messageId || "ok"}`);
      return info;
    } catch (err) {
      // Surface a clean, non-secret error for CI logs
      const code = err.code || err.responseCode || "";
      const msg = err.message || String(err);
      console.error(`[REPORTER] SMTP send failed code=${code} host=${smtpHost} msg=${msg}`);
      throw err;
    }
  }
}

module.exports = EmailReporter;
