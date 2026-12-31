"use client";

import React, { useEffect, useRef, useState } from "react";

/**
 * Hand-drawn pencil underline with optional whisper-subtle Instagram accent.
 */
export function PencilUnderline({
  className = "",
  variant = "ig",
}: {
  className?: string;
  variant?: "ig" | "rose" | "ink";
}) {
  const stroke =
    variant === "ig"
      ? "url(#pencil-ig-grad)"
      : variant === "rose"
      ? "#e1306c"
      : "currentColor";

  return (
    <svg
      viewBox="0 0 220 12"
      fill="none"
      aria-hidden="true"
      preserveAspectRatio="none"
      className={`pointer-events-none w-full h-2.5 ${className}`}
    >
      <defs>
        <linearGradient id="pencil-ig-grad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#f59e0b" />
          <stop offset="35%" stopColor="#f77737" />
          <stop offset="70%" stopColor="#e1306c" />
          <stop offset="100%" stopColor="#833ab4" />
        </linearGradient>
      </defs>
      <path
        d="M2 8C42 3.5 84 9.5 124 5.5C160 2 192 7.5 218 4.8"
        stroke={stroke}
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.85"
      />
    </svg>
  );
}

/**
 * Sharp monochrome geometric archive-vault / "E" monogram mark (non-trademarked, LEG-04).
 */
export function SketchStudioLogo({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" aria-hidden="true" className={className}>
      {/* Solid dark-ink architectural outer frame */}
      <rect x="2" y="2" width="36" height="36" rx="8" className="fill-ink" />
      {/* Sharp negative-space geometric "E" formed as 3 precision stacked archive bars */}
      <rect x="11" y="10.5" width="18" height="4" rx="1" style={{ fill: "var(--bg-paper)" }} />
      <rect x="11" y="18" width="13" height="4" rx="1" style={{ fill: "var(--bg-paper)" }} />
      <rect x="11" y="25.5" width="18" height="4" rx="1" style={{ fill: "var(--bg-paper)" }} />
      {/* Minimal vertical spine connecting the bars */}
      <rect x="11" y="10.5" width="4" height="19" rx="1" style={{ fill: "var(--bg-paper)" }} />
      {/* Precision right-side indicator notch (export out) */}
      <path
        d="M27.5 16.5L31 20L27.5 23.5"
        stroke="var(--bg-paper)"
        strokeWidth="2.2"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
    </svg>
  );
}

/**
 * Delicate graphite scroll progress hairline at the top of the viewport.
 */
export function ScrollProgressPencil() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const total = doc.scrollHeight - window.innerHeight;
      if (total <= 0) {
        setProgress(0);
        return;
      }
      setProgress(Math.min(100, Math.max(0, (window.scrollY / total) * 100)));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 z-50 h-[2px] bg-transparent pointer-events-none"
    >
      <div
        className="h-full bg-ink transition-[width] duration-75"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}

/**
 * Scroll-linked vertical parallax wrapper for pencil-sketch illustrations & floating shards.
 */
export function ScrollParallax({
  children,
  speed = 0.12,
  rotateSpeed = 0,
  className = "",
}: {
  children: React.ReactNode;
  speed?: number;
  rotateSpeed?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [transform, setTransform] = useState("translate3d(0,0,0)");

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const update = () => {
      if (!ref.current) return;
      const rect = ref.current.getBoundingClientRect();
      const centerOffset = rect.top + rect.height / 2 - window.innerHeight / 2;
      const y = centerOffset * speed;
      const r = centerOffset * rotateSpeed;
      setTransform(`translate3d(0, ${y.toFixed(1)}px, 0) rotate(${r.toFixed(2)}deg)`);
    };
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    update();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, [speed, rotateSpeed]);

  return (
    <div ref={ref} style={{ transform }} className={`will-change-transform ${className}`}>
      {children}
    </div>
  );
}

/**
 * Hand-drawn floating graphite shard SVG (triangle / paper-plane accent).
 */
