const nodemailer = require('nodemailer');
// How emails are sent (the first one that is set up wins):
// 1. BREVO_API_KEY set -> Brevo over HTTPS. Use this on Railway: its Free, Trial and Hobby plans block normal SMTP.
// 2. SMTP_HOST set     -> normal SMTP (works on your own computer, or on hosts that allow SMTP).
// 3. neither           -> for testing only: the email is printed in the server terminal instead.
const transport = process.env.SMTP_HOST ? nodemailer.createTransport({
  host: process.env.SMTP_HOST, port: +(process.env.SMTP_PORT || 587),
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } }) : null;
const FROM_EMAIL = process.env.MAIL_FROM_EMAIL || process.env.SMTP_USER;
const FROM_NAME = process.env.MAIL_FROM_NAME || 'LaptopHub';

exports.sendMail = async (to, subject, text) => {
  if (process.env.BREVO_API_KEY) {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': process.env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: { name: FROM_NAME, email: FROM_EMAIL }, to: [{ email: to }], subject, textContent: text }) });
    if (!res.ok) throw new Error(`Brevo said ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return;
  }
  if (transport) { await transport.sendMail({ from: `${FROM_NAME} <${FROM_EMAIL}>`, to, subject, text }); return; }
  if (process.env.NODE_ENV === 'production') throw new Error('Email is not set up: add BREVO_API_KEY (and MAIL_FROM_EMAIL) to the server variables');
  console.log(`\n--- EMAIL (not sent: no email service set up) ---\nTo: ${to}\nSubject: ${subject}\n\n${text}\n--------------------------------------------------\n`);
};