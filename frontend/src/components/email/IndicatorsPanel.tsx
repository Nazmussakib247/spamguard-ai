import { SpamIndicators } from "@/lib/spamEngine";
import { Link2, AlertCircle, Type, Ruler, Repeat, ShieldCheck, ShieldAlert, AtSign } from "lucide-react";

const repColor: Record<SpamIndicators["senderReputation"], string> = {
  trusted: "text-success",
  neutral: "text-muted-foreground",
  unknown: "text-muted-foreground",
  suspicious: "text-destructive",
};

export function IndicatorsPanel({ indicators }: { indicators: SpamIndicators }) {
  const items = [
    { icon: Link2, label: "Links", value: indicators.links, sub: `${indicators.suspiciousLinks} suspicious` },
    { icon: AlertCircle, label: "Spam Keywords", value: indicators.suspiciousKeywords },
    { icon: Type, label: "Caps Ratio", value: `${(indicators.capsRatio * 100).toFixed(0)}%` },
    { icon: Repeat, label: "Repeated Patterns", value: indicators.repeatedWords },
    { icon: Ruler, label: "Email Length", value: `${indicators.length} chars` },
    { icon: AlertCircle, label: "Exclamations", value: indicators.exclamationCount },
  ];

  return (
    <div className="rounded-xl border border-border bg-card p-6">
      <h4 className="mb-4 font-semibold text-card-foreground">Spam Indicators</h4>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {items.map((it, i) => (
          <div key={i} className="rounded-lg border border-border/60 bg-background/50 p-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <it.icon className="h-4 w-4" />
              <span>{it.label}</span>
            </div>
            <p className="mt-1 text-lg font-bold font-mono text-foreground">{it.value}</p>
            {it.sub && <p className="text-xs text-muted-foreground">{it.sub}</p>}
          </div>
        ))}
      </div>
      <div className="mt-4 flex items-center justify-between rounded-lg border border-border/60 bg-background/50 p-3">
        <div className="flex items-center gap-2">
          <AtSign className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">Sender Reputation</span>
        </div>
        <div className={`flex items-center gap-1 text-sm font-semibold ${repColor[indicators.senderReputation]}`}>
          {indicators.trustedSender ? <ShieldCheck className="h-4 w-4" /> : <ShieldAlert className="h-4 w-4" />}
          {indicators.senderReputation}
        </div>
      </div>
    </div>
  );
}
