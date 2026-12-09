import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { themeInitScript } from "@/components/theme/theme";
import { SiteTrail } from "@/components/brand/site-trail";
import { Suspense } from "react";

const display = Bricolage_Grotesque({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

const body = Geist({
  variable: "--font-body",
  subsets: ["latin"],
});

const mono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "YatraAI — the travel planner that rescues your trip",
    template: "%s · YatraAI",
  },
  description:
    "Other apps plan your trip. YatraAI saves it when things go wrong. Budget trip planning for Darjeeling, Kalimpong, Kurseong, Mirik and Siliguri.",
  applicationName: "YatraAI",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f9fc" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1424" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en-IN"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${display.variable} ${body.variable} ${mono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="flex min-h-full flex-col">
        {/* Slow-drifting colour behind every glass surface */}
        <div className="app-aurora" aria-hidden>
          <div className="aurora-orb top-[-12%] left-[-10%] size-[42rem] bg-teal/30 dark:bg-teal/20" />
          <div className="aurora-orb top-[10%] right-[-14%] size-[36rem] bg-sky-400/25 [animation-delay:-8s] dark:bg-indigo-500/25" />
          <div className="aurora-orb bottom-[-18%] left-[18%] size-[38rem] bg-violet-400/22 [animation-delay:-14s] dark:bg-violet-500/20" />
          <div className="aurora-orb right-[8%] bottom-[-10%] size-[26rem] bg-amber-300/25 [animation-delay:-4s] dark:bg-fuchsia-500/12" />
        </div>
        {/* The hiking story along the bottom of every page (the home hero has its own) */}
        <Suspense fallback={null}>
          <SiteTrail />
        </Suspense>
        <a
          href="#main"
          className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to content
        </a>
        <TooltipProvider delayDuration={200}>
          <SiteHeader />
          <main id="main" className="flex-1">
            {children}
          </main>
          <SiteFooter />
          <Toaster position="top-center" richColors closeButton />
        </TooltipProvider>
      </body>
    </html>
  );
}
