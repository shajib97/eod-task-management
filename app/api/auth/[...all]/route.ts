import { isIP } from "node:net";
import { timingSafeEqual } from "node:crypto";
import { backendUrl } from "../../../../lib/backend";

const maxAuthBodyBytes = 16 * 1024;

function authError(message: string, status: number) {
    return Response.json({ message }, { status, headers: { "cache-control": "no-store" } });
}

async function readAuthBody(request: Request) {
    const length = request.headers.get("content-length");
    if (length !== null && Number(length) > maxAuthBodyBytes) return null;
    if (!request.body) return undefined;

    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
        for (;;) {
            const { value, done } = await reader.read();
            if (done) break;
            total += value.byteLength;
            if (total > maxAuthBodyBytes) {
                void reader.cancel().catch(() => {});
                return null;
            }
            chunks.push(value);
        }
    } finally {
        reader.releaseLock();
    }
    const body = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
        body.set(chunk, offset);
        offset += chunk.byteLength;
    }
    return body;
}

async function proxyAuth(request: Request) {
    const { pathname, search } = new URL(request.url);
    const upstream = backendUrl(pathname + search);
    const forwarded = new Headers();
    for (const name of [
        "accept", "content-type", "cookie", "origin", "referer",
        "sec-fetch-site", "sec-fetch-mode", "sec-fetch-dest", "user-agent",
    ]) {
        const value = request.headers.get(name);
        if (value) forwarded.set(name, value);
    }

    const secret = process.env.AUTH_PROXY_SECRET;
    const edgeSecret = process.env.AUTH_INGRESS_SECRET;
    const localBackend = ["localhost", "127.0.0.1", "[::1]"].includes(upstream.hostname);
    if (secret || edgeSecret || !localBackend) {
        const header = process.env.AUTH_CLIENT_IP_HEADER;
        if (!secret || Buffer.byteLength(secret) < 32 || !edgeSecret || Buffer.byteLength(edgeSecret) < 32
            || edgeSecret === secret || !header || !/^[a-z][a-z0-9-]*$/i.test(header)) {
            return authError("Auth ingress is unavailable.", 503);
        }
        const expected = Buffer.from(edgeSecret);
        const proof = Buffer.from(request.headers.get("x-eod-ingress-secret") ?? "");
        if (proof.length !== expected.length || !timingSafeEqual(proof, expected)) {
            return authError("Trusted auth ingress is required.", 403);
        }
        const clientIp = request.headers.get(header);
        if (!clientIp || !isIP(clientIp)) return authError("Trusted client address is unavailable.", 503);
        forwarded.set("x-eod-client-ip", clientIp);
        forwarded.set("x-eod-auth-proxy-secret", secret);
    }

    const body = request.method === "POST" ? await readAuthBody(request) : undefined;
    if (body === null) return authError("Authentication request is too large.", 413);

    const response = await fetch(upstream, {
        method: request.method,
        headers: forwarded,
        body,
        cache: "no-store",
        redirect: "manual",
    });

    const outgoing = new Headers({ "cache-control": "no-store" });
    for (const name of ["content-type", "location", "retry-after", "x-retry-after"]) {
        const value = response.headers.get(name);
        if (value) outgoing.set(name, value);
    }
    for (const cookie of response.headers.getSetCookie()) {
        outgoing.append("set-cookie", cookie);
    }

    return new Response(response.body, {
        status: response.status,
        headers: outgoing,
    });
}

export const GET = proxyAuth;
export const POST = proxyAuth;
