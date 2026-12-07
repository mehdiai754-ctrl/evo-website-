# Admin setup

The admin (`/admin`) uses Supabase Auth (email + password). Nobody can sign up: every login is created by the store owner or by the bootstrap below. Being able to log in is not enough. Admin access comes from a row in `public.admin_users`, with role `owner` or `staff`, and `active = true`.

| Role | Can use |
|---|---|
| `owner` | Everything, including **Settings** (store, shipping, payments) and **Marketing** (Meta Pixel, GA4) |
| `staff` | Dashboard, orders, products, inventory, collections, promo codes, homepage, lookbooks, media, analytics |

How it is enforced:
- `src/proxy.ts` refreshes the session and redirects before any page renders.
- `requireAdmin(role)` in `src/server/auth/require-admin.ts` runs in the admin layouts (`owner` for settings and marketing) and at the top of every admin Server Action.
- RLS covers anything that talks to the database through the publishable key.

Sign-in and sign-out are written to `audit_logs`.

## 1. Disable public sign-ups

- **Local:** already done in `supabase/config.toml` (`[auth] enable_signup = false`). Leave `[auth.email] enable_signup = true`. Locally that switch turns the whole email/password provider on or off.
- **Hosted project:** Dashboard → Authentication → Sign In / Providers → turn off **Allow new users to sign up**. Keep the **Email** provider enabled. Set the minimum password length to 12.

Check: `POST /auth/v1/signup` must answer `422 signup_disabled`.

## 2. Create the first owner

You need `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SECRET_KEY` for the target project. The script reads them from `.env.local`, or from the shell environment.

```sh
npm run admin:create -- owner@yourstore.tn '<a strong password, 12+ characters>' owner
```

The script is safe to run more than once. For an email that already exists, it resets the password and sets the role. Afterwards, clear the command from your shell history, or have the owner change the password.

**Without the script** (hosted dashboard only):
1. Authentication → Users → **Add user** (tick *Auto Confirm User*).
2. In the SQL editor, run:

   ```sql
   insert into public.admin_users (user_id, role, display_name)
   select id, 'owner', 'Owner' from auth.users where email = 'owner@yourstore.tn';
   ```

## 3. Add staff, change roles, remove access

```sh
npm run admin:create -- staff@yourstore.tn '<password>' staff   # add, or demote to staff
npm run admin:create -- someone@yourstore.tn '<password>' owner  # promote
npm run admin:create -- someone@yourstore.tn '<password>' none   # remove admin access (the login itself stays)
```

To suspend someone without deleting them:

```sql
update public.admin_users set active = false where user_id = (select id from auth.users where email = '…');
```

A suspended admin is blocked on their next request. Their open session can no longer load or change anything in the admin. To delete the login itself, use Authentication → Users. That also removes the `admin_users` row.

Recommended: turn on TOTP MFA for owners once the project is hosted.

## Local test logins

`e2e/auth.setup.ts` creates these on the local stack only:
- `owner@evo.test` (owner)
- `staff@evo.test` (staff)
- `customer@evo.test` (no admin access)

Never create them on a hosted project.
