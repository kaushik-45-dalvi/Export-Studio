import type { ArchetypeId } from "@/lib/archetypes";

/**
 * Editorial monochrome + subtle rose-accent vector emblems for all 12 archetypes,
 * plus Group Wrapped & Roast stamps. Self-contained inline SVG so PNG exports
 * (html-to-image) render razor-sharp at 2x with zero external requests or CORS issues.
 */
export function ArchetypeEmblem({
  id,
  className = "w-14 h-14",
  lightBg = false,
}: {
  id: ArchetypeId;
  className?: string;
  lightBg?: boolean;
}) {
  const stroke = lightBg ? "#141414" : "currentColor";
  const muted = lightBg ? "#737373" : "currentColor";
  const accent = "#e1306c";

  return (
    <svg
      viewBox="0 0 80 80"
      fill="none"
      aria-hidden="true"
      className={className}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* Subtle outer sketch halo */}
      <circle
        cx="40"
        cy="40"
        r="34"
        stroke={muted}
        strokeOpacity="0.18"
        strokeWidth="1.2"
        strokeDasharray="3 4"
      />

      {id === "midnight_poster" && (
        <>
          <path
            d="M48 18A22 22 0 1 0 60 54 18 18 0 0 1 48 18Z"
            stroke={stroke}
            strokeWidth="2.2"
            fill={accent}
            fillOpacity="0.12"
          />
          <circle cx="52" cy="24" r="2.2" fill={accent} />
          <circle cx="58" cy="34" r="1.4" fill={stroke} opacity="0.6" />
          <line x1="22" y1="58" x2="34" y2="58" stroke={stroke} strokeWidth="1.6" strokeOpacity="0.4" />
        </>
      )}

      {id === "story_addict" && (
        <>
          <circle
            cx="40"
            cy="40"
            r="22"
            stroke={accent}
            strokeWidth="2.6"
            strokeDasharray="14 6"
          />
          <circle cx="40" cy="40" r="15" stroke={stroke} strokeWidth="1.8" />
          <path d="M36 33L49 40L36 47V33Z" stroke={stroke} strokeWidth="2" fill={stroke} fillOpacity="0.08" />
        </>
      )}

      {id === "ghost_liker" && (
        <>
          <path
            d="M24 58V37a16 16 0 0 1 32 0v21l-5.5-4.5-5 4.5-5.5-4.5-5.5 4.5-5-4.5L24 58Z"
            stroke={stroke}
            strokeWidth="2.2"
            fill={stroke}
            fillOpacity="0.05"
          />
          <circle cx="34" cy="36" r="2.2" fill={stroke} />
          <circle cx="46" cy="36" r="2.2" fill={stroke} />
          <circle cx="58" cy="22" r="4" stroke={accent} strokeWidth="1.8" fill={accent} fillOpacity="0.18" />
        </>
      )}

      {id === "weekend_warrior" && (
        <>
          <rect x="18" y="24" width="44" height="36" rx="5" stroke={stroke} strokeWidth="2.2" />
          <line x1="18" y1="34" x2="62" y2="34" stroke={stroke} strokeWidth="1.8" />
          <line x1="29" y1="18" x2="29" y2="26" stroke={stroke} strokeWidth="2.2" />
          <line x1="51" y1="18" x2="51" y2="26" stroke={stroke} strokeWidth="2.2" />
          <rect x="24" y="40" width="8" height="14" rx="2" fill={accent} fillOpacity="0.28" stroke={accent} strokeWidth="1.5" />
          <rect x="48" y="40" width="8" height="14" rx="2" fill={accent} fillOpacity="0.28" stroke={accent} strokeWidth="1.5" />
          <circle cx="40" cy="44" r="1.5" fill={stroke} opacity="0.45" />
          <circle cx="40" cy="50" r="1.5" fill={stroke} opacity="0.45" />
        </>
      )}

      {id === "streak_machine" && (
        <>
          <rect x="18" y="46" width="8" height="14" rx="2" stroke={stroke} strokeWidth="1.8" />
          <rect x="30" y="38" width="8" height="22" rx="2" stroke={stroke} strokeWidth="1.8" />
          <rect x="42" y="30" width="8" height="30" rx="2" stroke={stroke} strokeWidth="1.8" />
          <rect x="54" y="20" width="8" height="40" rx="2" stroke={accent} strokeWidth="2.2" fill={accent} fillOpacity="0.16" />
          <polyline points="20,40 34,31 46,24 58,15" stroke={stroke} strokeWidth="1.8" />
        </>
      )}

      {id === "quiet_archivist" && (
        <>
          <rect x="20" y="24" width="40" height="34" rx="4" stroke={stroke} strokeWidth="2.2" />
          <path d="M26 24v-4a2 2 0 0 1 2-2h14l4 6" stroke={stroke} strokeWidth="2" />
          <path d="M33 34h14v18l-7-5-7 5V34Z" stroke={accent} strokeWidth="2" fill={accent} fillOpacity="0.15" />
        </>
      )}

      {id === "caption_poet" && (
        <>
          <rect x="20" y="18" width="32" height="44" rx="3" stroke={stroke} strokeWidth="2" />
          <line x1="26" y1="28" x2="46" y2="28" stroke={stroke} strokeWidth="1.6" strokeOpacity="0.65" />
          <line x1="26" y1="36" x2="44" y2="36" stroke={stroke} strokeWidth="1.6" strokeOpacity="0.65" />
          <line x1="26" y1="44" x2="38" y2="44" stroke={stroke} strokeWidth="1.6" strokeOpacity="0.65" />
          <path d="M44 52L60 28l4 3-16 24-6 2 2-5Z" stroke={accent} strokeWidth="2" fill={accent} fillOpacity="0.18" />
        </>
      )}

      {id === "reel_rocket" && (
        <>
          <rect x="24" y="16" width="32" height="48" rx="6" stroke={stroke} strokeWidth="2.2" />
          <line x1="24" y1="28" x2="56" y2="28" stroke={stroke} strokeWidth="1.8" />
          <line x1="33" y1="16" x2="29" y2="28" stroke={stroke} strokeWidth="1.6" />
          <line x1="47" y1="16" x2="43" y2="28" stroke={stroke} strokeWidth="1.6" />
          <path d="M36 38L49 45L36 52V38Z" stroke={accent} strokeWidth="2" fill={accent} fillOpacity="0.18" />
        </>
      )}

      {id === "photo_dump_duke" && (
        <>
          <rect x="18" y="24" width="28" height="32" rx="3" transform="rotate(-10 18 24)" stroke={stroke} strokeWidth="1.8" strokeOpacity="0.55" />
          <rect x="30" y="20" width="30" height="34" rx="3" transform="rotate(6 30 20)" stroke={stroke} strokeWidth="2.2" fill={lightBg ? "#ffffff" : "#111113"} />
          <rect x="35" y="26" width="20" height="16" rx="1.5" transform="rotate(6 35 26)" stroke={accent} strokeWidth="1.8" fill={accent} fillOpacity="0.12" />
          <line x1="35" y1="47" x2="48" y2="48.5" stroke={stroke} strokeWidth="1.6" strokeOpacity="0.55" />
        </>
      )}

      {id === "early_bird" && (
        <>
          <line x1="16" y1="50" x2="64" y2="50" stroke={stroke} strokeWidth="2.2" />
          <path d="M24 50a16 16 0 0 1 32 0" stroke={accent} strokeWidth="2.2" fill={accent} fillOpacity="0.14" />
          <line x1="40" y1="18" x2="40" y2="26" stroke={stroke} strokeWidth="2" />
          <line x1="23" y1="25" x2="28" y2="30" stroke={stroke} strokeWidth="2" />
          <line x1="57" y1="25" x2="52" y2="30" stroke={stroke} strokeWidth="2" />
        </>
      )}

      {id === "circle_keeper" && (
        <>
          <circle cx="40" cy="40" r="19" stroke={stroke} strokeWidth="1.8" strokeDasharray="4 4" />
          <circle cx="40" cy="40" r="6" fill={accent} fillOpacity="0.2" stroke={accent} strokeWidth="2" />
          <circle cx="40" cy="21" r="4" stroke={stroke} strokeWidth="2" fill={lightBg ? "#fff" : "#111"} />
          <circle cx="57" cy="48" r="4" stroke={stroke} strokeWidth="2" fill={lightBg ? "#fff" : "#111"} />
          <circle cx="23" cy="48" r="4" stroke={stroke} strokeWidth="2" fill={lightBg ? "#fff" : "#111"} />
        </>
      )}

      {id === "steady_chronicler" && (
        <>
          <polyline
            points="16,42 26,42 32,26 40,54 48,30 54,42 64,42"
            stroke={accent}
            strokeWidth="2.4"
          />
          <line x1="16" y1="58" x2="64" y2="58" stroke={stroke} strokeWidth="1.6" strokeOpacity="0.35" />
        </>
      )}
    </svg>
  );
}

