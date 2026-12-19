import { Injectable } from "@nestjs/common";
import {
  formatDate,
  formatNumber,
  getTextDirection,
  resolveLocale,
  resolveLocalizedText,
  type LocalizationOptions,
  type LocalizedText,
} from "@momken/localization";

@Injectable()
export class LocalizationService {
  locale(requested: string | undefined, options: LocalizationOptions): string {
    return resolveLocale(requested, options);
  }

  direction(locale: string, rtlLocales?: readonly string[]) {
    return getTextDirection(locale, rtlLocales);
  }

  text(value: LocalizedText, locale: string, fallbacks?: readonly string[]) {
    return resolveLocalizedText(value, locale, fallbacks);
  }

  number(value: number, locale: string, options?: Intl.NumberFormatOptions) {
    return formatNumber(value, locale, options);
  }

  date(value: Date | string, locale: string, timeZone = "UTC", options?: Intl.DateTimeFormatOptions) {
    return formatDate(value, locale, timeZone, options);
  }
}
