import { useEffect, useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { LucideIcon, User, Save, Trash2, Download, Upload, Shield, Mail as MailIcon, Database } from "lucide-react";
import { toast } from "sonner";
import {
  computeHistoryStats, getHistory, clearHistory, clearDataset,
  downloadFile, toCSV, saveManyToHistory, HistoryEntry,
} from "@/lib/spamEngine";

const PROFILE_KEY = "spamguard_profile_v1";

interface ProfileData {
  name: string;
  email: string;
  organization: string;
  role: string;
  bio: string;
}

const defaultProfile: ProfileData = {
  name: "Researcher",
  email: "you@university.edu",
  organization: "AI & Expert Systems Course",
  role: "Student",
  bio: "Exploring hybrid AI + rule-based spam detection.",
};

function loadProfile(): ProfileData {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? { ...defaultProfile, ...JSON.parse(raw) } : defaultProfile;
  } catch { return defaultProfile; }
}

export default function Profile() {
  const [profile, setProfile] = useState<ProfileData>(loadProfile);
  const [stats, setStats] = useState(() => computeHistoryStats());

  useEffect(() => { setStats(computeHistoryStats(getHistory())); }, []);

  const onSave = () => {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    toast.success("Profile saved locally");
  };

  const onExportAll = () => {
    const entries = getHistory();
    if (!entries.length) return toast.error("No history to export");
    const rows = entries.map(e => ({
      timestamp: new Date(e.result.timestamp).toISOString(),
      sender: e.result.meta.sender,
      subject: e.result.meta.subject,
      body: e.result.meta.body.replace(/\s+/g, " ").slice(0, 500),
      prediction: e.result.isSpam ? "spam" : "ham",
      confidence: e.result.confidence.toFixed(4),
      risk: e.result.risk,
    }));
    downloadFile(`spamguard-export-${Date.now()}.csv`, toCSV(rows));
    toast.success(`Exported ${rows.length} records`);
  };

  const onBackupJSON = () => {
    const payload = { profile, history: getHistory(), exportedAt: new Date().toISOString() };
    downloadFile(`spamguard-backup-${Date.now()}.json`, JSON.stringify(payload, null, 2), "application/json");
    toast.success("Backup downloaded");
  };

  const onImport = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        if (data.profile) {
          setProfile({ ...defaultProfile, ...data.profile });
          localStorage.setItem(PROFILE_KEY, JSON.stringify(data.profile));
        }
        if (Array.isArray(data.history)) {
          const results = (data.history as HistoryEntry[]).map(h => h.result).filter(Boolean);
          saveManyToHistory(results);
        }
        setStats(computeHistoryStats(getHistory()));
        toast.success("Backup restored");
      } catch {
        toast.error("Invalid backup file");
      }
    };
    reader.readAsText(file);
  };

  const onClearHistory = () => {
    if (!confirm("Delete all analysis history? This cannot be undone.")) return;
    clearHistory();
    setStats(computeHistoryStats([]));
    toast.success("History cleared");
  };

  const onClearAll = () => {
    if (!confirm("Wipe ALL local data (profile, history, datasets)?")) return;
    clearHistory();
    clearDataset();
    localStorage.removeItem(PROFILE_KEY);
    setProfile(defaultProfile);
    setStats(computeHistoryStats([]));
    toast.success("All local data wiped");
  };

  const initials = profile.name.split(" ").map(s => s[0]).join("").slice(0, 2).toUpperCase() || "SG";

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Profile & Settings</h1>
          <p className="text-muted-foreground">Manage your local profile and SpamGuard data</p>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Profile card */}
          <div className="lg:col-span-2 rounded-xl border border-border bg-card p-6 space-y-4">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-full gradient-primary text-xl font-bold text-primary-foreground">
                {initials}
              </div>
              <div>
                <h2 className="text-lg font-semibold text-card-foreground">{profile.name}</h2>
                <p className="text-sm text-muted-foreground">{profile.role} · {profile.organization}</p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" value={profile.name} onChange={v => setProfile({ ...profile, name: v })} />
              <Field label="Email" value={profile.email} onChange={v => setProfile({ ...profile, email: v })} />
              <Field label="Organization" value={profile.organization} onChange={v => setProfile({ ...profile, organization: v })} />
              <Field label="Role" value={profile.role} onChange={v => setProfile({ ...profile, role: v })} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">Bio</label>
              <textarea value={profile.bio} onChange={e => setProfile({ ...profile, bio: e.target.value })} rows={3}
                className="w-full rounded-lg border border-input bg-background p-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none" />
            </div>

            <Button onClick={onSave}><Save className="mr-2 h-4 w-4" /> Save Profile</Button>
          </div>

          {/* Stats summary */}
          <div className="rounded-xl border border-border bg-card p-6 space-y-3">
            <h3 className="font-semibold text-card-foreground">Your Activity</h3>
            <Stat icon={MailIcon} label="Emails analyzed" value={stats.total} />
            <Stat icon={Shield} label="Spam detected" value={stats.spam} />
            <Stat icon={Shield} label="Safe (Ham)" value={stats.ham} />
            <Stat icon={Database} label="Avg. confidence" value={`${(stats.avgConfidence * 100).toFixed(1)}%`} />
          </div>
        </div>

        {/* Data management */}
        <div className="rounded-xl border border-border bg-card p-6 space-y-4">
          <h3 className="font-semibold text-card-foreground">Data Management</h3>
          <p className="text-sm text-muted-foreground">All data lives in your browser's local storage. Back up regularly to keep your work safe.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={onExportAll}><Download className="mr-2 h-4 w-4" /> Export history (CSV)</Button>
            <Button variant="outline" onClick={onBackupJSON}><Download className="mr-2 h-4 w-4" /> Full backup (JSON)</Button>
            <label className="inline-flex">
              <input type="file" accept="application/json" className="hidden" onChange={e => {
                const f = e.target.files?.[0]; if (f) onImport(f); e.target.value = "";
              }} />
              <Button variant="outline" asChild><span><Upload className="mr-2 h-4 w-4" /> Import backup</span></Button>
            </label>
            <Button variant="outline" onClick={onClearHistory}><Trash2 className="mr-2 h-4 w-4" /> Clear history</Button>
            <Button variant="destructive" onClick={onClearAll}><Trash2 className="mr-2 h-4 w-4" /> Wipe all local data</Button>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-muted-foreground">{label}</label>
      <input value={value} onChange={e => onChange(e.target.value)}
        className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring" />
    </div>
  );
}

function Stat({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-border/60 bg-background/50 px-3 py-2">
      <div className="flex items-center gap-2 text-sm text-muted-foreground"><Icon className="h-4 w-4" /> {label}</div>
      <span className="font-mono text-sm font-semibold text-foreground">{typeof value === "number" ? value.toLocaleString() : value}</span>
    </div>
  );
}