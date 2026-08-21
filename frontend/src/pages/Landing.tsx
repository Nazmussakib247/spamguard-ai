import { Link } from "react-router-dom";
import { Shield, Zap, Brain, BarChart3, Mail, Database, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { computeHistoryStats, HistoryStats } from "@/lib/spamEngine";

const features = [
  { icon: Brain, title: "Naive Bayes Classifier", desc: "Multinomial Naive Bayes with Laplace smoothing — real in-browser training on your uploaded CSV dataset." },
  { icon: BarChart3, title: "Live Analytics", desc: "Spam trends, risk distribution, and top keyword charts computed from your own analysis history." },
  { icon: Database, title: "Dataset Manager", desc: "Upload a labeled CSV (email_text, label), preview rows, run batch analysis, and export results." },
  { icon: Zap, title: "Instant Detection", desc: "Hybrid rule + heuristic engine with confidence scores, tone detection, and Bangla/English support." },
  { icon: Mail, title: "Email Highlighter", desc: "Inline highlighting of spam-trigger and safe-context words with per-rule weight breakdown." },
  { icon: Shield, title: "Local-First Privacy", desc: "All data stays in your browser. Nothing leaves your machine — no account required." },
];

export default function Landing() {
  const [stats, setStats] = useState<HistoryStats | null>(null);

  useEffect(() => {
    // Set dark mode default
    if (!localStorage.getItem("theme")) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    }
    // Load real stats from history
    const s = computeHistoryStats();
    setStats(s);
  }, []);

  // Only show live stats section if the user has actually analyzed emails
  const hasData = stats && stats.total > 0;

  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <nav className="fixed top-0 z-50 w-full border-b border-border bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg gradient-primary">
              <Zap className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="text-xl font-bold text-foreground">SpamGuard AI</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link to="/detector"><Button variant="ghost">Try Detector</Button></Link>
            <Link to="/dashboard"><Button>Open Dashboard</Button></Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative overflow-hidden pt-32 pb-20">
        <div className="absolute inset-0 opacity-30">
          <div className="absolute left-1/4 top-1/4 h-96 w-96 rounded-full bg-primary/20 blur-3xl" />
          <div className="absolute right-1/4 bottom-1/4 h-96 w-96 rounded-full bg-accent/20 blur-3xl" />
        </div>
        <div className="relative mx-auto max-w-7xl px-4 text-center">
          <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/5 px-4 py-1.5 text-sm text-primary mb-6">
            <Shield className="h-4 w-4" /> Browser-Native ML · No Backend Required
          </div>
          <h1 className="mx-auto max-w-4xl text-5xl font-bold tracking-tight text-foreground md:text-7xl">
            Detect Spam with{" "}
            <span className="text-gradient">Machine Learning</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
            Upload a labeled dataset, train a real Naive Bayes classifier, and analyze emails — all inside your browser.
            No server. No signup. Your data stays yours.
          </p>
          <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <Link to="/dashboard">
              <Button size="lg" className="gap-2 px-8 text-base">
                Open Dashboard <ArrowRight className="h-5 w-5" />
              </Button>
            </Link>
            <Link to="/detector">
              <Button size="lg" variant="outline" className="gap-2 px-8 text-base">
                Try the Detector
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Live stats — only shown when the user has real data */}
      {hasData && (
        <section className="border-y border-border bg-card/50 py-12">
          <div className="mx-auto max-w-5xl px-4">
            <p className="text-center text-xs uppercase tracking-widest text-muted-foreground mb-6">
              Your session stats
            </p>
            <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
              <div className="text-center">
                <p className="text-3xl font-bold text-gradient">{stats.total.toLocaleString()}</p>
                <p className="mt-1 text-sm text-muted-foreground">Emails Analyzed</p>
              </div>
              <div className="text-center">
                <p className="text-3xl font-bold text-gradient">{stats.spam.toLocaleString()}</p>
                <p className="mt-1 text-sm text-muted-foreground">Spam Detected</p>
              </div>
              <div className="text-center">
                <p className="text-3xl font-bold text-gradient">{stats.ham.toLocaleString()}</p>
                <p className="mt-1 text-sm text-muted-foreground">Safe Emails</p>
              </div>
              <div className="text-center">
                <p className="text-3xl font-bold text-gradient">{(stats.avgConfidence * 100).toFixed(1)}%</p>
                <p className="mt-1 text-sm text-muted-foreground">Avg. Confidence</p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Features */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-foreground md:text-4xl">What It Actually Does</h2>
            <p className="mt-3 text-muted-foreground">Honest feature list — no overpromising</p>
          </div>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <div key={f.title} className="group rounded-xl border border-border bg-card p-6 transition-all hover:border-primary/30 hover:shadow-lg hover:cyber-glow">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <f.icon className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-semibold text-card-foreground">{f.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20">
        <div className="mx-auto max-w-3xl rounded-2xl border border-primary/20 bg-card p-12 text-center cyber-glow">
          <h2 className="text-3xl font-bold text-card-foreground">Ready to Guard Your Inbox?</h2>
          <p className="mt-4 text-muted-foreground">Start detecting spam emails — no account required.</p>
          <div className="mt-8 flex justify-center gap-4">
            <Link to="/detector"><Button size="lg">Analyze an Email</Button></Link>
            <Link to="/datasets"><Button size="lg" variant="outline">Upload Dataset</Button></Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-3 px-4 text-center text-sm text-muted-foreground sm:flex-row sm:justify-between sm:text-left">
          <p>© 2026 SpamGuard AI · All rights Reserved by Nazmus Sakib.</p>
          <div className="flex items-center gap-4">
            <a href="https://github.com/Nazmussakib247" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
              GitHub
            </a>
            <a href="https://www.linkedin.com/in/nazmussakib247/" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
              LinkedIn
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
