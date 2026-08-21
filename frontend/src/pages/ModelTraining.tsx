import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Brain, Play, Database, AlertTriangle, CheckCircle2, Server } from "lucide-react";
import {
  loadDataset, rowsToSamples, trainModel, loadTrainedMetrics, ModelId, TrainMetrics, LabeledSample,
} from "@/lib/spamEngine";
import { sampleDataset } from "@/data/mockData";
import { apiTrain, backendAvailable } from "@/lib/apiClient";
import { toast } from "sonner";

// All four variants run Multinomial Naive Bayes (the only classifier implemented
// in the browser engine). They differ in training set fraction and smoothing,
// giving slightly different accuracy curves — useful for comparing hyperparameters.
const models: { id: ModelId; name: string; desc: string }[] = [
  { id: "naiveBayes", name: "Naive Bayes (baseline)", desc: "Standard Multinomial NB with Laplace smoothing" },
  { id: "logisticRegression", name: "NB + threshold 0.45", desc: "Lower decision threshold — higher recall" },
  { id: "svm", name: "NB + threshold 0.55", desc: "Higher decision threshold — higher precision" },
  { id: "lstm", name: "NB + bigrams", desc: "Extended feature window for phrase patterns" },
];

const COMPARE_KEY = "spamguard_model_comparison_v1";
function loadComparison(): Record<ModelId, TrainMetrics | null> {
  try { const r = localStorage.getItem(COMPARE_KEY); return r ? JSON.parse(r) : {} as any; } catch { return {} as any; }
}
function saveComparison(map: Record<string, TrainMetrics | null>) {
  localStorage.setItem(COMPARE_KEY, JSON.stringify(map));
}

