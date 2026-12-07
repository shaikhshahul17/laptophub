const nodemailer = require('nodemailer');
// With SMTP settings in .env, emails are really sent.
// Without them (testing only) the email is printed in this terminal instead.
const transport = process.env.SMTP_HOST ? nodemailer.createTransport({
  host: process.env.SMTP_HOST, port: +(process.env.SMTP_PORT || 587),
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } }) : null;

exports.sendMail = async (to, subject, text) => {
  if (!transport) {
    if (process.env.NODE_ENV === 'production') throw new Error('SMTP is not configured');
    return console.log(`\n--- EMAIL (not sent: SMTP not set) ---\nTo: ${to}\nSubject: ${subject}\n\n${text}\n--------------------------------------\n`);
  }
  await transport.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject, text });
};
