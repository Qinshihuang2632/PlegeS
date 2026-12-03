/* 管理后台共享类型 */
export type Platform = "mobile" | "desktop";

export interface RankEntry {
    name: string;
    hp?: number; // 血量制才有(化了个学/英了个语); 得分制(错了个字/分了个类/配了个平/历了个史/默了个写)无此字段
    time: number;
    tools?: number; // 提示/技能使用次数; 错了个字/分了个类无此字段
    attempts?: number; // 历了个史: 提交判定次数(失误)
    clears?: number; // v2.2.0: 成功消除组数(旧条目缺省 0)
    version?: string; // v2.2.0: 通关版本(旧条目无此字段)
    date: string;
    key: number; // 管理用索引(存储数组下标)
    platform?: Platform; // 手游/端游; 旧条目无此字段 = 端游
    score?: number; // 得分制游戏的得分(口径见各游戏 functions/<缩写>/api/rank.js)
}

export interface RankList {
    game: string;
    mode: string;
    total: number;
    rank: RankEntry[];
}

export interface AuditEntry {
    ts: number;
    time: string;
    actor: string;
    action: string;
    detail: string;
    ip: string;
}

export interface AuditPage {
    total: number;
    offset: number;
    limit: number;
    entries: AuditEntry[];
}

export interface SessionInfo {
    id: string;      // v2.8.0: 公开标识(非真实会话 id, 服务端已脱敏)
    current?: boolean;   // v2.8.0: 是否当前登录会话(服务端下发)
    ip: string;
    loginAt: number;
    expiresAt: number;
}

export interface FeedbackEntry {
    name: string;
    content: string;
    credit?: boolean; // v2.5.5: 鸣谢意愿(建议被采纳后是否愿入特别鸣谢榜); 旧条目无此字段
    ip?: string;      // v2.8.5: 真实 IP(管理后台可见); 旧条目无此字段
    ipHash?: string;  // v2.8.0: 匿名化 IP 哈希(防刷对照); 旧条目无此字段
    date: string;
    ts: number;
    key: number; // 管理用索引(存储数组下标)
}

export interface FeedbackList {
    total: number;
    feedback: FeedbackEntry[];
}

/* 游玩记录(未参与排行榜的游玩上报, v2.8.5) */
export interface PlayLogEntry {
    game: string;
    mode: string;
    name: string;
    win: number;
    score: number;
    time: number;
    tools: number;
    version: string;
    platform: string;
    ip: string;
    date: string;
    key: number;
}

export interface PlayLogList {
    total: number;
    list: PlayLogEntry[];
}

/* 错了个字 · 玩家自愿贡献的笔迹样本(v1.4.0 采集 / 平台 v2.9.10 后台可见) */
export interface ContribRecord {
    char: string;
    kind: "artifact" | "poem" | "word";
    recognized: string;      // AI 当时的识别文本
    sysJudge: "correct" | "wrong";
    canvas: [number, number];
    strokes: number[][][];   // 归一化坐标(0~1)的点序列
    writer: string;          // 随机书写人代号
    device: "finger" | "mouse" | "stylus";
    credit: boolean;         // 是否选了实名(进鸣谢榜)
    version: string;
}

export interface ContribShard {
    key: string;   // clgz_contrib:<日期>:<序号>
    count: number;
}

export interface ContribList {
    ok: boolean;
    shards: ContribShard[];
    totals: { named: { name: string; n: number }[]; anon: number };
}

/* 错了个字 · 手写 OCR 配置(v1.1.0, 腾讯云通用手写体识别) */
export interface OcrConfig {
    enabled: boolean;
    region: string;
    secretIdMasked: string;
    hasKey: boolean;
}

/* AI 检测配置(v2.8.4 管理端可配, Key 永不下发明文) */
export interface AiConfig {
    enabled: boolean;
    provider: string;
    model: string;
    apiKeyMasked: string;
    hasKey: boolean;
    source: string;
    updatedAt: string;
}

export interface AiProvider {
    id: string;
    label: string;
    defaultModel: string;
}

/* 审计动作 → 中文标签(文案统一, 展示用) */
export const ACTION_LABELS: Record<string, string> = {
    ocr_config_update: "OCR 配置更新",
    ocr_config_test: "OCR 连接测试",
    ai_config_update: "AI 配置更新",
    ai_config_test: "AI 连接测试",
    playlog_clear: "清空游玩记录",
    login_success: "登录成功",
    login_fail: "登录失败",
    logout: "退出登录",
    session_revoke: "强制下线",
    rank_delete_one: "删除记录",
    rank_clear_mode: "清空榜单",
    rank_clear_all: "清空全部",
};

export function actionLabel(a: string): string {
    return ACTION_LABELS[a] ?? a;
}

/* 时间戳 → 本地时间显示 */
export function fmtTs(ts: number): string {
    const d = new Date(ts);
    const p = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