export function GroupConstellationEmblem({ className = "w-11 h-11" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className} strokeLinecap="round">
      <circle cx="32" cy="32" r="24" stroke="#141414" strokeOpacity="0.16" strokeDasharray="3 4" strokeWidth="1.3" />
      <line x1="20" y1="22" x2="44" y2="20" stroke="#141414" strokeWidth="1.4" strokeOpacity="0.45" />
      <line x1="20" y1="22" x2="32" y2="44" stroke="#141414" strokeWidth="1.4" strokeOpacity="0.45" />
      <line x1="44" y1="20" x2="32" y2="44" stroke="#e1306c" strokeWidth="1.6" strokeOpacity="0.7" />
      <circle cx="20" cy="22" r="5" fill="#fff" stroke="#141414" strokeWidth="2" />
      <circle cx="44" cy="20" r="5" fill="#fff" stroke="#141414" strokeWidth="2" />
      <circle cx="32" cy="44" r="5.5" fill="#e1306c" fillOpacity="0.18" stroke="#e1306c" strokeWidth="2" />
    </svg>
  );
}

export function RoastStampEmblem({ className = "w-10 h-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="32" cy="32" r="26" stroke="#141414" strokeOpacity="0.16" strokeWidth="1.4" strokeDasharray="3 3" />
      <path
        d="M34 14c2 9 12 13 12 24a14 14 0 1 1-28 0c0-6 4-11 7-14 0 4 2 6 4 6 0-7 2-12 5-16Z"
        stroke="#e1306c"
        strokeWidth="2.2"
        fill="#e1306c"
        fillOpacity="0.12"
      />
      <path d="M32 36c3 3 4 6 4 8a4 4 0 1 1-8 0c0-2 1-5 4-8Z" stroke="#141414" strokeWidth="1.8" />
    </svg>
  );
}
