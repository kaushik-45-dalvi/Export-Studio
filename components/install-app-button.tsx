"use client";

import { useEffect, useState } from "react";
import { Download, Smartphone } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface NavigatorWithStandalone extends Navigator {
  standalone?: boolean;
}

export function InstallAppButton({ compact = false }: { compact?: boolean }) {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showIosTip, setShowIosTip] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as NavigatorWithStandalone).standalone === true;
    if (standalone) {
      setIsInstalled(true);
      return;
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setPromptEvent(e as BeforeInstallPromptEvent);
    };

    const onInstalled = () => {
      setIsInstalled(true);
      setPromptEvent(null);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    const ua = window.navigator.userAgent.toLowerCase();
    const isIos = /iphone|ipad|ipod/.test(ua);
    if (isIos) setShowIosTip(true);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (isInstalled) return null;

  if (promptEvent) {
    return (
      <button
        type="button"
        onClick={async () => {
          await promptEvent.prompt();
          const res = await promptEvent.userChoice;
          if (res.outcome === "accepted") setIsInstalled(true);
          setPromptEvent(null);
        }}
        className={`sketch-btn bg-paper text-ink border-ink/25 hover:border-ink ${
          compact ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm w-full"
        }`}
      >
        <Download className="h-3.5 w-3.5" />
        Install App
      </button>
    );
  }

  if (showIosTip && !compact) {
    return (
      <div className="rounded-xl border border-dashed border-ink/25 bg-paper-muted/50 px-3.5 py-2.5 text-xs text-ink-soft flex items-start gap-2">
        <Smartphone className="h-4 w-4 shrink-0 mt-0.5 text-ink" />
        <p>
          <strong>Install on iPhone:</strong> tap Safari&apos;s <strong>Share</strong> icon, then <strong>Add to Home Screen</strong>.
        </p>
      </div>
    );
  }

  return null;
}
