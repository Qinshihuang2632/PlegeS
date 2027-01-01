import QRCode from "qrcode";

export async function renderPoster(game: string, link: string) {
    const source = new Image();
    source.src = "/img/campus/" + game + ".png";
    await source.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1440;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(source, 0, 0);
    const code = document.createElement("canvas");
    await QRCode.toCanvas(code, link, { width: 296, margin: 4, errorCorrectionLevel: "M" });
    ctx.drawImage(code, 726, 1092);
    return canvas.toDataURL("image/png");
}
