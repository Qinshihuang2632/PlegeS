#!/usr/bin/env node
/*
 * 错词斩前的平台维护脚本: 给已绑定昵称的老排行榜记录回填 uid (v2.9.35 的一次性迁移)
 * ==========================================
 * 背景: 老排行榜条目没有 uid。v2.9.35 的 bindName 会在绑定/改名时回填 uid,
 *       但「在这个功能上线前就已经绑好昵称」的玩家不会被触发。
 * 本脚本: 遍历 KV 里所有 pname:* 绑定 → 用其昵称匹配无 uid 的老榜单条目 → 写入 uid。
 * 幂等: 已有 uid 的条目不动; 可重复执行。
 *
 * 用法: node scripts/tools/backfill_uid.mjs [--dry-run]
 * 依赖: 本机已 wrangler login, 且 wrangler.toml 里配置了 RANKINGS 命名空间。
 */
import { execSync } from "node:child_process";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const NS = "b73f021c55e545eaa04874bb18d3cf95";
const DRY = process.argv.includes("--dry-run");

const GAMES = [
    ...["easy", "normal", "challenge", "extreme"],                                     // 化了个学: 裸模式名
    ...["ylgy", "flgl", "plgp", "mlgx", "llgs"].flatMap((g) => ["easy", "normal", "hard"].map((m) => `${g}:${m}`)),
    "clgz:all",
];

const q = (a) => /^[A-Za-z0-9_:.\/=-]+$/.test(a) ? a : '"' + String(a).replace(/"/g, '\\"') + '"';
const wr = (args) => execSync(["npx", "wrangler", ...args].map(q).join(" "), { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"], shell: true });

function uidOf(code) {
    const s = String(code ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(16).padStart(8, "0");
}
const slugOf = (name) => String(name ?? "").normalize("NFKC").trim().toLowerCase();

// 1) 列出所有昵称绑定
let raw = wr(["kv", "key", "list", "--namespace-id", NS, "--prefix", "pname:", "--remote"]);
const list = JSON.parse(raw.slice(raw.indexOf("["), raw.lastIndexOf("]") + 1));
const bindings = list.map((x) => ({ key: x.name, slug: x.name.slice("pname:".length), code: wr(["kv", "key", "get", x.name, "--namespace-id", NS, "--remote"]).trim() }))
    .filter((b) => b.code);
console.log(`昵称绑定 ${bindings.length} 条:`, bindings.map((b) => `${b.slug}→${b.code}`).join(", "));
if (!bindings.length) process.exit(0);

// 2) 逐个榜单回填
let changedLists = 0, changedEntries = 0;
const dir = mkdtempSync(join(tmpdir(), "kvbf-"));
for (const key of GAMES) {
    let text;
    try { text = wr(["kv", "key", "get", key, "--namespace-id", NS, "--remote"]); } catch { continue; }
    let arr; try { arr = JSON.parse(text); } catch { continue; }
    if (!Array.isArray(arr)) continue;
    let dirty = 0;
    for (const e of arr) {
        if (!e || e.uid || !e.name) continue;
        const s = slugOf(e.name);
        const hit = bindings.find((b) => b.slug === s);
        if (hit) { e.uid = uidOf(hit.code); dirty++; }
    }
    if (dirty) {
        changedLists++; changedEntries += dirty;
        console.log(`  ${key}: +${dirty} 条`);
        if (!DRY) {
            const f = join(dir, "v.json");
            writeFileSync(f, JSON.stringify(arr), "utf8");
            wr(["kv", "key", "put", key, "--path", f, "--namespace-id", NS, "--remote"]);
        }
    }
}
console.log(`${DRY ? "(dry-run) " : ""}共改写 ${changedEntries} 条 / ${changedLists} 个榜单`);
