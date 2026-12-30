#!/usr/bin/env python3
"""错词斩 · 卡片数据生成(v0.1)

输入: src/game2/meanings.ts + meanings5.ts(约 1017 词, 含词性与中文释义)
输出:
  data/ccz_cards.json   每词的正确卡 + 错拼卡(3~4 张) + 形近卡(0~2 张)
  docs/ccz_review.md    抽检清单(人工看错拼像不像真的)

三类卡:
  correct  正确拼写       ok=true
  misspell 拼写错误(非真词) ok=false  → 考"正确写法"
  confs    真词但释义不符   ok=false  → 考"形近词辨析"(quiet / quite 这类)

生成约束(违反即丢弃):
  ① 错拼必须"不是真词"(词表校验), 否则玩家切了反而是对
  ② 错拼编辑距离 <= 2, 且只允许真实常见错误类型(双写/元音/词尾/ie-ei/c-s)
  ③ 形近卡必须是真词, 且与原词释义不重叠(否则卡片自相矛盾)
"""
from __future__ import annotations

import io
import json
import os
import random
import re
from collections import Counter

random.seed(20261212)

VOWELS = set("aeiou")
# 词尾可替换的等价后缀(中国学生高频错处)
TAIL_SWAP = [("ance", "ence"), ("ence", "ance"), ("able", "ible"), ("ible", "able"),
             ("tion", "sion"), ("sion", "tion"), ("ant", "ent"), ("ent", "ant")]


def load_words():
    words = {}
    for path in ("src/game2/meanings.ts", "src/game2/meanings5.ts"):
        s = io.open(path, encoding="utf-8").read()
        for w, body in re.findall(r'"([a-z]+)":\s*\[([^\]]+)\]', s):
            zh = re.findall(r'zh: "([^"]*)"', body)
            if zh:
                words[w] = "；".join(zh)
    return words


def edit_distance(a, b, cap=3):
    if abs(len(a) - len(b)) > cap:
        return cap + 1
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


def candidates_misspell(word):
    """按真实常见错误类型变形; 返回 [(候选, 类型)] —— 类型用于配比抽样"""
    out = []
    # ① 双写辅音多写/少写
    for i in range(1, len(word)):
        if word[i] == word[i - 1] and word[i] not in VOWELS:
            out.append((word[:i] + word[i + 1:], "double"))     # 少一个(accommodate→acommodate)
        elif word[i] not in VOWELS and i + 1 < len(word) and word[i + 1] in VOWELS:
            out.append((word[:i + 1] + word[i] + word[i + 1:], "double"))   # 多写一个(occur→occurr)
    # ② ie / ei 互换
    if "ie" in word:
        out.append((word.replace("ie", "ei", 1), "digraph"))
    if "ei" in word:
        out.append((word.replace("ei", "ie", 1), "digraph"))
    # ③ 元音替换(逐位)
    # 元音替换只在 5 字母以上的非词首位置做: 4 字母词随机换元音极易撞上另一个真词(adapt→adept)
    if len(word) >= 5:
        for i in range(2, len(word)):
            if word[i] in VOWELS:
                for v in ("aeiou"[( "aeiou".index(word[i]) + 1) % 5], "e", "a"):
                    if v != word[i]:
                        out.append((word[:i] + v + word[i + 1:], "vowel"))
    # ④ 漏一个字母 / 多一个字母
    for i in range(1, len(word) - 1):        # 只许丢中间字母: 丢首尾会变成碎片(able→ble), 一眼假
        out.append((word[:i] + word[i + 1:], "drop"))
    for i in range(len(word) + 1):
        out.append((word[:i] + random.choice("aeioulrnts") + word[i:], "add"))
    # ⑤ 词尾等价后缀互换
    for a, b in TAIL_SWAP:
        if word.endswith(a):
            out.append((word[:-len(a)] + b, "tail"))
    # ⑥ c / s 混淆
    for i, c in enumerate(word):
        if c == "c":
            out.append((word[:i] + "s" + word[i + 1:], "cs"))
        elif c == "s":
            out.append((word[:i] + "c" + word[i + 1:], "cs"))
    seen = set()
    uniq = []
    for w, t in out:
        if w == word or w in seen:
            continue
        seen.add(w)
        uniq.append((w, t))
    return uniq


