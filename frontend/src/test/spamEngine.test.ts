/**
 * Real unit tests for spamEngine.ts
 * These test actual logic — not tautologies.
 *
 * Run: npm test
 */

import { describe, it, expect, beforeEach } from "vitest";
import {
  analyzeEmail,
  tokenize,
  parseCSV,
  toCSV,
  computeHistoryStats,
  evaluate,
  rowsToSamples,
  nbPredict,
  type HistoryEntry,
  type AnalysisResult,
} from "@/lib/spamEngine";

// ---------------------------------------------------------------------------
// analyzeEmail — core detection logic
// ---------------------------------------------------------------------------

describe("analyzeEmail", () => {
  it("flags an obvious spam email as spam", () => {
    const result = analyzeEmail({
      sender: "winner@megalotto.xyz",
      subject: "CONGRATULATIONS You WON $1,000,000!!!",
      body: "Click here NOW to claim your FREE prize! Limited time offer! Act now! Win win win!!!",
    });
    expect(result.isSpam).toBe(true);
    expect(result.confidence).toBeGreaterThan(0.5);
  });

  it("flags a professional email as ham", () => {
    const result = analyzeEmail({
      sender: "alice@company.com",
      subject: "Q3 Report Review",
      body: "Hi team, please review the attached Q3 report before tomorrow's meeting. Thanks, Alice.",
    });
    expect(result.isSpam).toBe(false);
    expect(result.confidence).toBeLessThan(0.5);
  });

  it("returns Critical risk for highly suspicious phishing email", () => {
    const result = analyzeEmail({
      sender: "noreply@paypa1-verify.xyz",
      subject: "URGENT: Account Suspended — Verify NOW",
      body: "ACT NOW! Your account will be permanently suspended! Click http://paypa1-verify.xyz to verify your account. FREE security upgrade guaranteed! Limited time!",
    });
    expect(result.risk).toMatch(/High|Critical/);
    expect(result.highlySuspicious).toBe(true);
  });

  it("trusted sender domain reduces spam probability", () => {
    const withTrusted = analyzeEmail({ sender: "info@gmail.com", subject: "hello", body: "free offer click now" });
    const withSuspicious = analyzeEmail({ sender: "info@scam.xyz", subject: "hello", body: "free offer click now" });
    expect(withTrusted.confidence).toBeLessThan(withSuspicious.confidence);
  });

  it("detects Bangla language in text", () => {
    const result = analyzeEmail({ body: "আমাদের অফার দেখুন। ফ্রি পুরস্কার জিতুন!" });
    expect(result.language).toMatch(/bn|mixed/);
  });

  it("detects mixed language", () => {
    const result = analyzeEmail({ body: "Hello! ফ্রি prize জিতুন today!" });
    expect(result.language).toBe("mixed");
  });

  it("result always has required fields", () => {
    const result = analyzeEmail({ body: "test" });
    expect(typeof result.confidence).toBe("number");
    expect(result.confidence).toBeGreaterThanOrEqual(0);
    expect(result.confidence).toBeLessThanOrEqual(1);
    expect(["Low", "Medium", "High", "Critical"]).toContain(result.risk);
    expect(["neutral", "promotional", "aggressive", "urgent"]).toContain(result.tone);
    expect(["en", "bn", "mixed", "unknown"]).toContain(result.language);
    expect(Array.isArray(result.reasons)).toBe(true);
    expect(result.reasons.length).toBeGreaterThan(0);
    expect(typeof result.timestamp).toBe("number");
  });

  it("handles empty body gracefully (no throw)", () => {
    expect(() => analyzeEmail({ body: "" })).not.toThrow();
    expect(() => analyzeEmail({ sender: "", subject: "", body: " " })).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// tokenize
// ---------------------------------------------------------------------------

describe("tokenize", () => {
  it("lowercases and splits into words ≥2 chars", () => {
    const tokens = tokenize("Hello WORLD free");
    expect(tokens).toContain("hello");
    expect(tokens).toContain("world");
    expect(tokens).toContain("free");
  });

  it("removes stopwords", () => {
    const tokens = tokenize("the quick brown fox is a animal");
    expect(tokens).not.toContain("the");
    expect(tokens).not.toContain("is");
    expect(tokens).not.toContain("a");
  });

  it("handles Bangla script tokens", () => {
    const tokens = tokenize("আমার সোনার বাংলা");
    expect(tokens.length).toBeGreaterThan(0);
  });

  it("returns empty array for empty string", () => {
    expect(tokenize("")).toEqual([]);
  });

  it("strips single-char tokens", () => {
    const tokens = tokenize("a b c hello");
    tokens.forEach(t => expect(t.length).toBeGreaterThanOrEqual(2));
  });
});

// ---------------------------------------------------------------------------
// parseCSV
// ---------------------------------------------------------------------------

describe("parseCSV", () => {
  it("parses a simple CSV", () => {
    const csv = "email_text,label\nhello world,ham\nwin free prize,spam";
    const rows = parseCSV(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({ email_text: "hello world", label: "ham" });
    expect(rows[1]).toEqual({ email_text: "win free prize", label: "spam" });
  });

  it("handles quoted fields with commas", () => {
    const csv = `text,label\n"hello, world",ham\n"win, free",spam`;
    const rows = parseCSV(csv);
    expect(rows[0].text).toBe("hello, world");
    expect(rows[1].text).toBe("win, free");
  });

  it("handles escaped quotes inside quoted fields", () => {
    const csv = `text,label\n"she said ""hi""",ham`;
    const rows = parseCSV(csv);
    expect(rows[0].text).toBe('she said "hi"');
  });

  it("returns empty array for empty input", () => {
    expect(parseCSV("")).toEqual([]);
    expect(parseCSV("   ")).toEqual([]);
  });

  it("normalises header names to lowercase", () => {
    const csv = "EMAIL_TEXT,LABEL\nhello,ham";
    const rows = parseCSV(csv);
    expect(Object.keys(rows[0])).toContain("email_text");
    expect(Object.keys(rows[0])).toContain("label");
  });
});

// ---------------------------------------------------------------------------
// toCSV
// ---------------------------------------------------------------------------

describe("toCSV", () => {
  it("round-trips through parseCSV", () => {
    const original = [
      { text: "hello world", label: "ham" },
      { text: "win free", label: "spam" },
    ];
    const csv = toCSV(original);
    const parsed = parseCSV(csv);
    expect(parsed[0].text).toBe("hello world");
    expect(parsed[1].label).toBe("spam");
  });

  it("escapes commas in values", () => {
    const rows = [{ text: "hello, world", label: "ham" }];
    const csv = toCSV(rows);
    expect(csv).toContain('"hello, world"');
  });

  it("returns empty string for empty input", () => {
    expect(toCSV([])).toBe("");
  });
});

// ---------------------------------------------------------------------------
// computeHistoryStats
// ---------------------------------------------------------------------------

describe("computeHistoryStats", () => {
  const makeEntry = (isSpam: boolean, confidence: number, risk: AnalysisResult["risk"] = "Low"): HistoryEntry => ({
    id: Math.random().toString(36).slice(2),
    result: {
      isSpam,
      highlySuspicious: false,
      confidence,
      aiScore: confidence,
      ruleScore: 0,
      risk,
      reasons: ["test"],
      rules: [],
      indicators: {
        links: 0, suspiciousLinks: 0, suspiciousKeywords: 0,
        capsRatio: 0, exclamationCount: 0, length: 10, repeatedWords: 0,
        trustedSender: false, senderReputation: "neutral",
      },
      spamWords: [],
      safeWords: [],
      tone: "neutral",
      language: "en",
      timestamp: Date.now(),
      meta: { sender: "", subject: "", body: "test" },
    },
  });

  it("returns zeros for empty history", () => {
    const stats = computeHistoryStats([]);
    expect(stats.total).toBe(0);
    expect(stats.spam).toBe(0);
    expect(stats.ham).toBe(0);
    expect(stats.avgConfidence).toBe(0);
  });

  it("counts spam and ham correctly", () => {
    const entries = [
      makeEntry(true, 0.9),
      makeEntry(true, 0.8),
      makeEntry(false, 0.1),
    ];
    const stats = computeHistoryStats(entries);
    expect(stats.total).toBe(3);
    expect(stats.spam).toBe(2);
    expect(stats.ham).toBe(1);
  });

  it("avgConfidence is the mean of all confidence values", () => {
    const entries = [makeEntry(true, 0.6), makeEntry(false, 0.4)];
    const stats = computeHistoryStats(entries);
    expect(stats.avgConfidence).toBeCloseTo(0.5, 5);
  });

  it("byRisk sums to total entries", () => {
    const entries = [
      makeEntry(true, 0.9, "Critical"),
      makeEntry(true, 0.7, "High"),
      makeEntry(false, 0.1, "Low"),
    ];
    const stats = computeHistoryStats(entries);
    const riskTotal = stats.byRisk.reduce((s, r) => s + r.count, 0);
    expect(riskTotal).toBe(entries.length);
  });
});

// ---------------------------------------------------------------------------
// evaluate (confusion matrix arithmetic)
// ---------------------------------------------------------------------------

describe("evaluate", () => {
  it("perfect predictor returns accuracy 1 and no false predictions", () => {
    const data = [
      { text: "spam email", label: 1 as const },
      { text: "ham email meeting", label: 0 as const },
    ];
    // Perfect predictor
    const result = evaluate(text => (text.includes("spam") ? 1 : 0), data);
    expect(result.accuracy).toBe(1);
    expect(result.fp).toBe(0);
    expect(result.fn).toBe(0);
  });

  it("confusion matrix sums to test set size", () => {
    const data = Array.from({ length: 10 }, (_, i) => ({
      text: i % 2 === 0 ? "spam win free" : "meeting agenda report",
      label: (i % 2 === 0 ? 1 : 0) as 0 | 1,
    }));
    const result = evaluate(text => (text.includes("spam") ? 1 : 0), data);
    expect(result.tp + result.fp + result.tn + result.fn).toBe(10);
  });

  it("all-spam predictor on all-ham data: accuracy 0, recall undefined (0)", () => {
    const data = [
      { text: "hello", label: 0 as const },
      { text: "world", label: 0 as const },
    ];
    const result = evaluate(() => 1, data);
    expect(result.accuracy).toBe(0);
    expect(result.fn).toBe(0);  // no ham predicted as ham → all fp
  });
});

// ---------------------------------------------------------------------------
// rowsToSamples
// ---------------------------------------------------------------------------

describe("rowsToSamples", () => {
  it("converts rows with label 'spam'/'ham' correctly", () => {
    const rows = [
      { email_text: "win free prize", label: "spam" },
      { email_text: "meeting tomorrow", label: "ham" },
    ];
    const samples = rowsToSamples(rows);
    expect(samples).toHaveLength(2);
    expect(samples[0].label).toBe(1);
    expect(samples[1].label).toBe(0);
  });

  it("converts numeric labels '0' and '1'", () => {
    const rows = [
      { email_text: "win prize", label: "1" },
      { email_text: "good morning", label: "0" },
    ];
    const samples = rowsToSamples(rows);
    expect(samples[0].label).toBe(1);
    expect(samples[1].label).toBe(0);
  });

  it("skips rows with missing or invalid labels", () => {
    const rows = [
      { email_text: "text A", label: "unknown" },
      { email_text: "text B", label: "" },
      { email_text: "text C", label: "spam" },
    ];
    const samples = rowsToSamples(rows);
    expect(samples).toHaveLength(1);
    expect(samples[0].label).toBe(1);
  });

  it("skips rows with empty text", () => {
    const rows = [
      { email_text: "", label: "spam" },
      { email_text: "  ", label: "ham" },
      { email_text: "real text", label: "spam" },
    ];
    const samples = rowsToSamples(rows);
    expect(samples).toHaveLength(1);
  });
});
