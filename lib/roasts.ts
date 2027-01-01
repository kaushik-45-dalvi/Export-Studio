/**
 * Deterministic Roast Card Engine (Feature 1).
 * 44 distinct data-driven templates with playful AND softened variants.
 * Strict guardrails: NEVER references appearance, body, health, relationships,
 * religion, or any sensitive attribute; NEVER mentions other people or usernames.
 * Seeded deterministically by a stable FNV-1a hash of the user's own stats.
 */

export interface RoastStatsInput {
  totalPosts: number;
  postsCount: number;
  reelsCount: number;
  storiesCount: number;
  pctAfterMidnight: number;
  pctEarlyMorning: number;
  weekendPct: number;
  busiestMonth: string;
  busiestMonthCount: number;
  peakHour: number; // 0..23
  peakDay: string;
  longestStreakDays: number;
  avgCaptionLength: number;
  likesGiven: number;
  savedItems: number;
  commentsMade: number;
  followers: number;
  following: number;
  mutualPct: number;
  topEmoji: string;
}

interface RoastTemplate {
  id: string;
  condition: (s: RoastStatsInput) => boolean;
  playful: (s: RoastStatsInput) => string;
  soft: (s: RoastStatsInput) => string;
}

export const ROAST_TEMPLATES: ReadonlyArray<RoastTemplate> = [
  // Late night & timing (1-8)
  {
    id: "midnight_pct",
    condition: (s) => s.totalPosts > 0 && s.pctAfterMidnight >= 25,
    playful: (s) => `You posted ${s.totalPosts} times and ${s.pctAfterMidnight}% were late at night (22:00–03:59 UTC). Sleep is clearly optional.`,
    soft: (s) => `${s.pctAfterMidnight}% of your ${s.totalPosts} uploads landed between 22:00 and 03:59 UTC — a true night owl rhythm.`,
  },
  {
    id: "midnight_heavy",
    condition: (s) => s.totalPosts >= 3 && s.pctAfterMidnight >= 50,
    playful: (s) => `Over half your uploads (${s.pctAfterMidnight}%) clock in between 22:00 and 03:59 UTC. Your timezone owes you an apology.`,
    soft: (s) => `Over half of your uploads (${s.pctAfterMidnight}%) arrived during quiet late-night UTC hours.`,
  },
  {
    id: "peak_3am",
    condition: (s) => s.totalPosts > 0 && (s.peakHour === 2 || s.peakHour === 3 || s.peakHour === 4),
    playful: (s) => `Peak upload hour: ${String(s.peakHour).padStart(2, "0")}:00 UTC. Even the algorithm was blinking.`,
    soft: (s) => `Your favorite posting window is ${String(s.peakHour).padStart(2, "0")}:00 UTC — quiet hours suit your style.`,
  },
  {
    id: "peak_late_evening",
    condition: (s) => s.totalPosts > 0 && s.peakHour >= 21,
    playful: (s) => `Most active at ${String(s.peakHour).padStart(2, "0")}:00 UTC. Prime bedtime-scrolling cinema.`,
    soft: (s) => `You most often share around ${String(s.peakHour).padStart(2, "0")}:00 UTC once the day winds down.`,
  },
  {
    id: "early_bird_pct",
    condition: (s) => s.totalPosts > 0 && s.pctEarlyMorning >= 30,
    playful: (s) => `${s.pctEarlyMorning}% of uploads before 11:00 UTC. Who gave you morning energy?`,
    soft: (s) => `${s.pctEarlyMorning}% of your posts went live before 11:00 UTC — impressive morning consistency.`,
  },
  {
    id: "weekend_drop",
    condition: (s) => s.totalPosts >= 2 && s.weekendPct >= 45,
    playful: (s) => `${s.weekendPct}% weekend posts. Monday through Friday is basically radio silence.`,
    soft: (s) => `${s.weekendPct}% of your uploads land on weekends when there's room to share.`,
  },
  {
    id: "weekday_focus",
    condition: (s) => s.totalPosts >= 3 && s.weekendPct <= 20,
    playful: (s) => `Only ${s.weekendPct}% on weekends — treating the feed like a strict 9-to-5 shift.`,
    soft: (s) => `You mostly share during the week (${100 - s.weekendPct}% weekday uploads).`,
  },
  {
    id: "peak_day_named",
    condition: (s) => s.totalPosts >= 2 && s.peakDay !== "—",
    playful: (s) => `${s.peakDay} did all the heavy lifting for your entire profile calendar.`,
    soft: (s) => `${s.peakDay} stood out as your most natural day to publish.`,
  },

  // Volume & streaks (9-16)
  {
    id: "tiny_output",
    condition: (s) => s.totalPosts > 0 && s.totalPosts <= 5,
    playful: (s) => `${s.totalPosts} total uploads. Dropping content like it's a limited-edition album.`,
    soft: (s) => `With ${s.totalPosts} thoughtful uploads, you clearly prefer quality over volume.`,
  },
  {
    id: "zero_posts",
    condition: (s) => s.totalPosts === 0,
    playful: () => `Zero uploads in this export — pure stealth mode, zero digital footprints.`,
    soft: () => `No uploads were found in this snapshot — keeping your archive completely minimalist.`,
  },
  {
    id: "big_volume",
    condition: (s) => s.totalPosts >= 25,
    playful: (s) => `${s.totalPosts} uploads archived. Your camera roll has never known a day of peace.`,
    soft: (s) => `${s.totalPosts} archived items show real creative momentum across the year.`,
  },
  {
    id: "mid_volume",
    condition: (s) => s.totalPosts >= 6 && s.totalPosts < 25,
    playful: (s) => `${s.totalPosts} uploads — just enough to prove the account is not abandoned.`,
    soft: (s) => `${s.totalPosts} uploads strike a steady, sustainable creative pace.`,
  },
  {
    id: "streak_short",
    condition: (s) => s.longestStreakDays === 1 && s.totalPosts > 0,
    playful: () => `Longest streak: 1 day. Commitment issued a polite refund.`,
    soft: () => `You post on your own schedule rather than chasing daily streaks.`,
  },
  {
    id: "streak_mid",
    condition: (s) => s.longestStreakDays >= 2 && s.longestStreakDays < 7,
    playful: (s) => `A ${s.longestStreakDays}-day streak — solid sprint before vanishing into the drafts folder.`,
    soft: (s) => `You hit a fun ${s.longestStreakDays}-day streak when inspiration clicked.`,
  },
  {
    id: "streak_long",
    condition: (s) => s.longestStreakDays >= 7,
    playful: (s) => `${s.longestStreakDays} days straight. Even alarm clocks admire that kind of obsession.`,
    soft: (s) => `A ${s.longestStreakDays}-day streak takes real dedication and consistency.`,
  },
  {
    id: "busiest_month_spike",
    condition: (s) => s.busiestMonth !== "—" && s.busiestMonthCount >= 3,
    playful: (s) => `${s.busiestMonth} got ${s.busiestMonthCount} uploads, then the rest of the calendar waited patiently.`,
    soft: (s) => `${s.busiestMonth} was your standout month with ${s.busiestMonthCount} uploads.`,
  },

  // Format mix (17-23)
  {
    id: "zero_reels",
    condition: (s) => s.totalPosts > 0 && s.reelsCount === 0,
    playful: () => `Zero Reels posted. Boldly refusing to learn transition edits in 2026.`,
    soft: () => `You skipped Reels altogether and stayed loyal to classic formats.`,
  },
  {
    id: "reel_fan",
    condition: (s) => s.reelsCount >= 2,
    playful: (s) => `${s.reelsCount} Reels on the board — vertical video definitely won your drafts tab.`,
    soft: (s) => `${s.reelsCount} Reels bring great motion and energy to your archive.`,
  },
  {
    id: "zero_stories",
    condition: (s) => s.totalPosts > 0 && s.storiesCount === 0,
    playful: () => `Zero Stories archived. Keeping every side-quest completely off the record.`,
    soft: () => `You keep daily Stories quiet and focus on permanent posts instead.`,
  },
  {
    id: "story_heavy",
    condition: (s) => s.storiesCount >= 3,
    playful: (s) => `${s.storiesCount} Stories saved — living exclusively inside a 24-hour timer.`,
    soft: (s) => `${s.storiesCount} archived Stories capture the spontaneous moments along the way.`,
  },
  {
    id: "grid_loyalist",
    condition: (s) => s.postsCount >= 4 && s.postsCount >= s.reelsCount + s.storiesCount,
    playful: (s) => `${s.postsCount} static grid posts. Still editing square frames like it's 2016.`,
    soft: (s) => `Classic grid posts (${s.postsCount}) anchor the visual tone of your profile.`,
  },
  {
    id: "balanced_formats",
    condition: (s) => s.postsCount > 0 && s.reelsCount > 0 && s.storiesCount > 0,
    playful: (s) => `Posts (${s.postsCount}), Reels (${s.reelsCount}), and Stories (${s.storiesCount}) — picking all of the above.`,
    soft: (s) => `You blend posts (${s.postsCount}), Reels (${s.reelsCount}), and Stories (${s.storiesCount}) smoothly.`,
  },
  {
    id: "motion_only",
    condition: (s) => s.postsCount === 0 && s.totalPosts > 0,
    playful: (s) => `Zero still posts and ${s.totalPosts} Reels/Stories. Static photos are officially vintage.`,
    soft: (s) => `All ${s.totalPosts} uploads leaned into dynamic formats like Reels or Stories.`,
  },

  // Captions & emoji (24-29)
  {
    id: "short_captions",
    condition: (s) => s.totalPosts > 0 && s.avgCaptionLength > 0 && s.avgCaptionLength < 25,
    playful: (s) => `Average caption: ${s.avgCaptionLength} chars. Paying per letter or just mysterious?`,
    soft: (s) => `With ${s.avgCaptionLength}-character captions, you let the visuals speak first.`,
  },
  {
    id: "medium_captions",
    condition: (s) => s.avgCaptionLength >= 25 && s.avgCaptionLength < 85,
    playful: (s) => `${s.avgCaptionLength}-char captions — long enough to try, short enough to bail mid-sentence.`,
    soft: (s) => `Your ${s.avgCaptionLength}-character captions balance context and brevity nicely.`,
  },
  {
    id: "long_captions",
    condition: (s) => s.avgCaptionLength >= 85,
    playful: (s) => `${s.avgCaptionLength}-char captions. Somebody forgot this wasn't a blog.`,
    soft: (s) => `At ${s.avgCaptionLength} characters on average, you write thoughtful mini-stories.`,
  },
  {
    id: "no_captions",
    condition: (s) => s.totalPosts > 0 && s.avgCaptionLength === 0,
    playful: () => `Zero caption characters detected. Pure silent-film energy.`,
    soft: () => `No captions recorded here — clean, uncluttered gallery energy.`,
  },
  {
    id: "top_emoji",
    condition: (s) => Boolean(s.topEmoji),
    playful: (s) => `Most-used caption emoji: ${s.topEmoji}. Carrying half your personality on its back.`,
    soft: (s) => `Your signature caption emoji is ${s.topEmoji} — a fun recurring thread.`,
  },
  {
    id: "no_emoji",
    condition: (s) => s.totalPosts > 0 && !s.topEmoji,
    playful: () => `Zero emojis in your captions. Strict business-casual punctuation only.`,
    soft: () => `You kept your captions emoji-free and crisp.`,
  },

  // Likes, saves, comments (30-37)
  {
    id: "likes_supporter",
    condition: (s) => s.likesGiven >= 20 && s.likesGiven > s.totalPosts * 4,
    playful: (s) => `${s.likesGiven.toLocaleString()} likes given vs ${s.totalPosts} posts — full-time cheerleader, part-time uploader.`,
    soft: (s) => `You handed out ${s.likesGiven.toLocaleString()} likes — generous energy for the feed.`,
  },
  {
    id: "likes_big",
    condition: (s) => s.likesGiven >= 100,
    playful: (s) => `That thumb clocked ${s.likesGiven.toLocaleString()} likes. Hope it gets weekend benefits.`,
    soft: (s) => `${s.likesGiven.toLocaleString()} likes show you actively appreciate what you watch.`,
  },
  {
    id: "likes_zero",
    condition: (s) => s.likesGiven === 0,
    playful: () => `Zero likes in this file — scrolling with sunglasses and zero reactions.`,
    soft: () => `No likes data appeared in this export snapshot.`,
  },
  {
    id: "saved_vault",
    condition: (s) => s.savedItems >= 15,
    playful: (s) => `${s.savedItems.toLocaleString()} saved posts sitting in a vault you will definitely open "next Sunday."`,
    soft: (s) => `${s.savedItems.toLocaleString()} saved items form a solid inspiration library.`,
  },
  {
    id: "saved_huge",
    condition: (s) => s.savedItems >= 50,
    playful: (s) => `${s.savedItems.toLocaleString()} bookmarks. That's not a saved folder, that's a municipal archive.`,
    soft: (s) => `With ${s.savedItems.toLocaleString()} saved posts, you're a natural curator.`,
  },
  {
    id: "saved_light",
    condition: (s) => s.savedItems > 0 && s.savedItems < 15,
    playful: (s) => `Only ${s.savedItems} saved posts — suspiciously disciplined against bookmark hoarding.`,
    soft: (s) => `A tidy collection of ${s.savedItems} saved posts keeps bookmarks clutter-free.`,
  },
  {
    id: "comments_active",
    condition: (s) => s.commentsMade >= 10,
    playful: (s) => `${s.commentsMade} comments posted — never missing a chance to drop your two cents.`,
    soft: (s) => `You left ${s.commentsMade} comments, keeping real conversations moving.`,
  },
  {
    id: "comments_quiet",
    condition: (s) => s.commentsMade > 0 && s.commentsMade < 10,
    playful: (s) => `Just ${s.commentsMade} comments left. Rare guest appearances only.`,
    soft: (s) => `You chime in selectively (${s.commentsMade} comments recorded).`,
  },

  // Ratio & reciprocity (pure numbers, zero other-person references) (38-44)
  {
    id: "following_more",
    condition: (s) => s.following > s.followers && s.following > 0,
    playful: (s) => `Following ${s.following - s.followers} more accounts than follow back. Generous curiosity.`,
    soft: (s) => `You follow ${s.following} accounts for inspiration alongside ${s.followers} followers.`,
  },
  {
    id: "clean_ratio",
    condition: (s) => s.followers >= s.following && s.followers > 0,
    playful: (s) => `${s.followers} followers vs ${s.following} following — flexing a clean spreadsheet ratio.`,
    soft: (s) => `A balanced ${s.followers} to ${s.following} ratio shows steady organic interest.`,
  },
  {
    id: "high_mutuals",
    condition: (s) => s.mutualPct >= 70 && s.following > 0,
    playful: (s) => `${s.mutualPct}% mutual rate. Running a stricter door policy than a rooftop club.`,
    soft: (s) => `${s.mutualPct}% of your network is mutual — tight, genuine circle.`,
  },
  {
    id: "low_mutuals",
    condition: (s) => s.following >= 5 && s.mutualPct < 40,
    playful: (s) => `${s.mutualPct}% mutuals — treating the following list like a magazine rack.`,
    soft: (s) => `Your following list mixes peers with broader inspiration (${s.mutualPct}% mutual).`,
  },
  {
    id: "always_private",
    condition: () => true,
    playful: () => `Checked your own ZIP locally instead of handing over a password. Surprisingly responsible.`,
    soft: () => `Analyzing your own export locally keeps your account firmly in your control.`,
  },
  {
    id: "always_stats",
    condition: () => true,
    playful: (s) => `${s.totalPosts} uploads and ${s.likesGiven.toLocaleString()} likes later, the feed still owes you rent.`,
    soft: (s) => `${s.totalPosts} uploads and ${s.likesGiven.toLocaleString()} likes paint a clear picture of your year.`,
  },
  {
    id: "always_archive",
    condition: () => true,
    playful: () => `Somewhere in your drafts tab is a post from two seasons ago still waiting for a caption.`,
    soft: () => `Every archive is a small time capsule — good reminder to enjoy what you made.`,
  },
];

