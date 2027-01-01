export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 space-y-6">
      <h1 className="text-4xl font-bold tracking-tight">Terms of Service</h1>
      <p className="text-xs font-mono text-ink-faint">Last updated: January 1, 2027</p>

      <div className="sketch-card-static p-6 space-y-4 text-sm text-ink-soft leading-relaxed">
        <h2 className="text-xl font-bold text-ink">1. Own exports only</h2>
        <p>
          You may only upload and analyze official Instagram data exports belonging to your own account. You are responsible for respecting others&apos; rights in any tagged, reposted, or shared media you choose to save.
        </p>

        <h2 className="text-xl font-bold text-ink">2. Non-affiliation</h2>
        <p>
          Export Studio is not affiliated with, endorsed by, or sponsored by Instagram or Meta. It does not ask for your password, scrape Instagram, or automate account actions.
        </p>

        <h2 className="text-xl font-bold text-ink">3. Content Planner &amp; manual publishing</h2>
        <p>
          Posts, captions, templates, and media created in Creator Studio are stored strictly in your own browser. Reminders help you remember to publish manually in Instagram — Export Studio never posts automatically on your behalf.
        </p>

        <h2 className="text-xl font-bold text-ink">4. Accuracy &amp; availability</h2>
        <p>
          All insights reflect the exact snapshot date of your downloaded export. Recently changed accounts may differ.
        </p>
      </div>
    </div>
  );
}
