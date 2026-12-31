"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { GitCompare, Upload, Users } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { FollowerTable } from "@/components/follower-table";
import { db, type ImportRecord } from "@/lib/db/dexie";
const EMPTY_IMPORTS: ImportRecord[] = [];
import { compareFollowerSnapshots, computeRelationships } from "@/lib/compare/followers";
import type { ParsedAccount } from "@/lib/parsers/followers";

type TabKey = "not_back" | "fans" | "mutuals" | "compare";

export default function FollowersPage() {
  const imports = useLiveQuery(() => db.imports.orderBy("importedAt").reverse().toArray(), [], EMPTY_IMPORTS);
  const [selectedId, setSelectedId] = useState<string>("");
  const [compareFromId, setCompareFromId] = useState<string>("");
  const [activeTab, setActiveTab] = useState<TabKey>("not_back");

  const [followers, setFollowers] = useState<ParsedAccount[]>([]);
  const [following, setFollowing] = useState<ParsedAccount[]>([]);
  const [earlierFollowers, setEarlierFollowers] = useState<ParsedAccount[]>([]);

  useEffect(() => {
    if (imports.length > 0 && !selectedId) {
      setSelectedId(imports[0]!.id);
    }
    if (imports.length > 1 && !compareFromId) {
      setCompareFromId(imports[1]!.id);
    }
  }, [imports, selectedId, compareFromId]);

  useEffect(() => {
    if (!selectedId) return;
    Promise.all([
      db.followers.where("importId").equals(selectedId).toArray(),
      db.following.where("importId").equals(selectedId).toArray(),
    ]).then(([f1, f2]) => {
      setFollowers(f1.map(({ username, profileUrl, followedAt }) => ({ username, profileUrl, followedAt })));
      setFollowing(f2.map(({ username, profileUrl, followedAt }) => ({ username, profileUrl, followedAt })));
    });
  }, [selectedId]);

  useEffect(() => {
    if (!compareFromId || compareFromId === selectedId) {
      setEarlierFollowers([]);
      return;
    }
    db.followers
      .where("importId")
      .equals(compareFromId)
      .toArray()
      .then((rows) =>
        setEarlierFollowers(
          rows.map(({ username, profileUrl, followedAt }) => ({ username, profileUrl, followedAt }))
        )
      );
  }, [compareFromId, selectedId]);

  const rel = useMemo(() => computeRelationships(followers, following), [followers, following]);
  const diff = useMemo(
    () => compareFollowerSnapshots(earlierFollowers, followers),
    [earlierFollowers, followers]
  );

  if (imports.length === 0) {
    return (
      <AppShell
        title="Follower Insights"
        subtitle="See who doesn't follow back, fans, mutuals, and unfollowers across snapshots."
      >
        <div className="sketch-card-static p-10 text-center space-y-4">
          <Users className="mx-auto h-10 w-10 text-sketch-rose" />
          <h2 className="text-2xl font-bold">No export imported yet</h2>
          <p className="text-sm text-ink-soft max-w-md mx-auto">
            Upload your Instagram JSON export ZIP (or try our one-click sample export) to explore your follower lists.
          </p>
          <Link href="/app/import" className="sketch-btn bg-ink px-5 py-2.5 text-sm text-paper">
            <Upload className="h-4 w-4" />
            Import an Export
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Follower Insights"
      subtitle="Lists reflect the snapshot date of your export — recently changed accounts may differ."
    >
      <div className="space-y-6">
        {/* Snapshot selector */}
        <div className="flex flex-wrap items-center justify-between gap-4 sketch-card-static p-4">
          <div className="flex items-center gap-3">
            <label htmlFor="active-import" className="text-xs font-mono uppercase text-ink-soft">
              Snapshot
            </label>
            <select
              id="active-import"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="sketch-input px-3 py-1.5 text-sm"
            >
              {imports.map((imp) => (
                <option key={imp.id} value={imp.id}>
                  {imp.label} ({imp.counts.followers} followers)
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-2 text-xs font-mono">
            <span className="rounded-lg border border-ink/25 bg-paper-muted px-2.5 py-1">
              {followers.length} followers
            </span>
            <span className="rounded-lg border border-ink/25 bg-paper-muted px-2.5 py-1">
              {following.length} following
            </span>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: "not_back" as const, label: `Not following back (${rel.notFollowingBack.length})` },
            { id: "fans" as const, label: `Fans (${rel.fans.length})` },
            { id: "mutuals" as const, label: `Mutuals (${rel.mutuals.length})` },
            { id: "compare" as const, label: "Compare snapshots" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`sketch-btn px-3.5 py-2 text-xs sm:text-sm ${
                activeTab === tab.id ? "bg-ink text-paper border-ink" : "bg-paper border-ink/20"
              }`}
            >
              {tab.id === "compare" && <GitCompare className="h-4 w-4" />}
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === "not_back" && (
          <FollowerTable
            accounts={rel.notFollowingBack}
            listName="not-following-back"
            emptyMessage="Everyone you follow follows you back!"
          />
        )}

        {activeTab === "fans" && (
          <FollowerTable
            accounts={rel.fans}
            listName="fans"
            emptyMessage="No fans found in this snapshot."
          />
        )}

        {activeTab === "mutuals" && (
          <FollowerTable
            accounts={rel.mutuals}
            listName="mutual-follows"
            emptyMessage="No mutual follows found."
          />
        )}

        {activeTab === "compare" && (
          <div className="space-y-5">
            {imports.length < 2 ? (
              <div className="sketch-card-static p-8 text-center space-y-3">
                <p className="text-xl font-bold">Import a second snapshot to compare</p>
                <p className="text-sm text-ink-soft">
                  Tip: Try loading both the <strong>Oct Sample</strong> and <strong>Dec Sample</strong> on the Import page to see unfollowers in action!
                </p>
                <Link href="/app/import" className="sketch-btn bg-paper-elevated px-4 py-2 text-sm">
                  Go to Import
                </Link>
              </div>
            ) : (
              <>
                <div className="sketch-card-static p-4 flex flex-wrap items-center gap-3">
                  <label htmlFor="compare-from" className="text-xs font-mono uppercase text-ink-soft">
                    Compare earlier snapshot:
                  </label>
                  <select
                    id="compare-from"
                    value={compareFromId}
                    onChange={(e) => setCompareFromId(e.target.value)}
                    className="sketch-input px-3 py-1.5 text-sm"
                  >
                    {imports
                      .filter((i) => i.id !== selectedId)
                      .map((imp) => (
                        <option key={imp.id} value={imp.id}>
                          {imp.label}
                        </option>
                      ))}
                  </select>
                  <span className="text-xs font-mono text-ink-soft">
                    → {imports.find((i) => i.id === selectedId)?.label}
                  </span>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="sketch-card-static p-4">
                    <span className="text-xs font-mono uppercase text-ink-soft">Unfollowers</span>
                    <p className="font-serif text-3xl font-bold text-sketch-rose">{diff.unfollowers.length}</p>
                  </div>
                  <div className="sketch-card-static p-4">
                    <span className="text-xs font-mono uppercase text-ink-soft">New Followers</span>
                    <p className="font-serif text-3xl font-bold text-sketch-sage">{diff.newFollowers.length}</p>
                  </div>
                  <div className="sketch-card-static p-4">
                    <span className="text-xs font-mono uppercase text-ink-soft">Retained</span>
                    <p className="font-serif text-3xl font-bold text-ink">{diff.retainedCount}</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <h2 className="text-xl font-bold">Who unfollowed</h2>
                  <FollowerTable
                    accounts={diff.unfollowers}
                    listName="unfollowers"
                    emptyMessage="No unfollowers between these two snapshots."
                  />
                </div>

                <div className="space-y-2 pt-4">
                  <h2 className="text-xl font-bold">New followers</h2>
                  <FollowerTable
                    accounts={diff.newFollowers}
                    listName="new-followers"
                    emptyMessage="No new followers between these two snapshots."
                  />
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
