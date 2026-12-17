# BranchSync – Frontend Starter

A plain HTML, CSS and JavaScript frontend for the EXCEPTIONS 2026 – Path 2 Branch Expansion Project.

## Technology
- HTML5
- CSS3
- Vanilla JavaScript (ES modules)
- Supabase integration: intentionally not connected yet

No React, Node.js, build step or frontend framework is required.

## Run the frontend
1. Extract this ZIP file.
2. Open the `BranchSync_Frontend` folder in VS Code.
3. Open `index.html` in a browser, or use the VS Code Live Server extension.
4. Navigate using the sidebar. Open `auth.html` to view the separate Log in / Create account page. Try adding a branch, opening a conversation, sending a preview message and creating a preview announcement.

## Important: preview mode
This package is a frontend-only starter. The initial branch list, conversations and announcements are sample UI preview data. Changes made in the page exist only in the current browser session and are NOT stored in Supabase or delivered to another branch. Connection status deliberately says it is unavailable/not connected; it does not fake online presence.

## Folder structure
```text
BranchSync_Frontend/
├── index.html
├── auth.html
├── css/
│   ├── style.css
│   └── auth.css
├── js/
│   ├── app.js
│   └── auth.js
├── assets/
└── README.md
```

## Where to make future frontend changes
- `index.html`: page structure, labels, sections, dialogs and controls.
- `css/style.css`: colours, spacing, typography, layout, responsive/mobile styling.
- `js/app.js`: frontend interactions and temporary preview state.
- `assets/`: add your own logos, icons and images here.

## Supabase integration handoff
When the backend is ready, connect it by updating `js/app.js` (or splitting backend access into a separate `js/supabase-client.js` and `js/services/` modules).

Recommended integration responsibilities:
1. Replace preview branch data with a query to the `branches` table.
2. Use Supabase Auth to identify the signed-in user and their profile/branch assignment. Never trust a branch ID supplied only by the browser.
3. Load message history from `messages`, scoped by the authenticated user's branch and the selected conversation.
4. Insert messages using the authenticated user's profile identity, then subscribe to the relevant Supabase Realtime changes.
5. Load and subscribe to `announcements`; enforce announcement permissions with database RLS.
6. Show connection state based on a real subscription/connection signal or a documented heartbeat/presence design. Do not infer that a branch is online merely because it exists in the database.

Use only the Supabase publishable/anon client key in browser code, with strict RLS policies. Never put a service-role or secret key in frontend files.

## Integration caution
The backend schema and RLS policies must be agreed with the backend developer before writing integration queries. Confirm exact table and column names, authentication model, permissions and Realtime publication settings first.

## Authentication page
`auth.html` is a separate sign-in/create-account screen with a Google sign-in option. These are frontend UI only at this stage. Email login, account creation, password reset and Google OAuth do not authenticate users until Dhanush configures Supabase Auth and the frontend is connected to the Supabase project.


## Login-to-dashboard preview flow
Open `auth.html` first. Submitting the login or create-account form with valid-looking fields opens `index.html`. This is only a frontend demonstration flow stored in the current browser tab; it does not verify credentials or create a real account. Log out returns to `auth.html`. Supabase Auth and Google OAuth must be configured before using this for real users.
