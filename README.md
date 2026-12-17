# BranchSync — Checkpoint 1

A browser-based multi-branch communication dashboard using HTML, CSS, JavaScript, Supabase Auth, PostgreSQL, Realtime Postgres Changes, and Realtime Presence.

## Project files

- `index.html` — sign-in, first-time branch setup, dashboard
- `css/style.css` — responsive dashboard styling
- `js/config.js` — your Supabase URL and Publishable key
- `js/app.js` — authentication, branch directory, messaging, announcements, Realtime
- `supabase-schema.sql` — database tables, constraints, RLS policies and Realtime publication setup

## 1. Create the Supabase project

1. Open https://supabase.com and create a project.
2. Open **SQL Editor** in the Supabase dashboard.
3. Open `supabase-schema.sql` from this project, copy all its contents, paste into SQL Editor and run it.
4. Open **Project Settings → API** (or the API Keys page).
5. Copy the Project URL and the **Publishable key** (or legacy anon key).

## 2. Configure the website

1. Open `js/config.js`.
2. Replace `PASTE_YOUR_SUPABASE_PROJECT_URL_HERE` with your Project URL.
3. Replace `PASTE_YOUR_SUPABASE_PUBLISHABLE_KEY_HERE` with your Publishable key.
4. Never use a `service_role` or secret key in this browser project.

## 3. Run locally

Use Visual Studio Code. Install the **Live Server** extension if you do not already have it.

1. Open the extracted `BranchSync` folder in VS Code.
2. Right-click `index.html`.
3. Choose **Open with Live Server**.
4. The app should open in your browser.

Do not open the HTML as a `file://` URL. Use Live Server or another static HTTP server.

## 4. Register the demo branches

1. Create an account for the Bengaluru branch manager.
2. If Supabase email confirmation is enabled, confirm the email first, then sign in.
3. On first-time setup, register branch name `Bengaluru`, branch code `BLR-001`.
4. Open a second browser profile/incognito window and create a separate account for Mysuru. Register `Mysuru`, code `MYS-001`.
5. Create a third account in another browser profile and register `Tumakuru`, code `TMK-001`.
6. Each account should be linked to its own branch. Do not sign in as the same user in all three windows if you want to demonstrate independent branches.

For a quick controlled demo, you may temporarily turn off email confirmation in Supabase Authentication settings, if permitted by your event rules. Turn it back on for a real deployment.

## 5. Authorise an announcement manager

The app deliberately restricts publishing announcements to profiles whose role is `admin`. After you have created and connected the Bengaluru account, run this in Supabase SQL Editor, replacing the email with the exact email of your trusted demo administrator:

```sql
update public.profiles p
set role = 'admin'
from auth.users u
where p.id = u.id
  and lower(u.email) = lower('YOUR_ADMIN_EMAIL_HERE');
```

Sign out and sign in again as that account. The announcement composer should now appear. Other branch accounts can read announcements but cannot publish them.

## 6. Test the checkpoint

- Sign in as Bengaluru in one browser window.
- Sign in as Mysuru in another browser profile/window.
- From Bengaluru, select Mysuru and send a message.
- Confirm the message appears in Mysuru without refreshing.
- From the Bengaluru admin account, publish a company-wide announcement.
- Confirm the announcement appears in the other signed-in branch sessions.
- Open Branch directory and observe presence status.

## Connection status explanation

The branch directory uses **Supabase Realtime Presence**. A branch is marked Online when at least one authenticated BranchSync browser session for that branch is currently tracked in the shared `branch-presence` channel. It means the application session is connected, not that the physical office or all employees are online. When a browser closes or loses its connection, Presence removes its tracked session after the connection is detected; the display can take a short time to update.

The sidebar connection indicator reports the app's Supabase Realtime channel status. It is not a guarantee that every feature is currently available.

## Troubleshooting

- **Invalid API key / fetch error:** verify Project URL and Publishable key in `js/config.js`.
- **Email not confirmed:** use the confirmation email or adjust Supabase Auth email-confirmation settings for your demo.
- **Permission denied / RLS error:** check that `supabase-schema.sql` ran successfully and that the signed-in account has a row in `public.profiles`.
- **Announcement insert denied:** promote the intended account to `admin` using the SQL above, then sign out and sign back in.
- **No live updates:** in Supabase Database → Replication (or Publications), ensure `messages` and `announcements` are enabled for `supabase_realtime`. The SQL script attempts to add them automatically. Check browser developer console and Supabase Realtime status.
- **Presence status not changing:** make sure both sessions are signed in, using different users assigned to different branches, and check the browser console for Realtime errors.

## Security and demo limitations

- The frontend uses only the Supabase Publishable key. RLS is enabled on all four tables.
- This is a hackathon checkpoint starter, not a complete enterprise identity system. For production, branch creation and admin promotion should be controlled by a trusted administrator, and user onboarding should be invitation-based.
- Branch code is unique. Use uppercase codes such as `BLR-001`.
- Message history is limited to the latest 300 records per selected conversation in this starter.
- Do not add secret keys, passwords, or private credentials to GitHub.
