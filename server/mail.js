import nodemailer from 'nodemailer';

export const PUBLIC_URL = (
  process.env.PUBLIC_URL ||
  process.env.RENDER_EXTERNAL_URL ||
  `http://localhost:${process.env.PORT || 3000}`
).replace(/\/$/, '');

const transport = process.env.SMTP_URL ? nodemailer.createTransport(process.env.SMTP_URL) : null;

// Never throws: a mail outage must not fail an order.
export async function sendMail(to, subject, text) {
  if (!transport) {
    if (process.env.NODE_ENV !== 'test') console.log(`\n[mail: SMTP_URL not set]\nTo: ${to}\nSubject: ${subject}\n${text}\n`);
    return;
  }
  try {
    await transport.sendMail({ from: process.env.MAIL_FROM || 'AURA <no-reply@localhost>', to, subject, text });
  } catch (err) {
    console.error(`Mail to customer failed (${subject}):`, err.message);
  }
}
