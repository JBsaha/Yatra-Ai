import { Compass, Home, Luggage, Sparkles, type LucideIcon } from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; match: (path: string) => boolean };

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Home", icon: Home, match: (p) => p === "/" },
  { href: "/planner", label: "Plan", icon: Sparkles, match: (p) => p.startsWith("/planner") },
  { href: "/explore", label: "Explore", icon: Compass, match: (p) => p.startsWith("/explore") },
  {
    href: "/trips",
    label: "My Trips",
    icon: Luggage,
    match: (p) => p.startsWith("/trips") || p.startsWith("/trip/"),
  },
];
