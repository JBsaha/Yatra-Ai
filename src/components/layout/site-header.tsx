import Link from "next/link";
import { Suspense } from "react";
import { Sparkles } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { AccountButton } from "@/components/auth/account-button";
import { ThemeToggle } from "./theme-toggle";
import { DesktopNav, DesktopNavLinks, MobileTabBar, MobileTabBarLinks } from "./site-nav";

export function SiteHeader() {
  return (
    <>
      <header className="no-print sticky top-0 z-40 border-b border-transparent bg-background/80 backdrop-blur-xl supports-[backdrop-filter]:bg-background/70 [&:has(+main_[data-scrolled])]:border-border">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Logo />
          <Suspense fallback={<DesktopNavLinks pathname={null} />}>
            <DesktopNav />
          </Suspense>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <AccountButton />
            <Button asChild size="lg" className="hidden rounded-full px-4 md:inline-flex">
              <Link href="/planner">
                <Sparkles data-icon="inline-start" />
                Plan a trip
              </Link>
            </Button>
          </div>
        </div>
      </header>
      <Suspense fallback={<MobileTabBarLinks pathname={null} />}>
        <MobileTabBar />
      </Suspense>
    </>
  );
}
