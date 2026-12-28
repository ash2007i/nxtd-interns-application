import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import nodemailer from 'nodemailer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = express();
const port = Number(process.env.PORT || 3000);
const here = path.dirname(fileURLToPath(import.meta.url));
const publicDirectory = path.join(here, 'public');
const maxResumeBytes = 4 * 1024 * 1024;
const requiredFields = [
  'fullName', 'email', 'phone', 'cityCountry', 'educationLevel', 'institution',
  'fieldOfStudy', 'graduationDate', 'role', 'skills', 'experience', 'availability',
  'duration', 'motivation',
];

function createTransporter() {
  const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
    throw new Error('Email delivery is not configured. Add the SMTP settings to the server environment.');
  }
  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: String(SMTP_SECURE).toLowerCase() === 'true',
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maxResumeBytes,
    files: 1,
    fields: 30,
    fieldSize: 20 * 1024,
    fieldNestingDepth: 5,
    fieldArrayIndexLimit: 20,
  },
  fileFilter(_req, file, callback) {
    const allowed = new Set([
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ]);
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowed.has(file.mimetype) || !['.pdf', '.doc', '.docx'].includes(ext)) {
      return callback(new Error('Resume must be a PDF, DOC, or DOCX file.'));
    }
    callback(null, true);
  },
});

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

function clean(value, max = 4000) {
  return String(value ?? '').trim().slice(0, max);
}

function makeReport(data) {
  const labels = {
    fullName: 'Full name', email: 'Email address', phone: 'Phone number',
    cityCountry: 'City and country', educationLevel: 'Education level',
    institution: 'School / college / university', fieldOfStudy: 'Field of study',
    graduationDate: 'Expected graduation', role: 'Role of interest',
    otherRole: 'Other role', skills: 'Relevant skills', experience: 'Experience / projects',
    portfolioUrl: 'Portfolio / LinkedIn / GitHub', availability: 'Availability',
    duration: 'Preferred duration', motivation: 'Why NXT Destiny',
  };
  const rows = Object.entries(labels).filter(([key]) => data[key]);
  const text = [
    'NXT DESTINY — INTERNSHIP APPLICATION',
    `Received: ${new Date().toISOString()}`,
    '',
    ...rows.flatMap(([key, label]) => [`${label}:`, data[key], '']),
    `Resume: ${data.resumeName}`,
  ].join('\n');
  const html = `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#302923;background:#FBF2E9;padding:24px">
    <main style="max-width:720px;margin:auto;background:#FFFDFC;border:1px solid #E8B8AA;border-radius:16px;padding:28px">
    <h1 style="color:#F04B14">NXT Destiny internship application</h1>
    <p>Received ${escapeHtml(new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }))}</p>
    <table style="width:100%;border-collapse:collapse">${rows.map(([key, label]) => `<tr><th style="text-align:left;vertical-align:top;padding:10px;border-bottom:1px solid #E8B8AA;width:34%">${escapeHtml(label)}</th><td style="white-space:pre-wrap;padding:10px;border-bottom:1px solid #E8B8AA">${escapeHtml(data[key])}</td></tr>`).join('')}
    <tr><th style="text-align:left;padding:10px">Resume</th><td style="padding:10px">${escapeHtml(data.resumeName)}</td></tr></table>
    </main></body></html>`;
  return { text, html };
}

app.use(express.static(publicDirectory));

app.post('/api/applications', upload.single('resume'), async (req, res) => {
  try {
    const inbox = process.env.APPLICATION_INBOX;
    const from = process.env.MAIL_FROM;
    if (!inbox || !from) {
      return res.status(503).json({ error: 'Application inbox and sender are not configured yet. Please try again later.' });
    }

    const data = Object.fromEntries(Object.entries(req.body).map(([key, value]) => [key, clean(value)]));
    const missing = requiredFields.filter((key) => !data[key]);
    if (missing.length) return res.status(400).json({ error: 'Please complete all required application fields.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (!req.file) return res.status(400).json({ error: 'Please attach your resume (PDF, DOC, or DOCX, up to 4 MB).' });
    if (data.portfolioUrl) {
      try {
        const url = new URL(data.portfolioUrl);
        if (!['http:', 'https:'].includes(url.protocol)) throw new Error();
      } catch {
        return res.status(400).json({ error: 'Please enter a valid portfolio link starting with http:// or https://.' });
      }
    }

    data.resumeName = path.basename(req.file.originalname).replace(/[\r\n]/g, '_');
    const report = makeReport(data);
    const safeName = data.fullName.replace(/[^a-z0-9_-]+/gi, '_').slice(0, 60) || 'Applicant';
    await createTransporter().sendMail({
      from,
      to: inbox,
      replyTo: data.email,
      subject: `NXT Destiny internship application — ${safeName}`,
      text: report.text,
      html: report.html,
      attachments: [{
        filename: data.resumeName,
        content: req.file.buffer,
        contentType: req.file.mimetype,
      }],
    });
    return res.status(201).json({ message: 'Application received.' });
  } catch (error) {
    console.error('Application email failed:', error.message);
    return res.status(500).json({ error: 'We could not send your application right now. Please try again in a moment.' });
  }
});

app.use((error, _req, res, _next) => {
  if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'Your resume is too large. Please upload a file up to 4 MB.' });
  }
  return res.status(400).json({ error: error.message || 'The application could not be processed.' });
});

app.listen(port, () => console.log(`NXT Destiny applications available at http://localhost:${port}`));
