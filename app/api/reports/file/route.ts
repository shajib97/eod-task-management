import { fetchWorkspace } from "../../../../lib/backend";

export async function GET(request: Request) {
    const query = new URL(request.url).searchParams;
    const headers = new Headers({ "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" });
    try {
        const backend = await fetchWorkspace(`/reports/file?${query}`, request.headers.get("cookie"));
        for (const name of ["content-type", "content-disposition"]) {
            const value = backend.headers.get(name);
            if (value) headers.set(name, value);
        }
        return new Response(backend.body, { status: backend.status, headers });
    } catch {
        return Response.json({ message: "The report is temporarily unavailable." }, { status: 502, headers });
    }
}
