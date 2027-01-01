import { useState, lazy, Suspense, useLayoutEffect, type ComponentType } from "react";
import { useParams, useSearchParams } from "react-router";
import { LevelNav } from "@/platform/LevelNav";
import { NotFoundPage } from "@/platform/NotFoundPage";
import { games } from "./catalog";
import { RoomShare, inWechat, ShareFallback } from "./RoomShare";
import { newChallenge } from "./challenge";
import "./campus.css";

const modules = import.meta.glob<{ default: ComponentType }>("./*.game.tsx");
const views = Object.fromEntries(Object.entries(modules).map(([file, load]) => [file, lazy(load)]));

export default function Campus() {
    const [shareOpen, openShare] = useState(false);
    const { id } = useParams();
    const game = games.find((g) => g.id === id);
    const [params, change] = useSearchParams();
    const challenge = params.get("challenge") || "";
    const room = params.get("room");
    const ready = id === "relay" || /^[a-f0-9]{12}$/.test(challenge);
    useLayoutEffect(() => {
        if (!game || ready) return;
        const next = new URLSearchParams(params);
        next.set("challenge", newChallenge(id));
        if (inWechat) location.replace(location.pathname + "?" + next);
        else change(next, { replace: true });
    }, [ready, game, id, params, change]);
    if (!game) return <NotFoundPage />;
    const View = views["./" + id + ".game.tsx"];
    return (
        <main className="campus platform-view mx-auto" key={id}>
            <header>
                <LevelNav />
                <h1 className={id === "life" ? "story-name" : undefined}>{game.name}</h1>
                {ready && (id !== "relay" || room) && (
                    <RoomShare
                        key={location.search}
                        game={game}
                        open={shareOpen}
                        setOpen={openShare}
                        link={location.origin + location.pathname + location.search}
                    />
                )}
            </header>
            <section className={"playmat " + game.tone}>
                <ShareFallback.Provider value={openShare}>
                    <Suspense fallback={<p>正在准备…</p>}>{ready && <View key={challenge} />}</Suspense>
                </ShareFallback.Provider>
            </section>
            {id !== "life" && (
                <details className="entry-help">
                    <summary>怎么玩</summary>
                    <p>{game.rules}</p>
                </details>
            )}
        </main>
    );
}
