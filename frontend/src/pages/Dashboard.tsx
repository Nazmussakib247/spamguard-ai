import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Mail, ShieldAlert, ShieldCheck, Target, Sparkles, ArrowRight } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area, PieChart, Pie, Cell } from "recharts";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { Button } from "@/components/ui/button";
import { computeHistoryStats, getHistory, HistoryStats } from "@/lib/spamEngine";

const PIE_COLORS = ["hsl(var(--chart-spam))", "hsl(var(--chart-ham))"];

export default function Dashboard() {
  const [stats, setStats] = useState<HistoryStats>(() => computeHistoryStats());

  useEffect(() => {
    const refresh = () => setStats(computeHistoryStats(getHistory()));
    refresh();
    const onStorage = () => refresh();
    window.addEventListener("storage", onStorage);
    const id = setInterval(refresh, 3000);
    return () => { window.removeEventListener("storage", onStorage); clearInterval(id); };
  }, []);

  const pieData = [
    { name: "Spam", value: stats.spam },
    { name: "Ham", value: stats.ham },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground">System Overview</h1>
            <p className="text-muted-foreground">Live statistics from your analyzed emails</p>
          </div>
          <Link to="/detector"><Button className="gap-2"><Sparkles className="h-4 w-4" /> Analyze Email <ArrowRight className="h-4 w-4" /></Button></Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard title="Total Analyzed" value={stats.total} icon={Mail} variant="accent" />
          <MetricCard title="Spam Detected" value={stats.spam} icon={ShieldAlert} variant="spam" />
          <MetricCard title="Safe Emails" value={stats.ham} icon={ShieldCheck} variant="safe" />
          <MetricCard title="Avg. Confidence" value={`${(stats.avgConfidence * 100).toFixed(1)}%`} icon={Target} variant="accent" />
        </div>

        {stats.total === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card p-12 text-center">
            <Mail className="mx-auto h-12 w-12 text-muted-foreground/40" />
            <p className="mt-4 text-muted-foreground">No analyses yet. Run your first detection to populate the dashboard.</p>
            <Link to="/detector" className="mt-4 inline-block"><Button>Open Email Detector</Button></Link>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-border bg-card p-6">
              <h3 className="mb-4 text-lg font-semibold text-card-foreground">Spam vs Ham (per day)</h3>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={stats.byDay}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} allowDecimals={false} />
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                  <Bar dataKey="spam" fill="hsl(var(--chart-spam))" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="ham" fill="hsl(var(--chart-ham))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="rounded-xl border border-border bg-card p-6">
              <h3 className="mb-4 text-lg font-semibold text-card-foreground">Detection Trend</h3>
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={stats.byDay}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} allowDecimals={false} />
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                  <Area type="monotone" dataKey="total" stroke="hsl(var(--chart-accent))" fill="hsl(var(--chart-accent))" fillOpacity={0.2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="rounded-xl border border-border bg-card p-6">
              <h3 className="mb-4 text-lg font-semibold text-card-foreground">Classification Split</h3>
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" innerRadius={70} outerRadius={110} paddingAngle={4} dataKey="value">
                    {pieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="mt-2 flex justify-center gap-6">
                <div className="flex items-center gap-2"><div className="h-3 w-3 rounded-full" style={{ background: "hsl(var(--chart-spam))" }} /><span className="text-sm text-muted-foreground">Spam ({stats.spam})</span></div>
                <div className="flex items-center gap-2"><div className="h-3 w-3 rounded-full" style={{ background: "hsl(var(--chart-ham))" }} /><span className="text-sm text-muted-foreground">Ham ({stats.ham})</span></div>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card p-6">
              <h3 className="mb-4 text-lg font-semibold text-card-foreground">Recent Activity</h3>
              <div className="space-y-2">
                {stats.recent.map(e => (
                  <div key={e.id} className="flex items-center justify-between rounded-lg border border-border bg-background p-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${e.result.isSpam ? "bg-destructive/10 text-destructive" : "bg-success/10 text-success"}`}>
                          {e.result.isSpam ? "SPAM" : "HAM"}
                        </span>
                        <span className="text-xs text-muted-foreground">{(e.result.confidence * 100).toFixed(0)}% · {e.result.risk}</span>
                      </div>
                      <p className="mt-0.5 truncate text-sm text-card-foreground">{e.result.meta.subject || e.result.meta.body.slice(0, 60)}</p>
                    </div>
                    <span className="ml-3 whitespace-nowrap text-xs text-muted-foreground">{new Date(e.result.timestamp).toLocaleTimeString()}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
