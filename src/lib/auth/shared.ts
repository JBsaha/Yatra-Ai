/** Validation shared by the browser and the server. No storage here. */

/** Indian mobile numbers: 10 digits starting 6–9, with optional +91 / 91 / 0 prefix. Returns "+91XXXXXXXXXX". */
export function normalizePhone(raw: string): string | null {
  let d = raw.replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? `+91${d}` : null;
}

export function phoneError(raw: string): string | null {
  const d = raw.replace(/\D/g, "");
  if (!d) return "Enter your mobile number";
  if (normalizePhone(raw)) return null;
  if (d.length < 10) return "Mobile numbers have 10 digits";
  return "Enter a valid Indian mobile number (starts with 6, 7, 8 or 9)";
}

/** Masks all but the last 3 digits: +91 98••• ••210 */
export function maskPhone(phone: string): string {
  const d = phone.replace(/^\+91/, "");
  return `+91 ${d.slice(0, 2)}••• ••${d.slice(-3)}`;
}

/** Rejects PINs that are trivial to guess. */
export function pinError(pin: string): string | null {
  if (!/^\d{4}$/.test(pin)) return "Your PIN must be exactly 4 digits";
  if (/^(\d)\1{3}$/.test(pin)) return "Too easy to guess: avoid repeating one digit";
  if ("0123456789".includes(pin) || "9876543210".includes(pin)) return "Too easy to guess: avoid sequences like 1234";
  return null;
}

/** What the browser is allowed to know about the signed-in user. */
export type AuthUser = {
  /** masked, e.g. +91 98••• ••210 */
  phone: string;
  /** last two digits, for the avatar */
  tag: string;
  since: string;
  preferences: UserPreferences | null;
};

/** Planner choices remembered for the next trip. */
export type UserPreferences = {
  originId?: string;
  destination?: string;
  travellers?: number;
  budget?: number;
  transport?: string;
  interests?: string[];
  style?: string;
  updatedAt?: string;
};