export function SketchShard({
  className = "",
  variant = "triangle",
}: {
  className?: string;
  variant?: "triangle" | "dot" | "plane";
}) {
  if (variant === "dot") {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
        <circle cx="12" cy="12" r="5" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 1.5" opacity="0.65" />
      </svg>
    );
  }
  if (variant === "plane") {
    return (
      <svg viewBox="0 0 56 44" fill="none" aria-hidden="true" className={className}>
        <path
          d="M4 18L50 6L30 39L22 25L4 18Z"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <path d="M50 6L22 25" stroke="currentColor" strokeWidth="1.3" />
        <path d="M18 28L28 36" stroke="currentColor" strokeWidth="1" opacity="0.45" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
      <path
        d="M8 10L40 14L22 40L8 10Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M11 13L35 16L22 36"
        stroke="currentColor"
        strokeWidth="1.1"
        opacity="0.55"
      />
      <path
        d="M16 17L24 31M20 17L27 28M26 18L30 24"
        stroke="currentColor"
        strokeWidth="0.9"
        opacity="0.35"
      />
    </svg>
  );
}

/**
 * Custom smooth graphite SVG illustration for the Hero:
 * A tilted sharpened drawing pencil sketching a flowing trail of Polaroids, hearts, and dotted arcs.
 */
