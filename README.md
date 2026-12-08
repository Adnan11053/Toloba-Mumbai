# Toloba Mumbai - Lawazam

Mohalla-wise lawazam tracking. Incharges mark each member as paid / not paid (with a payment
screenshot when paid) and send the list to admin. Admin verifies each entry or sends it back
with a remark for re-upload.

Stack: Next.js (App Router) + Supabase (Postgres + Storage), hosted on Vercel.

## Roles

- **Superadmin** - verifies all mohallas, manages users and permissions, imports the Excel
  member list. ITS `30330034` is the permanent superadmin and cannot be demoted, disabled or
  deleted (enforced in the app and by a database trigger).
- **Incharge** - sees only the mohallas assigned to them.

## Flow

1. Admin imports the member list from Excel (columns: ITS, Name, Mobile, Mohalla). Then admin
   creates incharges under *Users -> Add user* and ticks their mohalla(s).
2. Incharge opens *My Mohalla*, marks each member **Paid** (uploads screenshot) or **Not paid**.
   Each entry reaches admin immediately and can be changed until admin approves it.
3. Admin picks a mohalla from the dropdown on *Verification* and sees counts of Paid / Not paid /
   No entry / To review / Approved / Sent back. New entries appear live. Admin **Approves** each
   entry or **Sends back** with a reason.
4. Sent back entries show up for the incharge with the reason; they correct them and it goes back to admin.
5. When every member of a mohalla is approved, the mohalla moves to the **Approved** section.
6. Excel download is available for one mohalla or all mohallas (summary + member sheet).

## Setup

### 1. Supabase
1. Create a project at https://supabase.com.
2. SQL Editor -> New query -> paste all of `supabase/schema.sql` -> Run.
   This creates the tables, the private `proofs` storage bucket and the permanent superadmin.
3. Project Settings -> API: copy the **Project URL** and the **service_role** key.

### 2. Vercel
1. Import the GitHub repo at https://vercel.com/new.
2. Add environment variables (see `.env.example`):
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `SESSION_SECRET` - any long random string (32+ characters)
3. Deploy. The app runs in the Mumbai region (`vercel.json` -> `bom1`). If your Supabase project is not in Mumbai (ap-south-1), change it to the nearest Vercel region, e.g. `sin1` for Singapore.

### Updating an existing database
Run any new files in `supabase/migrations/` in the SQL Editor (e.g. `002_fast_stats.sql`).

### Local development
```
cp .env.example .env.local   # fill in values
npm install
npm run dev
```

## Security notes
- The browser never talks to Supabase directly; all access goes through the server with the
  service role key. Row level security is enabled with no public policies.
- Passwords are stored as bcrypt hashes. Sessions are signed, http-only cookies.
- Payment screenshots are in a private bucket and shown via short-lived signed links.
