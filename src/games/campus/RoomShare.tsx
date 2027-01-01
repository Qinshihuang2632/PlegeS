import type { games } from "./catalog";
import { useEffect, useState } from "react";
import { Share2 } from "lucide-react";
import { Copy } from "./shared";
import { post } from "./net";

type Card = { title: string; link: string; desc: string; imgUrl: string };
type Wx = {
    config(options: object): void;
    ready(cb: () => void): void;
    error(cb: () => void): void;
    updateAppMessageShareData(card: Card): void;
    updateTimelineShareData(card: Card): void;
};
export const inWechat = /MicroMessenger/i.test(navigator.userAgent);
let loading: Promise<Wx> | undefined;
function sdk() {
    return (loading ??= new Promise<Wx>((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://res.wx.qq.com/open/js/jweixin-1.6.0.js";
        script.onload = () => resolve((window as Window & { wx?: Wx }).wx!);
        script.onerror = () => {
            loading = undefined;
            reject();
        };
        document.head.appendChild(script);
    }));
}
export function RoomShare({ game, link }: { game: (typeof games)[number]; link: string }) {
    const title = game.name + " · 课间十分钟";
    const desc = game.line;
    const [poster, setPoster] = useState("");
    const [hint, setHint] = useState("");

    useEffect(() => {
        const previous = document.title;
        document.title = title;
        let active = true;
        const fallback = () => {
            if (active) setHint("复制下面的链接，粘贴到微信聊天里。");
        };
        async function configure() {
            const { enabled, ...options } = await post<{ enabled: boolean }>({
                game: "wechat",
                url: location.href.split("#")[0],
            });
            if (!enabled) return fallback();
            const wx = await sdk();
            if (!active) return;
            wx.error(fallback);
            wx.ready(() => {
                if (!active) return;
                const card = {
                    title,
                    desc,
                    link,
                    imgUrl: location.origin + "/img/campus/" + game.id + "-card.png",
                };
                wx.updateAppMessageShareData(card);
                wx.updateTimelineShareData(card);
                setHint("点微信右上角「···」，发送给朋友或分享到朋友圈。");
            });
            wx.config({
                ...options,
                debug: false,
                jsApiList: ["updateAppMessageShareData", "updateTimelineShareData"],
            });
        }
        if (inWechat) void configure().catch(fallback);
        return () => {
            active = false;
            document.title = previous;
        };
    }, [link, title, desc, game]);
    async function share() {
        if (inWechat) {
            setHint("点微信右上角「···」转发，或复制链接发给朋友。");
            return;
        }
        try {
            await navigator.share({ title, text: desc, url: link });
        } catch (error) {
            if ((error as Error).name !== "AbortError") setHint("请复制链接，粘贴到微信聊天里。");
        }
    }
    async function makePoster() {
        try {
            const { renderPoster } = await import("./poster");
            const url = new URL(link);
            const target = new URL(url.pathname, "https://ps.lingben.top");
            if (game.id === "relay" && url.origin === target.origin)
                target.searchParams.set("room", url.searchParams.get("room")!);
            if (game.id !== "relay") {
                target.searchParams.set("challenge", url.searchParams.get("challenge")!);
                if (game.id === "clash" && url.searchParams.has("mode"))
                    target.searchParams.set("mode", url.searchParams.get("mode")!);
            }
            setPoster(await renderPoster(game.id, target.href));
        } catch {
            setHint("海报生成失败，请重新打开。");
        }
    }
    return (
        <details
            className="share-box"
            onToggle={(e) => {
                if (e.currentTarget.open && !poster) void makePoster();
            }}
        >
            <summary>
                <Share2 size={15} />
                分享链接与海报
            </summary>

            <input
                value={link}
                aria-label="分享链接"
                readOnly
                onFocus={(e) => e.target.select()}
                onClick={(e) => e.currentTarget.select()}
            />
            <div className="row">
                <Copy text={link} label="复制链接" />
                {(inWechat || typeof navigator.share === "function") && (
                    <button className="primary" onClick={share}>
                        <Share2 size={16} />
                        {inWechat ? "微信分享" : "系统分享"}
                    </button>
                )}
            </div>
            {hint && <p>{hint}</p>}
            {["127.0.0.1", "localhost"].includes(location.hostname) && (
                <p>本地预览链接只在本机可用，可用无痕窗口接下一棒。</p>
            )}
            {poster && (
                <>
                    <img src={poster} alt={game.name + " · 长按识别二维码"} />
                    <a href={poster} download={game.name + ".png"}>
                        保存海报
                    </a>
                    {game.id === "relay" && location.origin !== "https://ps.lingben.top" && (
                        <p>本地房间不能跨站接力，预览海报的二维码打开主站游戏入口。</p>
                    )}
                </>
            )}
        </details>
    );
}
