/**
 * Planner tuning for the rule-based fallback.
 * MUST_SEE: the classic stop of each town. A first-time visitor would be surprised to miss these,
 * so they get a score boost even when they only partly match the chosen interests.
 */
export const MUST_SEE: readonly string[] = [
  "tiger-hill",
  "batasia-loop",
  "himalayan-zoo-hmi",
  "deolo-hill",
  "durpin-monastery",
  "makaibari-tea-estate",
  "eagles-crag",
  "mirik-lake",
  "bengal-safari",
  "coronation-bridge",
];

export const MUST_SEE_BONUS = 2.5;
