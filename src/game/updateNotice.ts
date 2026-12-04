/*
 * 平台更新日志(玩家弹窗数据源) (src/game/updateNotice.ts)
 * ========================================================
 * 约定(2026-09-05 确立, 见 docs/CONVENTIONS.md「常规更新路径」):
 *   每次更新(平台或任意游戏)在 git 同步前, 由模型生成本文件的「玩家视角」更新条目
 *   交用户检查确认; 玩家打开平台时若 UPDATE_ID 变化则弹一次更新日志, 关闭后不再弹。
 * UPDATE_ID(v2.9.5 修复) = 「日志内容哈希」—— 条目不变则不重复弹(旧版按版本拼接,
 *   版本一变就重弹, 即使日志内容与上次完全相同)。
 * 维护方式: 每次更新重写 UPDATE_ITEMS 为「本批」改动(玩家视角, 不写内部术语), 旧条目清除。
 */
import { CLGZ_VERSION } from "@/game3/version";
import { MLGX_VERSION } from "@/game6/version";

export interface UpdateItem {
    tag: string;      // 游戏/平台名
    version: string;
    text: string;     // 玩家视角的一句话说明
}

export const UPDATE_SEEN_KEY = "hlgx_update_seen";

export const UPDATE_ITEMS: UpdateItem[] = [
    // 维护约定严格执行: 只列「本批」改动, 旧批条目清除
    { tag: "错了个字", version: CLGZ_VERSION, text: "写错的时候不再把正确答案告诉你了——之前提示会直接说出该写哪个字,现在只告诉你自己写成了什么。凭记忆写才算数。" },
    { tag: "错了个字", version: CLGZ_VERSION, text: "结算页多了一个「手写笔迹贡献」:愿意的话可以把你写的笔画捐出来,帮把手写识别做得更准——两种方式二选一,匿名贡献,或用昵称实名贡献并进「特别鸣谢」。都不选完全不影响玩和上榜。" },
    { tag: "默了个写", version: MLGX_VERSION, text: "题库加厚到 431 句(补了《劝学》登高招手与顺风呼喊、《离骚》开篇、《登泰山记》戊申晦五鼓等);另修了两个别扭的地方:字池拼句每段填满自动跳到下一段,不再把逗号顶到行尾;篇章复原选满四句后不会再自己判分,等你点「提交判定」。" },
];
function hashId(str: string): string {
    let h = 5381;
    for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
    return "u" + h.toString(36);
}

export const UPDATE_ID = hashId(JSON.stringify(UPDATE_ITEMS));
