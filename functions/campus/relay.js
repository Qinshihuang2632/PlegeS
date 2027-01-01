export async function onRequest({ env, request }) {
    const origin = new URL(request.url).origin;
    const page = await env.ASSETS.fetch(new Request(origin + "/", request));
    return new HTMLRewriter()
        .on("title", {
            element(el) {
                el.setInnerContent("传了个话 · 接力画一张");
            },
        })
        .on("head", {
            element(el) {
                el.append(
                    '<meta property="og:title" content="传了个话 · 轮到你来接一棒"><meta property="og:description" content="一人画，一人猜，四棒后一起看回放。"><meta property="og:image" content="' +
                        origin +
                        '/img/campus/relay-card.png">',
                    { html: true },
                );
            },
        })
        .transform(page);
}
