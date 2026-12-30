/*
 * 激励作者(v2.9.13)
 * ================
 * 纯自愿打赏页。合规约束(见页面文案):
 *   - 无偿赠与, 不换取任何游戏内容/道具/名次/特权(否则性质变成内购, 涉及游戏付费合规)
 *   - 未成年人须监护人同意, 未经同意的打赏可全额退款
 *   - 收款仅用于服务器与题库维护; 收入依法申报
 * 入口刻意放在大厅页脚(小字), 不在首屏显眼位置, 避免被认定为诱导消费。
 */
import { Link } from "react-router";
import { PLATFORM_VERSION } from "@/version";
import { LevelNav } from "./LevelNav";

const CONTACT_WECHAT = "PS_20080428xiao";

export function SupportPage() {
    return (
        <div className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-10 pt-6">
            <header className="mb-5 flex items-center gap-3">
                <LevelNav />
                <h1 className="text-xl font-bold">激励作者</h1>
            </header>

            <section className="rounded-2xl border bg-card p-5 shadow-sm">
                <p className="text-sm leading-relaxed text-foreground/90">
                    p了个s 是免费、无广告的小站,题库、玩法和维护都由我一个人在做。
                    如果它帮你省下了背单词或默写的时间,可以请我喝杯咖啡。
                    <span className="font-semibold">完全自愿——不打赏也能用全部功能,一分钱都不会少玩到什么。</span>
                </p>

                <div className="mt-5 flex flex-col items-center">
                    <img
                        src="/img/support-qr.jpg"
                        alt="微信收款码"
                        className="w-56 rounded-xl border"
                        loading="lazy"
                    />
                    <p className="mt-2 text-xs text-muted-foreground">微信扫码 · 金额随意</p>
                </div>

                <div className="mt-5 rounded-xl bg-muted/40 p-3">
                    <p className="text-xs font-semibold">关于这笔钱</p>
                    <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-muted-foreground">
                        <li>· 属于无偿赠与:不换取任何游戏内容、道具、排行榜名次或特殊权限;</li>
                        <li>· 不会因为打赏而改变任何玩法、题库或数据,也不会给谁开小灶;</li>
                        <li>· 收入用于服务器、域名与题库维护,并依法申报;</li>
                        <li>· 不接受附带条件(例如要求改分数、上榜单、定制功能的款项),这类款项会原路退回。</li>
                    </ul>
                </div>
            </section>

            <section className="mt-4 rounded-2xl border border-dashed p-5">
                <h2 className="text-sm font-semibold">声明</h2>
                <ul className="mt-2 space-y-2 text-xs leading-relaxed text-muted-foreground">
                    <li>
                        <span className="font-semibold text-foreground">1. 未成年人请先征得监护人同意。</span>
                        未满 18 周岁的同学,请在家长知情并同意后再打赏。
                    </li>
                    <li>
                        <span className="font-semibold text-foreground">2. 未经同意的打赏可全额退款。</span>
                        未成年人未经监护人同意进行的打赏,或家长认为金额与年龄、智力不相适应的,
                        可随时联系我申请全额退款,无需说明理由。
                    </li>
                    <li>
                        <span className="font-semibold text-foreground">3. 退款与咨询方式。</span>
                        添加微信 <span className="font-mono">{CONTACT_WECHAT}</span>,告知支付时间与金额即可,
                        一般 3 个工作日内处理。
                    </li>
                    <li>
                        <span className="font-semibold text-foreground">4. 信息用途。</span>
                        支付记录仅用于对账和退款核对,不会用于其他用途,也不会公开你的昵称。
                    </li>
                    <li>
                        <span className="font-semibold text-foreground">5. 打赏不等于购买服务。</span>
                        本站不因打赏产生任何服务承诺或对价关系;页面内容仅供个人学习娱乐。
                    </li>
                </ul>
            </section>

            <footer className="mt-6 text-center text-xs text-muted-foreground">
                <Link to="/" className="hover:text-foreground">返回大厅</Link>
                <span className="mx-2">·</span>
                p了个s · 平台 {PLATFORM_VERSION}
            </footer>
        </div>
    );
}
