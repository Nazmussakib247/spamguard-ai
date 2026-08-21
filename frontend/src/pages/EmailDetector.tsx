import { useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Mail, ShieldAlert, ShieldCheck, AlertTriangle, Sparkles, Copy, Download, FlaskConical, Loader2, Languages, Server } from "lucide-react";
import { analyzeEmail, AnalysisResult, SAMPLE_EMAILS, saveToHistory, downloadFile } from "@/lib/spamEngine";
import { EmailHighlighter } from "@/components/email/EmailHighlighter";
import { IndicatorsPanel } from "@/components/email/IndicatorsPanel";
import { apiPredict, backendAvailable } from "@/lib/apiClient";
import { toast } from "sonner";

const riskStyles: Record<string, string> = {
  Low: "bg-success/10 text-success border-success/30",
  Medium: "bg-warning/10 text-warning border-warning/30",
  High: "bg-destructive/10 text-destructive border-destructive/30",
  Critical: "bg-destructive/20 text-destructive border-destructive/50",
};

export default function EmailDetector() {
  const [sender, setSender] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [usingBackend, setUsingBackend] = useState(false);

  const analyze = async () => {
    if (!body.trim()) {
      toast.error("Paste an email body before analyzing");
      return;
    }

    setAnalyzing(true);
    setUsingBackend(false);

    try {
      // Always run the local engine for full indicator/highlight data.
      const localResult = analyzeEmail({ sender, subject, body });

      // If the backend is configured, use its model result while retaining local explanations.
      if (backendAvailable) {
        try {
          const backendResult = await apiPredict({ sender, subject, body });
          localResult.confidence = Math.max(0, Math.min(1, backendResult.confidence));
          localResult.isSpam = backendResult.prediction === "spam";
          localResult.risk =
            backendResult.confidence > 0.85
              ? "Critical"
              : backendResult.confidence > 0.65
              ? "High"
              : backendResult.confidence > 0.4
              ? "Medium"
              : "Low";
          setUsingBackend(backendResult.model_trained);
        } catch {
          toast.warning("Backend unavailable; the local analysis is still shown");
        }
      }

      setResult(localResult);
      saveToHistory(localResult);
    } catch {
      toast.error("The email could not be analyzed. Please check the input and try again.");
    } finally {
      setAnalyzing(false);
    }
  };

  const loadSample = (idx: number) => {
    const s = SAMPLE_EMAILS[idx % SAMPLE_EMAILS.length];
    setSender(s.sender); setSubject(s.subject); setBody(s.body);
    setResult(null);
    toast.success(`Loaded sample: ${s.label}`);
  };

  const copyResult = async () => {
    if (!result) return;
    const summary = `SpamGuard AI Result\n` +
      `Verdict: ${result.isSpam ? "SPAM" : "HAM"} | Risk: ${result.risk}\n` +
      `Confidence: ${(result.confidence * 100).toFixed(1)}%\n` +
      `Reasons:\n- ${result.reasons.join("\n- ")}`;

    try {
      if (!navigator.clipboard) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(summary);
      toast.success("Result copied to clipboard");
    } catch {
      toast.error("Clipboard access is unavailable in this browser");
    }
  };

  const exportResult = () => {
    if (!result) return;
    downloadFile(`spamguard-result-${Date.now()}.json`, JSON.stringify(result, null, 2), "application/json");
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Email Spam Detector</h1>
            <div className="flex items-center gap-3">
              <p className="text-muted-foreground">Keyword heuristic + rule-based engine with Bangla/English support</p>
              {backendAvailable && (
                <span className="inline-flex items-center gap-1 rounded-full border border-success/40 bg-success/10 px-2 py-0.5 text-xs font-medium text-success">
                  <Server className="h-3 w-3" />
                  {usingBackend ? "ML backend active" : "Backend connected"}
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {SAMPLE_EMAILS.slice(0, 3).map((s, i) => (
              <Button key={i} size="sm" variant="outline" onClick={() => loadSample(i)}>
                <FlaskConical className="mr-1 h-3.5 w-3.5" /> {s.label}
              </Button>
            ))}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Input */}
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-card p-6 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">From (sender email)</label>
                <input value={sender} onChange={e => setSender(e.target.value)} placeholder="sender@example.com"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">Subject</label>
                <input value={subject} onChange={e => setSubject(e.target.value)} placeholder="Email subject line"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">Body</label>
                <textarea value={body} onChange={e => setBody(e.target.value)} rows={10} placeholder="Paste email body here... (English / বাংলা supported)"
                  className="w-full rounded-lg border border-input bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring font-mono resize-none" />
              </div>
              <Button className="w-full" onClick={analyze} disabled={!body.trim() || analyzing}>
                {analyzing ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Analyzing email...</>
                ) : (
                  <><Sparkles className="mr-2 h-4 w-4" /> Analyze Email</>
                )}
              </Button>
            </div>
          </div>

          {/* Output */}
          <div className="space-y-4">
            {result ? (
              <>
                {/* Verdict */}
                <div className={`rounded-xl border p-6 cyber-glow-strong ${result.isSpam ? "border-destructive/40 bg-destructive/5" : "border-success/40 bg-success/5"}`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {result.isSpam ? <ShieldAlert className="h-8 w-8 text-destructive" /> : <ShieldCheck className="h-8 w-8 text-success" />}
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-xl font-bold text-card-foreground">{result.isSpam ? "SPAM DETECTED" : "NOT SPAM"}</h3>
                          {result.highlySuspicious && (
                            <span className="rounded-full border border-destructive/50 bg-destructive/20 px-2 py-0.5 text-[10px] font-bold uppercase text-destructive">
                              Highly Suspicious
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground">Confidence: {(result.confidence * 100).toFixed(1)}%</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${riskStyles[result.risk]}`}>Risk: {result.risk}</span>
                      <span className="rounded-full border border-border bg-background/60 px-2.5 py-1 text-xs font-medium text-muted-foreground capitalize">Tone: {result.tone}</span>
                      <span className="rounded-full border border-border bg-background/60 px-2.5 py-1 text-xs font-medium text-muted-foreground inline-flex items-center gap-1">
                        <Languages className="h-3 w-3" /> {result.language}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4">
                    <div className="flex justify-between text-xs text-muted-foreground mb-1">
                      <span>Ham</span><span>Spam</span>
                    </div>
                    <div className="h-4 w-full rounded-full bg-muted overflow-hidden">
                      <div className="h-full rounded-full bg-gradient-to-r from-success via-warning to-destructive transition-all duration-700"
                        style={{ width: `${result.confidence * 100}%` }} />
                    </div>
                    <div className="mt-2 flex justify-between text-xs font-mono text-muted-foreground">
                      <span>Heuristic: {(result.aiScore * 100).toFixed(0)}%</span>
                      <span>{(result.confidence * 100).toFixed(1)}% spam probability</span>
                      <span>Rules: {(result.ruleScore >= 0 ? "+" : "")}{result.ruleScore.toFixed(2)}</span>
                    </div>
                  </div>

                  <div className="mt-4 flex gap-2">
                    <Button size="sm" variant="outline" onClick={copyResult}><Copy className="mr-1 h-3.5 w-3.5" /> Copy</Button>
                    <Button size="sm" variant="outline" onClick={exportResult}><Download className="mr-1 h-3.5 w-3.5" /> Export JSON</Button>
                  </div>
                </div>

                {/* Reasons */}
                <div className="rounded-xl border border-border bg-card p-6">
                  <h4 className="mb-3 flex items-center gap-2 font-semibold text-card-foreground">
                    <AlertTriangle className="h-5 w-5 text-warning" /> Top Reasons for Classification
                  </h4>
                  <ul className="space-y-2">
                    {result.reasons.map((r, i) => (
                      <li key={i} className="flex gap-2 text-sm text-muted-foreground">
                        <span className="text-primary">▸</span>
                        <span>{r}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Indicators */}
                <IndicatorsPanel indicators={result.indicators} />

                {/* Rule hits */}
                {result.rules.length > 0 && (
                  <div className="rounded-xl border border-border bg-card p-6">
                    <h4 className="mb-3 font-semibold text-card-foreground">Rule Engine Hits</h4>
                    <div className="space-y-2">
                      {result.rules.map(r => (
                        <div key={r.id} className="flex items-center justify-between rounded-lg border border-border/60 bg-background/50 px-3 py-2 text-sm">
                          <div>
                            <p className="font-medium text-foreground">{r.label}</p>
                            {r.detail && <p className="text-xs text-muted-foreground">{r.detail}</p>}
                          </div>
                          <span className={`font-mono text-xs font-semibold ${r.weight > 0 ? "text-destructive" : "text-success"}`}>
                            {r.weight > 0 ? "+" : ""}{r.weight.toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Highlighted */}
                <div className="rounded-xl border border-border bg-card p-6">
                  <h4 className="mb-3 flex items-center justify-between font-semibold text-card-foreground">
                    <span>Highlighted Content</span>
                    <span className="flex gap-3 text-xs font-normal text-muted-foreground">
                      <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded bg-destructive" /> spam</span>
                      <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded bg-success" /> safe</span>
                    </span>
                  </h4>
                  {subject && <p className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">Subject</p>}
                  {subject && <EmailHighlighter text={subject} spamWords={result.spamWords} safeWords={result.safeWords} />}
                  <p className="mb-2 mt-3 text-xs uppercase tracking-wider text-muted-foreground">Body</p>
                  <EmailHighlighter text={body} spamWords={result.spamWords} safeWords={result.safeWords} />
                </div>
              </>
            ) : (
              <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-border bg-card p-12">
                <div className="text-center">
                  <Mail className="mx-auto h-12 w-12 text-muted-foreground/40" />
                  <p className="mt-4 text-muted-foreground">Paste an email and click Analyze to see results</p>
                  <p className="mt-1 text-xs text-muted-foreground">Or try a sample from the buttons above</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
