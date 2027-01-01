// Only ease discrete desktop wheel notches. Keep pinch, touch, precision
// deltas and independently scrolling controls under browser control.
export function installWheel() {
    const desktop = matchMedia("(pointer:fine) and (prefers-reduced-motion:no-preference)");
    let frame = 0,
        target = 0,
        last = 0;
    const stop = () => {
        cancelAnimationFrame(frame);
        frame = 0;
    };
    function advance(now: number) {
        target = Math.min(target, Math.max(0, document.documentElement.scrollHeight - innerHeight));
        const gap = target - window.scrollY;
        if (Math.abs(gap) < 1.5) {
            window.scrollTo(0, target);
            frame = 0;
            return;
        }
        const factor = 1 - Math.exp(-Math.max(8, now - last) / 57);
        window.scrollBy(0, Math.sign(gap) * Math.max(1, Math.abs(gap) * factor));
        last = now;
        frame = requestAnimationFrame(advance);
    }
    function wheel(e: WheelEvent) {
        if (
            !desktop.matches ||
            e.ctrlKey ||
            e.shiftKey ||
            e.metaKey ||
            e.deltaX ||
            !e.cancelable ||
            e.defaultPrevented ||
            document.body.hasAttribute("data-scroll-locked")
        )
            return stop();
        const lines = e.deltaMode === 1;
        if (
            (!lines && (e.deltaMode !== 0 || Math.abs(e.deltaY) < 90 || !Number.isInteger(e.deltaY))) ||
            !e.deltaY ||
            !(e.target instanceof Element) ||
            e.target.closest("textarea,input,select,[role=dialog],[contenteditable=true]")
        )
            return stop();
        for (let el: Element | null = e.target; el && el !== document.body; el = el.parentElement) {
            if (el.scrollHeight > el.clientHeight && /(auto|scroll)/.test(getComputedStyle(el).overflowY))
                return stop();
        }
        const max = document.documentElement.scrollHeight - innerHeight;
        if (max <= 0) return stop();
        e.preventDefault();
        const delta = Math.sign(e.deltaY) * Math.min(96, Math.abs(e.deltaY) * (lines ? 17 : 0.54));
        if (!frame || (target - scrollY) * delta < 0) target = scrollY;
        target = Math.max(0, Math.min(max, target + delta));
        if (!frame) {
            last = performance.now();
            frame = requestAnimationFrame(advance);
        }
    }
    window.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("pointerdown", stop, true);
    window.addEventListener("keydown", stop, true);
    window.addEventListener("resize", stop);
    return () => {
        stop();
        window.removeEventListener("wheel", wheel);
        window.removeEventListener("pointerdown", stop, true);
        window.removeEventListener("keydown", stop, true);
        window.removeEventListener("resize", stop);
    };
}
