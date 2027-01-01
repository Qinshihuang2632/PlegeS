import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";

export function localDB() {
    const db = new DatabaseSync(":memory:");
    db.exec(readFileSync(new URL("../../migrations/0001_campus.sql", import.meta.url), "utf8"));
    return {
        prepare(sql) {
            const statement = db.prepare(sql);
            return {
                bind(...args) {
                    return {
                        run: () => ({ meta: statement.run(...args) }),
                        all: () => ({ results: statement.all(...args) }),
                        first: () => statement.get(...args),
                    };
                },
            };
        },
        close: () => db.close(),
    };
}
