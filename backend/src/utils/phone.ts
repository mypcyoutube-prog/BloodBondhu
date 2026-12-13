import { AppError } from './AppError';

const BD_PHONE_RE = /^\+8801[3-9]\d{8}$/;

export function isBangladeshiPhone(phone: string): boolean {
  return BD_PHONE_RE.test(phone);
}

export function normalizePhone(input: string): string {
  let digits = input.replace(/\D/g, '');
  if (digits.startsWith('880')) digits = digits.slice(3);
  if (digits.startsWith('0')) digits = digits.slice(1);
  const e164 = `+880${digits}`;
  if (!isBangladeshiPhone(e164)) {
    throw new AppError(422, 'invalid_phone', 'Phone must be a valid Bangladeshi mobile number (E.164, e.g. +8801712345678)');
  }
  return e164;
}
