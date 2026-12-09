const fs = require("fs");
const path = require("path");
const vm = require("vm");
const test = require("node:test");
const assert = require("node:assert/strict");

const src = fs.readFileSync(path.join(__dirname, "..", "gas", "Code.gs"), "utf8");
const sandbox = { console };
vm.createContext(sandbox);
vm.runInContext(src, sandbox);
const gdf = sandbox.__GDF;

test("extractFeatures detects ChatGPT GCP ID, ESMTPSA, plainOnly, and fakeRe", () => {
  const email = {
    threadId: "t1", messageId: "m1",
    fromName: "Outreach Rep", fromEmail: "rep@vendor.example",
    subject: "Re: quick question",
    plainBody: "Hi there, checking in on this.",
    htmlBody: "",
    headers: {
      received: "from 77377267392 named unknown by gmailapi.google.com with HTTPREST\nby smtp.gmail.com with ESMTPSA",
      "content-type": "text/plain; charset=UTF-8"
    },
    userInThread: false, isCalendarInvite: false, threadMessageCount: 1
  };
  const f = gdf.extractFeatures(email, { userEmails: ["me@company.example"] });
  assert.equal(f.gmailApiGcpId, "77377267392");
  assert.equal(f.gmailApiApp, "ChatGPT");
  assert.equal(f.aiMetadataSource, "ChatGPT");
  assert.equal(f.sentViaSmtpSequencer, true);
  assert.equal(f.isPlainTextOnly, true);
  assert.equal(f.isFakeReplySubject, true);
});

test("hardKeep protects active 30d calendar domain and transactional notices", () => {
  const colleague = {
    threadId: "t2", messageId: "m2",
    fromName: "Colleague", fromEmail: "colleague@partner.example",
    subject: "Meeting placeholder",
    plainBody: "Sending a placeholder for Thursday.",
    htmlBody: "", headers: {},
    userInThread: false, isCalendarInvite: false, threadMessageCount: 1
  };
  const res = gdf.decide(colleague, gdf.DEFAULT_CONFIG, {
    userEmails: ["me@company.example"],
    hasSentTo: () => false,
    hasSentToDomain: () => false,
    hasCalendarWithDomain: (d) => d === "partner.example",
    classifier: () => { throw new Error("Should be hard-kept"); },
    llmAllowed: true
  });
  assert.equal(res.source, "keep");
  assert.equal(res.verdict.cold, false);
});

test("shared event domains (luma-mail.com) are treated as public domains", () => {
  const luma = {
    threadId: "t3", messageId: "m3",
    fromName: "Event Host", fromEmail: "host@user.luma-mail.com",
    subject: "Event invite", plainBody: "Join us.", htmlBody: "", headers: {},
    userInThread: false, isCalendarInvite: false, threadMessageCount: 1
  };
  const f = gdf.extractFeatures(luma, {
    userEmails: ["me@company.example"],
    hasCalendarWithDomain: () => true
  });
  assert.equal(f.isPublicDomain, true);
  assert.equal(f.hasRecentCalendarWithDomain, false);
});

test("Clef/Jev response parser handles noul + choice + ai_written + custom routes", () => {
  const customCfg = {
    ...gdf.DEFAULT_CONFIG,
    routes: {
      ...gdf.DEFAULT_ROUTES,
      job_application: { label: "Recruiting Queue", archive: true, enabled: true, description: "Job apps" }
    }
  };
  const raw = JSON.stringify({
    latencyMs: 112,
    answers: {
      cold: { noul: 0.96 },
      category: { choice: "job_application" },
      ai_written: { noul: 0.78 }
    }
  });
  const parsed = gdf.parseDecisionResponse(raw, "Clef", customCfg);
  assert.equal(parsed.cold, true);
  assert.equal(parsed.category, "job_application");
  assert.equal(parsed.aiWrittenProb, 0.78);
  assert.match(parsed.reason, /^Clef P\(cold\)=0\.96; P\(ai\)=0\.78; 112ms$/);
});

test("AI-Written badge fires immediately on AI metadata, and respects wordCount for prose", () => {
  const v = { cold: true, confidence: 0.95, category: "sales", aiWrittenProb: 0.78 };
  assert.equal(gdf.shouldLabelAiWritten(v, { isTransactionalNotice: false, isNoreply: false, aiMetadataSource: "ChatGPT", wordCount: 8 }, gdf.DEFAULT_CONFIG), true);
  assert.equal(gdf.shouldLabelAiWritten(v, { isTransactionalNotice: false, isNoreply: false, aiMetadataSource: null, wordCount: 12 }, gdf.DEFAULT_CONFIG), false);
  assert.equal(gdf.shouldLabelAiWritten(v, { isTransactionalNotice: false, isNoreply: false, aiMetadataSource: null, wordCount: 55 }, gdf.DEFAULT_CONFIG), true);
});
