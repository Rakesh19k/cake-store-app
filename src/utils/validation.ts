export function validateEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) return 'Email address is required.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return 'Please enter a valid email address (e.g., name@domain.com).';
  }
  return null;
}

export function validateMobileDigits(phone: string): string | null {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return 'Mobile number is required.';
  if (digits.length < 10 || digits.length > 15) {
    return 'Enter a valid 10-digit mobile number.';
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
  if (!/^[A-Za-z0-9\s-]{4,10}$/.test(trimmed)) {
    return 'Enter a valid 4–10 character postal code.';
  }
  return null;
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
