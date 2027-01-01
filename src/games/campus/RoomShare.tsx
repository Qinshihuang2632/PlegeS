import type { games } from "./catalog";
import { Dialog, DialogTrigger, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { createContext, useContext, useEffect, useState } from "react";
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
export const ShareFallback = createContext<(value: boolean) => void>(() => {});
export function RelayInvite({ replay = false }: { replay?: boolean }) {
    const openShare = useContext(ShareFallback);
    return (
        <button type="button" className="primary cta relay-invite" onClick={() => openShare(true)}>
            <Share2 size={19} />
            {replay ? "分享回放" : "发给朋友接棒"}
        </button>
    );
}
export function RoomShare({
    game,
    link,
    open,
    setOpen,
}: {
    game: (typeof games)[number];
    link: string;
    open: boolean;
    setOpen: (v: boolean) => void;
}) {
    const title = game.name + " · 课间十分钟";
    const desc = game.line;
    const [poster, setPoster] = useState("");
    const [hint, setHint] = useState("");

    useEffect(() => {
        const previous = document.title;
        document.title = title;
        let active = true;
        const fallback = () => {
            if (active) setHint("微信里可以点右上角「···」转发，也可以复制链接。");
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
        if (!navigator.share) {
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
    useEffect(() => {
        if (open && !poster) void makePoster();
    }, [open]);
    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger className="campus-share">
                <Share2 size={16} />
                分享
            </DialogTrigger>
            <DialogContent className="share-box">
                <DialogTitle>分享{game.name}</DialogTitle>
                <DialogDescription>
                    {inWechat
                        ? "长按海报也可以保存图片。"
                        : game.id === "relay"
                          ? "朋友打开链接，就能接下一棒或看回放。"
                          : "把这局游戏发给朋友。"}
                </DialogDescription>
                {poster && <img src={poster} alt={game.name + " · 长按识别二维码"} />}
                <div className="share-options">
                    {typeof navigator.share === "function" && (
                        <button className="native-share" onClick={share}>
                            <Share2 size={17} />
                            系统分享
                        </button>
                    )}
                    <Copy text={link} label="复制链接" />
                    {poster && (
                        <a href={poster} download={game.name + ".png"}>
                            保存图片
                        </a>
                    )}
                </div>
                {hint && <p role="status">{hint}</p>}
                {["localhost", "127.0.0.1"].includes(location.hostname) && (
                    <p>预览链接限本机使用。海报二维码指向主站。</p>
                )}
            </DialogContent>
        </Dialog>
    );
}
