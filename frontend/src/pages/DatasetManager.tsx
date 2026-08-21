import { useEffect, useMemo, useRef, useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Upload, FileText, ExternalLink, Loader2, Sparkles, Download, Trash2, FlaskConical, Info } from "lucide-react";
import { sampleDataset } from "@/data/mockData";
import { parseCSV, analyzeEmail, AnalysisResult, toCSV, downloadFile, saveManyToHistory, saveDataset, loadDataset, clearDataset as clearPersistedDataset, DatasetRow } from "@/lib/spamEngine";
import { toast } from "sonner";

export default function DatasetManager() {
  const [rows, setRows] = useState<DatasetRow[]>([]);
  const [fileName, setFileName] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzed, setAnalyzed] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Restore previously uploaded dataset from localStorage on mount
  useEffect(() => {
    const saved = loadDataset();
    if (saved && Array.isArray(saved.rows) && saved.rows.length) {
      setRows(saved.rows);
      setFileName(saved.fileName);
      setAnalyzed(saved.rows.some((r: DatasetRow) => !!r.result));
      toast.info(`Restored ${saved.rows.length} rows from local storage`);
    }
  }, []);

  // Persist dataset whenever it changes
  useEffect(() => {
    if (rows.length) saveDataset({ fileName, savedAt: Date.now(), rows });
  }, [rows, fileName]);

  const stats = useMemo(() => {
    const total = rows.length;
    const labeledSpam = rows.filter(r => (r.label || "").toLowerCase() === "spam").length;
    const labeledHam = rows.filter(r => (r.label || "").toLowerCase() === "ham").length;
    const predSpam = rows.filter(r => r.result?.isSpam).length;
    const predHam = rows.filter(r => r.result && !r.result.isSpam).length;
    return { total, labeledSpam, labeledHam, predSpam, predHam };
  }, [rows]);

  const handleFile = async (file: File) => {
    setLoading(true);
    setAnalyzed(false);
    try {
      const text = await file.text();
      const data = parseCSV(text);
      if (!data.length) {
        toast.error("CSV appears to be empty or invalid");
        setLoading(false);
        return;
      }
      const parsed: DatasetRow[] = data.slice(0, 1000).map((d, i) => ({
        id: i + 1,
        sender: d.sender || d.from || "",
        subject: d.subject || "",
        email_text: d.email_text || d.text || d.body || d.message || Object.values(d)[0] || "",
        label: d.label || d.class || d.category || "",
      }));
      setRows(parsed);
      setFileName(file.name);
      toast.success(`Loaded ${parsed.length} rows from ${file.name}`);
    } catch (e) {
      toast.error("Failed to parse CSV file");
    } finally {
      setLoading(false);
    }
  };

  const loadDemoDataset = () => {
    const demo: DatasetRow[] = sampleDataset.map(d => ({
      id: d.id, sender: "", subject: "", email_text: d.email_text, label: d.label,
    }));
    setRows(demo);
    setFileName("sample_dataset.csv");
    setAnalyzed(false);
    toast.success(`Loaded ${demo.length} demo rows`);
  };

  const analyzeDataset = () => {
    if (!rows.length) return;
    setAnalyzing(true);
    setTimeout(() => {
      const updated = rows.map(r => ({
        ...r,
        result: analyzeEmail({ sender: r.sender, subject: r.subject, body: r.email_text }),
      }));
      setRows(updated);
      setAnalyzed(true);
      setAnalyzing(false);
      saveManyToHistory(updated.map(r => r.result!));
      toast.success(`Analyzed ${updated.length} emails — saved to local history`);
    }, 600);
  };

  const exportResults = () => {
    if (!analyzed) return;
    const out = rows.map(r => ({
      id: r.id,
      sender: r.sender,
      subject: r.subject,
      email_text: r.email_text,
      original_label: r.label || "",
      prediction: r.result?.isSpam ? "spam" : "ham",
      confidence: r.result ? r.result.confidence.toFixed(4) : "",
      risk: r.result?.risk || "",
    }));
    downloadFile(`dataset-analysis-${Date.now()}.csv`, toCSV(out));
    toast.success("Results exported");
  };

  const clearDataset = () => {
    setRows([]); setFileName(""); setAnalyzed(false);
    clearPersistedDataset();
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Dataset Manager</h1>
          <p className="text-muted-foreground">Upload, preview, and analyze email datasets</p>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Upload */}
          <div className="rounded-xl border border-dashed border-primary/40 bg-card p-8 text-center lg:col-span-1">
            <Upload className="mx-auto h-12 w-12 text-primary/60" />
            <h3 className="mt-4 font-semibold text-card-foreground">Upload CSV Dataset</h3>
            <p className="mt-2 text-sm text-muted-foreground">Click to upload a CSV file</p>
            <p className="mt-1 text-xs text-muted-foreground">Required: <code>email_text</code>. Optional: <code>sender</code>, <code>subject</code>, <code>label</code></p>
            <input ref={inputRef} type="file" accept=".csv,text/csv" hidden
              onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])} />
            <div className="mt-4 flex flex-col gap-2">
              <Button onClick={() => inputRef.current?.click()} disabled={loading}>
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileText className="mr-2 h-4 w-4" />}
                Select File
              </Button>
              <Button variant="outline" onClick={loadDemoDataset} disabled={loading}>
                <FlaskConical className="mr-2 h-4 w-4" /> Load Demo Dataset
              </Button>
            </div>
            {fileName && (
              <p className="mt-3 truncate text-xs text-muted-foreground">Loaded: <span className="text-foreground">{fileName}</span></p>
            )}
          </div>

          {/* Dataset info / Kaggle instructions */}
          <div className="rounded-xl border border-border bg-card p-6 lg:col-span-2">
            <h3 className="flex items-center gap-2 font-semibold text-card-foreground">
              <ExternalLink className="h-5 w-5 text-primary" /> Getting a Labeled Dataset
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Download a CSV from Kaggle, then upload it using the panel on the left.
            </p>
            <div className="mt-4 flex flex-col gap-2 rounded-lg border border-border/60 bg-background/50 p-4 text-sm text-muted-foreground">
              <div className="flex items-start gap-2">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>
                  Recommended dataset:{" "}
                  <a
                    href="https://www.kaggle.com/datasets/uciml/sms-spam-collection-dataset"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline underline-offset-2"
                  >
                    UCI SMS Spam Collection
                  </a>
                  {" "}— 5,574 labeled messages, free download.
                </span>
              </div>
              <div className="flex items-start gap-2">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>
                  Required CSV columns: <code className="rounded bg-muted px-1">email_text</code> and{" "}
                  <code className="rounded bg-muted px-1">label</code> (<code className="rounded bg-muted px-1">spam</code> / <code className="rounded bg-muted px-1">ham</code>).
                  Optional: <code className="rounded bg-muted px-1">sender</code>, <code className="rounded bg-muted px-1">subject</code>.
                </span>
              </div>
            </div>
            {/* Stats */}
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="rounded-lg bg-background p-3 text-center">
                <p className="text-xl font-bold text-foreground font-mono">{stats.total}</p>
                <p className="text-xs text-muted-foreground">Total Rows</p>
              </div>
              <div className="rounded-lg bg-background p-3 text-center">
                <p className="text-xl font-bold text-destructive font-mono">{stats.labeledSpam}</p>
                <p className="text-xs text-muted-foreground">Labeled Spam</p>
              </div>
              <div className="rounded-lg bg-background p-3 text-center">
                <p className="text-xl font-bold text-success font-mono">{stats.labeledHam}</p>
                <p className="text-xs text-muted-foreground">Labeled Ham</p>
              </div>
              <div className="rounded-lg bg-background p-3 text-center">
                <p className="text-xl font-bold text-destructive font-mono">{analyzed ? stats.predSpam : "—"}</p>
                <p className="text-xs text-muted-foreground">Predicted Spam</p>
              </div>
              <div className="rounded-lg bg-background p-3 text-center">
                <p className="text-xl font-bold text-success font-mono">{analyzed ? stats.predHam : "—"}</p>
                <p className="text-xs text-muted-foreground">Predicted Ham</p>
              </div>
            </div>
          </div>
        </div>

        {/* Action bar */}
        {rows.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
            <div className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{rows.length}</span> rows ready
              {analyzed && <span> • Analyzed with hybrid AI + rules</span>}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={analyzeDataset} disabled={analyzing}>
                {analyzing ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Analyzing...</> : <><Sparkles className="mr-2 h-4 w-4" /> Analyze Dataset</>}
              </Button>
              <Button variant="outline" onClick={exportResults} disabled={!analyzed}>
                <Download className="mr-2 h-4 w-4" /> Export Results
              </Button>
              <Button variant="outline" onClick={clearDataset}>
                <Trash2 className="mr-2 h-4 w-4" /> Clear
              </Button>
            </div>
          </div>
        )}

        {/* Preview */}
        <div className="rounded-xl border border-border bg-card p-6">
          <h3 className="mb-4 font-semibold text-card-foreground">
            {rows.length ? `Dataset Preview (${Math.min(rows.length, 50)} of ${rows.length})` : "Sample Dataset Preview"}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="py-3 px-4 text-left text-muted-foreground font-medium">#</th>
                  <th className="py-3 px-4 text-left text-muted-foreground font-medium">email_text</th>
                  <th className="py-3 px-4 text-left text-muted-foreground font-medium">label</th>
                  {analyzed && <th className="py-3 px-4 text-left text-muted-foreground font-medium">prediction</th>}
                  {analyzed && <th className="py-3 px-4 text-left text-muted-foreground font-medium">confidence</th>}
                </tr>
              </thead>
              <tbody>
                {(rows.length ? rows.slice(0, 50) : sampleDataset.map(d => ({ id: d.id, email_text: d.email_text, label: d.label, sender: "", subject: "" } as DatasetRow))).map(row => (
                  <tr key={row.id} className="border-b border-border/50 hover:bg-muted/50">
                    <td className="py-3 px-4 font-mono text-muted-foreground">{row.id}</td>
                    <td className="py-3 px-4 text-foreground max-w-md truncate">{row.email_text}</td>
                    <td className="py-3 px-4">
                      {row.label ? (
                        <span className={`rounded-full px-3 py-1 text-xs font-medium ${row.label.toLowerCase() === "spam" ? "bg-destructive/10 text-destructive" : "bg-success/10 text-success"}`}>
                          {row.label}
                        </span>
                      ) : <span className="text-xs text-muted-foreground">—</span>}
                    </td>
                    {analyzed && (
                      <td className="py-3 px-4">
                        {row.result && (
                          <span className={`rounded-full px-3 py-1 text-xs font-medium ${row.result.isSpam ? "bg-destructive/10 text-destructive" : "bg-success/10 text-success"}`}>
                            {row.result.isSpam ? "spam" : "ham"}
                          </span>
                        )}
                      </td>
                    )}
                    {analyzed && (
                      <td className="py-3 px-4">
                        {row.result && (
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-16 rounded-full bg-muted overflow-hidden">
                              <div className={`h-full ${row.result.isSpam ? "bg-destructive" : "bg-success"}`} style={{ width: `${row.result.confidence * 100}%` }} />
                            </div>
                            <span className="text-xs font-mono text-muted-foreground">{(row.result.confidence * 100).toFixed(0)}%</span>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
