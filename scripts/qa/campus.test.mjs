import { test } from "node:test";
import assert from "node:assert/strict";
import { localDB } from "./campus-db.mjs";
import { onRequest } from "../../functions/api/campus.js";
import { wechatConfig } from "../../functions/_lib/campus-wechat.js";

function setup(t) {
    const db = localDB();
    t.after(() => db.close());
    const players = Array.from({ length: 3 }, () => crypto.randomUUID());
    return async (player, game, data, status = 200) => {
        const request = new Request("https://ps.lingben.top/api/campus", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...data, game, token: players[player] }),
        });
        const result = await onRequest({ request, env: { CAMPUS_DB: db } });
        assert.equal(result.status, status, JSON.stringify(data));
        return result.json();
    };
}
test("two guesses share the same ten starter votes; other mode stays separate", async (t) => {
    const call = setup(t);
    const vote = (i, mode, action, options = {}) => call(i, "clash", { mode, action, round: 0, ...options });
    const { date } = await vote(0, "popular", "status");
    const { current } = await vote(0, "popular", "begin", { date });
    assert.ok(current);
    const first = await vote(0, "popular", "vote", { date, text: "" });
    const text = first.results[0].top[0].answer;
    assert.equal(first.results[0].total, 10);
    for (const player of [1, 2]) {
        await vote(player, "popular", "begin", { date });
        const res = await vote(player, "popular", "vote", { date, text });
        assert.equal(res.results[0].total, 10 + player);
        const duplicate = await vote(player, "popular", "vote", { date, text: "wrong" });
        assert.deepEqual(duplicate.results, res.results);
    }
    await vote(1, "rare", "begin", { date });
    const rare = await vote(1, "rare", "vote", { date, text });
    assert.equal(rare.results[0].score, 100);
    assert.equal(rare.results[0].total, 1);
    await call(1, "clash", { mode: "rare", action: "begin", round: 0, date: "2020-01-01" }, 409);
});
test("drawing lock, redaction, stale turns, bounds and replay", async (t) => {
    const call = setup(t);
    const { id } = await call(0, "relay", { action: "create" });
    const act = (player, action, turn, value, status) =>
        call(player, "relay", { id, action, turn, value }, status);
    const { clue } = await act(0, "take", 0);
    assert.equal(typeof clue, "string");
    await act(1, "take", 0, null, 409);
    await act(0, "pass", 0, [[501, 1]], 400);
    const drawing = [[2, 3, 50, 20]];
    const wait = await act(0, "pass", 0, drawing);
    assert.ok(wait.waiting && !wait.clue && !wait.history);
    await act(0, "pass", 1, "猜测", 409);
    assert.deepEqual((await act(1, "room")).clue, drawing);
    await act(1, "pass", 1, "猜测");
    await act(2, "pass", 1, "抢答", 409);
    assert.equal((await act(0, "take", 2)).clue, "猜测");
    await act(0, "pass", 2, drawing);
    assert.deepEqual((await act(1, "pass", 3, "最后")).history, [clue, drawing, "猜测", drawing, "最后"]);
});
test("time limits and recovery of abandoned drawings", async (t) => {
    const call = setup(t);
    const now = Date.now();
    t.mock.method(Date, "now", () => now);
    const { id } = await call(0, "relay", { action: "create" });
    const start = await call(0, "relay", { id, turn: 0, action: "take" });
    Date.now.mock.mockImplementation(() => now + 21000);
    await call(0, "relay", { id, turn: 0, action: "pass", value: [[1, 2]] }, 409);
    const retry = await call(1, "relay", { id, turn: 0, action: "take" });
    assert.equal(retry.clue, start.clue);
    Date.now.mock.mockImplementation(() => now + 48 * 3600000);
    await call(0, "relay", { id, action: "room" }, 404);
});
test("friends keep best score once per browser in separate challenges", async (t) => {
    const call = setup(t);
    const play = (i, score, challenge = "123456789abc", status) =>
        call(i, "friends", { title: "mark", challenge, score }, status);
    await play(0, 80);
    await play(0, 40);
    assert.deepEqual(await play(1, 30), { players: 2, best: 80 });
    assert.deepEqual(await play(0, 10, "123456789abd"), { players: 1, best: 10 });
    await play(0, 999, undefined, 400);
});
test("WeChat signs only same-origin invitations and keeps ticket server-side", async (t) => {
    const origin = "https://ps.lingben.top";
    const db = localDB();
    t.after(() => db.close());
    db.prepare("INSERT INTO campus_wechat VALUES(?,?,?)")
        .bind("demo", "ticket", Date.now() + 60000)
        .run();
    const env = { CAMPUS_DB: db, WECHAT_APP_ID: "demo", WECHAT_APP_SECRET: "example", WECHAT_ORIGIN: origin };
    const url = origin + "/campus/relay?room=" + crypto.randomUUID() + "&from=timeline";
    const options = await wechatConfig(url, env, origin);
    assert.equal(options.enabled, true);
    assert.equal(options.signature.length, 40);
    assert.ok(!JSON.stringify(options).includes("ticket"));
    assert.equal((await wechatConfig(url, env, "https://example.com")).enabled, false);
    assert.equal((await wechatConfig(url + "#test", env, origin)).enabled, false);
});
