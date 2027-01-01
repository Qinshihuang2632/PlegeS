export function newChallenge(id?: string) {
    const saved = localStorage.getItem("campus-life-id");
    if (id === "life" && saved && /^[a-f0-9]{12}$/.test(saved)) return saved;
    const value = crypto.randomUUID().replaceAll("-", "").slice(0, 12);
    if (id === "life") localStorage.setItem("campus-life-id", value);
    return value;
}

// The same invitation gets the same paper order, quiz and teacher cues.
export function challengeId() {
    return new URLSearchParams(location.search).get("challenge") || "0";
}
export function randomAt(index: number) {
    let n = (Number.parseInt(challengeId(), 16) + Math.imul(index + 1, 0x9e3779b1)) | 0;
    n = Math.imul(n ^ (n >>> 16), 0x21f0aaad);
    n = Math.imul(n ^ (n >>> 15), 0x735a2d97);
    return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
}
