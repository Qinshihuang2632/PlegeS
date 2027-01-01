import { wechatConfig } from "../_lib/campus-wechat.js";
const questions = [
    ["写一个小于 100 的质数", "2 3 5 7 11 13 17 19 23 29 31 37 41 43 47 53 59 61 67 71 73 79 83 89 97"],
    ["写一个中国直辖市，省略「市」", "北京 上海 天津 重庆"],
    ["写一个太阳系八大行星的中文名", "水星 金星 地球 火星 木星 土星 天王星 海王星"],
    ["写一个原子序数前 20 的元素符号", "H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca"],
    ["写出《静夜思》中含「月」的一句", "床前明月光 举头望明月"],
    [
        "写一个中国传统节气",
        "立春 雨水 惊蛰 春分 清明 谷雨 立夏 小满 芒种 夏至 小暑 大暑 立秋 处暑 白露 秋分 寒露 霜降 立冬 小雪 大雪 冬至 小寒 大寒",
    ],
    ["写一个 100 以内的正完全平方数", "1 4 9 16 25 36 49 64 81 100"],
    [
        "用英文写一个月份的全称",
        "January February March April May June July August September October November December",
    ],
    ["写一个十二生肖里的动物", "鼠 牛 虎 兔 龙 蛇 马 羊 猴 鸡 狗 猪"],
    ["写一位唐宋八大家的姓名", "韩愈 柳宗元 欧阳修 苏洵 苏轼 苏辙 王安石 曾巩"],
    ["写一个大洲的中文全称", "亚洲 欧洲 非洲 北美洲 南美洲 大洋洲 南极洲"],
    ["用英文写一周中某一天的全称", "Monday Tuesday Wednesday Thursday Friday Saturday Sunday"],
    ["写一个 36 的正因数", "1 2 3 4 6 9 12 18 36"],
    ["写一种 ABO 血型，用字母表示", "A B AB O"],
    ["写出《登鹳雀楼》中的任意五个字（一整句）", "白日依山尽 黄河入海流 欲穷千里目 更上一层楼"],
    ["用一个字写出五行之一", "金 木 水 火 土"],
    ["写一个 50 以内的正立方数", "1 8 27"],
];
// Editorial starter votes only in popular mode. Never written to D1.
const starters = [
    ["2", "3", "7"],
    ["北京", "上海", "重庆"],
    ["地球", "火星", "木星"],
    ["H", "O", "C"],
    ["床前明月光", "举头望明月"],
    ["立春", "冬至", "清明"],
    ["4", "9", "1"],
    ["January", "December", "May"],
    ["龙", "鼠", "虎"],
    ["苏轼", "韩愈", "欧阳修"],
    ["亚洲", "欧洲", "非洲"],
    ["Monday", "Sunday", "Friday"],
    ["6", "1", "2"],
    ["O", "A", "B"],
    ["白日依山尽", "更上一层楼", "黄河入海流"],
    ["金", "水", "木"],
    ["8", "1", "27"],
];
const prompts = [
    "两岸猿声啼不住，轻舟已过万重山。",
    "孤舟蓑笠翁，独钓寒江雪。",
    "小荷才露尖尖角，早有蜻蜓立上头。",
    "两个黄鹂鸣翠柳，一行白鹭上青天。",
    "春眠不觉晓，处处闻啼鸟。",
    "明月松间照，清泉石上流。",
    "刻舟求剑",
    "画蛇添足",
    "守株待兔",
    "井底之蛙",
    "掩耳盗铃",
    "对牛弹琴",
];
const DAY = 86400000;
const reply = (value, status = 200) => Response.json(value, { status, headers: { "Cache-Control": "no-store" } });
const fail = (error, status = 400) => reply({ error }, status);
const normalize = (s) =>
    s
        .normalize("NFKC")
        .toLowerCase()
        .replace(/[，。,！!？?\s]/gu, "");

