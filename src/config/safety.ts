/**
 * Emergency numbers shown in the app. Add a number only with an official source.
 * - 112: India's single emergency number (Emergency Response Support System, MHA) — https://112.gov.in
 * - 1363: Ministry of Tourism 24x7 multilingual tourist helpline — https://tourism.gov.in
 */
export const EMERGENCY_NUMBERS = [
  { number: "112", label: "National emergency", source: "https://112.gov.in" },
  { number: "1363", label: "Tourist helpline", source: "https://tourism.gov.in" },
] as const;
