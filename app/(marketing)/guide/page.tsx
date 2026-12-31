import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, Clock } from "lucide-react";
import { DisclaimerBanner } from "@/components/disclaimer-banner";

const STEPS = [
  {
    n: 1,
    title: "Open Accounts Center",
    body: "Open Instagram on your phone or web browser, go to Settings → Accounts Center.",
  },
  {
    n: 2,
    title: "Your information and permissions",
    body: "Select 'Your information and permissions' and then tap 'Download your information'.",
  },
  {
    n: 3,
    title: "Choose your Instagram account",
    body: "Pick 'Download or transfer information' → choose your account → pick 'Some of your information' (Followers & Following, Content, Likes, Comments, Saved) or 'All available information'.",
  },
  {
    n: 4,
    title: "Select JSON format (Important!)",
    body: "When asked for Format, switch from HTML to JSON. Set your date range (e.g. All time or Last year) and media quality.",
  },
  {
    n: 5,
    title: "Wait for the ZIP & import locally",
    body: "Meta will email you when the file is ready. Download the ZIP to your computer and drop it into Export Studio.",
  },
];

export default function GuidePage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 space-y-8">
      <div className="space-y-3">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-ink/30 bg-paper-muted px-3 py-1 text-xs font-mono text-ink-soft">
          Step-by-step guide
        </span>
        <h1 className="text-4xl font-bold tracking-tight">
          How to request your <span className="text-ink-soft">JSON export</span>
        </h1>
        <p className="text-ink-soft max-w-2xl">
          Export Studio reads only the official data archive provided by Instagram. Follow these five steps to get the right format.
        </p>
      </div>

      <div className="sketch-card-static p-4 flex items-start gap-3">
        <Clock className="h-5 w-5 text-ink shrink-0 mt-0.5" />
        <p className="text-sm text-ink-soft">
          <strong className="text-ink">Expect a short wait:</strong> Depending on your account size, Instagram may take anywhere from a few minutes to a couple of days to prepare your ZIP file.
        </p>
      </div>

      <div className="space-y-4">
        {STEPS.map((step) => (
          <div key={step.n} className="sketch-card-static p-5 flex items-start gap-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink font-mono text-sm font-bold text-paper">
              {step.n}
            </span>
            <div>
              <h2 className="text-xl font-bold tracking-tight">{step.title}</h2>
              <p className="mt-1 text-sm text-ink-soft leading-relaxed">{step.body}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sketch-card-static p-5 space-y-2">
          <div className="flex items-center gap-2 text-sketch-sage font-semibold text-sm">
            <CheckCircle2 className="h-4 w-4" />
            Supported Format: JSON
          </div>
          <p className="text-xs text-ink-soft">
            Look for folders like <code>connections/followers_and_following/followers_1.json</code> inside your ZIP.
          </p>
        </div>
        <div className="sketch-card-static p-5 space-y-2">
          <div className="flex items-center gap-2 text-sketch-rose font-semibold text-sm">
            <AlertTriangle className="h-4 w-4" />
            Not Supported: HTML
          </div>
          <p className="text-xs text-ink-soft">
            If your ZIP contains <code>start_here.html</code> or <code>.html</code> lists, request a new export and switch the format option to <strong>JSON</strong>.
          </p>
        </div>
      </div>

      <DisclaimerBanner />

      <div className="pt-2">
        <Link href="/app/import" className="sketch-btn bg-ink px-6 py-3 text-sm text-paper">
          I have my ZIP — Open Studio
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