async function clash(db, player, body, now) {
    const { action, mode, round, text } = body;
    if (!["rare", "popular"].includes(mode)) return fail("玩法不存在");
    const day = Math.floor((now + 8 * 3600000) / DAY);
    const date = new Date(day * DAY).toISOString().slice(0, 10);
    const quiz = Array.from({ length: 5 }, (_, i) => questions[(day * 5 + i * 7) % questions.length]);
    const key = [date, mode, player];
    if (action !== "status") {
        if (body.date !== date) return fail("已经换题，请重新载入。", 409);
        if (!Number.isInteger(round) || round < 0 || round >= 5) return fail("题号无效");
        if (action === "begin") {
            await db
                .prepare(
                    `INSERT OR IGNORE INTO campus_play(day,mode,player,round,started)
                SELECT ?,?,?,?,? WHERE ?=0 OR EXISTS (
                SELECT 1 FROM campus_play WHERE day=? AND mode=? AND player=? AND round=? AND answer IS NOT NULL)`,
                )
                .bind(...key, round, now, round, ...key, round - 1)
                .run();
        } else if (action === "vote" && typeof text === "string" && text.length <= 60) {
            const answer = quiz[round][1].split(" ").find((a) => normalize(a) === normalize(text)) || "";
            // A single conditional write and trigger count the first submission exactly once.
            await db
                .prepare(
                    `UPDATE campus_play SET answer=CASE WHEN started+11000>=? THEN ? ELSE '' END
                WHERE day=? AND mode=? AND player=? AND round=? AND answer IS NULL`,
                )
                .bind(now, answer, ...key, round)
                .run();
        } else return fail("操作无效");
    }
    const { results: plays } = await db
        .prepare(
            `SELECT round,started,answer FROM campus_play
        WHERE day=? AND mode=? AND player=? ORDER BY round`,
        )
        .bind(...key)
        .all();
    const finished = plays.filter((p) => p.answer !== null);
    const votes = finished.length
        ? (
              await db
                  .prepare(
                      `SELECT round,answer,votes FROM campus_count
        WHERE day=? AND mode=? AND round<? ORDER BY round,votes DESC,answer`,
                  )
                  .bind(date, mode, finished.length)
                  .all()
          ).results
        : [];
    const results = finished.map(({ round, answer }) => {
        const counts = votes.filter((v) => v.round === round);
        if (mode === "popular") {
            const picks = starters[questions.indexOf(quiz[round])];
            picks.forEach((choice, i) => {
                const seed = (picks.length === 2 ? [6, 4] : [5, 3, 2])[i];
                const found = counts.find((v) => v.answer === choice);
                if (found) found.votes += seed;
                else counts.push({ round, answer: choice, votes: seed });
            });
            counts.sort((a, b) => b.votes - a.votes);
        }
        const total = counts.reduce((n, v) => n + v.votes, 0);
        const same = counts.find((v) => v.answer === answer)?.votes || 0;
        const score = same ? Math.round(mode === "rare" ? 100 / same : (100 * same) / total) : 0;
        return {
            question: quiz[round][0],
            answer,
            same,
            total,
            score,
            preset: mode === "popular" ? 10 : 0,
            top: counts.slice(0, 3),
            example: quiz[round][1].split(" ")[0],
        };
    });
    const current = plays.find((p) => p.answer === null);
    return reply({
        date,
        results,
        current: current
            ? { question: quiz[current.round][0], ms: Math.max(0, current.started + 10000 - now) }
            : null,
    });
}

function validSketch(lines) {
    return (
        Array.isArray(lines) &&
        lines.length > 0 &&
        lines.length <= 100 &&
        lines.every(
            (line) =>
                Array.isArray(line) &&
                line.length >= 2 &&
                line.length % 2 === 0 &&
                line.every((n, i) => Number.isInteger(n) && n >= 0 && n <= (i % 2 ? 300 : 500)),
        ) &&
        lines.reduce((n, line) => n + line.length, 0) <= 4000
    );
}

