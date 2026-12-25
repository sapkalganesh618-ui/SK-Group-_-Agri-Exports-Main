# Admin sign-in security

Three protections, in order of strength:

1. **Two-step sign-in.** A password plus a 6-digit code from an authenticator app.
   The database itself checks for it (`supabase/mfa.sql`), so a stolen password alone opens no admin data.
2. **Failed-attempt limit.**
   - The sign-in page stops after 5 wrong passwords or codes and makes that browser wait 15 minutes.
   - Supabase also limits sign-in attempts per IP address on its server (Authentication → Rate Limits). A script can't skip that limit.
3. **Admin address from `ADMIN_PATH`.** The admin is published at a folder name only you know, and no public page links to it.
   This only slows people down: the repository is public, so the admin's code can be read there.
   It keeps casual bots off the sign-in page; numbers 1 and 2 are what protect the data.

## Turning it on (once, in this order)

### 1. Choose the admin address
- GitHub → the repository → **Settings → Pages → Source:** choose **GitHub Actions**.
- **Settings → Secrets and variables → Actions → New repository secret:**
  - Name: `ADMIN_PATH`
  - Value: 12–64 letters, digits, `-` or `_`, for example `desk-7q2m9xk4pa`. Don't use a word someone could guess.
- Push the code (or open **Actions → Publish website → Run workflow**).
- The admin is now at `https://www.skgrouplimited.com/<ADMIN_PATH>/login.html` and `/admin/` returns 404. Bookmark the new address.
- Supabase → **Authentication → URL Configuration → Redirect URLs:** add `https://www.skgrouplimited.com/<ADMIN_PATH>/login.html` so password-reset emails still work.

To change the address later, edit the secret and run the workflow again. Delete the secret to go back to `/admin/`.

### 2. Set up your authenticator app
- Install Google Authenticator, Microsoft Authenticator or another authenticator app on your phone.
- Sign in to the admin with your email and password.
- The page shows a QR code. Scan it with the app, then type the 6-digit code.
- From now on, every sign-in asks for the code after the password.
- Every admin account does this once.

### 3. Make the database require it
After **every** admin has finished step 2, run `supabase/mfa.sql` in Supabase → SQL Editor.
An admin who signs in without a code then sees no data at all, even if they skip the sign-in page.

### 4. Tighten the server limit
Supabase → **Authentication → Rate Limits:**
- **Sign-ups and sign-ins** (per 5 minutes, per IP): lower it from 30 to **10**.
- **Token verifications:** lower it to **10**.

## If an admin loses their phone
In Supabase → SQL Editor, with that admin's email:
```sql
delete from auth.mfa_factors
where user_id = (select id from auth.users where email = 'name@skgrouplimited.com');
```
They sign in again with their password and scan a new QR code.

## Checks
`supabase/tests`: run `npm install && npm test`.
It runs the real SQL and checks that the admin's password without the code reaches none of the admin data.
