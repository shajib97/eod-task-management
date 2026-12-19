# EOD Task Management

The Next.js frontend uses a standalone Node.js and Express project at `C:\projects\eod-task-management-backend`. Run each project in its own terminal. Use Node.js 22.9 or newer.

## Workspace features

| Area | What it does |
| --- | --- |
| Dashboard and shift tasks | Review shift readiness and the previous shift report status. Open filtered task lists for unfinished work, blockers, overdue tasks, carry-overs, and missing owners or handover notes. Record task timing and manage follow-up details. |
| Handovers and task history | Show carried-over work with its owner, due time, and blocker. Incoming officers acknowledge each transfer and can take ownership. Transfer history shows who acknowledged it and when, and task history shows status changes. |
| Reports | Review overdue work, blockers, and repeated handovers, preview or download PDF and Excel files, and send the selected file after the shift ends. Admins can reconcile uncertain email deliveries. |
| Administration | Manage approved users, regular and holiday task templates, Dhaka deadlines, recurring checks, additional checklist holidays, and report email recipients. Friday and Saturday are automatic holiday dates. |
| Audit Log | Admins can review sign-ins, access changes, shift tasks, report delivery, settings changes, and audit log access. Filter by category, outcome, actor email, request ID, and Dhaka date. |
| Sign-in and invitations | Admins approve work emails and send set-password links. Users confirm mailbox ownership when they set their password. |

## How requests and data are protected

`Browser ? Next.js server ? Express API ? MySQL`

- Server Components read workspace data through the HTTP client in [lib/backend.ts](lib/backend.ts). Forms submit to Next.js Server Actions, which forward JSON to Express. For example, the task page reads `GET /api/workspace/tasks`, and its status form calls `POST /api/workspace/tasks/status`.
- The signed-in workspace automatically returns to sign-in after 15 minutes without keyboard, pointer, or scroll activity. Background refreshes do not extend the session.
- Next.js forwards the session cookie server-side. Express checks the verified session and current approval role on every workspace request. It enforces administrator permissions even if someone bypasses the UI. Next.js also forwards browser-facing `/api/auth/*` requests to Better Auth in Express.
- The API client is marked `server-only` and fetches with `no-store`. `BACKEND_URL` is a server-side setting. MySQL credentials, the Better Auth secret, and SMTP credentials live in the Express environment.
- Authorized users can see the data rendered for them, including values serialized to the browser. The browser can also see inputs it submits. Keep sensitive fields out of rendered output and client component props unless the authorized workflow requires them.
- Audit Log reads use the admin-only Express API and are recorded in MySQL. An entry shows when an event happened, who acted, what it affected, and the outcome. Expand an entry to see its request ID and event-specific details. Passwords, session tokens, task notes, and email contents are excluded from audit events.

## Local development

1. In the backend project, configure `.env.local` using `.env.example` as a reference. Use the existing MySQL database and keep the existing `BETTER_AUTH_SECRET` and public `BETTER_AUTH_URL` to preserve existing sessions. The backend reads the database and SMTP variables.
2. Install and start the backend:

   ```powershell
   Set-Location C:\projects\eod-task-management-backend
   npm ci
   npm run dev
   ```

3. In the other terminal, start the frontend:

   ```powershell
   Set-Location C:\projects\eod-task-management
   npm ci
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000). The frontend defaults to `http://127.0.0.1:4000` for Express. Set `BACKEND_URL` in the frontend environment if Express uses another address.

## Deployment

Deploy the Express project as its own Node.js service with `npm ci --omit=dev` and `npm start`. Set `HOST` to the appropriate private interface or `0.0.0.0` in a container, and set `PORT` if required by the host. The Next.js service must be able to reach the backend over HTTP or HTTPS through its server-only `BACKEND_URL`. Build and start the frontend with `npm run build` and `npm start`.

Set `BETTER_AUTH_URL` on Express to the browser-visible **frontend** origin. Next.js forwards the existing `/api/auth/*` requests to Express so browser sessions stay on the frontend origin. Keep MySQL and SMTP credentials on the backend service. The existing MySQL tables and data are reused.

Repoint any already configured scheduled jobs to the backend commands in the [backend README](../eod-task-management-backend/README.md).

Before deployment, run `npm run verify:readiness` in the backend project. Express exposes `/health` for liveness and `/ready` for MySQL and schema readiness. The sign-in and password reset screens show a temporary service message while the backend returns HTTP 503.

### Trusted client IP for production authentication

Set the same server-only `AUTH_PROXY_SECRET` of at least 32 bytes in Next.js and Express. Set a different, randomly generated `AUTH_INGRESS_SECRET` of at least 32 bytes in Next.js and at the TLS-terminating ingress. The ingress overwrites `X-EOD-Ingress-Secret` with that secret and overwrites the header named by `AUTH_CLIENT_IP_HEADER` with one validated client IP. Next.js verifies the edge secret before forwarding the IP and never forwards the edge secret to Express.

Keep the Next.js and Express listeners private. Apply the [Nginx example](deploy/nginx-auth.conf.example) at the public HTTPS entry point or configure the equivalent on your platform. In the example, set `AUTH_CLIENT_IP_HEADER=x-eod-ingress-ip` and define `proxy_set_header X-EOD-Ingress-Secret "<your edge secret>";` in the private Nginx include file. If a load balancer sits in front of Nginx, configure Nginx to resolve the client address through that trusted load balancer. Apply a 16 KiB auth request-body limit at the edge. Next.js also enforces the limit on incoming POST bodies.

Verify before exposing the service that sign-in and recovery succeed through HTTPS, that direct access to the Next.js origin is blocked, and that client-supplied IP and ingress headers are overwritten. Local development can use a loopback Next.js-to-Express connection without proxy secrets. Express must listen on loopback and its auth base URL must also point to loopback in that mode.

Apply all pending [backend schema migrations](../eod-task-management-backend/schema), including `015-holiday-checklists.sql`, before restarting the backend. Configure SMTP for invitations and password recovery. The frontend sends frame protection, CSP, and production HSTS headers. The CSP allows the inline scripts and styles required by the current Next.js rendering setup.

## Checks

Run `npm run lint`, then `npm run build` and `npm test`. The frontend smoke test uses a stub API to check the home page, signed-in redirect, response headers, and auth request forwarding.
