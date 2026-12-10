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
import { FLGL_VERSION } from "@/game4/version";
import { APP_VERSION, PLATFORM_VERSION } from "@/version";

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
    { tag: "化了个学", version: APP_VERSION, text: "底层卡不再「一眼看穿」:能点的卡看得到是什么,被它压着的下一层能看个大概但不能点,再往下的牌显示「?」——清掉一层才露一层,不能再照着底层有什么去规划了。另外减少了同种物质扎堆(同层相邻不再出现两张一样的物质),新增稀有气体单质(氦氖氩氪氙氡)共 9 类;手机上长按卡牌可以看它的性质简介,化学页底部还加了「物质图鉴」可以查全部 303 种。" },
    { tag: "分了个类", version: FLGL_VERSION, text: "类别里多了「稀有气体单质」,困难档现在是 9 类,拖选框排成 3×3;标准档 8 类、简单 6 类。物质库同步到 303 种(氦氖氩氪氙氡也来了)。" },
    { tag: "平台", version: PLATFORM_VERSION, text: "游戏里加了「上一级」,不用每次一路退回大厅了。学科名统一成两个字(语文/数学这样),不再单字配全名。页脚多了个「激励作者」——站子一直免费无广告,想支持的话可以自愿打赏,不打赏不影响任何功能;未成年的同学请先征得家长同意,未经同意的可以全额退。" },
    { tag: "平台", version: PLATFORM_VERSION, text: "主界面改版:八大学科卡(语文/数学/英语/物理/化学/生物/历史/地理),点进去就是该学科的小游戏。错了个字按学科拆成了单科版,原来的「史地」拆成了历史和地理(敦煌、邯郸这类一个字两科都算)。排行榜、玩法介绍、建议反馈、特别鸣谢都挪到了独立页面。" },
    { tag: "默了个写", version: MLGX_VERSION, text: "困难档改版:去掉句对匹配,飞花令出两题(同局不会撞令字)。题库加到 469 句,按近几年高考真题补齐了《劝学》《师说》《琵琶行》里那些常考句,还收了《沁园春·长沙》《行路难》《望天门山》《虞美人》四首整篇。" },
];
function hashId(str: string): string {
    let h = 5381;
    for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
    return "u" + h.toString(36);
}

export const UPDATE_ID = hashId(JSON.stringify(UPDATE_ITEMS));
