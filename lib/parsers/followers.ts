import { FollowersFileSchema } from "@/lib/schemas/export";
import { buildSafeProfileUrl, normalizeUsername, safeJsonParse, toIsoDate } from "./utils";

export interface ParsedAccount {
  username: string;
  profileUrl: string;
  followedAt: string | null;
}

export function parseFollowersJson(rawText: string): {
  accounts: ParsedAccount[];
  error?: string;
} {
  const json = safeJsonParse(rawText);
  if (!json.ok) {
    return { accounts: [], error: `Malformed JSON: ${json.error}` };
  }

  const parsed = FollowersFileSchema.safeParse(json.data);
  if (!parsed.success) {
    return { accounts: [], error: "Unexpected followers JSON structure." };
  }

  const entries = Array.isArray(parsed.data)
    ? parsed.data
    : parsed.data.relationships_followers;

  const seen = new Set<string>();
  const accounts: ParsedAccount[] = [];

  for (const entry of entries) {
    const item = entry.string_list_data[0];
    if (!item) continue;
    const username = normalizeUsername(item.value || entry.title, item.href);
    if (!username || seen.has(username)) continue;
    seen.add(username);
    accounts.push({
      username,
      profileUrl: buildSafeProfileUrl(username),
      followedAt: toIsoDate(item.timestamp),
    });
  }

  return { accounts };
}
