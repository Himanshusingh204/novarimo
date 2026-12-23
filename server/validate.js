export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export const fail = (status, message) => {
  throw new HttpError(status, message);
};

export function text(value, label, { max = 200, required = true } = {}) {
  const s = typeof value === 'string' ? value.trim() : '';
  if (!s && required) fail(400, `${label} is required`);
  if (s.length > max) fail(400, `${label} must be ${max} characters or fewer`);
  return s;
}

export function email(value) {
  const s = text(value, 'Email', { max: 254 });
  if (!/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(s)) fail(400, 'Enter a valid email address');
  return s.toLowerCase();
}

export function password(value) {
  if (typeof value !== 'string' || value.length < 8 || value.length > 200) {
    fail(400, 'Password must be at least 8 characters');
  }
  return value;
}

export function int(value, label, { min = 0, max = 100_000_000 } = {}) {
  if (!Number.isInteger(value) || value < min || value > max) {
    fail(400, `${label} must be a whole number between ${min} and ${max}`);
  }
  return value;
}

export function oneOf(value, options, label) {
  if (!options.includes(value)) fail(400, `${label} is not valid`);
  return value;
}

export function address(value) {
  const a = value && typeof value === 'object' ? value : {};
  return {
    name: text(a.name, 'Full name'),
    phone: text(a.phone, 'Phone', { max: 30 }),
    line1: text(a.line1, 'Address'),
    line2: text(a.line2, 'Address line 2', { required: false }),
    city: text(a.city, 'City', { max: 100 }),
    region: text(a.region, 'State or region', { max: 100 }),
    postcode: text(a.postcode, 'Postal code', { max: 20 }),
    country: text(a.country, 'Country', { max: 100 }),
  };
}