def meaning_overlap(a, b):
    """两词释义是否有实质重叠(有则不适合做形近卡)"""
    ca = set(re.findall(r'[\u4e00-\u9fa5]', a))
    cb = set(re.findall(r'[\u4e00-\u9fa5]', b))
    if not ca or not cb:
        return True
    inter = len(ca & cb) / max(1, len(ca | cb))
    return inter > 0.34


def main():
    words = load_words()
    # 人工黑名单: 生成出来的"错拼"其实也是真词的, 逐行补进来(词表只有 1017 词, 覆盖不全)
    deny = set()
    if os.path.exists("data/ccz_denylist.txt"):
        deny = {l.strip().lower() for l in io.open("data/ccz_denylist.txt", encoding="utf-8") if l.strip()}
    print(f"词库 {len(words)} 词")
    vocab = set(words)
    # 已知真词集合更大: 词库之外也可能是真词, 这里用词库近似(保守: 只要像词就弃)
    cards, miss_total, confs_total = [], 0, 0
    for w, zh in sorted(words.items()):
        if len(w) < 4:
            continue
        # 错拼: 编辑距离 1 且不是真词; 按类型配比(每类最多 1 张), 避免"只在词首换元音"这种规律
        # 只保留「长度不变或 +1」且真实常见的错法: 丢字母/加字母会产出 ale/aid 这种真词或 aove 这种碎片
        order = ["double", "digraph", "tail", "cs"]
        buckets: dict[str, list[str]] = {}
        for c, t in candidates_misspell(w):
            if c in vocab or c in deny or len(c) < 3 or edit_distance(w, c) != 1:
                continue
            buckets.setdefault(t, []).append(c)
        picked = []
        for t in order:
            if buckets.get(t) and len(picked) < 4:
                picked.append(random.choice(buckets[t]))
        # 前四类凑不够时, 才动用元音替换(有撞真词风险, 会在抽检清单里标注)
        if len(picked) < 2 and buckets.get("vowel"):
            picked.append(random.choice(buckets["vowel"]))
        cards.append({"word": w, "zh": zh, "misspell": picked})
        miss_total += len(picked)

    # 形近词对: 编辑距离 1, 释义不重叠
    ws = [w for w in words if len(w) >= 4]
    confs = []
    for i, a in enumerate(ws):
        for b in ws[i + 1:]:
            if edit_distance(a, b) == 1 and not meaning_overlap(words[a], words[b]):
                confs.append((a, b))
    confs_total = len(confs)
    conf_map = {}
    for a, b in confs:
        conf_map.setdefault(a, []).append(b)
        conf_map.setdefault(b, []).append(a)

    os.makedirs("data", exist_ok=True)
    with io.open("data/ccz_cards.json", "w", encoding="utf-8") as fh:
        json.dump({"words": cards, "confusable": {k: sorted(set(v))[:3] for k, v in conf_map.items()}},
                  fh, ensure_ascii=False, indent=1)

    # 抽检清单
    lines = ["# 错词斩 · 卡片抽检清单", "",
             f"> 词库 {len(words)} 词; 生成错拼 {miss_total} 张, 形近词对 {confs_total} 组(释义不重叠)。",
             "> 检查点: 错拼**像不像学生真的会写错**; 形近对**是不是真的容易混**。", "",
             "## 错拼抽样(前 30 词)", "",
             "| 正确 | 释义 | 生成错拼 |", "|---|---|---|"]
    for c in cards[:30]:
        lines.append(f"| {c['word']} | {c['zh'][:14]} | {' / '.join(c['misspell']) or '—'} |")
    lines += ["", "## 形近词对抽样(前 40 组)", "", "| A | A 的释义 | B | B 的释义 |", "|---|---|---|---|"]
    for a, b in confs[:40]:
        lines.append(f"| {a} | {words[a][:12]} | {b} | {words[b][:12]} |")
    io.open("docs/ccz_review.md", "w", encoding="utf-8").write("\n".join(lines) + "\n")

    per = Counter(len(c["misspell"]) for c in cards)
    print(f"错拼合计 {miss_total} 张; 每词分布 {dict(sorted(per.items()))}")
    print(f"形近词对 {confs_total} 组, 覆盖 {len(conf_map)} 词")
    print("已写 data/ccz_cards.json 与 docs/ccz_review.md")


if __name__ == "__main__":
    main()
