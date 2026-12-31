import { describe, expect, it } from "vitest";
import { parseFollowersJson } from "@/lib/parsers/followers";
import { parseFollowingJson } from "@/lib/parsers/following";
import { parsePostsJson, parseReelsJson, parseStoriesJson } from "@/lib/parsers/media";
import { parseMessageCountOnlyJson } from "@/lib/parsers/activity";
import { sanitizeCsvCell } from "@/lib/parsers/utils";
import { compareFollowerSnapshots, computeRelationships } from "@/lib/compare/followers";
import {
  detectExportFormat,
  detectMediaMimeByMagicBytes,
  validateZipEntryPath,
  validateZipEntrySizes,
} from "@/lib/zip/reader";
import { signLicenseToken, verifyLicenseToken } from "@/lib/license/verify";

describe("ZIP security & format detection", () => {
  it("rejects path traversal and absolute paths (SEC-FILE-01)", () => {
    expect(validateZipEntryPath("../evil.json").safe).toBe(false);
    expect(validateZipEntryPath("a/b/../../etc/passwd").safe).toBe(false);
    expect(validateZipEntryPath("/etc/passwd").safe).toBe(false);
    expect(validateZipEntryPath("C:\\Windows\\system32").safe).toBe(false);
    expect(validateZipEntryPath("safe/file\0.json").safe).toBe(false);
    expect(validateZipEntryPath("connections/followers_and_following/followers_1.json").safe).toBe(true);
  });

  it("rejects zip bombs via compression ratio and size limits (SEC-FILE-02)", () => {
    expect(validateZipEntrySizes(100, 100_000, true).safe).toBe(false);
    expect(validateZipEntrySizes(10_000, 60 * 1024 * 1024, true).safe).toBe(false);
    expect(validateZipEntrySizes(1000, 5000, true).safe).toBe(true);
  });

  it("detects JSON vs HTML Instagram exports (FR-IMP-03)", () => {
    expect(
      detectExportFormat(["connections/followers_and_following/followers_1.json"]).format
    ).toBe("json");
    expect(
      detectExportFormat(["start_here.html", "followers_and_following/followers_1.html"]).format
    ).toBe("html");
    expect(detectExportFormat(["random/readme.txt"]).format).toBe("unknown");
  });

  it("validates image magic bytes (SEC-FILE-03)", () => {
    expect(
      detectMediaMimeByMagicBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))
    ).toBe("image/jpeg");
    expect(
      detectMediaMimeByMagicBytes(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]))
    ).toBe("image/png");
    expect(
      detectMediaMimeByMagicBytes(new Uint8Array([0x3c, 0x73, 0x63, 0x72, 0x69, 0x70, 0x74, 0x3e, 0, 0, 0, 0]))
    ).toBeNull();
  });
});

