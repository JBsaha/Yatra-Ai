import {
  Backpack,
  Bus,
  CableCar,
  Camera,
  Car,
  Coffee,
  Crown,
  Flag,
  Landmark,
  Leaf,
  MountainSnow,
  PawPrint,
  Plane,
  Scale,
  ShoppingBag,
  TrainFront,
  Trees,
  type LucideIcon,
} from "lucide-react";
import type { Interest, TransportMode, TravelStyle } from "@/lib/types";

export const INTEREST_ICON: Record<Interest, LucideIcon> = {
  nature: Trees,
  viewpoints: MountainSnow,
  tea: Leaf,
  spiritual: Flag,
  heritage: Landmark,
  wildlife: PawPrint,
  adventure: CableCar,
  food: Coffee,
  shopping: ShoppingBag,
  photography: Camera,
};

export const TRANSPORT_OPTIONS: { value: TransportMode; label: string; hint: string; icon: LucideIcon }[] = [
  { value: "train", label: "Train", hint: "to NJP", icon: TrainFront },
  { value: "bus", label: "Bus", hint: "to Siliguri", icon: Bus },
  { value: "flight", label: "Flight", hint: "to Bagdogra", icon: Plane },
  { value: "car", label: "Own car", hint: "drive up", icon: Car },
];

export const STYLE_OPTIONS: { value: TravelStyle; label: string; hint: string; icon: LucideIcon }[] = [
  { value: "budget", label: "Budget", hint: "Homestays, shared jeeps, local food", icon: Backpack },
  { value: "balanced", label: "Balanced", hint: "Hotels, private cab, cafés", icon: Scale },
  { value: "comfort", label: "Comfort", hint: "Premium stays, private cab", icon: Crown },
];
