import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface MetricCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  trend?: string;
  trendUp?: boolean;
  variant?: "default" | "spam" | "safe" | "accent";
}

const variantStyles = {
  default: "border-border",
  spam: "border-destructive/30 cyber-glow",
  safe: "border-success/30 cyber-glow",
  accent: "border-primary/30 cyber-glow",
};

const iconStyles = {
  default: "bg-muted text-muted-foreground",
  spam: "bg-destructive/10 text-destructive",
  safe: "bg-success/10 text-success",
  accent: "bg-primary/10 text-primary",
};

export function MetricCard({ title, value, icon: Icon, trend, trendUp, variant = "default" }: MetricCardProps) {
  return (
    <div className={cn("rounded-lg border bg-card p-6 transition-all hover:shadow-lg", variantStyles[variant])}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="mt-1 text-3xl font-bold tracking-tight text-card-foreground">{typeof value === "number" ? value.toLocaleString() : value}</p>
          {trend && (
            <p className={cn("mt-1 text-xs font-medium", trendUp ? "text-success" : "text-destructive")}>
              {trendUp ? "↑" : "↓"} {trend}
            </p>
          )}
        </div>
        <div className={cn("flex h-12 w-12 items-center justify-center rounded-lg", iconStyles[variant])}>
          <Icon className="h-6 w-6" />
        </div>
      </div>
    </div>
  );
}
