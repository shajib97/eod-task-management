import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { test } from "node:test";

test("home sign-in, workspace preferences, response headers and trusted auth forwarding", { timeout: 20000 }, async (t) => {
    let authHeaders;
    let authRequestCount = 0;
    const proxySecret = "test-backend-proxy-secret-with-32-bytes";
    const edgeSecret = "test-frontend-edge-secret-with-32-bytes";
    let auditQuery;
    let reportFileRequest;
    let previousReportRequest;
    const backend = createServer((request, response) => {
        if (request.url === "/api/auth/ok") {
            authHeaders = request.headers;
            authRequestCount++;
            request.resume();
        }
        response.setHeader("content-type", "application/json");
        const path = request.url?.split("?")[0];
        if (path === "/api/workspace/audit-events") auditQuery = new URL(request.url, "http://localhost").searchParams;
        if (path === "/api/workspace/reports/previous-delivery") {
            previousReportRequest = new URL(request.url, "http://localhost").searchParams;
        }
        if (path === "/api/workspace/reports/snapshot" && request.url.includes("date=2020-01-06")) {
            response.statusCode = 413;
            response.end(JSON.stringify({ code: "REPORT_INPUT_LIMIT" }));
            return;
        }
        if (path === "/api/workspace/reports/file") {
            if (!request.headers.cookie?.includes("fixture=session")) {
                response.statusCode = 401;
                response.end(JSON.stringify({ code: "SIGN_IN_REQUIRED" }));
                return;
            }
            reportFileRequest = new URL(request.url, "http://localhost").searchParams;
            response.setHeader("content-type", "application/pdf");
            response.setHeader("content-disposition", 'inline; filename="fixture.pdf"');
            response.end("%PDF-fixture");
            return;
        }
        const session = {
            user: { id: "fixture", name: "Fixture User", email: "user@example.test" },
            role: request.headers.cookie?.includes("fixture-role=operator") ? "operator" : "admin", remainingMs: 900_000,
        };
        if (path === "/api/workspace/session" && !request.headers.cookie?.includes("fixture=session")) {
            response.statusCode = 401;
            response.end(JSON.stringify({ code: "SIGN_IN_REQUIRED" }));
            return;
        }
        const data = path === "/api/workspace/session" || path === "/api/workspace/session/admin" ? session
            : path === "/api/workspace/shifts/current" ? { date: "2026-11-27", name: "morning" }
            : path === "/api/workspace/tasks" ? [{
                id: 7, name: "Follow-up fixture", notes: null, status: "Blocked", carriedOver: 1,
                handoverId: 12, acknowledgedAtDhaka: null, acknowledgedByEmail: null,
                startedAtDhaka: "27-11-2026 09:10:00 AM", completedAtDhaka: null, ownerId: "fixture", ownerEmail: "user@example.test",
                dueAtDhaka: "2026-11-27T09:30", isOverdue: 1, blockerReason: "Awaiting verification",
                blockerTicket: "INC-123", followUpRevision: 1,
            }, {
                id: 8, name: "Completed readiness fixture", notes: null, status: "Completed", carriedOver: 1,
                handoverId: 13, acknowledgedAtDhaka: "27-11-2026 09:15:00 AM", acknowledgedByEmail: "receiver@example.test",
                startedAtDhaka: null, completedAtDhaka: null, ownerId: null, ownerEmail: null,
                dueAtDhaka: null, isOverdue: 0, blockerReason: null, blockerTicket: null, followUpRevision: 2,
            }]
            : path === "/api/workspace/tasks/assignees" ? [{ id: "fixture", email: "user@example.test" }]
            : path === "/api/workspace/handovers" ? [{
                id: 13, task_id: 8, task_name: "Completed readiness fixture", from_date: "2026-11-26",
                from_shift_name: "night", to_date: "2026-11-27", to_shift_name: "morning",
                acknowledgedAtDhaka: "27-11-2026 09:15:00 AM", acknowledgedByEmail: "receiver@example.test",
            }]
            : path === "/api/workspace/reports/previous-delivery" ? {
                shift: { date: "2026-11-26", name: "night" }, deliveryStatus: "Uncertain",
            }
            : path === "/api/workspace/reports/delivery" ? {
                deliveryStatus: request.url.includes("date=2020-01-07") ? "Uncertain" : "Pending",
                attempts: 1, verifiedAtDhaka: null, lastError: null, recipientEmails: "original@example.test",
                reportSubject: "Queued report", reportBody: "Saved content", attachmentFormat: null,
            }
            : path === "/api/workspace/reports/snapshot" ? {
                shift: { date: "2020-01-01", name: "night" }, subject: "Queued report",
                tasks: [], legacyText: null, revision: "a".repeat(64),
                exceptions: [{
                    id: 9, name: "Escalation fixture", status: "Handed over", overdue: true,
                    reasons: ["Overdue", "Blocked", "Carried over 2 times"], ownerEmail: "user@example.test",
                    dueAtDhaka: "2020-01-01T21:30", blockerReason: "Awaiting response", blockerTicket: "INC-556",
                }],
            }
            : path === "/api/workspace/templates" ? [{
                id: 1, name: "Month-end fixture", shift_name: "morning", is_active: 1,
                scheduleMode: "month-end", weekdaysMask: 0, skipHolidays: 0,
            }]
            : path === "/api/workspace/templates/holidays" ? [{ date: "2030-01-01", name: "Calendar fixture" }]
            : path === "/api/workspace/users" ? [{ email: "pending@example.test", role: "operator", is_active: 1, accountReady: 0 }]
            : path === "/api/workspace/audit-events" ? {
                items: [{
                    id: "42", occurredAt: "2026-11-27T14:05:00.000Z", requestId: "9f778732-d679-441a-ad80-e0b92141a89a",
                    action: "tasks.status_changed", outcome: "success", actorType: "user", actorId: "fixture-officer",
                    actorEmail: "officer@example.test", actorRole: "operator", actorService: null,
                    targetType: "task", targetId: "7", details: { from: "Pending", to: "Completed" },
                }],
                nextBefore: "42",
            }
            : path?.startsWith("/api/workspace/") ? [] : { ok: true };
        response.end(JSON.stringify(data));
    }).listen(0, "127.0.0.1");
    t.after(() => backend.close());
    await once(backend, "listening");
    const frontend = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--port", "0", "--hostname", "127.0.0.1"], {
        windowsHide: true,
        env: {
            ...process.env, BACKEND_URL: `http://127.0.0.1:${backend.address().port}`,
            AUTH_PROXY_SECRET: proxySecret, AUTH_INGRESS_SECRET: edgeSecret, AUTH_CLIENT_IP_HEADER: "x-test-ingress",
        },
    });
    t.after(() => frontend.kill());
    const base = await new Promise((resolve, reject) => {
        frontend.once("exit", code => reject(new Error(`Next.js exited early (${code}). Run npm run build first.`)));
        frontend.stdout.on("data", data => {
            const address = String(data).match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
            if (address) resolve(address);
        });
    });
    const home = await fetch(base);
    assert.equal(home.status, 200);
    assert.equal(home.headers.get("x-frame-options"), "DENY");
    assert.match(home.headers.get("content-security-policy"), /frame-ancestors 'none'/);
    assert.match(home.headers.get("strict-transport-security"), /max-age=/);
    const html = await home.text();
    assert.ok(html.includes("Work email") && html.includes('>Sign in</button>'));
    const signedIn = await fetch(base, { redirect: "manual", headers: { cookie: "fixture=session" } });
    if (signedIn.status === 307) assert.equal(signedIn.headers.get("location"), "/dashboard");
    else assert.match(await signedIn.text(), /NEXT_REDIRECT[^"]*dashboard|url=\/dashboard/);

    for (const [cookie, expectedTheme, expectedCollapsed] of [
        ["fixture=session", "light", false],
        ["fixture=session; eod-workspace-theme=dark; eod-workspace-nav=collapsed", "dark", true],
        ["fixture=session; eod-workspace-theme=invalid; eod-workspace-nav=invalid", "light", false],
    ]) {
        const workspace = await fetch(base + "/dashboard", { headers: { cookie } });
        assert.equal(workspace.status, 200);
        const page = await workspace.text();
        assert.ok(page.includes(`data-theme="${expectedTheme}"`), `Expected ${expectedTheme} workspace theme.`);
        const themeSwitch = page.match(/<button\b[^>]*role="switch"[^>]*>/)?.[0];
        assert.ok(themeSwitch, "Expected the workspace theme switch.");
        assert.ok(themeSwitch.includes('aria-label="Dark mode"'));
        assert.ok(themeSwitch.includes(`aria-checked="${expectedTheme === "dark"}"`));
        assert.ok(themeSwitch.includes(`title="Switch to ${expectedTheme === "dark" ? "light" : "dark"} mode"`));
        assert.match(page, /<button\b[^>]*aria-label="Sign out"[^>]*>\s*<svg\b/);
        assert.ok(page.includes(`data-nav-collapsed="${expectedCollapsed}"`));
        const navLabel = expectedCollapsed ? "Expand navigation" : "Collapse navigation";
        const navToggle = page.match(new RegExp(`<button\\b[^>]*aria-label="${navLabel}"[^>]*>`))?.[0];
        assert.ok(navToggle?.includes(`aria-expanded="${!expectedCollapsed}"`));
        assert.ok(navToggle.includes('aria-controls="workspace-navigation"'));
        assert.match(page, /<a\b[^>]*aria-label="Dashboard"[^>]*aria-current="page"/);
        assert.match(page, />Shift readiness</);
        assert.match(page.replaceAll("<!-- -->", ""), /Previous shift report · Needs review/);
        assert.match(page, /href="\/reports\?date=2026-11-26&amp;shift=night"/);
        assert.match(page, /href="\/shift-tasks\?review=missing-notes"/);
        assert.match(page, /href="\/shift-tasks\?review=unacknowledged"/);
    }
    assert.equal(previousReportRequest.get("date"), "2026-11-27");
    assert.equal(previousReportRequest.get("shift"), "morning");

    const signedOut = await fetch(base, { headers: { cookie: "eod-workspace-theme=dark" } });
    const signIn = await signedOut.text();
    assert.ok(signIn.includes('>Sign in</button>'));
    assert.ok(!signIn.includes('role="switch"'));
    assert.ok(!signIn.includes('href="/sign-up"'));
    assert.match(signIn, /Ask your EOD administrator for an invitation/);

    for (const path of ["/shift-tasks", "/handovers"]) {
        const followUp = await fetch(base + path, { headers: { cookie: "fixture=session" } });
        assert.equal(followUp.status, 200);
        const html = await followUp.text();
        assert.match(html, />Blocked</);
        assert.match(html, /INC-123/);
        assert.match(html, /2026-11-27T09:30\+06:00/);
        assert.match(html, /user@example\.test/);
        assert.match(html, /27-11-2026 09:10:00 AM/);
        assert.match(html, /aria-label="Acknowledge handover: Follow-up fixture"/);
        assert.match(html, /name="takeOwnership"/);
        if (path === "/shift-tasks") {
            assert.match(html, />Edit follow-up</);
            assert.match(html, />Started at · Dhaka</);
            assert.match(html, />Completed at · Dhaka</);
            assert.match(html, />Mark complete</);
        } else {
            assert.match(html, /receiver@example\.test/);
            assert.match(html, /Handover acknowledged/);
        }
    }
    const missingNotes = await fetch(base + "/shift-tasks?review=missing-notes", { headers: { cookie: "fixture=session" } });
    assert.equal(missingNotes.status, 200);
    const missingNotesHtml = await missingNotes.text();
    assert.match(missingNotesHtml.replaceAll("<!-- -->", ""), /Showing 1 of 2 tasks · Missing handover notes/);
    assert.doesNotMatch(missingNotesHtml, />Completed readiness fixture</);
    const missingOwners = await fetch(base + "/shift-tasks?review=unassigned", { headers: { cookie: "fixture=session" } });
    assert.match((await missingOwners.text()).replaceAll("<!-- -->", ""), /Showing 0 of 2 tasks · Missing owner/);
    const unacknowledged = await fetch(base + "/shift-tasks?review=unacknowledged", { headers: { cookie: "fixture=session" } });
    assert.match((await unacknowledged.text()).replaceAll("<!-- -->", ""), /Showing 1 of 2 tasks · Awaiting acknowledgment/);

    const legacySignup = await fetch(base + "/sign-up", { redirect: "manual" });
    assert.equal(legacySignup.status, 307);
    assert.equal(legacySignup.headers.get("location"), "/");

    const accessPage = await fetch(base + "/users?invitation=sent", { headers: { cookie: "fixture=session" } });
    assert.equal(accessPage.status, 200);
    const accessHtml = await accessPage.text();
    assert.match(accessHtml, /Approve and send invite/);
    assert.match(accessHtml, /Send invite to pending@example.test/);
    assert.match(accessHtml, /The mail server accepted the set-password link/);
    assert.match(accessHtml, /Sending\u2026/);
    assert.ok(!accessHtml.includes("Sending\\u2026"));

    const reportPage = await fetch(base + "/reports?date=2020-01-01&shift=night", { headers: { cookie: "fixture=session" } });
    assert.equal(reportPage.status, 200);
    const reportHtml = await reportPage.text();
    assert.match(reportHtml, />Queued</);
    assert.match(reportHtml, /Preview PDF/);
    assert.match(reportHtml, /Download PDF/);
    assert.match(reportHtml, /Send PDF by email/);
    assert.match(reportHtml, /Sends the saved report to its original recipients/);
    assert.match(reportHtml, /aria-label="Shift report exceptions"/);
    assert.match(reportHtml, /Carried over 2 times/);
    assert.match(reportHtml, /INC-556/);
    const excelPage = await fetch(base + "/reports?date=2020-01-01&shift=night&format=xlsx", { headers: { cookie: "fixture=session" } });
    const excelHtml = await excelPage.text();
    assert.match(excelHtml, /Preview Excel/);
    assert.match(excelHtml, /Download Excel/);
    assert.match(excelHtml, /Send Excel by email/);
    assert.match(excelHtml, /Full task list/);
    const filePath = "/api/reports/file?date=2020-01-01&shift=night&format=pdf&view=inline";
    assert.equal((await fetch(base + filePath)).status, 401);
    const reportFile = await fetch(base + filePath, { headers: { cookie: "fixture=session" } });
    assert.equal(reportFile.status, 200);
    assert.equal(reportFile.headers.get("content-disposition"), 'inline; filename="fixture.pdf"');
    assert.equal(reportFile.headers.get("cache-control"), "private, no-store");
    assert.equal(await reportFile.text(), "%PDF-fixture");
    assert.equal(reportFileRequest.get("format"), "pdf");
    assert.equal(reportFileRequest.get("view"), "inline");
    const oversized = await fetch(base + "/reports?date=2020-01-06&shift=night", { headers: { cookie: "fixture=session" } });
    const oversizedHtml = await oversized.text();
    assert.match(oversizedHtml, /This shift has too much report data to export/);
    assert.match(oversizedHtml, /View report/);
    assert.doesNotMatch(oversizedHtml, /Preview PDF/);
    const uncertainUrl = base + "/reports?date=2020-01-07&shift=night";
    const adminReview = await fetch(uncertainUrl, { headers: { cookie: "fixture=session" } });
    const reviewHtml = await adminReview.text();
    assert.match(reviewHtml, /Review uncertain delivery/);
    assert.match(reviewHtml, /No recipients received it/);
    const operatorReview = await fetch(uncertainUrl, { headers: { cookie: "fixture=session; fixture-role=operator" } });
    assert.doesNotMatch(await operatorReview.text(), /Review uncertain delivery/);

    const templatesPage = await fetch(base + "/task-templates", { headers: { cookie: "fixture=session" } });
    assert.equal(templatesPage.status, 200);
    const templatesHtml = await templatesPage.text();
    assert.match(templatesHtml, /Edit schedule for Month-end fixture, Month-end/);
    assert.match(templatesHtml, /Bulk import templates/);
    assert.match(templatesHtml, /Preview import/);
    assert.match(templatesHtml, /Reorder checklist/);
    assert.match(templatesHtml, /aria-label="Template order"/);
    assert.match(templatesHtml, /Holiday calendar/);
    assert.match(templatesHtml, /Calendar fixture/);

    const auditPage = await fetch(base + "/audit-log?category=tasks&outcome=success", { headers: { cookie: "fixture=session" } });
    assert.equal(auditPage.status, 200);
    const auditHtml = await auditPage.text();
    assert.match(auditHtml, /<h1[^>]*>Audit Log<\/h1>/);
    assert.match(auditHtml, /Task completed/);
    assert.match(auditHtml, /20:05:00/);
    assert.match(auditHtml, /href="\/audit-log\?requestId=9f778732-d679-441a-ad80-e0b92141a89a"/);
    assert.match(auditHtml, /href="\/audit-log\?category=tasks&amp;outcome=success&amp;before=42"/);
    assert.equal(auditQuery.get("category"), "tasks");
    assert.equal(auditQuery.get("outcome"), "success");

    assert.equal((await fetch(base + "/api/auth/ok", { headers: { "x-test-ingress": "192.0.2.20" } })).status, 403);
    const auth = await fetch(base + "/api/auth/ok", { headers: {
        "x-eod-ingress-secret": edgeSecret,
        "x-test-ingress": "192.0.2.20", "x-forwarded-for": "192.0.2.99",
        "x-eod-client-ip": "192.0.2.99", "x-eod-auth-proxy-secret": "untrusted",
    } });
    assert.equal(auth.status, 200);
    assert.equal(authHeaders["x-eod-client-ip"], "192.0.2.20");
    assert.equal(authHeaders["x-eod-auth-proxy-secret"], proxySecret);
    assert.equal(authHeaders["x-eod-ingress-secret"], undefined);
    assert.equal(authHeaders["x-forwarded-for"], undefined);
    const bodyHeaders = {
        "x-test-ingress": "192.0.2.20", "x-eod-ingress-secret": edgeSecret, "content-type": "application/json",
    };
    const authPost = (body, duplex) => fetch(base + "/api/auth/ok", { method: "POST", headers: bodyHeaders, body, duplex });
    assert.equal((await authPost("{}")).status, 200);
    assert.equal((await authPost("a".repeat(16 * 1024 + 1))).status, 413);
    const streamedBody = new ReadableStream({ start(controller) {
        controller.enqueue(new Uint8Array(8 * 1024));
        controller.enqueue(new Uint8Array(8 * 1024 + 1));
        controller.close();
    } });
    assert.equal((await authPost(streamedBody, "half")).status, 413);
    assert.equal(authRequestCount, 2);
});
