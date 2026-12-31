import { Info } from "lucide-react";

export function DisclaimerBanner({
  text = "Not affiliated with, endorsed by, or sponsored by Instagram or Meta. All analysis happens locally in your browser — nothing leaves your device.",
}: {
  text?: string;
}) {
  return (
    <div
      role="note"
      className="flex items-start gap-2.5 rounded-xl border-2 border-dashed border-ink/40 bg-paper-muted/70 px-3.5 py-2.5 text-xs text-ink-soft"
    >
      <Info className="h-4 w-4 shrink-0 mt-0.5 text-sketch-coral" />
      <p>{text}</p>
    </div>
  );
}