export function HeroPencilSketch({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 640 480"
      fill="none"
      aria-label="Smooth graphite pencil sketch of a tilted drawing pencil sketching Polaroids, hearts, and flowing dotted arcs"
      className={className}
    >
      <defs>
        <linearGradient id="hero-pencil-glow" x1="120" y1="360" x2="540" y2="90" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#e1306c" stopOpacity="0.45" />
          <stop offset="50%" stopColor="#f77737" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.35" />
        </linearGradient>
        <linearGradient id="pencil-body" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3f3f46" />
          <stop offset="50%" stopColor="#18181b" />
          <stop offset="100%" stopColor="#52525b" />
        </linearGradient>
      </defs>

      {/* Whisper-soft blush & peach pencil smudge behind the tip */}
      <ellipse cx="328" cy="300" rx="110" ry="62" fill="url(#hero-pencil-glow)" opacity="0.22" transform="rotate(-14 328 300)" />

      {/* Flowing hand-drawn ribbon arcs emerging from pencil tip */}
      <path
        d="M326 296C260 326 218 240 162 252C108 264 96 178 44 166"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.7"
      />
      <path
        d="M328 298C272 346 208 260 154 276C94 294 82 204 28 190"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeDasharray="6 6"
        strokeLinecap="round"
        opacity="0.42"
      />
      <path
        d="M326 294C276 232 232 162 174 134C130 112 96 118 68 88"
        stroke="url(#hero-pencil-glow)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Sketched Polaroid 1 (top-left) */}
      <g transform="translate(86, 98) rotate(-14)">
        <rect x="0" y="0" width="76" height="90" rx="4" className="fill-paper" stroke="currentColor" strokeWidth="1.6" />
        <rect x="7" y="7" width="62" height="58" rx="2" stroke="currentColor" strokeWidth="1.1" opacity="0.65" />
        <path d="M14 54L30 36L44 48L54 39L64 54" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" opacity="0.45" />
        <circle cx="52" cy="22" r="5" fill="#f77737" opacity="0.35" />
      </g>

      {/* Sketched Polaroid 2 (mid-left) */}
      <g transform="translate(178, 178) rotate(8)">
        <rect x="0" y="0" width="84" height="98" rx="4" className="fill-paper" stroke="currentColor" strokeWidth="1.7" />
        <rect x="8" y="8" width="68" height="62" rx="2" stroke="currentColor" strokeWidth="1.1" opacity="0.65" />
        <path d="M22 44C22 34 38 30 42 40C46 30 62 34 62 44C62 56 42 64 42 64C42 64 22 56 22 44Z" fill="#e1306c" opacity="0.22" stroke="#e1306c" strokeWidth="1.2" />
      </g>

      {/* Sketched Polaroid 3 (near bottom-left) */}
      <g transform="translate(64, 248) rotate(12)">
        <rect x="0" y="0" width="62" height="72" rx="3.5" className="fill-paper" stroke="currentColor" strokeWidth="1.4" opacity="0.85" />
        <rect x="6" y="6" width="50" height="44" rx="1.5" stroke="currentColor" strokeWidth="1" opacity="0.5" />
        <path d="M12 40C20 26 32 32 48 18" stroke="currentColor" strokeWidth="1" strokeDasharray="3 3" opacity="0.4" />
      </g>

      {/* Delicate hand-drawn paper plane */}
      <g transform="translate(238, 92) rotate(-18)">
        <path d="M0 16L48 2L28 36L20 22L0 16Z" className="fill-paper" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M48 2L20 22" stroke="currentColor" strokeWidth="1.1" opacity="0.6" />
      </g>

      {/* Minimal sparkles & graphite dots */}
      <path d="M158 64L160.5 71L167.5 73.5L160.5 76L158 83L155.5 76L148.5 73.5L155.5 71L158 64Z" fill="currentColor" opacity="0.55" />
      <path d="M312 152L314 158L320 160L314 162L312 168L310 162L304 160L310 158L312 152Z" fill="#e1306c" opacity="0.65" />
      <path d="M250 326L252 332L258 334L252 336L250 342L248 336L242 334L248 332L250 326Z" fill="currentColor" opacity="0.4" />
      <circle cx="198" cy="146" r="2.2" fill="currentColor" opacity="0.4" />
      <circle cx="282" cy="212" r="1.8" fill="currentColor" opacity="0.35" />
      <circle cx="132" cy="316" r="2.5" stroke="currentColor" strokeWidth="1.1" opacity="0.4" />

      {/* Slanted fine-art wooden graphite pencil actively drawing at (326, 296) */}
      <g transform="translate(326, 296) rotate(-42)">
        {/* Subtle ground shadow under pencil */}
        <ellipse cx="110" cy="48" rx="92" ry="7" fill="currentColor" opacity="0.06" />

        {/* Sharpened wood cone */}
        <path
          d="M0 0L46 -17L46 17Z"
          fill="#f3efe8"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {/* Graphite lead tip */}
        <path d="M0 0L14 -5.2L14 5.2Z" className="fill-ink" />
        {/* Wood grain shading lines */}
        <path d="M16 -3L44 -12M18 2L44 10M20 -1L44 -2" stroke="currentColor" strokeWidth="0.9" opacity="0.35" />

        {/* Sleek hexagonal graphite pencil body */}
        <rect
          x="46"
          y="-17"
          width="196"
          height="34"
          rx="1"
          fill="url(#pencil-body)"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        {/* Facet ridge lines */}
        <line x1="46" y1="-6" x2="242" y2="-6" stroke="#ffffff" strokeWidth="1" opacity="0.32" />
        <line x1="46" y1="6" x2="242" y2="6" stroke="#ffffff" strokeWidth="0.8" opacity="0.18" />
        {/* Subtle diagonal hatching along bottom facet */}
        <path
          d="M58 17L66 7M74 17L82 7M90 17L98 7M106 17L114 7M122 17L130 7M138 17L146 7M154 17L162 7M170 17L178 7M186 17L194 7M202 17L210 7"
          stroke="#ffffff"
          strokeWidth="0.8"
          opacity="0.16"
        />

        {/* Metallic ferrule band */}
        <rect
          x="242"
          y="-17.5"
          width="26"
          height="35"
          fill="#e4e4e7"
          stroke="currentColor"
          strokeWidth="1.7"
        />
        <line x1="248" y1="-17" x2="248" y2="17" stroke="currentColor" strokeWidth="1" opacity="0.45" />
        <line x1="255" y1="-17" x2="255" y2="17" stroke="currentColor" strokeWidth="1" opacity="0.45" />
        <line x1="262" y1="-17" x2="262" y2="17" stroke="currentColor" strokeWidth="1" opacity="0.45" />

        {/* Soft blush-rose eraser */}
        <path
          d="M268 -16.5H288C294 -16.5 298 -12.5 298 -6.5V6.5C298 12.5 294 16.5 288 16.5H268V-16.5Z"
          fill="#f2a7bb"
          stroke="currentColor"
          strokeWidth="1.7"
        />
        <path d="M274 -11H289" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" opacity="0.5" />
      </g>
    </svg>
  );
}

/**
 * Scroll-triggered subtle reveal wrapper.
 */
export function SketchReveal({
  children,
  className = "",
  delayMs = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delayMs}ms` }}
      className={`transition-all duration-700 ease-out ${
        visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
      } ${className}`}
    >
      {children}
    </div>
  );
}