async function relay(db, player, body, now) {
    const { action, turn, value } = body;
    let id = body.id;
    if (action === "create") {
        id = crypto.randomUUID();
        const prompt = prompts[Math.floor(Math.random() * prompts.length)];
        await db
            .prepare("INSERT INTO campus_room(id,expires,prompt) VALUES(?,?,?)")
            .bind(id, now + 2 * DAY, prompt)
            .run();
    } else if (typeof id !== "string" || !/^[a-f0-9-]{36}$/.test(id)) return fail("接力链接不完整");
    if (action === "take" || action === "pass") {
        if (!Number.isInteger(turn) || turn < 0 || turn >= 4) return fail("棒次无效");
        // Compare and swap on both turn and lease. No KV read-modify-write race.
        const update =
            action === "take"
                ? db
                      .prepare(
                          `UPDATE campus_room SET holder=?, started=? WHERE id=? AND expires>? AND turn=?
                AND previous IS NOT ? AND (holder IS NULL OR started+20000<=?) AND turn%2=0`,
                      )
                      .bind(player, now, id, now, turn, player, now)
                : null;
        let result;
        if (update) result = await update.run();
        else {
            const draw = turn % 2 === 0;
            if (draw ? !validSketch(value) : typeof value !== "string" || !value.trim() || value.length > 48)
                return fail("请先画一笔或写下猜测");
            result = await db
                .prepare(
                    `UPDATE campus_room SET history=json_insert(history,'$[#]',json(?)),
                previous=?, turn=turn+1, holder=NULL, started=NULL
                WHERE id=? AND expires>? AND turn=? AND previous IS NOT ?
                AND (turn%2=1 OR (holder=? AND started+20000>?))`,
                )
                .bind(JSON.stringify(draw ? value : value.trim()), player, id, now, turn, player, player, now)
                .run();
        }
        if (!result.meta.changes) return fail("这一棒已被接走、超时或不能连着接。请刷新房间。", 409);
    } else if (!["room", "create"].includes(action)) return fail("操作无效");
    const row = await db.prepare("SELECT * FROM campus_room WHERE id=? AND expires>?").bind(id, now).first();
    if (!row) return fail("房间不存在或已超过 48 小时。", 404);
    const history = JSON.parse(row.history);
    const state = { id, turn: row.turn, waiting: row.previous === player };
    if (row.turn === 4) return reply({ ...state, history: [row.prompt, ...history] });
    if (state.waiting) return reply(state);
    if (row.turn % 2) return reply({ ...state, clue: history.at(-1) });
    if (row.holder && row.started + 20000 > now) {
        if (row.holder !== player) return reply({ ...state, busy: true });
        return reply({ ...state, clue: history.at(-1) ?? row.prompt, ms: Math.max(0, row.started + 15000 - now) });
    }
    return reply(state);
}

async function friends(db, player, body, now) {
    const { title, score, challenge } = body;
    const max = { life: 750, mark: 100, desk: 5 };
    if (
        !Object.hasOwn(max, title) ||
        typeof challenge !== "string" ||
        !/^[a-f0-9]{12}$/.test(challenge) ||
        !Number.isInteger(score) ||
        score < 0 ||
        score > max[title] ||
        (title === "mark" && score % 10)
    )
        return fail("成绩格式不对");
    await db
        .prepare(
            `INSERT INTO campus_friend(game,challenge,player,score,expires) VALUES(?,?,?,?,?)
        ON CONFLICT(game,challenge,player) DO UPDATE SET score=excluded.score,expires=excluded.expires
        WHERE excluded.score>score OR expires<=?`,
        )
        .bind(title, challenge, player, score, now + 7 * DAY, now)
        .run();
    const stats = await db
        .prepare(
            `SELECT count(*) players,max(score) best FROM campus_friend
        WHERE game=? AND challenge=? AND expires>?`,
        )
        .bind(title, challenge, now)
        .first();
    return reply(stats);
}

export async function onRequest({ request, env }) {
    if (request.method !== "POST") return fail("请使用 POST", 405);
    const origin = request.headers.get("Origin");
    if (origin && origin !== new URL(request.url).origin) return fail("来源无效", 403);
    if (!request.headers.get("Content-Type")?.startsWith("application/json")) return fail("请使用 JSON", 415);
    if (Number(request.headers.get("Content-Length")) > 24000) return fail("内容太长", 413);
    const raw = await request.text();
    if (raw.length > 24000) return fail("内容太长", 413);
    let body;
    try {
        body = JSON.parse(raw);
    } catch {
        return fail("格式有误");
    }
    if (typeof body?.token !== "string" || !/^[a-f0-9-]{36}$/.test(body.token)) return fail("缺少玩家标识");
    if (body.game === "wechat") {
        try {
            return reply(await wechatConfig(body.url, env, new URL(request.url).origin));
        } catch {
            return reply({ enabled: false });
        }
    }
    if (!env.CAMPUS_DB) return fail("联机服务尚未配置，请稍后再试。", 503);
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body.token));
    const player = Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, "0")).join("");
    try {
        if (body.game === "friends") return await friends(env.CAMPUS_DB, player, body, Date.now());
        if (body.game === "clash") return await clash(env.CAMPUS_DB, player, body, Date.now());
        if (body.game === "relay") return await relay(env.CAMPUS_DB, player, body, Date.now());
        return fail("未知游戏");
    } catch (error) {
        console.error("Campus storage error", error.name);
        return fail("联机服务暂时不可用，请稍后重试。", 503);
    }
}