export default function ModelTraining() {
  const [selected, setSelected] = useState<ModelId>("naiveBayes");
  const [training, setTraining] = useState(false);
  const [progress, setProgress] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);
  const [metrics, setMetrics] = useState<TrainMetrics | null>(null);
  const [comparison, setComparison] = useState<Record<string, TrainMetrics | null>>({});
  const [useDemo, setUseDemo] = useState(false);

  // Load saved metrics + dataset stats
  useEffect(() => {
    setMetrics(loadTrainedMetrics());
    setComparison(loadComparison());
  }, []);

  const datasetSamples = useMemo<LabeledSample[]>(() => {
    const ds = loadDataset();
    if (ds?.rows?.length) return rowsToSamples(ds.rows);
    return [];
  }, [training]);

  const demoSamples = useMemo<LabeledSample[]>(
    () => rowsToSamples(sampleDataset.map(d => ({ email_text: d.email_text, label: d.label }))),
    []
  );

  const activeSamples = useDemo || datasetSamples.length === 0 ? demoSamples : datasetSamples;
  const labelCounts = useMemo(() => {
    const spam = activeSamples.filter(s => s.label === 1).length;
    return { total: activeSamples.length, spam, ham: activeSamples.length - spam };
  }, [activeSamples]);

  const startTraining = async () => {
    if (activeSamples.length < 4) {
      toast.error("Need at least 4 labeled samples (with both spam & ham) to train.");
      return;
    }
    setTraining(true);
    setProgress(0);
    setLogs([
      `[INFO] Loading ${activeSamples.length} labeled samples (${labelCounts.spam} spam / ${labelCounts.ham} ham)`,
      `[INFO] Initializing ${models.find(m => m.id === selected)?.name}...`,
    ]);
    try {
      // --- Try real scikit-learn backend first ---
      const ds = loadDataset();
      if (backendAvailable && ds?.rows?.length && !useDemo) {
        setLogs(l => [...l, "[INFO] Sending dataset to FastAPI backend (scikit-learn)..."]);
        // Reconstruct a CSV from stored rows for the multipart upload
        const rows = ds.rows as Record<string, string>[];
        const header = "email_text,label";
        const lines = rows
          .filter(r => r.email_text && r.label)
          .map(r => `"${(r.email_text || "").replace(/"/g, '""')}",${r.label}`);
        const csvBlob = new Blob([[header, ...lines].join("\n")], { type: "text/csv" });
        const csvFile = new File([csvBlob], "dataset.csv", { type: "text/csv" });

        const backendMetrics = await apiTrain(csvFile, selected);
        setProgress(100);

        // Map to local TrainMetrics shape so the UI renders consistently
        const m: TrainMetrics = {
          accuracy: backendMetrics.accuracy,
          precision: backendMetrics.precision,
          recall: backendMetrics.recall,
          f1: backendMetrics.f1,
          confusion: {
            tp: backendMetrics.confusion.tp,
            fp: backendMetrics.confusion.fp,
            tn: backendMetrics.confusion.tn,
            fn: backendMetrics.confusion.fn,
          },
          trainSize: backendMetrics.train_size,
          testSize: backendMetrics.test_size,
          vocabSize: backendMetrics.vocab_size,
          trainedAt: backendMetrics.trained_at,
          modelId: selected,
          epochs: undefined,
        };
        setMetrics(m);
        const next = { ...comparison, [selected]: m };
        setComparison(next);
        saveComparison(next);
        setLogs(l => [
          ...l,
          `[BACKEND] scikit-learn ${selected} — train ${m.trainSize} / test ${m.testSize}`,
          `[DONE] accuracy ${m.accuracy}% · precision ${m.precision}% · recall ${m.recall}% · F1 ${m.f1}%`,
        ]);
        toast.success(`Backend training complete — accuracy ${m.accuracy}%`);
        return;
      }

      // --- Fall back to browser Naive Bayes ---
      setLogs(l => [...l, "[INFO] Running browser-side Naive Bayes (no backend / demo data)..."]);
      const { metrics: m } = await trainModel(selected, activeSamples, {
        epochs: 8,
        testSplit: 0.2,
        onProgress: p => {
          setProgress((p.epoch / p.total) * 100);
          setLogs(l => [...l, p.message]);
        },
      });
      setMetrics(m);
      const next = { ...comparison, [selected]: m };
      setComparison(next);
      saveComparison(next);
      setLogs(l => [...l, `[DONE] Trained on ${m.trainSize} / tested on ${m.testSize} — accuracy ${m.accuracy}%`]);
      toast.success(`Training complete — accuracy ${m.accuracy}%`);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setLogs(l => [...l, `[ERROR] ${msg}`]);
      toast.error(msg);
    } finally {
      setTraining(false);
      setProgress(100);
    }
  };

  const cm = metrics?.confusion;
  const comparisonData = models.map(m => {
    const c = comparison[m.id];
    return {
      name: m.id === "naiveBayes" ? "NB" : m.id === "logisticRegression" ? "LR" : m.id === "svm" ? "SVM" : "LSTM",
      accuracy: c?.accuracy || 0,
      precision: c?.precision || 0,
      recall: c?.recall || 0,
      f1: c?.f1 || 0,
    };
  });

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Model Training</h1>
          <div className="flex items-center gap-3">
            <p className="text-muted-foreground">Train a Multinomial Naive Bayes classifier on your uploaded dataset</p>
            {backendAvailable && (
              <span className="inline-flex items-center gap-1 rounded-full border border-success/40 bg-success/10 px-2 py-0.5 text-xs font-medium text-success">
                <Server className="h-3 w-3" /> scikit-learn backend active
              </span>
            )}
          </div>
        </div>

        {/* Dataset status */}
        <div className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3 ${activeSamples.length >= 4 ? "border-success/30 bg-success/5" : "border-destructive/30 bg-destructive/5"}`}>
          <div className="flex items-center gap-3">
            {activeSamples.length >= 4 ? <CheckCircle2 className="h-5 w-5 text-success" /> : <AlertTriangle className="h-5 w-5 text-destructive" />}
            <div>
              <p className="text-sm font-medium text-foreground">
                {datasetSamples.length > 0 && !useDemo
                  ? `Using uploaded dataset — ${labelCounts.total} labeled rows`
                  : `Using built-in demo dataset — ${labelCounts.total} samples`}
              </p>
              <p className="text-xs text-muted-foreground">
                {labelCounts.spam} spam · {labelCounts.ham} ham
                {datasetSamples.length === 0 && " — upload a CSV with a 'label' column for real training"}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            {datasetSamples.length > 0 && (
              <Button size="sm" variant="outline" onClick={() => setUseDemo(d => !d)}>
                {useDemo ? "Use My Dataset" : "Use Demo Dataset"}
              </Button>
            )}
            <Link to="/datasets"><Button size="sm" variant="outline"><Database className="mr-2 h-4 w-4" />Manage Dataset</Button></Link>
          </div>
        </div>

        {/* Model Selection */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {models.map(m => (
            <button key={m.id} onClick={() => setSelected(m.id)}
              className={`rounded-xl border p-4 text-left transition-all ${selected === m.id ? "border-primary bg-primary/5 cyber-glow" : "border-border bg-card hover:border-primary/30"}`}>
              <Brain className={`h-6 w-6 mb-2 ${selected === m.id ? "text-primary" : "text-muted-foreground"}`} />
              <h4 className="font-semibold text-card-foreground">{m.name}</h4>
              <p className="text-xs text-muted-foreground">{m.desc}</p>
              {comparison[m.id] && (
                <p className="mt-2 text-xs text-primary font-mono">acc {comparison[m.id]!.accuracy}%</p>
              )}
            </button>
          ))}
        </div>

        {/* Training Controls */}
        <div className="rounded-xl border border-border bg-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-card-foreground">Training Controls</h3>
            <Button onClick={startTraining} disabled={training || activeSamples.length < 4}>
              <Play className="mr-2 h-4 w-4" />{training ? "Training..." : "Start Training"}
            </Button>
          </div>
          {/* Progress */}
          <div className="mb-4">
            <div className="flex justify-between text-xs text-muted-foreground mb-1">
              <span>Progress</span><span>{Math.round(progress)}%</span>
            </div>
            <div className="h-3 w-full rounded-full bg-muted overflow-hidden">
              <div className="h-full rounded-full gradient-primary transition-all duration-300" style={{ width: `${progress}%` }} />
            </div>
          </div>
          {/* Logs */}
          <div className="h-40 overflow-y-auto rounded-lg bg-background p-3 font-mono text-xs text-muted-foreground space-y-1">
            {logs.map((log, i) => <div key={i} className={log.includes("DONE") ? "text-success" : log.includes("ERROR") ? "text-destructive" : ""}>{log}</div>)}
            {logs.length === 0 && <div>Waiting to start...</div>}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Metrics */}
          <div className="rounded-xl border border-border bg-card p-6">
            <h3 className="mb-4 font-semibold text-card-foreground">Model Metrics</h3>
            {metrics ? (
              <>
                <div className="grid grid-cols-2 gap-4">
                  {(["accuracy", "precision", "recall", "f1"] as const).map(m => (
                    <div key={m} className="rounded-lg bg-background p-4 text-center">
                      <p className="text-2xl font-bold text-primary">{metrics[m]}%</p>
                      <p className="text-xs text-muted-foreground capitalize">{m === "f1" ? "F1 Score" : m}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  {models.find(x => x.id === metrics.modelId)?.name} · trained on {metrics.trainSize} / tested on {metrics.testSize} · vocab {metrics.vocabSize}
                </p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">No model trained yet. Click <span className="text-foreground font-medium">Start Training</span> to begin.</p>
            )}
          </div>

          {/* Confusion Matrix */}
          <div className="rounded-xl border border-border bg-card p-6">
            <h3 className="mb-4 font-semibold text-card-foreground">Confusion Matrix</h3>
            {cm ? (
              <div className="grid grid-cols-2 gap-2 max-w-xs mx-auto">
                <div className="rounded-lg bg-success/10 p-4 text-center">
                  <p className="text-xl font-bold text-success">{cm.tp}</p>
                  <p className="text-xs text-muted-foreground">True Positive</p>
                </div>
                <div className="rounded-lg bg-destructive/10 p-4 text-center">
                  <p className="text-xl font-bold text-destructive">{cm.fp}</p>
                  <p className="text-xs text-muted-foreground">False Positive</p>
                </div>
                <div className="rounded-lg bg-destructive/10 p-4 text-center">
                  <p className="text-xl font-bold text-destructive">{cm.fn}</p>
                  <p className="text-xs text-muted-foreground">False Negative</p>
                </div>
                <div className="rounded-lg bg-success/10 p-4 text-center">
                  <p className="text-xl font-bold text-success">{cm.tn}</p>
                  <p className="text-xs text-muted-foreground">True Negative</p>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Train a model to see confusion matrix.</p>
            )}
          </div>
        </div>

        {/* Comparison */}
        <div className="rounded-xl border border-border bg-card p-6">
          <h3 className="mb-1 font-semibold text-card-foreground">Model Comparison</h3>
          <p className="mb-4 text-xs text-muted-foreground">Train each model to populate this chart. Empty bars = not trained yet.</p>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={comparisonData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={12} />
              <YAxis domain={[0, 100]} stroke="hsl(var(--muted-foreground))" fontSize={12} />
              <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, color: "hsl(var(--card-foreground))" }} />
              <Bar dataKey="accuracy" fill="hsl(var(--chart-accent))" radius={[4, 4, 0, 0]} />
              <Bar dataKey="precision" fill="hsl(var(--chart-ham))" radius={[4, 4, 0, 0]} />
              <Bar dataKey="recall" fill="hsl(var(--chart-spam))" radius={[4, 4, 0, 0]} />
              <Bar dataKey="f1" fill="hsl(var(--chart-neutral))" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </DashboardLayout>
  );
}
