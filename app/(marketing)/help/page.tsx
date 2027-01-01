"use client";

import { useState } from "react";
import { CheckCircle2, HelpCircle, MessageSquare } from "lucide-react";

const FAQS = [
  {
    q: "My ZIP says it is an HTML export. What should I do?",
    a: "Go back to Instagram Accounts Center → Download your information, and when choosing Format, pick JSON instead of HTML. Export Studio cannot parse HTML files.",
  },
  {
    q: "Why does a large 1 GB+ file feel slower?",
    a: "Your browser reads the archive locally on your device so nothing is uploaded. We recommend using a desktop browser (Chrome, Safari, Firefox, or Edge) for very large exports with lots of video.",
  },
  {
    q: "Some folders like followers_1.json are missing.",
    a: "When requesting your export from Meta, make sure you included 'Followers and following', 'Content', and 'Your activity' instead of deselecting them.",
  },
  {
    q: "Do you read my Instagram Direct Messages?",
    a: "No. Message content is never parsed, displayed, or stored. The parser skips text fields and only counts the number of messages and threads.",
  },
];

export default function HelpPage() {
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setSent(true);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 space-y-10">
      <div>
        <h1 className="text-4xl font-bold tracking-tight">Help &amp; FAQ</h1>
        <p className="mt-2 text-ink-soft">
          Common questions about export formats, privacy, and large files.
        </p>
      </div>

      <div className="space-y-4">
        {FAQS.map((faq) => (
          <details key={faq.q} className="sketch-card-static p-5 group">
            <summary className="flex cursor-pointer items-center justify-between gap-3 text-lg font-bold tracking-tight list-none">
              <span className="flex items-center gap-2.5">
                <HelpCircle className="h-5 w-5 text-ink-soft shrink-0" />
                {faq.q}
              </span>
              <span className="font-mono text-sm text-ink-faint group-open:rotate-45 transition-transform">+</span>
            </summary>
            <p className="mt-3 text-sm text-ink-soft leading-relaxed pl-7">{faq.a}</p>
          </details>
        ))}
      </div>

      <section className="sketch-card-static p-6 space-y-4">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-ink-soft" />
          <h2 className="text-2xl font-bold tracking-tight">Send feedback</h2>
        </div>
        <p className="text-xs text-ink-soft">
          Message only — no files or export data are attached. Please do not include personal data, usernames, or private details.
        </p>

        {sent ? (
          <div className="space-y-3 rounded-xl border border-ink/20 bg-paper-muted p-4 text-sm text-ink">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
              <span>
                Ready to send! Because Export Studio has zero upload servers, open your email app below with your message pre-filled.
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={`mailto:dalvikaushik1234@gmail.com?subject=${encodeURIComponent("Export Studio Feedback")}&body=${encodeURIComponent(message.slice(0, 1500))}`}
                className="sketch-btn bg-ink px-4 py-2 text-xs text-paper"
              >
                Open Email App
              </a>
              <button
                type="button"
                onClick={() => {
                  setSent(false);
                  setMessage("");
                }}
                className="sketch-btn bg-paper px-4 py-2 text-xs border-ink/25"
              >
                Write Another Note
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tell us what worked well or what felt confusing..."
              className="sketch-input w-full rounded-2xl px-4 py-3 text-sm leading-relaxed resize-y"
              required
            />
            <button type="submit" className="sketch-btn bg-ink px-5 py-2.5 text-sm text-paper">
              Send Message
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
