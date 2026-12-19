export type LocalizedText = string | Readonly<Record<string, string | undefined>>;
export type TextDirection = "ltr" | "rtl";

export interface LocalizationOptions {
  readonly defaultLocale: string;
  readonly supportedLocales: readonly string[];
  readonly fallbackLocales?: readonly string[];
  readonly rtlLocales?: readonly string[];
}

export class LocalizationError extends Error {
  constructor(readonly code: "UNSUPPORTED_LOCALE" | "INVALID_DATE" | "INVALID_TIME_ZONE", message: string) {
    super(message);
    this.name = "LocalizationError";
  }
}

function baseLocale(locale: string): string {
  return locale.toLowerCase().split("-")[0] ?? locale.toLowerCase();
}

export function resolveLocale(requested: string | undefined, options: LocalizationOptions): string {
  const supported = new Set(options.supportedLocales.map((locale) => locale.toLowerCase()));
  const candidates = [requested, ...(options.fallbackLocales ?? []), options.defaultLocale].filter((value): value is string => Boolean(value));
  for (const candidate of candidates) {
    const normalized = candidate.toLowerCase();
    if (supported.has(normalized)) return options.supportedLocales.find((locale) => locale.toLowerCase() === normalized)!;
    const base = baseLocale(normalized);
    const match = options.supportedLocales.find((locale) => baseLocale(locale) === base);
    if (match) return match;
  }
  throw new LocalizationError("UNSUPPORTED_LOCALE", "No supported locale could be resolved");
}

export function getTextDirection(locale: string, rtlLocales: readonly string[] = ["ar", "fa", "he", "ur"]): TextDirection {
  const base = baseLocale(locale);
  return rtlLocales.some((rtl) => baseLocale(rtl) === base) ? "rtl" : "ltr";
}

export function resolveLocalizedText(
  value: LocalizedText,
  locale: string,
  fallbackLocales: readonly string[] = [],
): string {
  if (typeof value === "string") return value;
  const candidates = [locale, ...fallbackLocales, baseLocale(locale)];
  for (const candidate of candidates) {
    const text = value[candidate] ?? value[baseLocale(candidate)];
    if (typeof text === "string") return text;
  }
  const first = Object.values(value).find((text): text is string => typeof text === "string");
  return first ?? "";
}

export function formatNumber(value: number, locale: string, options?: Intl.NumberFormatOptions): string {
  if (!Number.isFinite(value)) throw new RangeError("Number must be finite");
  return new Intl.NumberFormat(locale, options).format(value);
}

export function formatDate(value: Date | string, locale: string, timeZone = "UTC", options?: Intl.DateTimeFormatOptions): string {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new LocalizationError("INVALID_DATE", "Date value is invalid");
  try {
    return new Intl.DateTimeFormat(locale, { timeZone, ...options }).format(date);
  } catch {
    throw new LocalizationError("INVALID_TIME_ZONE", "Locale or time zone is not supported");
  }
}
