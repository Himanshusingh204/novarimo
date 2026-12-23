import { Link } from 'react-router';
import { useTitle } from '../lib';

function SizeTable({ title, note, head, rows }) {
  return (
    <section className="size-table">
      <h2>{title}</h2>
      <p className="muted">{note}</p>
      <div className="table-wrap">
        <table>
          <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r[0]}>{r.map((cell, i) => (i ? <td key={i}>{cell}</td> : <th key={i} scope="row">{cell}</th>))}</tr>)}</tbody>
        </table>
      </div>
    </section>
  );
}

export function SizeGuide() {
  useTitle('Size guide');
  return (
    <div className="page container narrow">
      <h1>Size guide</h1>
      <SizeTable title="Watches" note="Measure around your wrist, just above the bone." head={['Wrist', 'Case size', 'How it wears']}
        rows={[['Under 16 cm', '32 to 38 mm', 'Neat and classic'], ['16 to 18 cm', '38 to 41 mm', 'Balanced on most wrists'], ['Over 18 cm', '42 to 44 mm', 'Large, with presence']]} />
      <SizeTable title="Rings" note="Measure the inside of a ring that already fits. Between sizes, go up." head={['US size', 'Inside diameter', 'Inside circumference']}
        rows={[['5', '15.7 mm', '49.3 mm'], ['6', '16.5 mm', '51.9 mm'], ['7', '17.3 mm', '54.4 mm'], ['8', '18.1 mm', '57.0 mm']]} />
      <SizeTable title="Belts" note="Measure around your trousers where the belt sits." head={['Size', 'Waist']}
        rows={[['S', '75 to 85 cm'], ['M', '85 to 95 cm'], ['L', '95 to 105 cm'], ['XL', '105 to 115 cm']]} />
      <SizeTable title="Bracelets" note="Add 1.5 cm to your wrist for a close fit, or 2.5 cm for a loose one." head={['Wrist', 'Bracelet']}
        rows={[['14.5 cm', '16 cm'], ['15.5 cm', '17 cm'], ['16.5 cm', '18 cm'], ['17.5 cm', '19 cm']]} />
      <p>Not sure? <Link className="link" to="/contact">Ask us</Link> and we will help you choose.</p>
    </div>
  );
}

export function Care() {
  useTitle('Care and warranty');
  return (
    <div className="page container narrow prose">
      <h1>Care and warranty</h1>
      <h2>Watches</h2><p>Rinse steel in fresh water after the sea. Keep leather straps dry. Never press a button or pull the crown under water. Have mechanical watches serviced about every five years.</p>
      <h2>Jewellery</h2><p>Put it on last and take it off first. Perfume, chlorine and hand cream dull plating and pearls. Clean with a soft dry cloth.</p>
      <h2>Eyewear</h2><p>Wash lenses with lukewarm water and a drop of soap, then dry them with the cloth. Do not leave frames in a hot car.</p>
      <h2>Leather</h2><p>Wipe off rain, dry away from heat and use a neutral conditioner twice a year. Read <Link className="link" to="/journal/how-to-care-for-leather">our leather guide</Link>.</p>
      <h2>Your five-year warranty</h2><p>It covers faults in materials and construction from the day of delivery. It does not cover loss, theft, everyday scratches, batteries or straps worn by use.</p>
      <h2>Making a claim</h2><p><Link className="link" to="/contact">Write to us</Link> with your order number and a photo of the problem. We will reply with the next step.</p>
    </div>
  );
}

export function Accessibility() {
  useTitle('Accessibility');
  return (
    <div className="page container narrow prose">
      <h1>Accessibility</h1>
      <p>We want everyone to be able to shop here, and we aim for WCAG 2.2 level AA.</p>
      <h2>What we do</h2><p>The store can be used with a keyboard. Text has strong contrast, forms have visible labels, and motion is switched off if your device asks for less of it.</p>
      <h2>If something gets in your way</h2><p><Link className="link" to="/contact">Tell us</Link> which page you were on and what happened. We can also take your order by message.</p>
    </div>
  );
}
