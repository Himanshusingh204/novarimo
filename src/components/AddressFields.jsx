import { Field } from './ui';

export default function AddressFields({ value = {} }) {
  return (
    <div className="form-grid">
      <Field label="Full name" name="name" autoComplete="name" defaultValue={value.name} required />
      <Field label="Phone" name="phone" type="tel" autoComplete="tel" defaultValue={value.phone} required />
      <Field className="full" label="Address" name="line1" autoComplete="address-line1" defaultValue={value.line1} required />
      <Field className="full" label="Apartment or floor (optional)" name="line2" autoComplete="address-line2" defaultValue={value.line2} />
      <Field label="City" name="city" autoComplete="address-level2" defaultValue={value.city} required />
      <Field label="State or region" name="region" autoComplete="address-level1" defaultValue={value.region} required />
      <Field label="Postal code" name="postcode" autoComplete="postal-code" defaultValue={value.postcode} required />
      <Field label="Country" name="country" autoComplete="country-name" defaultValue={value.country} required />
    </div>
  );
}

export const pickAddress = ({ name, phone, line1, line2, city, region, postcode, country }) => ({ name, phone, line1, line2, city, region, postcode, country });

export function AddressText({ a }) {
  return (
    <address>
      {a.name}<br />{a.line1}{a.line2 && <>, {a.line2}</>}<br />{a.city}, {a.region} {a.postcode}<br />{a.country}<br />{a.phone}
    </address>
  );
}