/**
 * Stable 32-bit FNV-1a hash so the same export stats always produce the exact same roast set.
 */
export function hashRoastSeed(stats: RoastStatsInput): number {
  const key = [
    stats.totalPosts,
    stats.postsCount,
    stats.reelsCount,
    stats.storiesCount,
    stats.pctAfterMidnight,
    stats.weekendPct,
    stats.peakHour,
    stats.longestStreakDays,
    stats.avgCaptionLength,
    stats.likesGiven,
    stats.savedItems,
    stats.followers,
    stats.following,
    stats.mutualPct,
    stats.busiestMonth,
  ].join("|");

  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export interface RoastSelectionResult {
  seed: number;
  lines: string[];
  templateIds: string[];
  softened: boolean;
}

/**
 * Select 3 distinct matching roast lines deterministically seeded by the user's stats.
 */
export function selectRoastLines(
  stats: RoastStatsInput,
  options: { soften?: boolean } = {}
): RoastSelectionResult {
  const soften = Boolean(options.soften);
  const seed = hashRoastSeed(stats);
  const matched = ROAST_TEMPLATES.filter((t) => t.condition(stats));

  // Deterministic Fisher-Yates shuffle using LCG seeded by FNV-1a hash
  const pool = [...matched];
  let rng = seed || 1;
  for (let i = pool.length - 1; i > 0; i--) {
    rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
    const j = rng % (i + 1);
    const tmp = pool[i]!;
    pool[i] = pool[j]!;
    pool[j] = tmp;
  }

  const picked = pool.slice(0, 3);
  return {
    seed,
    lines: picked.map((t) => (soften ? t.soft(stats) : t.playful(stats))),
    templateIds: picked.map((t) => t.id),
    softened: soften,
  };
}
