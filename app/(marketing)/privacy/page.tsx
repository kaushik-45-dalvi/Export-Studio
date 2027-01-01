export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 space-y-6">
      <h1 className="text-4xl font-bold tracking-tight">Privacy Policy</h1>
      <p className="text-xs font-mono text-ink-faint">Last updated: January 1, 2027</p>

      <div className="sketch-card-static p-6 space-y-5 text-sm text-ink-soft leading-relaxed">
        <section className="space-y-2">
          <h2 className="text-xl font-bold text-ink">1. Local-only archive processing</h2>
          <p>
            Export Studio is hosted as a static web application on Firebase Hosting. Your Instagram export ZIP file, usernames, follower lists, media files, captions, account tags, and posting statistics are parsed and stored <strong>exclusively inside your own browser</strong> using Web Workers and IndexedDB. None of this archive data is ever uploaded to any server.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-bold text-ink">2. Message &amp; comment privacy</h2>
          <p>
            Export Studio never parses, displays, or stores the text content of your Direct Messages or comments. For local analytics only, the parser reads message counts, thread timestamps, comment counts, comment target handles (Media Owner), and 1:1 thread participant display labels so the private <strong>Friendship Score</strong> can rank interactions on your device.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-bold text-ink">3. Share cards &amp; Wrapped exports</h2>
          <p>
            Exported PNG share cards and 9:16 Wrapped Story slides are rendered locally in your browser and contain only aggregate numbers and your archetype (plus your own handle only if you unhide it). Third-party usernames and Friendship Score lists are never placed on exported share cards.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-bold text-ink">4. Anonymous website analytics</h2>
          <p>
            To understand overall site traffic (such as page views, countries, and device types), Export Studio loads two analytics tools:
          </p>
          <ul className="list-disc list-inside space-y-1">
            <li>
              <strong>Umami Cloud</strong> (<code>cloud.umami.is</code>) — cookie-free aggregate page analytics.
            </li>
            <li>
              <strong>Firebase Analytics / Google Analytics 4</strong> (<code>measurementId: G-49VF0S9B3E</code>) — standard aggregate traffic analytics, which may set analytics cookies/identifiers depending on your browser settings.
            </li>
          </ul>
          <p>
            Neither analytics service receives your ZIP file, usernames, follower lists, captions, media, or message counts. You can block analytics at any time using your browser&apos;s privacy controls or an ad/tracker blocker without affecting local archive analysis.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-bold text-ink">5. Local storage &amp; deletion</h2>
          <p>
            All imported snapshots, local tags, profiles, settings, Creator Studio drafts (<code>scheduled_posts</code>), saved captions, hashtag collections, custom templates, and recent emojis remain on your device until you remove them. Clicking <strong>Delete All Data</strong> on the <strong>Settings</strong> page clears IndexedDB (all 13 stores), Cache Storage, session storage, and recent emoji history.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xl font-bold text-ink">6. Billing &amp; Contact</h2>
          <p>
            The live site hosted on Firebase Hosting does not currently enable payments or collect card details. If you have any privacy questions or concerns, email{" "}
            <a
              href="mailto:dalvikaushik1234@gmail.com"
              className="font-mono text-ink underline underline-offset-4 hover:text-ink-soft"
            >
              dalvikaushik1234@gmail.com
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
