import { useState } from 'react';
import { Link } from 'react-router';
import { Field, FormError } from '../components/ui';
import { api, useSubmit, useTitle } from '../lib';
import { useStore } from '../store';

export function NotFound() {
  useTitle('Page not found');
  return (
    <div className="page container narrow">
      <h1>We cannot find that page</h1>
      <p className="lead">It may have moved, or the piece may have sold for good.</p>
      <Link className="btn" to="/shop">Browse the shop</Link>
    </div>
  );
}

export function About() {
  useTitle('Heritage');
  return (
    <>
      <section className="about-hero">
        <img src="/images/site/boutique.jpg" alt="Shelves of clothing and accessories inside a small shop" width="1600" height="1000" />
        <div className="container"><h1>Fewer things. Better ones.</h1></div>
      </section>
      <div className="container about-body">
        <p className="lead">AURA is a small shop with a simple rule: if we would not wear it for ten years, we do not sell it.</p>
        <div className="split">
          <section><h2>How we choose</h2><p>We look at the parts you touch and the parts you never see: clasps, hinges, stitching, case backs. A piece earns its place on construction first and looks second.</p></section>
          <section><h2>How we look after it</h2><p>Every piece comes with a five-year warranty. If something fails in normal use, send it back and we will repair or replace it.</p></section>
        </div>
        <Link className="btn" to="/shop">See the collection</Link>
      </div>
    </>
  );
}

export function Contact() {
  useTitle('Contact');
  const { user } = useStore();
  const [sent, setSent] = useState(false);
  const { onSubmit, busy, error } = useSubmit(async (f) => {
    await api('/contact', { method: 'POST', body: f });
    setSent(true);
  });
  return (
    <div className="page container narrow">
      <h1>Contact</h1>
      <p className="lead">Questions about sizing, an order or a repair? Write to us and we will reply by email.</p>
      {sent ? <p className="notice" role="status">Message received. Thank you.</p> : (
        <form className="stack" onSubmit={onSubmit}>
          <Field label="Name" name="name" autoComplete="name" defaultValue={user?.name} required />
          <Field label="Email" name="email" type="email" autoComplete="email" defaultValue={user?.email} required />
          <Field label="Subject" name="subject" required />
          <Field label="Message" name="body" as="textarea" rows={6} maxLength={4000} required />
          <FormError>{error}</FormError>
          <button className="btn" disabled={busy}>Send message</button>
        </form>
      )}
    </div>
  );
}

export function Help() {
  useTitle('Shipping and returns');
  const { config, money } = useStore();
  const s = config?.settings;
  const faqs = [
    ['How much is shipping?', s && `Standard shipping is ${money(s.standard_cents)}, or free on orders over ${money(s.free_shipping_cents)}. Express is ${money(s.express_cents)}.`],
    ['How long does delivery take?', 'Standard takes 3 to 5 working days. Express takes 1 to 2. You get a tracking number as soon as your order ships.'],
    ['Can I change or cancel an order?', 'You can cancel from your order page until it ships. To change something, cancel and order again, or write to us.'],
    ['How do returns work?', 'You have 30 days from delivery. Open your order, choose "Request a return" and tell us why. We refund you once the piece is back with us, unworn.'],
    ['How do I find my size?', 'Case sizes are measured across the dial. Under 38mm wears small, 40mm suits most wrists, and 42mm and up is a statement. Ring sizes are US.'],
    ['What does the warranty cover?', 'Faults in materials or construction for five years. It does not cover loss, theft or everyday scratches.'],
    ['Which payments do you accept?', config?.card_payments ? 'Major cards through Stripe, and cash on delivery.' : 'Cash on delivery.'],
  ];
  return (
    <div className="page container narrow">
      <h1>Shipping and returns</h1>
      <div className="faq">{faqs.map(([q, a]) => <details key={q} name="faq"><summary>{q}</summary><p>{a}</p></details>)}</div>
      <p>Still stuck? <Link className="link" to="/contact">Contact us</Link></p>
    </div>
  );
}

export function Privacy() {
  useTitle('Privacy');
  return (
    <div className="page container narrow prose">
      <h1>Privacy</h1>
      <h2>What we keep</h2><p>Your name, email, delivery addresses, orders, reviews, wishlist and any messages you send us. Passwords are stored only as a salted hash.</p>
      <h2>Why we keep it</h2><p>To deliver your orders, answer your questions and meet accounting rules. We do not sell it, and we do not run advertising trackers.</p>
      <h2>Payments</h2><p>Card details are entered on Stripe's own page. They never reach our server.</p>
      <h2>On your device</h2><p>We use one cookie to keep you signed in. Your bag, comparisons and recently viewed pieces are saved in your browser.</p>
      <h2>Your choices</h2><p>To see, correct or delete your data, <Link className="link" to="/contact">write to us</Link>.</p>
    </div>
  );
}

export function Terms() {
  useTitle('Terms');
  return (
    <div className="page container narrow prose">
      <h1>Terms</h1>
      <h2>Orders</h2><p>An order is accepted when you receive a confirmation. If we cannot fulfil it, we will cancel it and return any payment.</p>
      <h2>Prices</h2><p>Prices are shown in the store currency. Tax and shipping are listed before you place an order.</p>
      <h2>Returns</h2><p>Unworn pieces can be returned within 30 days of delivery. This does not affect your legal rights.</p>
      <h2>Reviews</h2><p>Reviews come from verified buyers and are checked before they appear. We remove abuse and spam, not criticism.</p>
    </div>
  );
}
