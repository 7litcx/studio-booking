# Lumiere Studios

Next.js application for studio, equipment, and production-service bookings.

## Run locally

```bash
npm install
copy .env.example .env.local
npm run dev
```

Use the values in `.env.example` as placeholders only. Set `NEXT_PUBLIC_APP_URL`
to the exact public site origin, including `https` in production.

## Checks

```bash
npm run lint
npx tsc --noEmit
npm run build
```

## Security model

- Supabase users are authenticated in the browser with the publishable/anon key.
- Administrator access is controlled only by `app_metadata.role = 'admin'`.
  Never grant that role from the client or from `user_metadata`.
- `SUPABASE_SERVICE_ROLE_KEY` is server-only. Do not add `NEXT_PUBLIC_` to it.
- Invoice PDFs are created only from database records; customer data is never
  accepted from invoice URL parameters.
- The legacy `supabase_setup.sql` file is intentionally non-executable. It used
  to disable RLS. Implement and test RLS policies against the live schema before
  enabling them.

## Before production

1. Move booking creation and all admin mutations to authenticated route handlers
   or server actions.
2. Add `user_id` ownership to bookings, favourites, and reviews, then enable RLS
   with ownership policies and a separate admin policy based on app metadata.
3. Use a shared rate limiter (Redis/Upstash or platform edge controls); the
   in-memory limiter only protects a single running instance.
4. Add end-to-end tests for authentication, booking conflicts, coupons, invoices,
   and admin authorization.
