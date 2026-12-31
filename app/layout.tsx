import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ScrollProgressPencil } from "@/components/sketch-svg";
import { CommandPalette } from "@/components/command-palette";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import { FirebaseInit } from "@/components/firebase-init";

export const metadata: Metadata = {
  metadataBase: new URL("https://export-studio.web.app"),
  title: {
    default: "Export Studio — Private Instagram Data Export Analyzer",
    template: "%s | Export Studio",
  },
  description:
    "Analyze your official Instagram JSON data export ZIP directly in your browser. Find unfollowers, browse your own media, inspect activity stats, and create share cards with zero uploads and no login.",
  keywords: [
    "instagram data export analyzer",
    "unfollowers tracker no password",
    "instagram json export viewer",
    "not following back checker safe",
    "local instagram analytics",
    "instagram export studio",
  ],
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    url: "https://export-studio.web.app",
    siteName: "Export Studio",
    title: "Export Studio — Private Instagram Data Export Analyzer",
    description:
      "Drop your official Instagram JSON export ZIP to see unfollowers, media, and posting stats locally. 0 bytes uploaded.",
    images: [
      {
        url: "/sketches/hero-camera-pink.jpg",
        width: 1200,
        height: 900,
        alt: "Export Studio — Private Instagram Data Export Analyzer",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Export Studio — Private Instagram Data Export Analyzer",
    description:
      "No password, no uploads. Analyze your Instagram JSON export ZIP locally in your browser.",
    images: ["/sketches/hero-camera-pink.jpg"],
  },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "Export Studio",
    statusBarStyle: "default",
  },
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <Script
          src="https://cloud.umami.is/script.js"
          data-website-id="b2bf76f2-26ea-4bda-9677-f6836bc181ba"
          strategy="afterInteractive"
        />
      </head>
      <body className="min-h-screen flex flex-col font-sans antialiased">
        <ThemeProvider>
          <FirebaseInit />
          <ScrollProgressPencil />
          <CommandPalette />
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <MobileBottomNav />
          <SiteFooter />
        </ThemeProvider>
      </body>
    </html>
  );
}
