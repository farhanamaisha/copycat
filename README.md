This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Web Push notifications

Generate a VAPID key pair from `apps/backend` with `npx web-push generate-vapid-keys`. Set the public key as both `NEXT_PUBLIC_VAPID_PUBLIC_KEY` and `VAPID_PUBLIC_KEY`, and set the private key as `VAPID_PRIVATE_KEY` in the relevant frontend/backend environments. Push permission is requested by the user from the Notifications page on each browser/device; the app continues to use in-app notifications if push is not configured. Direct-message push alerts open the relevant conversation when tapped.

## Sign-in providers and password resets

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for the frontend. The backend also needs these values, or `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, to verify social-login sessions. In Supabase, configure Google and GitHub with their provider client credentials, set each provider's callback URL to `https://<project-ref>.supabase.co/auth/v1/callback`, and allow `http://localhost:3000/auth/callback` plus the deployed app's `/auth/callback` URL in the project's redirect URLs. Password reset emails require `RESEND_API_KEY`; set `FRONTEND_URL` to the deployed app URL so emailed links return to the correct site.

## End-to-end evaluation

The backend's Playwright API-flow suite exercises login, clone chat, training, reactions/comments, and direct messages against a running test backend. Set `E2E_API_URL`, `E2E_EMAIL`, and `E2E_PASSWORD`; also set `E2E_RECIPIENT_ID` to include the DM case. The API must have a test database, Gemini access, and a trained clone for that account.

```bash
npm run test:e2e:flows --workspace apps/backend
npm run test:e2e:metrics --workspace apps/backend
```

The second command reports automated pass rate, per-test latency percentiles, and test errors from the Playwright JSON report. These metrics are not a substitute for a human user study.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
