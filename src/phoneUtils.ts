export interface NormalizedPhoneResult {
  countryCode: string;
  nationalNumber: string;
  valid: boolean;
}

export const GERMAN_COUNTRY_OPTIONS = [
  { id: 'de', code: '+49', flag: '🇩🇪', label: 'Deutschland', backendCountry: 'Germany' },
  { id: 'at', code: '+43', flag: '🇦🇹', label: 'Österreich', backendCountry: 'Austria' },
  { id: 'ch', code: '+41', flag: '🇨🇭', label: 'Schweiz', backendCountry: 'Switzerland' },
  { id: 'lu', code: '+352', flag: '🇱🇺', label: 'Luxemburg', backendCountry: 'Luxembourg' },
  { id: 'nl', code: '+31', flag: '🇳🇱', label: 'Niederlande', backendCountry: 'Netherlands' },
  { id: 'be', code: '+32', flag: '🇧🇪', label: 'Belgien', backendCountry: 'Belgium' },
  { id: 'fr', code: '+33', flag: '🇫🇷', label: 'Frankreich', backendCountry: 'France' },
  { id: 'gb', code: '+44', flag: '🇬🇧', label: 'Vereinigtes Königreich', backendCountry: 'United Kingdom' },
  { id: 'ie', code: '+353', flag: '🇮🇪', label: 'Irland', backendCountry: 'Ireland' },
  { id: 'se', code: '+46', flag: '🇸🇪', label: 'Schweden', backendCountry: 'Sweden' },
  { id: 'tr', code: '+90', flag: '🇹🇷', label: 'Türkei', backendCountry: 'Türkiye' },
  { id: 'sa', code: '+966', flag: '🇸🇦', label: 'Saudi-Arabien', backendCountry: 'Saudi Arabia' },
  { id: 'ae', code: '+971', flag: '🇦🇪', label: 'Vereinigte Arabische Emirate', backendCountry: 'UAE' },
] as const;

/**
 * Normalizes a phone number relative to the selected calling code.
 * Supports German & international formats including leading 0, +49, 0049,
 * spaces, hyphens, parentheses, and prevents duplicated country codes.
 */
export function normalizePhoneForCountry(
  selectedCountryCode: string,
  rawInput: string
): NormalizedPhoneResult {
  const codeDigits = selectedCountryCode.replace(/\D/g, '');
  let cleaned = rawInput.trim();
  if (!cleaned) {
    return { countryCode: selectedCountryCode, nationalNumber: '', valid: false };
  }

  // Strip common visual formatting characters while preserving a leading '+'
  const hasLeadingPlus = cleaned.startsWith('+');
  let digits = cleaned.replace(/\D/g, '');

  if (hasLeadingPlus) {
    // e.g. "+49 170 1234567" or "+49 (0) 170 1234567"
    if (codeDigits && digits.startsWith(codeDigits)) {
      digits = digits.slice(codeDigits.length);
    }
  } else if (digits.startsWith('00')) {
    // e.g. "0049 170 1234567" or "0049 0170 1234567"
    const withoutIdd = digits.slice(2);
    if (codeDigits && withoutIdd.startsWith(codeDigits)) {
      digits = withoutIdd.slice(codeDigits.length);
    } else {
      digits = withoutIdd;
    }
  }

  // Strip a single trunk leading zero (e.g. "01701234567" -> "1701234567")
  // Also handles "+49 (0) 170..." after the country code was stripped above.
  if (digits.startsWith('0')) {
    digits = digits.replace(/^0+/, '');
  }

  // Validate against both German/international expectations and backend 6..15 digit rule.
  const minDigits = selectedCountryCode === '+49' ? 7 : 6;
  const maxDigits = 15;
  const valid = digits.length >= minDigits && digits.length <= maxDigits;

  return {
    countryCode: selectedCountryCode,
    nationalNumber: digits,
    valid,
  };
}
