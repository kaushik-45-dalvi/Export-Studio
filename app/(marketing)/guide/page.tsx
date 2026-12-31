import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, Clock, Zap } from "lucide-react";
import { DisclaimerBanner } from "@/components/disclaimer-banner";

const STEPS = [
  {
    n: 1,
    title: "Open Meta Account Center",
    body: "Open Instagram on your phone or web browser, go to Settings → Accounts Center → Your information and permissions.",
  },
  {
    n: 2,
    title: "Click 'Export your information'",
    body: "Meta renamed the old 'Download your information' button to 'Export your information'. Click it, then tap 'Create export'.",
  },
  {
    n: 3,
    title: "Choose Instagram → Export to device",
    body: "Select your Instagram profile (not Facebook), then choose 'Export to device'.",
  },
  {
    n: 4,
    title: "Switch Format to JSON & pick Notify",
    body: "Change Format from HTML to JSON. Important: tap 'Notify' and pick your email address — otherwise the 'Start export' button stays disabled!",
  },
  {
    n: 5,
    title: "Start export & drop the ZIP locally",
    body: "Click 'Start export'. Once Meta emails your download link, save the ZIP to your device and drop it into Export Studio.",
  },
];

export default function GuidePage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 space-y-8">
      <div className="space-y-3">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-ink/30 bg-paper-muted px-3 py-1 text-xs font-mono text-ink-soft">
          2026 Meta UI Guide
        </span>
        <h1 className="text-4xl font-bold tracking-tight">
          How to request your <span className="text-ink-soft">JSON export</span>
        </h1>
        <p className="text-ink-soft max-w-2xl">
          Export Studio reads only the official data archive provided by Instagram. Follow these five steps to get the right format.
        </p>
      </div>

      {/* Fast 5-minute tip */}
      <div className="sketch-card-static border-ink/30 bg-paper-muted/50 p-5 flex items-start gap-3">
        <Zap className="h-5 w-5 text-ink shrink-0 mt-0.5" />
        <div className="text-sm text-ink-soft space-y-1">
          <p className="font-semibold text-ink">Fast 5-Minute Export Tip</p>
          <p>
            Choosing <strong>All available information</strong> + <strong>All time</strong> zips every video you ever posted and can take hours or days. For a quick ZIP in ~2–10 minutes, tap <strong>Customise information</strong>, select only <strong>Followers &amp; following, Likes, Comments, and Saved</strong>, and set Media quality to <strong>Low quality</strong>.
          </p>
        </div>
      </div>

      <div className="sketch-card-static p-4 flex items-start gap-3">
        <Clock className="h-5 w-5 text-ink shrink-0 mt-0.5" />
        <p className="text-sm text-ink-soft">
          <strong className="text-ink">Start export greyed out?</strong> Tap <strong>Notify</strong> and select your email delivery method — the button enables immediately once a delivery method is picked.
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
          <div className="flex items-center gap-2 text-ink font-semibold text-sm">
            <CheckCircle2 className="h-4 w-4" />
            Supported Format: JSON
          </div>
          <p className="text-xs text-ink-soft">
            Look for folders like <code>connections/followers_and_following/followers_1.json</code> inside your ZIP.
          </p>
        </div>
        <div className="sketch-card-static p-5 space-y-2">
          <div className="flex items-center gap-2 text-ink font-semibold text-sm">
            <AlertTriangle className="h-4 w-4" />
            Not Supported: HTML
          </div>
          <p className="text-xs text-ink-soft">
            If your ZIP contains <code>start_here.html</code> or <code>.html</code> lists, request a new export and switch the format option to <strong>JSON</strong>.
          </p>
        </div>
      </div>

      <DisclaimerBanner />

      <div className="pt-2 flex flex-wrap gap-3">
        <Link href="/app/import" className="sketch-btn bg-ink px-6 py-3 text-sm text-paper">
          I have my ZIP — Open Studio
          <ArrowRight className="h-4 w-4" />
        </Link>
        <Link href="/app/import" className="sketch-btn bg-paper px-6 py-3 text-sm text-ink border-ink/25">
          Try Live Demo Instead
        </Link>
      </div>
    </div>
  );
}
