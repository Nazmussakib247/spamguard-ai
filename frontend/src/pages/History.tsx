import { useEffect, useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Trash2, RefreshCw, History as HistoryIcon, ShieldAlert, ShieldCheck, Download } from "lucide-react";
import { HistoryEntry, getHistory, deleteHistoryEntry, clearHistory, analyzeEmail, saveToHistory, downloadFile, toCSV } from "@/lib/spamEngine";
import { toast } from "sonner";

export default function History() {
  const [entries, setEntries] = useState<HistoryEntry[]>([]);

  const refresh = () => setEntries(getHistory());
  useEffect(refresh, []);

  const onDelete = (id: string) => { deleteHistoryEntry(id); refresh(); toast.success("Entry deleted"); };
  const onClear = () => { clearHistory(); refresh(); toast.success("History cleared"); };

  const onRecheck = (e: HistoryEntry) => {
    const r = analyzeEmail(e.result.meta);
    saveToHistory(r);
    refresh();
    toast.success(`Re-analyzed: ${r.isSpam ? "SPAM" : "HAM"} (${(r.confidence * 100).toFixed(0)}%)`);
  };

  const onExport = () => {
    if (!entries.length) return;
    const out = entries.map(e => ({
      timestamp: new Date(e.result.timestamp).toISOString(),
      sender: e.result.meta.sender,
      subject: e.result.meta.subject,
      prediction: e.result.isSpam ? "spam" : "ham",
      confidence: e.result.confidence.toFixed(4),
      risk: e.result.risk,
    }));
    downloadFile(`spamguard-history-${Date.now()}.csv`, toCSV(out));
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Analysis History</h1>
            <p className="text-muted-foreground">Previously analyzed emails — stored locally in your browser</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onExport} disabled={!entries.length}><Download className="mr-2 h-4 w-4" /> Export</Button>
            <Button variant="outline" onClick={onClear} disabled={!entries.length}><Trash2 className="mr-2 h-4 w-4" /> Clear All</Button>
          </div>
        </div>

        {!entries.length ? (
          <div className="rounded-xl border border-dashed border-border bg-card p-12 text-center">
            <HistoryIcon className="mx-auto h-10 w-10 text-muted-foreground/40" />
            <p className="mt-4 text-muted-foreground">No analyses yet. Try the Email Detector to start building history.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {entries.map(e => {
              const r = e.result;
              return (
                <div key={e.id} className="rounded-xl border border-border bg-card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      {r.isSpam ? <ShieldAlert className="h-5 w-5 shrink-0 text-destructive" /> : <ShieldCheck className="h-5 w-5 shrink-0 text-success" />}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${r.isSpam ? "bg-destructive/10 text-destructive" : "bg-success/10 text-success"}`}>
                            {r.isSpam ? "SPAM" : "HAM"}
                          </span>
                          <span className="text-xs text-muted-foreground">Risk: {r.risk}</span>
                          <span className="text-xs font-mono text-muted-foreground">{(r.confidence * 100).toFixed(1)}%</span>
                          <span className="text-xs text-muted-foreground">· {new Date(r.timestamp).toLocaleString()}</span>
                        </div>
                        {r.meta.sender && <p className="mt-1 text-xs text-muted-foreground truncate">From: {r.meta.sender}</p>}
                        {r.meta.subject && <p className="text-sm font-medium text-foreground truncate">{r.meta.subject}</p>}
                        <p className="mt-1 text-sm text-muted-foreground line-clamp-2">{r.meta.body}</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => onRecheck(e)}><RefreshCw className="mr-1 h-3.5 w-3.5" /> Re-check</Button>
                      <Button size="sm" variant="outline" onClick={() => onDelete(e.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
