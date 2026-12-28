# NXT Destiny internship applications

This folder contains the application page and a Node.js backend. It creates a readable HTML and plain-text application report, emails it to `socialpidia@gmail.com` and `recruitments.nxtd@gmail.com`, and attaches the applicant's resume using standard SMTP. Resend is not used.

## Configure email

## Run locally

1. Install Node.js on the computer or hosting service that will run the site.
2. Copy `.env.example` to `.env`. It is prefilled to send reports to both inboxes above, using Gmail SMTP from `socialpidia@gmail.com`. Put the generated Google App Password in `SMTP_PASS`; do not use your regular Google password.
3. Run `npm install`, then `npm start`.
4. Open `http://localhost:3000` to use the page.

## Deploy to Vercel

1. Push this folder to a GitHub repository. Keep `.env` and `node_modules` out of Git; `.gitignore` already excludes them.
2. In Vercel, import the GitHub repository. Vercel detects the Express server in `server.js`; its static page and logo are in `public/`.
3. Add `APPLICATION_INBOX`, `MAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, and `SMTP_PASS` under Project Settings → Environment Variables. Set these for Production. Never add `SMTP_PASS` to Git.
4. Deploy the project. Vercel assigns a public URL; redeploy after changing environment variables.

The resume upload limit is 4 MB to leave room for form data under Vercel's default 4.5 MB function request limit. Vercel's serverless Express deployment can use SMTP on port 587; the email must be sent before the request handler returns.

Keep `.env` private and do not commit it. The `.env.example` file is safe to share. The current page references `NXT-D.jpg` and `NXTD_BG_LAYER_2.png`; place those design assets beside `index.html` if they are available so the existing logo and backdrop display.
