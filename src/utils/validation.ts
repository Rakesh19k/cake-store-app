const COUNTRY_DIAL_CODES = ['+1', '+91', '+44', '+61'];

/**
 * Extracts the subscriber digits for phone validation.
 * - When `allowCountryPrefix` is true and input starts with `+`, a recognized country code
 *   (+1, +91, +44, +61, or 1-3 digit +CC) is peeled off before checking the 10-digit subscriber part.
 * - Otherwise all digits in the input are counted directly.
 */
export function extractPhoneSubscriberDigits(phone: string, allowCountryPrefix = false): string {
  const trimmed = phone.trim();
  if (!trimmed) return '';

  if (allowCountryPrefix && trimmed.startsWith('+')) {
    for (const cc of COUNTRY_DIAL_CODES) {
      if (trimmed.startsWith(cc)) {
        const rest = trimmed.slice(cc.length).replace(/\D/g, '');
        if (rest.length > 0) return rest;
      }
    }
    const genericMatch = /^\+\d{1,3}[\s()-]+(.+)$/.exec(trimmed);
    if (genericMatch) {
      return genericMatch[1].replace(/\D/g, '');
    }
  }

  return trimmed.replace(/\D/g, '');
}

/**
 * Strict 10-digit national mobile validation (used alongside an explicit country code selector).
 */
export function validateNationalPhone10(phone: string): string | null {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return 'Phone number is required.';
  if (digits.length !== 10) {
    return `Phone number must be exactly 10 digits (currently ${digits.length}).`;
  }
  return null;
}

/**
 * Validates that a phone number contains exactly 10 subscriber digits
 * (allowing an optional leading country prefix such as +1 or +91).
 */
export function validateMobileDigits(phone: string): string | null {
  const trimmed = phone.trim();
  if (!trimmed) return 'Phone number is required.';
  const subscriberDigits = extractPhoneSubscriberDigits(trimmed, true);
  if (!subscriberDigits) return 'Phone number is required.';
  if (subscriberDigits.length !== 10) {
    return `Phone number must be exactly 10 digits (currently ${subscriberDigits.length}).`;
  }
  return null;
}

export function validateEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) return 'Email address is required.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) {
    return 'Please enter a valid email address (e.g., name@domain.com).';
  }
  return null;
}

export function validatePersonName(value: string, label = 'Name', minLength = 2): string | null {
  const trimmed = value.trim();
  if (!trimmed) return `${label} is required.`;
  if (trimmed.length < minLength) {
    return `${label} must be at least ${minLength} characters.`;
  }
  if (!/[A-Za-z]/.test(trimmed)) {
    return `${label} must include letters.`;
  }
  if (/[^A-Za-z\s'.-]/.test(trimmed)) {
    return `${label} may only contain letters, spaces, hyphens, or apostrophes.`;
  }
  return null;
}

export function validateCityName(value: string, label = 'City'): string | null {
  const trimmed = value.trim();
  if (!trimmed) return `${label} is required.`;
  if (trimmed.length < 2) {
    return `${label} must be at least 2 characters.`;
  }
  if (!/[A-Za-z]/.test(trimmed)) {
    return `Please enter a valid ${label.toLowerCase()} name.`;
  }
  if (/[^A-Za-z\s'.-]/.test(trimmed)) {
    return `${label} may only contain letters, spaces, hyphens, or apostrophes.`;
  }
  return null;
}

export function validateRequiredText(value: string, label: string, minLength = 2): string | null {
  const trimmed = value.trim();
  if (!trimmed) return `${label} is required.`;
  if (trimmed.length < minLength) {
    return `${label} must be at least ${minLength} characters.`;
  }
  return null;
}

export function validatePostalCode(code: string): string | null {
  const trimmed = code.trim();
  if (!trimmed) return 'Postal code is required.';
  if (!/^\d{6}$/.test(trimmed)) {
    const digitCount = trimmed.replace(/\D/g, '').length;
    return `Postal code must be exactly 6 digits (currently ${digitCount}).`;
  }
  return null;
}

export function getMinDateString(minDaysAhead: number): string {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(today.getTime() + minDaysAhead * 86400000);
  const yyyy = target.getFullYear();
  const mm = String(target.getMonth() + 1).padStart(2, '0');
  const dd = String(target.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function validateDateMinDays(dateStr: string, minDaysAhead: number, label = 'Date'): string | null {
  if (!dateStr) return `${label} is required.`;
  const selected = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(selected.getTime())) return `Please choose a valid ${label.toLowerCase()}.`;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const minDate = new Date(today.getTime() + minDaysAhead * 86400000);
  if (selected < minDate) {
    return minDaysAhead === 2
      ? 'Delivery requires at least a 48-hour artisanal preparation window.'
      : `Please choose a date at least ${minDaysAhead} days from today.`;
  }
  return null;
}

export function validateCardNumber(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return 'Card number is required.';
  if (digits.length < 13 || digits.length > 19) {
    return 'Enter a valid 13–19 digit card number.';
  }
  return null;
}

export function formatCardExpiryInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)} / ${digits.slice(2)}`;
}

export function validateCardExpiry(raw: string): string | null {
  const cleaned = raw.trim();
  if (!cleaned) return 'Expiry date is required.';
  const match = /^(\d{2})\s*\/\s*(\d{2})$/.exec(cleaned);
  if (!match) return 'Use MM / YY format (e.g., 08 / 28).';
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) return 'Enter a valid month (01–12).';

  const now = new Date();
  const expEnd = new Date(year, month, 0, 23, 59, 59);
  if (expEnd < now) return 'This card has expired.';
  return null;
}

export function validateCardCvc(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return 'CVC is required.';
  if (digits.length < 3 || digits.length > 4) return 'Enter a 3 or 4 digit CVC.';
  return null;
}

export function validateOtpCode(code: string): string | null {
  if (!code || code.length < 6) return 'Please enter the complete 6-digit verification code.';
  if (!/^\d{6}$/.test(code)) return 'Verification code must contain 6 digits.';
  return null;
}

export function validateOrderLookupId(value: string): string | null {
  const trimmed = value.trim().replace(/^#/, '');
  if (!trimmed) return 'Please enter an order ID (e.g., SC-9054).';
  if (trimmed.length < 3 || !/^[A-Za-z0-9-]+$/.test(trimmed)) {
    return 'Order ID may only contain letters, numbers, and hyphens.';
  }
  return null;
}
