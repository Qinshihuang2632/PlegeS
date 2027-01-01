export async function post<T>(params: object): Promise<T> {
    let token = localStorage.getItem("campus-player");
    if (!token) {
        token = crypto.randomUUID();
        localStorage.setItem("campus-player", token);
    }
    const response = await fetch("/api/campus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...params, token }),
        signal: AbortSignal.timeout(12000),
    });
    if (!response.headers.get("Content-Type")?.includes("application/json")) {
        throw new Error("联机服务还没准备好，请稍后重试。");
    }
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "连接失败，请重试。");
    return data;
}
