import { FollowingFileSchema } from "@/lib/schemas/export";
import { buildSafeProfileUrl, normalizeUsername, safeJsonParse, toIsoDate } from "./utils";
import type { ParsedAccount } from "./followers";

export function parseFollowingJson(rawText: string): {
  accounts: ParsedAccount[];
  error?: string;
} {
  const json = safeJsonParse(rawText);
  if (!json.ok) {
    return { accounts: [], error: `Malformed JSON: ${json.error}` };
  }

  const parsed = FollowingFileSchema.safeParse(json.data);
  if (!parsed.success) {
    return { accounts: [], error: "Unexpected following JSON structure." };
  }

  const entries = Array.isArray(parsed.data)
    ? parsed.data
    : parsed.data.relationships_following;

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
