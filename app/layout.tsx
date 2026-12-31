import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ScrollProgressPencil } from "@/components/sketch-svg";
import { CommandPalette } from "@/components/command-palette";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import { FirebaseInit } from "@/components/firebase-init";

export const metadata: Metadata = {
  title: "Export Studio — Local-First Instagram Export Analyzer",
  description:
    "Analyze your own Instagram data export ZIP right in your browser. Zero uploads, no passwords, pencil-sketch clarity.",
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
