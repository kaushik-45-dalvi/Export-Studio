export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 space-y-6">
      <h1 className="text-4xl font-bold tracking-tight">Privacy Policy</h1>
      <p className="text-xs font-mono text-ink-faint">Last updated: December 30, 2026</p>

      <div className="sketch-card-static p-6 space-y-4 text-sm text-ink-soft leading-relaxed">
        <h2 className="text-xl font-bold text-ink">1. Local-only processing</h2>
        <p>
          Your Instagram export ZIP file, usernames, follower lists, media files, and posting statistics are parsed and stored <strong>exclusively inside your own browser</strong> using Web Workers and IndexedDB. They are never uploaded to our servers.
        </p>

        <h2 className="text-xl font-bold text-ink">2. Message privacy</h2>
        <p>
          Export Studio skips message text content entirely. Only message and thread counts are calculated locally when present.
        </p>

        <h2 className="text-xl font-bold text-ink">3. Local storage &amp; deletion</h2>
        <p>
          Because your export data stays on your device, you can delete one snapshot or wipe all IndexedDB, Cache Storage, and local account tags immediately at any time from the <strong>Local Data</strong> page.
        </p>

        <h2 className="text-xl font-bold text-ink">4. Billing data (if enabled)</h2>
        <p>
          If optional billing is configured in a hosted deployment, Stripe processes card details directly. Our server never handles card numbers or your export data.
        </p>
      </div>
    </div>
  );
}