describe("Parsers & sanitization", () => {
  it("parses followers and following safely", () => {
    const followersRaw = JSON.stringify([
      { string_list_data: [{ value: "Alice", href: "https://instagram.com/alice", timestamp: 1700000000 }] },
      { string_list_data: [{ value: "Bob", href: "https://instagram.com/bob", timestamp: 1700000100 }] },
    ]);
    const followingRaw = JSON.stringify({
      relationships_following: [
        { string_list_data: [{ value: "Alice", timestamp: 1700000000 }] },
        { string_list_data: [{ value: "Charlie", timestamp: 1700000200 }] },
      ],
    });

    const f1 = parseFollowersJson(followersRaw);
    const f2 = parseFollowingJson(followingRaw);
    expect(f1.error).toBeUndefined();
    expect(f2.error).toBeUndefined();

    const rel = computeRelationships(f1.accounts, f2.accounts);
    expect(rel.mutuals.map((a) => a.username)).toEqual(["alice"]);
    expect(rel.fans.map((a) => a.username)).toEqual(["bob"]);
    expect(rel.notFollowingBack.map((a) => a.username)).toEqual(["charlie"]);
  });

  it("compares two follower snapshots for unfollowers and new followers (FR-FOL-04)", () => {
    const earlier = [
      { username: "alice", profileUrl: "https://www.instagram.com/alice/", followedAt: null },
      { username: "ghost", profileUrl: "https://www.instagram.com/ghost/", followedAt: null },
    ];
    const later = [
      { username: "alice", profileUrl: "https://www.instagram.com/alice/", followedAt: null },
      { username: "newbie", profileUrl: "https://www.instagram.com/newbie/", followedAt: null },
    ];

    const diff = compareFollowerSnapshots(earlier, later);
    expect(diff.unfollowers.map((a) => a.username)).toEqual(["ghost"]);
    expect(diff.newFollowers.map((a) => a.username)).toEqual(["newbie"]);
    expect(diff.retainedCount).toBe(1);
  });

  it("parses posts, reels, and stories metadata", () => {
    expect(
      parsePostsJson(JSON.stringify([{ media: [{ uri: "media/p1.jpg", creation_timestamp: 1700000000, title: "Hi" }] }])).items
    ).toHaveLength(1);
    expect(
      parseReelsJson(JSON.stringify({ ig_reels_media: [{ media: [{ uri: "media/r1.mp4", creation_timestamp: 1700000000 }] }] })).items
    ).toHaveLength(1);
    expect(
      parseStoriesJson(JSON.stringify({ ig_stories: [{ uri: "media/s1.jpg", creation_timestamp: 1700000000 }] })).items
    ).toHaveLength(1);
  });

  it("counts messages without retaining text content (SEC-DATA-04)", () => {
    const res = parseMessageCountOnlyJson(
      JSON.stringify({
        messages: [
          { timestamp_ms: 1700000000000, content: "TOP SECRET TEXT" },
          { timestamp_ms: 1700000001000, content: "DO NOT STORE" },
        ],
      })
    );
    expect(res.count).toBe(2);
    expect(JSON.stringify(res)).not.toContain("SECRET");
  });

  it("parses newer Meta wrapped followers and title-based following variants", () => {
    const wrappedFollowers = JSON.stringify({
      relationships_followers: [
        { title: "maya_art", string_list_data: [{ value: "", href: "https://instagram.com/maya_art", timestamp: 1700000000 }] },
      ],
    });
    const arrayFollowing = JSON.stringify([
      { title: "leo_photo", string_list_data: [{ href: "https://www.instagram.com/_u/leo_photo", timestamp: 1700000100 }] },
    ]);

    const f1 = parseFollowersJson(wrappedFollowers);
    const f2 = parseFollowingJson(arrayFollowing);
    expect(f1.error).toBeUndefined();
    expect(f2.error).toBeUndefined();
    expect(f1.accounts.map((a) => a.username)).toEqual(["maya_art"]);
    expect(f2.accounts.map((a) => a.username)).toEqual(["leo_photo"]);
  });

  it("sanitizes CSV formula injection characters (SEC-FILE-06)", () => {
    expect(sanitizeCsvCell("=CMD|'/C calc'!A0")).toBe("'=CMD|'/C calc'!A0");
    expect(sanitizeCsvCell("+1+1")).toBe("'+1+1");
    expect(sanitizeCsvCell("@SUM(A1:A2)")).toBe("'@SUM(A1:A2)");
    expect(sanitizeCsvCell("normal_user")).toBe("normal_user");
  });
});

describe("License JWT verification (SEC-PAY-03)", () => {
  it("signs and verifies a Pro license token", async () => {
    const token = await signLicenseToken("user_123", "1h", "cus_test");
    const verified = await verifyLicenseToken(token);
    expect(verified.valid).toBe(true);
    expect(verified.payload?.plan).toBe("pro");
    expect(verified.payload?.sub).toBe("user_123");

    const bad = await verifyLicenseToken(`${token}tampered`);
    expect(bad.valid).toBe(false);
  });
});
