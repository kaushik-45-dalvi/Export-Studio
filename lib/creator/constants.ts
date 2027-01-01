/**
 * Constants, limits, built-in templates, starter hashtag collections, and emoji shortcuts
 * for the local-first Creator Studio.
 */

export const IG_CAPTION_MAX_CHARS = 2200;
export const IG_CAPTION_FOLD_CHARS = 125;
export const IG_MAX_HASHTAGS = 30;
export const MAX_DRAFT_MEDIA_BYTES = 100 * 1024 * 1024; // 100 MB per media item in IndexedDB
export const MAX_DRAFT_MEDIA_ITEMS = 10; // IG carousel max

export interface LayoutPreset {
  id: "square" | "portrait" | "story";
  label: string;
  ratio: string;
  width: number;
  height: number;
  useCase: string;
}

export const LAYOUT_PRESETS: ReadonlyArray<LayoutPreset> = [
  { id: "square", label: "Square Post", ratio: "1:1", width: 1080, height: 1080, useCase: "Classic grid post or carousel" },
  { id: "portrait", label: "Portrait Post", ratio: "4:5", width: 1080, height: 1350, useCase: "Feed post & tall carousel" },
  { id: "story", label: "Story / Reel Cover", ratio: "9:16", width: 1080, height: 1920, useCase: "Stories & vertical Reel covers" },
];

export const EMOJI_SHORTCUTS: ReadonlyArray<{ group: string; items: string[] }> = [
  { group: "Essentials", items: ["🔥", "📸", "🎬", "⚡", "🎯", "📌", "👇", "→"] },
  { group: "Vibes", items: ["🌙", "☀️", "☕", "🎧", "🌊", "🏔️", "✈️", "🖤"] },
  { group: "Creator", items: ["💡", "🛠️", "📈", "📝", "🎨", "🚀", "⏳", "✅"] },
];

export interface BuiltInCaptionTemplate {
  id: string;
  name: string;
  category: "Launch" | "Carousel" | "Reel" | "Personal" | "Fitness" | "Travel";
  body: string;
}

export const BUILT_IN_CAPTION_TEMPLATES: ReadonlyArray<BuiltInCaptionTemplate> = [
  {
    id: "tpl_photo_dump",
    name: "Monthly Photo Dump",
    category: "Personal",
    body: "A quiet recap of [Month] in frames:\n\n1. [Favorite moment]\n2. [Small win]\n3. [Best coffee/view]\n\nWhich slide feels most like your month?",
  },
  {
    id: "tpl_carousel_hook",
    name: "Educational Carousel Hook",
    category: "Carousel",
    body: "[Number] lessons I learned doing [Topic] the hard way →\n\nSwipe through before you start your next project. Save this post for when you need a quick checklist.\n\nDrop a question below if you want part 2.",
  },
  {
    id: "tpl_reel_teaser",
    name: "Short Reel Teaser",
    category: "Reel",
    body: "POV: You finally fixed [problem] after [time].\n\nDetails in the clip — full breakdown coming later this week.",
  },
  {
    id: "tpl_travel_log",
    name: "Travel Frame Log",
    category: "Travel",
    body: "[City / Place] — [Season/Year]\n\nOne spot you shouldn't skip: [Spot name]\nBest hour to go: [Time]\nWould I go back? 100%.",
  },
  {
    id: "tpl_project_launch",
    name: "Build / Launch Update",
    category: "Launch",
    body: "Shipped something I've been sketching for [timeframe]: [Project name].\n\nWhat it solves: [One sentence]\nBuilt with: [Stack / Craft]\n\nLink is in bio — honest feedback welcome.",
  },
  {
    id: "tpl_gym_progress",
    name: "Training Check-In",
    category: "Fitness",
    body: "Session [number] done.\n\nFocus today: [Lift / Run / Mobility]\nNote to future self: consistency beats one perfect week.",
  },
  {
    id: "tpl_bts",
    name: "Behind the Scenes",
    category: "Personal",
    body: "The final result looks clean. Here's the messy desk, 3 drafts, and late coffee that got it there.",
  },
  {
    id: "tpl_minimal_one_liner",
    name: "Minimal One-Liner",
    category: "Personal",
    body: "[Short observation — under 12 words.]",
  },
];

export const STARTER_HASHTAG_COLLECTIONS: ReadonlyArray<{
  id: string;
  name: string;
  tags: string[];
}> = [
  {
    id: "hc_photography",
    name: "Photography",
    tags: ["#photography", "#visualstorytelling", "#streetphotography", "#35mm", "#composition", "#monochrome", "#lightandshadow", "#framed"],
  },
  {
    id: "hc_travel",
    name: "Travel",
    tags: ["#travel", "#wanderlust", "#weekendtrip", "#cityscape", "#traveldiary", "#slowtravel", "#exploremore"],
  },
  {
    id: "hc_creator",
    name: "Creator & Build",
    tags: ["#buildinpublic", "#creatorlife", "#designprocess", "#behindthescenes", "#minimaldesign", "#sideproject", "#workflow"],
  },
  {
    id: "hc_fitness",
    name: "Fitness",
    tags: ["#training", "#consistency", "#gymroutine", "#fitnessjourney", "#discipline", "#strength"],
  },
];
