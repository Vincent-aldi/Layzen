const nodemailer = require('nodemailer');

const transport = process.env.SMTP_HOST
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    })
  : null;

async function sendMail({ to, subject, text, html }) {
  if (!transport) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('SMTP belum dikonfigurasi');
    }
    // Mode dev tanpa SMTP: tampilkan isi email di terminal server
    console.log(`\n[MAIL DEV] Ke: ${to}\nSubjek: ${subject}\n${text}\n`);
    return;
  }
  await transport.sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to, subject, text, html,
  });
}

module.exports = { sendMail };
