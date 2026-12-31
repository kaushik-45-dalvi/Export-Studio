"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";

const SHARE_URL = "https://export-studio.web.app";
const SHARE_TEXT =
  "Check your Instagram unfollowers & posting stats with zero password and 0 bytes uploaded — everything runs locally in your browser.";

export function ShareSiteButton({
  className = "",
  label = "Share with friends",
}: {
  className?: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({
          title: "Export Studio — Private IG Analyzer",
          text: SHARE_TEXT,
          url: SHARE_URL,
        });
        return;
      }
    } catch {
      // User dismissed share sheet or API unsupported — fall through to copy
    }

    try {
      await navigator.clipboard.writeText(SHARE_URL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Ignore clipboard errors in restricted browsers
    }
  };

  return (
    <button
      type="button"
      onClick={handleShare}
      className={`sketch-btn bg-paper px-5 py-3 text-sm text-ink border-ink/25 hover:border-ink ${className}`}
    >
      {copied ? (
        <>
          <Check className="h-4 w-4" />
          Link copied
        </>
      ) : (
        <>
          <Share2 className="h-4 w-4" />
          {label}
        </>
      )}
    </button>
  );
}
