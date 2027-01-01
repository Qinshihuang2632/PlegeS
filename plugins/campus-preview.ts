import type { Plugin } from "vite";

// The in-memory adapter is loaded only by Vite's development server.
export function campusPreview(): Plugin {
    return {
        name: "campus-local-api",
        apply: "serve",
        configureServer(server) {
            let db: { close(): void } | undefined;
            server.middlewares.use("/api/campus", async (req, res, next) => {
                try {
                    const { localDB } = await server.ssrLoadModule("/scripts/qa/campus-db.mjs");
                    const { onRequest } = await server.ssrLoadModule("/functions/api/campus.js");
                    db ??= localDB();
                    const chunks: Buffer[] = [];
                    let size = 0;
                    for await (const chunk of req) {
                        size += chunk.length;
                        if (size > 24000) {
                            res.writeHead(413).end();
                            return;
                        }
                        chunks.push(chunk);
                    }
                    const headers = new Headers();
                    for (const key of ["content-type", "origin"]) {
                        const value = req.headers[key];
                        if (typeof value === "string") headers.set(key, value);
                    }
                    const request = new Request("http://" + req.headers.host + "/api/campus", {
                        method: req.method,
                        headers,
                        body: req.method === "POST" ? Buffer.concat(chunks) : undefined,
                    });
                    const response: Response = await onRequest({ env: { CAMPUS_DB: db }, request });
                    res.writeHead(response.status, Object.fromEntries(response.headers));
                    res.end(await response.text());
                } catch (error) {
                    next(error);
                }
            });
            server.httpServer?.once("close", () => db?.close());
        },
    };
}
