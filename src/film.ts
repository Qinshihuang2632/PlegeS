export {};

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const theater = byId("theater");
const film = byId<HTMLVideoElement>("film");
const scrub = byId<HTMLInputElement>("scrub");
const portrait = matchMedia("(orientation: portrait)");
const fullscreen = byId("full");
const sound = byId("sound");
const error = byId("error");
const control = byId("toggle");
const nativeVideo = film as HTMLVideoElement & { webkitEnterFullscreen?: () => void };
let timer = 0;
let request = 0;
let resumeAt: number | null = null;
let wantsPlay = false;

function reveal() {
    clearTimeout(timer);
    theater.classList.remove("quiet");
    if (!film.paused && !film.ended) {
        timer = window.setTimeout(() => theater.classList.add("quiet"), 2300);
    }
}

function sync() {
    const value = resumeAt ?? film.currentTime;
    const seconds = Math.min(54, Math.floor(value));
    const time = "00:" + String(seconds).padStart(2, "0");
    byId("position").textContent = time;
    scrub.value = String(value);
    scrub.setAttribute("aria-valuetext", time);
    scrub.style.setProperty("--progress", value / 54 * 100 + "%");
    control.classList.toggle("paused", film.paused);
    control.setAttribute("aria-label", film.paused ? "继续播放" : "暂停");
    sound.classList.toggle("muted", film.muted);
    sound.setAttribute("aria-label", film.muted ? "打开声音" : "静音");
}

function selectSource() {
    const layout = portrait.matches ? "vertical" : "wide";
    const source = "/film/2027-" + layout + ".mp4";
    byId<HTMLAnchorElement>("save").href = source;
    film.poster = "/film/poster-" + layout + ".webp";
    film.src = source;
}

function play() {
    const token = ++request;
    wantsPlay = true;
    error.hidden = true;
    theater.dataset.mode = "playing";
    film.play().catch((reason: DOMException) => {
        if (token !== request || reason.name === "AbortError") return;
        wantsPlay = false;
        sync();
        reveal();
        if (reason.name !== "NotAllowedError") error.hidden = false;
    });
}

function start() {
    resumeAt = null;
    if (film.readyState) film.currentTime = 0;
    play();
}

function toggle() {
    if (theater.dataset.mode !== "playing") return start();
    if (film.paused) play();
    else {
        ++request;
        wantsPlay = false;
        film.pause();
    }
}

byId("start").onclick = start;
byId("repeat").onclick = start;
byId("retry").onclick = () => {
    resumeAt = resumeAt ?? film.currentTime;
    film.load();
    play();
};
film.onclick = () => {
    if (theater.classList.contains("quiet") && matchMedia("(pointer:coarse)").matches) reveal();
    else toggle();
};
control.onclick = toggle;
sound.onclick = () => { film.muted = !film.muted; };
scrub.oninput = () => {
    if (film.readyState) film.currentTime = Number(scrub.value);
    else resumeAt = Number(scrub.value);
    reveal();
    sync();
};

fullscreen.hidden = !(document.fullscreenEnabled || nativeVideo.webkitEnterFullscreen);
fullscreen.onclick = async () => {
    try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else if (document.fullscreenEnabled) await theater.requestFullscreen();
        else nativeVideo.webkitEnterFullscreen?.();
    } catch { reveal(); }
};
document.onfullscreenchange = () => fullscreen.setAttribute("aria-label", document.fullscreenElement ? "退出全屏" : "全屏");
film.ontimeupdate = film.onvolumechange = sync;
film.onplay = film.onpause = () => { sync(); reveal(); };
film.onerror = () => { error.hidden = theater.dataset.mode !== "playing"; reveal(); };
film.onended = () => {
    wantsPlay = false;
    theater.dataset.mode = "ended";
    reveal();
};
film.onloadedmetadata = () => {
    if (resumeAt !== null) film.currentTime = resumeAt;
    resumeAt = null;
    sync();
};

portrait.addEventListener("change", () => {
    const active = theater.dataset.mode === "playing";
    const resume = active && (resumeAt === null ? !film.paused : wantsPlay);
    if (active) resumeAt = resumeAt ?? film.currentTime;
    ++request;
    selectSource();
    if (active) {
        film.load();
        if (resume) play();
        else film.preload = "metadata";
    }
});

theater.addEventListener("pointermove", e => { if (e.pointerType === "mouse") reveal(); });
theater.addEventListener("focusin", reveal);
theater.addEventListener("pointerup", e => {
    if (e.target instanceof HTMLElement && e.target.closest("button") && e.pointerType) {
        e.target.closest("button")?.blur();
    }
});
document.addEventListener("keydown", event => {
    if (event.target instanceof HTMLElement && event.target.closest("a,button,input")) return;
    if (event.key === " ") {
        event.preventDefault();
        toggle();
    }
    if (theater.dataset.mode !== "playing") return;
    reveal();
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        film.currentTime = Math.max(0, film.currentTime + (event.key === "ArrowRight" ? 5 : -5));
    }
    if (event.key.toLowerCase() === "m") film.muted = !film.muted;
});

selectSource();
sync();
