import {
  CableCar,
  Coffee,
  Flag,
  Flame,
  Landmark,
  Leaf,
  Library,
  MountainSnow,
  Palette,
  PawPrint,
  ShoppingBag,
  Trees,
  Waves,
  type LucideIcon,
} from "lucide-react";
import type { Category } from "@/lib/types";

export const CATEGORY_ICON: Record<Category, LucideIcon> = {
  viewpoint: MountainSnow,
  monastery: Flag,
  temple: Flame,
  "tea-garden": Leaf,
  nature: Trees,
  lake: Waves,
  wildlife: PawPrint,
  heritage: Landmark,
  museum: Library,
  culture: Palette,
  market: ShoppingBag,
  food: Coffee,
  adventure: CableCar,
};

/** Hue per category for the card art; kept in the cool range so the grid stays on-brand. */
export const CATEGORY_HUE: Record<Category, number> = {
  viewpoint: 235,
  monastery: 60,
  temple: 40,
  "tea-garden": 160,
  nature: 150,
  lake: 215,
  wildlife: 120,
  heritage: 265,
  museum: 285,
  culture: 320,
  market: 20,
  food: 50,
  adventure: 195,
};
