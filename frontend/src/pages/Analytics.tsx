import { useEffect, useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { computeHistoryStats, getHistory, HistoryStats } from "@/lib/spamEngine";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell } from "recharts";
import { BarChart3 } from "lucide-react";

const RISK_COLORS: Record<string, string> = {
  Low: "hsl(var(--chart-ham))",
  Medium: "hsl(var(--warning))",
  High: "hsl(var(--chart-spam))",
  Critical: "hsl(var(--destructive))",
};

export default function Analytics() {
  const [stats, setStats] = useState<HistoryStats>(() => computeHistoryStats());

  useEffect(() => {
    const refresh = () => setStats(computeHistoryStats(getHistory()));
    refresh();
    const id = setInterval(refresh, 3000);
    return () => clearInterval(id);
  }, []);

  if (stats.total === 0) {
    return (
      <DashboardLayout>
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Analytics</h1>
            <p className="text-muted-foreground">Insights from your detection history</p>
          </div>
          <div className="rounded-xl border border-dashed border-border bg-card p-12 text-center">
            <BarChart3 className="mx-auto h-12 w-12 text-muted-foreground/40" />
            <p className="mt-4 text-muted-foreground">Analyze a few emails to see analytics here.</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Analytics</h1>
          <p className="text-muted-foreground">Live insights computed from {stats.total} analyzed emails</p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-border bg-card p-6">
            <h3 className="mb-4 font-semibold text-card-foreground">Detection Timeline</h3>
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={stats.byDay}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} allowDecimals={false} />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                <Line type="monotone" dataKey="spam" stroke="hsl(var(--chart-spam))" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="ham" stroke="hsl(var(--chart-ham))" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="rounded-xl border border-border bg-card p-6">
            <h3 className="mb-4 font-semibold text-card-foreground">Top Spam Keywords (from your data)</h3>
            {stats.topKeywords.length ? (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={stats.topKeywords} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={12} allowDecimals={false} />
                  <YAxis dataKey="word" type="category" stroke="hsl(var(--muted-foreground))" fontSize={11} width={100} />
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                  <Bar dataKey="count" fill="hsl(var(--chart-accent))" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-12 text-center text-sm text-muted-foreground">No spam keywords detected yet.</p>
            )}
          </div>

          <div className="rounded-xl border border-border bg-card p-6">
            <h3 className="mb-4 font-semibold text-card-foreground">Risk Level Distribution</h3>
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={stats.byRisk.filter(r => r.count > 0)} cx="50%" cy="50%" innerRadius={60} outerRadius={110} paddingAngle={4} dataKey="count" nameKey="risk" label={(e) => `${e.risk}: ${e.count}`}>
                  {stats.byRisk.filter(r => r.count > 0).map((r, i) => <Cell key={i} fill={RISK_COLORS[r.risk]} />)}
                </Pie>
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="rounded-xl border border-border bg-card p-6">
            <h3 className="mb-4 font-semibold text-card-foreground">Summary</h3>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between border-b border-border pb-2"><dt className="text-muted-foreground">Total emails analyzed</dt><dd className="font-mono text-foreground">{stats.total}</dd></div>
              <div className="flex justify-between border-b border-border pb-2"><dt className="text-muted-foreground">Spam detected</dt><dd className="font-mono text-destructive">{stats.spam} ({((stats.spam / stats.total) * 100).toFixed(1)}%)</dd></div>
              <div className="flex justify-between border-b border-border pb-2"><dt className="text-muted-foreground">Ham (safe)</dt><dd className="font-mono text-success">{stats.ham} ({((stats.ham / stats.total) * 100).toFixed(1)}%)</dd></div>
              <div className="flex justify-between border-b border-border pb-2"><dt className="text-muted-foreground">Average confidence</dt><dd className="font-mono text-foreground">{(stats.avgConfidence * 100).toFixed(1)}%</dd></div>
              <div className="flex justify-between"><dt className="text-muted-foreground">High-confidence verdicts</dt><dd className="font-mono text-foreground">{stats.accuracyEstimate.toFixed(1)}%</dd></div>
            </dl>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
