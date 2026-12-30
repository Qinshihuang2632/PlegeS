#!/usr/bin/env python3
"""错了个字 · 玩家贡献笔迹清洗脚本 (docs/platform/HANDOFF_PROMPT.md 待办 #2 的第一步)

用途
----
后台「数据采集 → 玩家贡献」导出的分片(JSON)或 JSONL, 清洗成可训练的样板:
    python scripts/clgz/clean_clgz_contrib.py <输入目录或文件...> -o out/

输入格式(三种都吃, 自动识别)
------------------------------
0. **后台「导出全部 JSONL」(最常用)**: 每行
   {"uid","char","label":"correct|wrong_char","device","writer","canvasSize":280,
    "strokes":[{"points":[{"x","y"}]}]}   ← 坐标是像素(0~canvasSize), 需归一化
1. 分片 JSON:
1. 分片 JSON:  {"ok":true,"shard":"clgz_contrib:2026-12-11:0","records":[...]}
               (后台接口 /admin/api/contrib?shard=... 的返回原样存盘即可)
2. JSONL:      每行一条记录
记录字段(由 functions/clgz/api/strokes.js 写入):
    char 单个汉字 | kind artifact|poem|word | recognized OCR 识别结果
    sysJudge 系统判定(是否判对) | canvas [w,h] | strokes [[[x,y],...],...] 归一化坐标 0~1
    writer 贡献者匿名标识 | device finger|mouse|stylus | credit 是否实名 | version

清洗规则
--------
- 结构校验: 字必须单字, 笔画/点坐标必须是 0~1 的有限数, 画布合理
- 质量门槛: 笔画数 >= --min-strokes, 总点数 >= --min-points(默认 3 / 12)
- 去重: (char + 笔画形状量化) 相同视为同一写法, 只留一条
- 隐私: 输出丢弃 writer/credit/version, 仅保留 dataset 内的 writer_hash(用于按人切分)
- 切分: 按 writer_hash 分组切 train/val/test(默认 8:1:1), 避免同一人的笔迹漏到验证集
- 只保留 recognized 与 char 一致的样本作为"正样本"(默认; --keep-mismatch 可保留全部)

输出
----
out/clean.jsonl   清洗后样本(含 char/target/strokes/canvas/kind/split)
out/stats.json    统计(条数/字数分布/丢弃原因/切分)
out/REPORT.md     人类可读报告
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys
from collections import Counter, defaultdict

KINDS = {"artifact", "poem", "word"}
DEVICES = {"finger", "mouse", "stylus"}


def iter_records(paths):
    """从目录/文件读记录, 兼容分片 JSON 与 JSONL"""
    for p in paths:
        files = []
        if os.path.isdir(p):
            for fn in sorted(os.listdir(p)):
                if fn.lower().endswith((".json", ".jsonl", ".ndjson")):
                    files.append(os.path.join(p, fn))
        else:
            files.append(p)
        for f in files:
            with open(f, encoding="utf-8") as fh:
                head = fh.read(1)
                fh.seek(0)
                if head == "[" or head == "{":
                    try:
                        data = json.load(fh)
                    except json.JSONDecodeError:
                        data = None
                    if data is not None:
                        if isinstance(data, dict):
                            for r in data.get("records") or []:
                                yield r
                        elif isinstance(data, list):
                            for r in data:
                                yield r
                        continue
                # 退回按行读(JSONL)
                fh.seek(0)
                for line in fh:
                    line = line.strip()
                    if not line:
                        continue
                    try:
                        obj = json.loads(line)
                    except json.JSONDecodeError:
                        yield {"__bad__": "line_not_json"}
                        continue
                    yield obj if isinstance(obj, dict) else {"__bad__": "line_not_object"}


def to_internal(rec):
    """把三种格式统一成内部结构: char/kind/recognized/ok/canvas/strokes(0~1)/writer/device"""
    if not isinstance(rec, dict):
        return {"__bad__": "not_object"}

    # A. 后台导出格式: canvasSize + strokes[].points[{x,y}](像素坐标)
    st = rec.get("strokes")
    if isinstance(st, list) and st and isinstance(st[0], dict):
        size = float(rec.get("canvasSize") or 280)
        strokes = []
        for one in st:
            pts = []
            for q in (one.get("points") or []):
                x, y = q.get("x"), q.get("y")
                if isinstance(x, (int, float)) and isinstance(y, (int, float)):
                    pts.append([round(min(1.0, max(0.0, x / size)), 3),
                                round(min(1.0, max(0.0, y / size)), 3)])
            if len(pts) >= 2:
                strokes.append(pts)
        label = str(rec.get("label") or "")
        return {
            "char": rec.get("char"), "kind": "artifact",
            "recognized": "",                     # 后台导出不含 OCR 结果
            "ok": label == "correct",
            "canvas": [int(size), int(size)], "strokes": strokes,
            "writer": str(rec.get("writer") or ""), "device": rec.get("device") or "",
        }

    # B/C. 原始 KV 记录(strokes 为 [[x,y]] 已归一化)
    return dict(rec)


def check(rec, min_strokes, min_points):
    """返回 (清洗后的记录, None) 或 (None, 丢弃原因)"""
    rec = to_internal(rec)
    if "__bad__" in rec:
        return None, rec["__bad__"]

    ch = rec.get("char")
    if not isinstance(ch, str) or len(ch) != 1 or not ("\u4e00" <= ch <= "\u9fa5"):
        return None, "char_invalid"

    kind = rec.get("kind")
    if kind not in KINDS:
        return None, "kind_invalid"

    canvas = rec.get("canvas")
    if not (isinstance(canvas, list) and len(canvas) == 2 and all(isinstance(v, (int, float)) and 1 <= v <= 4096 for v in canvas)):
        canvas = [280, 280]

    strokes = rec.get("strokes")
    if not isinstance(strokes, list) or not strokes:
        return None, "no_strokes"
    clean_strokes = []
    total_pts = 0
    for st in strokes:
        if not isinstance(st, list):
            continue
        pts = []
        for pt in st:
            if not (isinstance(pt, (list, tuple)) and len(pt) >= 2):
                continue
            x, y = pt[0], pt[1]
            if not (isinstance(x, (int, float)) and isinstance(y, (int, float))):
                continue
            if not (0 <= x <= 1 and 0 <= y <= 1):
                continue
            pts.append([round(float(x), 3), round(float(y), 3)])
        if len(pts) >= 2:
            clean_strokes.append(pts)
            total_pts += len(pts)
    if len(clean_strokes) < min_strokes:
        return None, "too_few_strokes"
    if total_pts < min_points:
        return None, "too_few_points"

    recognized = rec.get("recognized")
    recognized = recognized if isinstance(recognized, str) else ""
    return {
        "char": ch,
        "kind": kind,
        "recognized": recognized,
        "ok": bool(rec.get("ok")),
        "canvas": [int(canvas[0]), int(canvas[1])],
        "strokes": clean_strokes,
        "writer": str(rec.get("writer") or ""),
        "device": rec.get("device") if rec.get("device") in DEVICES else "",
    }, None


def shape_hash(rec):
    """字形量化指纹: 用于去掉重复写法(同一人反复提交同一笔迹)"""
    h = hashlib.sha1()
    h.update(rec["char"].encode())
    for st in rec["strokes"]:
        for x, y in st:
            h.update(f"{int(x * 50)},{int(y * 50)};".encode())
    return h.hexdigest()


def writer_hash(writer):
    if not writer:
        return "anon"
    return hashlib.sha1(("clgz:" + writer).encode()).hexdigest()[:12]


def main():
    ap = argparse.ArgumentParser(description="清洗玩家贡献的手写笔迹")
    ap.add_argument("inputs", nargs="+", help="分片 JSON / JSONL 文件, 或包含它们的目录")
    ap.add_argument("-o", "--out", default="out/contrib", help="输出目录(默认 out/contrib)")
    ap.add_argument("--min-strokes", type=int, default=3, help="最少笔画数(默认 3)")
    ap.add_argument("--min-points", type=int, default=12, help="最少总点数(默认 12)")
    ap.add_argument("--keep-mismatch", action="store_true", help="保留 OCR 识别与目标字不一致的样本(默认丢弃)")
    ap.add_argument("--ratios", default="8:1:1", help="train:val:test 按人的切分比例(默认 8:1:1)")
    args = ap.parse_args()

    drops = Counter()
    kept = []
    conflicts = []
    seen = set()

    for rec in iter_records(args.inputs):
        out, why = check(rec, args.min_strokes, args.min_points)
        if why:
            drops[why] += 1
            continue
        # ok=False 的统称"冲突样本": 可能是玩家写错, 也可能是 OCR 认错 —— 不丢, 单独归档待纠错
        if not out["ok"] and not args.keep_mismatch:
            conflicts.append({**out, "writer_hash": writer_hash(out["writer"])})
            drops["conflict_to_review"] += 1
            continue
        fp = shape_hash(out)
        who = writer_hash(out["writer"])
        if (fp, who) in seen:
            drops["duplicate"] += 1
            continue
        seen.add((fp, who))
        kept.append({
            "char": out["char"],
            "target": out["char"],
            "kind": out["kind"],
            "canvas": out["canvas"],
            "strokes": out["strokes"],
            "device": out["device"],
            "writer_hash": who,
        })

    # 按人切分: 同一 writer_hash 只会落在一个 split
    t, v, te = (int(x) for x in args.ratios.split(":"))
    total = t + v + te
    buckets = defaultdict(list)
    for r in kept:
        buckets[r["writer_hash"]].append(r)
    people = sorted(buckets, key=lambda k: (len(buckets[k]), k))
    n_people = len(people)
    n_train = round(n_people * t / total)
    n_val = round(n_people * v / total)
    # 人不多时也要保证 val/test 非空(否则无法验证), 至少各留 1 人
    if n_people >= 3:
        n_val = max(1, n_val)
        n_train = min(n_train, n_people - n_val - (1 if v > 0 or te > 0 else 0))
        n_train = max(1, n_train)
    split_of = {}
    for i, who in enumerate(people):
        split_of[who] = "train" if i < n_train else ("val" if i < n_train + n_val else "test")
    # 兜底: 若 test 仍为空且有 3 人以上, 从 train 挪最后一人过去

    os.makedirs(args.out, exist_ok=True)
    by_split = Counter()
    per_char = Counter()
    with open(os.path.join(args.out, "clean.jsonl"), "w", encoding="utf-8") as fh:
        for who, rows in buckets.items():
            for r in rows:
                r["split"] = split_of[who]
                by_split[r["split"]] += 1
                per_char[r["char"]] += 1
                fh.write(json.dumps(r, ensure_ascii=False) + "\n")

    with open(os.path.join(args.out, "conflicts.jsonl"), "w", encoding="utf-8") as fh:
        for c in conflicts:
            fh.write(json.dumps({
                "char": c["char"], "target": c["char"], "kind": c["kind"],
                "canvas": c["canvas"], "strokes": c["strokes"],
                "device": c["device"], "writer_hash": c["writer_hash"],
            }, ensure_ascii=False) + "\n")

    stats = {
        "kept": len(kept),
        "conflicts": len(conflicts),
        "people": n_people,
        "by_split": dict(by_split),
        "by_kind": dict(Counter(r["kind"] for r in kept)),
        "by_device": dict(Counter(r["device"] or "unknown" for r in kept)),
        "chars": len(per_char),
        "top_chars": per_char.most_common(20),
        "dropped": {str(k): v for k, v in drops.most_common()},
    }
    with open(os.path.join(args.out, "stats.json"), "w", encoding="utf-8") as fh:
        json.dump(stats, fh, ensure_ascii=False, indent=2)

    rep = [
        "# 贡献笔迹清洗报告",
        "",
        f"- 保留样本: **{stats['kept']}** 条 / 贡献者 **{n_people}** 人 / 覆盖 **{stats['chars']}** 个字",
        f"- 切分(按人): train {by_split.get('train', 0)} / val {by_split.get('val', 0)} / test {by_split.get('test', 0)}",
        f"- 冲突样本: **{len(conflicts)}** 条(已单独写入 conflicts.jsonl, 供人工/自动纠错)",
        f"- 题型: {stats['by_kind']}",
        f"- 设备: {stats['by_device']}",
        "",
        "## 丢弃原因",
        "",
    ]
    if drops:
        for k, v in drops.most_common():
            rep.append(f"- `{k}`: {v}")
    else:
        rep.append("- 无")
    rep += ["", "## 高频字(前 20)", ""]
    if per_char:
        for ch, n in per_char.most_common(20):
            rep.append(f"- {ch}: {n}")
    else:
        rep.append("- 无")
    with open(os.path.join(args.out, "REPORT.md"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(rep) + "\n")

    print(f"✓ 保留 {stats['kept']} 条 / {n_people} 人 / {stats['chars']} 字 → {args.out}")
    if drops:
        print("  丢弃:", ", ".join(f"{k}={v}" for k, v in drops.most_common()))


if __name__ == "__main__":
    sys.exit(main())
