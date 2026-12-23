# next-template

A Next.js 15 starter with:

- Sign in with email and password, Google, or GitHub (Auth.js / NextAuth v5).
- Email verification and password reset.
- Profile page and admin dashboard.
- Postgres on Neon, with Drizzle ORM and migrations.
- Upstash Redis for rate limits and Upstash QStash for workflows.
- Resend for email. Shadcn UI with Tailwind.

## Setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env` and fill in the values below.
3. Create the database tables with `npm run db:migrate`.
4. Start the app with `npm run dev` and open http://localhost:3000.

Other scripts: `npm run build`, `npm run db:generate` (after schema changes), and `npm run db:studio`.

## Environment variables

### App URLs

- `NEXT_PUBLIC_API_ENDPOINT`: Local URL of the app. Use `http://localhost:3000`.
- `NEXT_PUBLIC_PROD_API_ENDPOINT`: Public URL of the deployed app. The app uses it for links in emails and for the onboarding workflow callback. If it is empty, the app uses `NEXT_PUBLIC_API_ENDPOINT`, then the host of the current request.

### Auth

- `AUTH_SECRET`: Secret for Auth.js. Generate one with `openssl rand -hex 32`.

### Neon (Postgres)

- `DATABASE_URL`: Connection string from the Neon dashboard.

Then run `npm run db:migrate` to create the tables.

### Upstash Redis (rate limits)

- `UPSTASH_REDIS_URL`
- `UPSTASH_REDIS_TOKEN`

Get both values from your Upstash Redis database. The app uses them for rate limits on sign-in, sign-up, and forgot password.

### Upstash QStash (workflows and email)

- `QSTASH_URL`
- `QSTASH_TOKEN`

Get both values from the Upstash QStash console. After signup, QStash starts the onboarding workflow. The workflow sends the verification email and later check-in emails through Resend.

### Resend (email)

- `RESEND_TOKEN`: API key from Resend.
- `RESEND_FROM_EMAIL`: Sender address verified in Resend, for example `"Your App <hello@yourdomain.com>"`. For quick tests you can use `onboarding@resend.dev`. With this test sender, Resend sends only to the email address of your own Resend account.

### Google OAuth

- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`

Create OAuth credentials in Google Cloud. Add this redirect URI:

```
http://localhost:3000/api/auth/callback/google
```

Add the same path on your deployed domain for production.

### GitHub OAuth

- `GITHUB_CLIENT_ID`
- `GITHUB_CLIENT_SECRET`

Create an OAuth App in GitHub. Set the callback URL to:

```
http://localhost:3000/api/auth/callback/github
```

Use the same path on your deployed domain for production.

### Nodemailer (optional)

`NODEMAILER_GOOGLE_SMTP_USER`, `NODEMAILER_GOOGLE_ACCESS_TOKEN`, and `NODEMAILER_GOOGLE_REFRESH_TOKEN` are not used by the current email flow. You can leave them empty.

## Verification emails need a public URL

After signup, the app asks QStash to run the onboarding workflow at `/api/workflows/onboarding`. QStash runs in the cloud and must call your app at a public URL. It cannot call `http://localhost:3000`.

To get verification emails in local development, set `NEXT_PUBLIC_PROD_API_ENDPOINT` to a public URL that forwards to your local app. A tunnel service such as ngrok or Cloudflare Tunnel gives you such a URL. You can also use the URL of your deployed app.

If the app has no public URL, signup still succeeds. The app logs the workflow error and sends no email.

In production, set `NEXT_PUBLIC_PROD_API_ENDPOINT` to your deployed URL. The links in the emails then point to that URL as well.
