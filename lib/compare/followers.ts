import type { ParsedAccount } from "@/lib/parsers/followers";

export interface FollowerComparisonResult {
  notFollowingBack: ParsedAccount[];
  fans: ParsedAccount[];
  mutuals: ParsedAccount[];
}

export interface ImportDiffResult {
  unfollowers: ParsedAccount[];
  newFollowers: ParsedAccount[];
  retainedCount: number;
}

export function computeRelationships(
  followers: ParsedAccount[],
  following: ParsedAccount[]
): FollowerComparisonResult {
  const followerSet = new Set(followers.map((a) => a.username));
  const followingSet = new Set(following.map((a) => a.username));

  const notFollowingBack: ParsedAccount[] = [];
  const mutuals: ParsedAccount[] = [];
  const fans: ParsedAccount[] = [];

  for (const account of following) {
    if (followerSet.has(account.username)) {
      mutuals.push(account);
    } else {
      notFollowingBack.push(account);
    }
  }

  for (const account of followers) {
    if (!followingSet.has(account.username)) {
      fans.push(account);
    }
  }

  return { notFollowingBack, fans, mutuals };
}

/**
 * FR-FOL-04: Compare an earlier import's followers against a later import's followers.
 */
export function compareFollowerSnapshots(
  earlierFollowers: ParsedAccount[],
  laterFollowers: ParsedAccount[]
): ImportDiffResult {
  const earlierMap = new Map(earlierFollowers.map((a) => [a.username, a]));
  const laterMap = new Map(laterFollowers.map((a) => [a.username, a]));

  const unfollowers: ParsedAccount[] = [];
  const newFollowers: ParsedAccount[] = [];
  let retainedCount = 0;

  earlierMap.forEach((account, username) => {
    if (laterMap.has(username)) {
      retainedCount++;
    } else {
      unfollowers.push(account);
    }
  });

  laterMap.forEach((account, username) => {
    if (!earlierMap.has(username)) {
      newFollowers.push(account);
    }
  });

  return { unfollowers, newFollowers, retainedCount };
}
