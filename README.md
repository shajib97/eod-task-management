# EOD Task Management — Frontend

An operational checklist and shift handover workspace for data center teams. Officers track planned work, record progress and timing, acknowledge incoming tasks, and prepare end-of-shift reports. Administrators manage access, checklist templates, holidays, report recipients, and audit history.

This repository contains the **Next.js frontend**. The companion [Express backend](https://github.com/shajib97/eod-task-management-backend) manages authentication, authorization, MySQL, scheduled jobs, report files, and email delivery.

## Technology and architecture

| Layer | Technology |
| --- | --- |
| Interface | Next.js 16, React 19, TypeScript, Tailwind CSS 4, daisyUI 5 |
| Authentication | Better Auth session cookies through the same-origin auth proxy |
| API and jobs | Node.js and Express in the companion project |
| Database | MySQL 8+ on the backend |
| Reports | Backend-generated PDF and Excel files, SMTP delivery through the backend |

```text
Browser
  |
  | HTTPS, session cookie, form input
  v
Next.js frontend
  |
  | Server-side HTTP API calls and session-cookie forwarding
  v
Express backend ---> MySQL
       |
       +---> PDF / Excel generation and SMTP
```

Server Components render authorized data. Server Actions call the Express workspace API for writes. Client Components provide interactive selection, editing, filters, dialogs, theme switching, and toast feedback.

## Workspace features

| Page or feature | Functionality |
| --- | --- |
| Sign-in | Invite-only work email and password access. Admin-approved users set their password through an emailed link. |
| Dashboard | Shift progress, recent task activity, current and previous report context, readiness filters for unfinished work, overdue tasks, blockers, open carry-overs, missing ownership or notes, and unacknowledged handovers. |
| Shift Tasks | Generate the current checklist, add ad hoc tasks, search and filter, select a task from its row, record notes, assign an owner, set due times, block or unblock, start, complete, and reopen. Remove unwanted tasks through a centered confirmation dialog. |
| Timed checks | Per-template Dhaka deadlines and recurring checks at 15, 30, 60, or 120-minute intervals. Each occurrence has its own task record and timestamps. Upcoming checks stay accessible through a filter, become actionable at their scheduled window, and are flagged when overdue. |
| Handovers | Review carried-over tasks and notes, acknowledge receipt once for each transfer, optionally take ownership, and review transfer history with the recipient and acknowledgment time. |
| Reports | Inspect task totals, overdue work, blockers, repeated handovers, missed recurring checks, and late completions. Preview or download PDF/Excel files and manually email a completed shift's report in the selected format. |
| Task History | Review status transitions, the officer who made each change, and Dhaka timestamps. |
| Settings and Users | Approve users, send or resend invitations, activate or deactivate access, remove approvals, configure recipients, and enable or disable automatic shift reports. Admin access is required. |
| Task Templates | Add, rename, activate, deactivate, and schedule regular or holiday templates. Bulk-paste up to 200 task names, preview duplicates, and import new templates. Reorder selected regular or holiday checklists with drag and drop or arrow buttons. |
| Holiday calendar | Fridays and Saturdays are automatic holidays. Administrators can add other dates. Morning and evening use the dedicated holiday templates when eligible. |
| Audit Log | Search and filter recorded events by category, outcome, actor email, request ID, and Dhaka date. Admin access is required. |
| Workspace preferences | Switch between light and dark themes, collapse the sidebar to navigation icons, and sign out through the header. Preferences are stored in browser cookies. |

## Shift and checklist behavior

The application uses Asia/Dhaka time. The shift date is the date on which the shift started.

| Shift | Dhaka time |
| --- | --- |
| Morning (A) | 08:00–15:00 |
| Evening (B) | 15:00–22:00 |
| Night (C) | 22:00–08:00 the following day |

Regular templates may run daily, on selected weekdays, or on month-end. Holiday templates may run on all holidays, on specific holiday weekdays, or in a particular week of the month. The seeded holiday lists contain 19 morning and 11 evening templates. They include timed monitoring checks and applicable Friday, Saturday, and third-Friday tasks. Night has its own regular checklist.

Administrators can set a specific deadline or recurring interval when creating a template. Generating the checklist creates one task per applicable ordinary template or one task per recurring window. Each occurrence has an independent availability time, deadline, status, and timestamps. Checklist ordering follows the saved template sequence at generation time.

Regular unfinished work transfers into the next shift with notes, ownership, deadlines, blockers, and recorded timing. The incoming officer can acknowledge receipt and claim ownership. Unfinished recurring checks stay with their original shift and appear as missed in its ended-shift report.

## Access and data protection

- The backend uses Better Auth with MySQL-backed sessions. Public sign-up is disabled, and a password link establishes mailbox ownership before approved users can sign in.
- The frontend forwards the session cookie on server-side requests. Express verifies the session, verified email, current approval, and role for every protected API request.
- The workspace expires after 15 minutes of inactivity. Keyboard, pointer and scroll interactions can renew an active session. Background checklist synchronization does not extend the idle deadline.
- The server-only API client in [lib/backend.ts](lib/backend.ts) uses uncached requests. Typed read contracts live in [lib/workspace-api.ts](lib/workspace-api.ts).
- The browser receives only data needed for authorized screens and form submissions. Users can inspect rendered and serialized data available to their own session. MySQL queries, database credentials, SMTP credentials, and the Better Auth secret reside in Express.
- The backend performs input validation, access checks, transactions, and task revision checks. Concurrent changes trigger refresh and feedback where appropriate.
- Next.js sets Content Security Policy, frame protection, content-type protection, referrer policy, and production HSTS. The current CSP permits inline scripts and styles needed by the rendering setup.
- Audit events record actor, action, target, outcome, and request ID. Sensitive request payloads, credentials, session tokens, and raw task notes are excluded.

## Local development

Prerequisites are Node.js 22.9 or newer, a configured MySQL 8+ instance, and the companion backend. SMTP configuration is required for invitations, password recovery, and emailing reports.

First follow the [backend setup and migration instructions](https://github.com/shajib97/eod-task-management-backend#mysql-setup-and-upgrade). Use the existing development database and Better Auth secret if upgrading an existing installation.

Open the backend in one terminal and run the following commands.

```powershell
Set-Location C:\projects\eod-task-management-backend
npm ci
npm run verify:readiness
npm run dev
```

In a second terminal, start this frontend.

```powershell
Set-Location C:\projects\eod-task-management
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The default backend address is `http://127.0.0.1:4000`.

### Frontend environment variables

Create `.env.local` in this project when overriding the defaults.

| Variable | Purpose |
| --- | --- |
| `BACKEND_URL` | Private backend URL. Defaults to `http://127.0.0.1:4000`. |
| `AUTH_PROXY_SECRET` | Shared server-only secret for authenticated forwarding of client IP information. Use the same value in Express. |
| `AUTH_INGRESS_SECRET` | Separate secret shared between the public ingress and Next.js. |
| `AUTH_CLIENT_IP_HEADER` | Name of the header written by the trusted ingress, for example `x-eod-ingress-ip`. |

For local loopback development, both services can run without the proxy secrets when Express listens on loopback and `BETTER_AUTH_URL` points to the loopback frontend. Production deployments require the trusted ingress configuration below.

## Deployment

1. Apply the pending backend SQL migrations in order, including [016-template-order.sql](https://github.com/shajib97/eod-task-management-backend/blob/main/schema/016-template-order.sql), using a schema administrator. Run `npm run verify:readiness` and `npm run verify:db-security` in the backend project.
2. Deploy Express as a separate Node.js service with `npm ci --omit=dev` and `npm start`. Keep the backend private and set its `BETTER_AUTH_URL` to the public frontend origin.
3. Set the frontend's server-only `BACKEND_URL` and trusted ingress variables. Build and start Next.js with the commands below.
4. Run the handover and report workers according to the [backend scheduling instructions](https://github.com/shajib97/eod-task-management-backend#scheduled-jobs), including when no operator is signed in.

```powershell
npm ci
npm run build
npm start
```

The backend exposes `/health` for process liveness and `/ready` for MySQL and schema readiness. While it returns HTTP 503, the sign-in and password-reset screens show a temporary service-unavailable message.

### Trusted production authentication ingress

Use HTTPS at the public entry point, keep both application listeners private, and configure the same random `AUTH_PROXY_SECRET` of at least 32 bytes in Next.js and Express. Generate a separate random `AUTH_INGRESS_SECRET` of at least 32 bytes for the TLS-terminating ingress and Next.js.

Configure the ingress to overwrite `X-EOD-Ingress-Secret` and the validated client IP header named by `AUTH_CLIENT_IP_HEADER`. Next.js verifies the ingress secret, forwards the trusted IP with the backend proxy secret, and keeps the ingress secret on the frontend. Express validates the proxy secret before trusting the supplied client address.

See the [Nginx example](deploy/nginx-auth.conf.example). For that example, set `AUTH_CLIENT_IP_HEADER=x-eod-ingress-ip` and configure the `X-EOD-Ingress-Secret` header in a private Nginx include file. When a load balancer sits before Nginx, configure the trusted client address resolution there. Enforce a 16 KiB auth request-body limit at the entry point. Next.js also limits auth POST bodies.

Verify that HTTPS authentication and password recovery work, client-supplied ingress and IP headers are overwritten, and direct access to the private application origins is restricted.

## Project structure

| Path | Responsibility |
| --- | --- |
| `app/page.tsx` and `app/SignInForm.tsx` | Sign-in and signed-in redirect |
| `app/(workspace)/` | Protected workspace routes and Server Actions |
| `app/api/auth/` | Same-origin Better Auth proxy |
| `app/api/reports/file/` | Session-aware report file proxy |
| `components/` | Interactive UI, task editors, filters, handover controls, template import and reorder controls |
| `lib/backend.ts` | Server-only Express HTTP client |
| `lib/workspace-api.ts` | Typed workspace API calls |
| `deploy/` | Production ingress example |
| `tests/` | Frontend smoke and API-proxy tests |

## Verification

```powershell
npm run lint
npm run build
npm test
```

The smoke test uses a stub backend with a production Next.js build. It checks authentication forwarding, security headers, theme and navigation preferences, workspace pages, report previews, readiness filters, acknowledgments, and administration screens. End-to-end data writes and report delivery are also covered by the companion backend's disposable MySQL integration suite.
