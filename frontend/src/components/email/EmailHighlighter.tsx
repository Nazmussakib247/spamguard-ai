import { useMemo } from "react";

interface Props {
  text: string;
  spamWords: string[];
  safeWords: string[];
}

// Splits text into segments and wraps spam words in red, safe in green.
export function EmailHighlighter({ text, spamWords, safeWords }: Props) {
  const parts = useMemo(() => {
    if (!text) return [{ t: "", k: "spam" as const, h: false }];
    const all = [
      ...spamWords.map(w => ({ w, kind: "spam" as const })),
      ...safeWords.map(w => ({ w, kind: "safe" as const })),
    ].sort((a, b) => b.w.length - a.w.length);
    if (!all.length) return [{ t: text, k: "spam" as const, h: false }];

    const escaped = all.map(a => a.w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const re = new RegExp(`(${escaped.join("|")})`, "gi");
    const tokens = text.split(re);
    return tokens.map((t) => {
      const lower = t.toLowerCase();
      const match = all.find(a => a.w.toLowerCase() === lower);
      return { t, k: match?.kind ?? ("spam" as const), h: !!match };
    });
  }, [text, spamWords, safeWords]);

  return (
    <div className="rounded-lg bg-background p-4 text-sm font-mono leading-relaxed text-foreground whitespace-pre-wrap break-words">
      {parts.map((p, i) =>
        p.h ? (
          <span
            key={i}
            className={
              p.k === "spam"
                ? "rounded bg-destructive/20 px-1 text-destructive font-semibold"
                : "rounded bg-success/20 px-1 text-success font-semibold"
            }
          >
            {p.t}
          </span>
        ) : (
          <span key={i}>{p.t}</span>
        ),
      )}
    </div>
  );
}
