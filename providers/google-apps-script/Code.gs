/**
 * FormBridge Google Apps Script provider — initial receiver implementation.
 *
 * Deploy as a Web App that executes as the owner. The Worker is the only
 * intended caller. Configure FORM_BRIDGE_HMAC_SECRET and SPREADSHEET_ID in
 * Script Properties. Never commit those values.
 *
 * The signature is carried inside the JSON envelope because Apps Script web
 * app doPost event objects do not expose arbitrary request headers.
 */

const MAX_CLOCK_SKEW_SECONDS = 300;
const MAX_BODY_LENGTH = 16384;
const REPLAY_CACHE_SECONDS = 600;

function doGet() {
  return jsonResponse({ success: true, service: "formbridge-google-provider" });
}

function doPost(event) {
  try {
    const raw = event && event.postData && event.postData.contents;
    if (typeof raw !== "string" || raw.length === 0 || raw.length > MAX_BODY_LENGTH) {
      return jsonResponse({ success: false, code: "INVALID_BODY" });
    }

    const envelope = JSON.parse(raw);
    if (!envelope || typeof envelope !== "object" || !envelope.payload) {
      return jsonResponse({ success: false, code: "INVALID_ENVELOPE" });
    }

    const properties = PropertiesService.getScriptProperties();
    const secret = properties.getProperty("FORM_BRIDGE_HMAC_SECRET");
    const spreadsheetId = properties.getProperty("SPREADSHEET_ID");
    if (!secret || !spreadsheetId) {
      return jsonResponse({ success: false, code: "PROVIDER_NOT_CONFIGURED" });
    }

    const timestamp = Number(envelope.timestamp);
    const nonce = String(envelope.nonce || "");
    const signature = String(envelope.signature || "");
    const now = Math.floor(Date.now() / 1000);

    if (!Number.isInteger(timestamp) || Math.abs(now - timestamp) > MAX_CLOCK_SKEW_SECONDS ||
        !/^[a-f0-9-]{32,64}$/i.test(nonce) || !/^[a-f0-9]{64}$/i.test(signature)) {
      return jsonResponse({ success: false, code: "INVALID_AUTHENTICATION" });
    }

    const canonical = String(timestamp) + "." + nonce + "." + JSON.stringify(envelope.payload);
    const expectedBytes = Utilities.computeHmacSha256Signature(canonical, secret);
    const expected = expectedBytes.map(function (byte) {
      return (byte + 256).toString(16).slice(-2);
    }).join("");

    if (!constantTimeEqual(expected, signature.toLowerCase())) {
      return jsonResponse({ success: false, code: "INVALID_AUTHENTICATION" });
    }

    // CacheService is best-effort replay friction, not a durable transactional
    // nonce store. The Worker also enforces idempotency; production threat
    // review must account for this Apps Script limitation.
    const cache = CacheService.getScriptCache();
    const replayKey = "nonce:" + nonce;
    const lock = LockService.getScriptLock();
    lock.waitLock(5000);
    try {
      if (cache.get(replayKey)) {
        return jsonResponse({ success: false, code: "REPLAY_DETECTED" });
      }
      cache.put(replayKey, "1", REPLAY_CACHE_SECONDS);
    } finally {
      lock.releaseLock();
    }

    const submission = validatePayload(envelope.payload);
    if (!submission) {
      return jsonResponse({ success: false, code: "VALIDATION_ERROR" });
    }

    const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
    const sheet = getOrCreateSheet(spreadsheet);
    const submissionId = Utilities.getUuid();
    const submittedAt = new Date();

    // Persist before attempting notification. Email failure must not erase a
    // submission that has already been accepted by the storage provider.
    sheet.appendRow([
      submissionId,
      submittedAt,
      submission.name,
      submission.email,
      submission.subject,
      submission.message,
      "formbridge-worker",
      "PENDING"
    ]);

    let notificationStatus = "FAILED";
    try {
      const ownerEmail = properties.getProperty("OWNER_EMAIL");
      if (ownerEmail) {
        MailApp.sendEmail({
          to: ownerEmail,
          subject: safeSubject("New FormBridge submission: " + submission.subject),
          htmlBody: buildNotificationHtml(submission, submissionId)
        });
        notificationStatus = "SENT";
      }
    } catch (mailError) {
      // Do not expose provider internals or visitor content in the response.
      console.error("Notification delivery failed for submission " + submissionId);
    }

    sheet.getRange(sheet.getLastRow(), 8).setValue(notificationStatus);
    return jsonResponse({
      success: true,
      submissionId: submissionId,
      notificationStatus: notificationStatus
    });
  } catch (error) {
    console.error("FormBridge provider request failed");
    return jsonResponse({ success: false, code: "PROVIDER_ERROR" });
  }
}

function validatePayload(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const allowed = ["name", "email", "subject", "message"];
  if (Object.keys(value).some(function (key) { return allowed.indexOf(key) === -1; })) return null;

  const name = cleanText(value.name);
  const email = cleanText(value.email);
  const subject = cleanText(value.subject);
  const message = cleanText(value.message);

  if (name.length < 2 || name.length > 80 ||
      email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ||
      subject.length < 3 || subject.length > 120 ||
      message.length < 10 || message.length > 5000) return null;

  return { name: name, email: email, subject: subject, message: message };
}

function cleanText(value) {
  return typeof value === "string" ? value.trim() : "";
}

function getOrCreateSheet(spreadsheet) {
  const properties = PropertiesService.getScriptProperties();
  const name = properties.getProperty("SHEET_NAME") || "Submissions";
  let sheet = spreadsheet.getSheetByName(name);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(name);
    sheet.appendRow([
      "submission_id", "submitted_at", "name", "email",
      "subject", "message", "source", "notification_status"
    ]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function buildNotificationHtml(submission, submissionId) {
  return "<h2>New contact submission</h2>" +
    "<p><strong>ID:</strong> " + escapeHtml(submissionId) + "</p>" +
    "<p><strong>Name:</strong> " + escapeHtml(submission.name) + "</p>" +
    "<p><strong>Email:</strong> " + escapeHtml(submission.email) + "</p>" +
    "<p><strong>Subject:</strong> " + escapeHtml(submission.subject) + "</p>" +
    "<p><strong>Message:</strong><br>" + escapeHtml(submission.message).replace(/\n/g, "<br>") + "</p>";
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, function (character) {
    return {
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[character];
  });
}

function safeSubject(value) {
  return String(value).replace(/[\r\n\u0000-\u001f\u007f]/g, " ").slice(0, 180);
}

function constantTimeEqual(left, right) {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index++) {
    mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return mismatch === 0;
}

function jsonResponse(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
