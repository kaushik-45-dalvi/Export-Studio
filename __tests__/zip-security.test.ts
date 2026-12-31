import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { parseInstagramZipBytes } from "@/lib/zip/parse-archive";
import {
  detectMediaMimeByMagicBytes,
  isSafeInstagramUrl,
  validateZipEntryPath,
  validateZipEntrySizes,
} from "@/lib/zip/reader";
import { createSyntheticExportZip } from "@/lib/fixtures/synthetic";
import { compareFollowerSnapshots, computeRelationships } from "@/lib/compare/followers";
import {
  buildTimeMachine,
  computeFriendshipScores,
  computePersonality,
  computeWrappedSummary,
} from "@/lib/analytics/studio";
import { sanitizeCsvCell } from "@/lib/parsers/utils";

describe("Adversarial dummy-ZIP security & end-to-end tests", () => {
  it("parses the full synthetic Dec & Oct dummy ZIP exports accurately end-to-end", async () => {
    const earlierFile = createSyntheticExportZip("earlier");
    const laterFile = createSyntheticExportZip("later");

    const earlierBytes = new Uint8Array(await earlierFile.arrayBuffer());
    const laterBytes = new Uint8Array(await laterFile.arrayBuffer());

    const resEarlier = parseInstagramZipBytes(earlierBytes);
    const resLater = parseInstagramZipBytes(laterBytes);

    expect(resEarlier.ok).toBe(true);
    expect(resLater.ok).toBe(true);
    if (!resEarlier.ok || !resLater.ok) return;

    // Exact follower/following & diff accuracy
    expect(resLater.data.followers.length).toBe(19);
    expect(resLater.data.following.length).toBe(19);

    const rel = computeRelationships(resLater.data.followers, resLater.data.following);
    expect(rel.mutuals).toHaveLength(14);
    expect(rel.notFollowingBack).toHaveLength(5);
    expect(rel.fans).toHaveLength(5);

    const diff = compareFollowerSnapshots(resEarlier.data.followers, resLater.data.followers);
    expect(diff.unfollowers.map((a) => a.username).sort()).toEqual([
      "brand.promo.bot",
      "ghost.account",
      "silent.watcher",
    ]);
    expect(diff.newFollowers.map((a) => a.username).sort()).toEqual([
      "new.illustrator",
      "paper.lanterns",
    ]);

    // Verify private message & comment text NEVER leaks anywhere into parsed result
    const serialized = JSON.stringify(resLater.data);
    expect(serialized).not.toContain("Private text that the parser strictly ignores");
    expect(serialized).not.toContain("Private comment text ignored");

    // Verify DM count equals exact sum of all 4 threads (142 + 96 + 58 + 34 = 330)
    expect(resLater.data.activity.messagesCount).toBe(330);
    expect(resLater.data.activity.messageThreads).toBe(4);

    // Verify Friendship Score ranks sketchbook.maya #1 and excludes account owner "Demo Owner"
    const friends = computeFriendshipScores(
      resLater.data.interactions,
      resLater.data.followers,
      resLater.data.following
    );
    expect(friends.source).toBe("interactions");
    expect(friends.items[0]?.displayName).toBe("sketchbook.maya");
    expect(friends.items.some((f) => f.displayName.toLowerCase() === "demo owner")).toBe(false);

    // Verify Personality, Time Machine, and Wrapped all compute cleanly
    const personality = computePersonality({
      followers: resLater.data.followers.length,
      following: resLater.data.following.length,
      mutuals: rel.mutuals.length,
      media: resLater.data.media,
      activity: resLater.data.activity,
    });
    expect(personality.code).toMatch(/^[ND]-[MS]-[CO]-[BW]$/);

    const tm = buildTimeMachine(resLater.data.media, { month: 11, day: 31 });
    expect(tm.firstPost?.takenAt?.slice(0, 10)).toBe("2024-12-31");
    expect(tm.matchMode).toBe("exact_day");

    const wrapped = computeWrappedSummary({
      year: "2026",
      media: resLater.data.media,
      activity: resLater.data.activity,
      followers: resLater.data.followers.length,
      following: resLater.data.following.length,
      mutuals: rel.mutuals.length,
    });
    expect(wrapped.yearLabel).toBe("2026");
    expect(wrapped.totalMedia).toBe(11);
  });

  it("rejects path traversal, URL-encoded traversal, absolute paths, UNC, and control chars", () => {
    expect(validateZipEntryPath("../../etc/passwd").safe).toBe(false);
    expect(validateZipEntryPath("%2e%2e%2fsecret.json").safe).toBe(false);
    expect(validateZipEntryPath("%252e%252e%252fsecret.json").safe).toBe(false);
    expect(validateZipEntryPath("%25252e%25252e%25252fsecret.json").safe).toBe(false);
    expect(validateZipEntryPath("a/%2e%2e/b.json").safe).toBe(false);
    expect(validateZipEntryPath("\\\\server\\share\\file.json").safe).toBe(false);
    expect(validateZipEntryPath("C:\\Windows\\System32\\cmd.exe").safe).toBe(false);
    expect(validateZipEntryPath("bad\x07path.json").safe).toBe(false);
    expect(validateZipEntryPath("a".repeat(1200)).safe).toBe(false);
    expect(validateZipEntryPath("connections/followers_and_following/followers_1.json").safe).toBe(true);

    const evilZip = zipSync({
      "../../evil.json": strToU8("[]"),
    });
    const res = parseInstagramZipBytes(evilZip);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("security_limit");
  });

  it("rejects real deflated zip bomb exceeding compression ratio limit", () => {
    // 2 MB of repeated zeros compresses to ~2 KB (> 1000:1 compression ratio!)
    const zeros = new Uint8Array(2 * 1024 * 1024);
    const bombZip = zipSync(
      { "connections/followers_and_following/followers_1.json": zeros },
      { level: 9 }
    );
    const res = parseInstagramZipBytes(bombZip);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("security_limit");

    // Forged ZIP header claiming 0 compressed bytes for a large entry must be rejected
    expect(validateZipEntrySizes(0, 50_000, true).safe).toBe(false);
    expect(validateZipEntrySizes(0, 0, true).safe).toBe(true);
  });

  it("rejects ZIPs exceeding max entry count", () => {
    const files: Record<string, Uint8Array> = {};
    for (let i = 0; i < 60; i++) {
      files[`dir/f_${i}.txt`] = strToU8("hi");
    }
    const zip = zipSync(files);
    const res = parseInstagramZipBytes(zip, { maxEntryCount: 25 });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("security_limit");
  });

  it("detects and clearly rejects HTML-format Instagram exports", () => {
    const htmlZip = zipSync({
      "start_here.html": strToU8("<html><body>Export</body></html>"),
      "followers_and_following/followers_1.html": strToU8("<html></html>"),
    });
    const res = parseInstagramZipBytes(htmlZip);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("html_export");
  });

  it("rejects corrupt/non-ZIP files and truncated garbage bytes without crashing", () => {
    const fake = strToU8("This is definitely not a ZIP archive!");
    expect(parseInstagramZipBytes(fake).ok).toBe(false);

    const truncated = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0xff]);
    const res = parseInstagramZipBytes(truncated);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("invalid_zip");
  });

  it("isolates malformed JSON and strips prototype-pollution payloads inside a valid ZIP", () => {
    const mixedZip = zipSync({
      "connections/followers_and_following/followers_1.json": strToU8("{ broken json"),
      "connections/followers_and_following/following.json": strToU8(
        '{"__proto__":{"polluted":true},"relationships_following":[{"string_list_data":[{"value":"safe_user","href":"https://evil.example/hijack","timestamp":1700000000}]}]}'
      ),
    });
    const res = parseInstagramZipBytes(mixedZip);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.skippedFiles).toHaveLength(1);
    expect(res.data.following).toHaveLength(1);
    expect(res.data.following[0]?.profileUrl).toBe("https://www.instagram.com/safe_user/");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("neutralizes XSS links, javascript: URLs, CSV formulas, and spoofed media magic bytes", () => {
    expect(isSafeInstagramUrl("https://www.instagram.com/alice/")).toBe(true);
    expect(isSafeInstagramUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeInstagramUrl("https://evil.example/alice")).toBe(false);
    expect(isSafeInstagramUrl("http://www.instagram.com/alice/")).toBe(false);

    expect(sanitizeCsvCell("=CMD|'/C calc'!A0")).toBe("'=CMD|'/C calc'!A0");
    expect(sanitizeCsvCell("-1+2")).toBe("'-1+2");

    // Spoofed SVG/HTML pretending to be JPEG or unknown MP4 brand rejected
    expect(detectMediaMimeByMagicBytes(strToU8("<svg onload=alert(1)></svg>"))).toBeNull();
    expect(
      detectMediaMimeByMagicBytes(
        new Uint8Array([0, 0, 0, 0, 0x66, 0x74, 0x79, 0x70, 0x78, 0x78, 0x78, 0x78])
      )
    ).toBeNull();
    // Valid MP4 isom brand accepted
    expect(
      detectMediaMimeByMagicBytes(
        new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d])
      )
    ).toBe("video/mp4");
  });

  it("honors cancellation callback immediately without parsing", () => {
    const zip = zipSync({
      "connections/followers_and_following/followers_1.json": strToU8("[]"),
    });
    const res = parseInstagramZipBytes(zip, { isCancelled: () => true });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("cancelled");
  });

  it("enforces post-decompression JSON budget against forged headers", () => {
    const bigJson = strToU8(JSON.stringify({ padding: "x".repeat(50_000) }));
    const zip = zipSync({ "connections/followers_and_following/followers_1.json": bigJson });
    const res = parseInstagramZipBytes(zip, { maxTotalJsonBytes: 5_000 });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("security_limit");
  });

  it("Account A: parses legacy 2022-2023 format (followers.json array, no DMs/likes)", () => {
    const zip = zipSync({
      "followers_and_following/followers.json": strToU8(
        JSON.stringify([
          { string_list_data: [{ value: "legacy_a", href: "https://www.instagram.com/legacy_a", timestamp: 1660000000 }] },
          { string_list_data: [{ value: "legacy_b", href: "https://www.instagram.com/legacy_b", timestamp: 1660000100 }] },
        ])
      ),
      "followers_and_following/following.json": strToU8(
        JSON.stringify({
          relationships_following: [
            { string_list_data: [{ value: "legacy_a", timestamp: 1660000000 }] },
            { string_list_data: [{ value: "legacy_c", timestamp: 1660000200 }] },
          ],
        })
      ),
    });
    const res = parseInstagramZipBytes(zip);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const rel = computeRelationships(res.data.followers, res.data.following);
    expect(rel.mutuals.map((a) => a.username)).toEqual(["legacy_a"]);
    expect(rel.fans.map((a) => a.username)).toEqual(["legacy_b"]);
    expect(rel.notFollowingBack.map((a) => a.username)).toEqual(["legacy_c"]);
    expect(res.data.activity.messagesCount).toBe(0);
  });

  it("Account B: parses modern 2024-2026 split creator export (wrapped followers, title-only following, mojibake UTF-8, e2ee/archived DMs)", () => {
    const mojibakeCoffee = "Morning \u00e2\u0098\u0095 #sketch"; // UTF-8 ☕ encoded as Latin-1
    const zip = zipSync({
      "connections/followers_and_following/followers_1.json": strToU8(
        JSON.stringify({
          relationships_followers: [
            { title: "creator_1", string_list_data: [{ value: "", href: "https://www.instagram.com/creator_1", timestamp: 1730000000 }] },
          ],
        })
      ),
      "connections/followers_and_following/followers_2.json": strToU8(
        JSON.stringify([
          { string_list_data: [{ value: "creator_2", href: "https://www.instagram.com/creator_2", timestamp: 1730000100 }] },
        ])
      ),
      "connections/followers_and_following/following.json": strToU8(
        JSON.stringify([
          { title: "creator_1", string_list_data: [{ href: "https://www.instagram.com/_u/creator_1", timestamp: 1730000000 }] },
          { title: "big_brand", string_list_data: [{ href: "https://www.instagram.com/_u/big_brand", timestamp: 1730000200 }] },
        ])
      ),
      "connections/followers_and_following/following_hashtags.json": strToU8(
        JSON.stringify({ relationships_following_hashtags: [{ string_list_data: [{ value: "design" }] }] })
      ),
      "your_instagram_activity/content/posts_1.json": strToU8(
        JSON.stringify([
          {
            title: mojibakeCoffee,
            media: [{ uri: "media/posts/p1.jpg", creation_timestamp: 1765000000, title: "" }],
          },
        ])
      ),
      "your_instagram_activity/messages/e2ee_cutover/thread_a/message_1.json": strToU8(
        JSON.stringify({
          participants: [{ name: "Me" }, { name: "creator_1" }],
          messages: [{ timestamp_ms: 1765000000000, content: "ULTRA SECRET E2EE" }],
        })
      ),
      "your_instagram_activity/messages/archived_threads/thread_b/message_1.json": strToU8(
        JSON.stringify({
          participants: [{ name: "Me" }, { name: "creator_2" }],
          messages: [{ timestamp_ms: 1765000001000, content: "ULTRA SECRET ARCHIVED" }],
        })
      ),
    });

    const res = parseInstagramZipBytes(zip);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.followers).toHaveLength(2);
    expect(res.data.following).toHaveLength(2);
    expect(res.data.media[0]?.caption).toContain("☕");
    expect(res.data.activity.messagesCount).toBe(2);
    expect(res.data.activity.messageThreads).toBe(2);
    expect(JSON.stringify(res.data)).not.toContain("ULTRA SECRET");
  });

  it("Account C: handles minimal account with only followers/following gracefully", () => {
    const zip = zipSync({
      "connections/followers_and_following/followers_1.json": strToU8(
        JSON.stringify([{ string_list_data: [{ value: "solo_friend", timestamp: 1700000000 }] }])
      ),
      "connections/followers_and_following/following.json": strToU8(
        JSON.stringify({
          relationships_following: [{ string_list_data: [{ value: "solo_friend", timestamp: 1700000000 }] }],
        })
      ),
    });
    const res = parseInstagramZipBytes(zip);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const friends = computeFriendshipScores(res.data.interactions, res.data.followers, res.data.following);
    expect(friends.source).toBe("relationships_only");
    expect(friends.items).toHaveLength(1);
  });

  it("Account D: ignores unknown Meta fields and isolates bad JSON safely", () => {
    const zip = zipSync({
      "connections/followers_and_following/followers_1.json": strToU8(
        JSON.stringify([
          {
            title: "known_user",
            future_meta_field: { nested: [1, 2, 3] },
            string_list_data: [{ value: "known_user", timestamp: 1700000000, extra_flag: true }],
          },
        ])
      ),
      "your_instagram_activity/likes/liked_posts.json": strToU8("{corrupt likes file"),
    });
    const res = parseInstagramZipBytes(zip);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.followers.map((a) => a.username)).toEqual(["known_user"]);
    expect(res.data.skippedFiles).toHaveLength(1);
  });
});
