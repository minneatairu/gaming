import { usd } from "./funding";

export type CertificateData = {
  username: string;
  lots: number;
  proceeds: number;
  personal: number;
  balance: number;
};

export function certificateFilename(username: string): string {
  const slug = username
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `bbl-certificate-${slug || "player"}.png`;
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawCornerFiligree(ctx: CanvasRenderingContext2D, x: number, y: number, flipX: number, flipY: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flipX, flipY);
  ctx.strokeStyle = "#8c6a2b";
  ctx.fillStyle = "#8c6a2b";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 56);
  ctx.lineTo(0, 8);
  ctx.arcTo(0, 0, 8, 0, 8);
  ctx.lineTo(56, 0);
  ctx.stroke();

  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(9, 56);
  ctx.lineTo(9, 16);
  ctx.arcTo(9, 9, 16, 9, 7);
  ctx.lineTo(56, 9);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(18, 18, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCrest(ctx: CanvasRenderingContext2D, cx: number, topY: number) {
  ctx.save();
  ctx.translate(cx, topY);
  ctx.strokeStyle = "#5e4416";
  ctx.fillStyle = "#5e4416";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";

  // Laurel arcs
  ctx.beginPath();
  ctx.moveTo(-48, 32);
  ctx.quadraticCurveTo(-28, 28, -22, 10);
  ctx.moveTo(48, 32);
  ctx.quadraticCurveTo(28, 28, 22, 10);
  ctx.moveTo(-40, 42);
  ctx.quadraticCurveTo(-24, 42, -16, 32);
  ctx.moveTo(40, 42);
  ctx.quadraticCurveTo(24, 42, 16, 32);
  ctx.stroke();

  // Shield
  ctx.beginPath();
  ctx.moveTo(-16, 8);
  ctx.lineTo(16, 8);
  ctx.lineTo(16, 26);
  ctx.quadraticCurveTo(16, 40, 0, 47);
  ctx.quadraticCurveTo(-16, 40, -16, 26);
  ctx.closePath();
  ctx.fillStyle = "rgba(138, 106, 47, 0.14)";
  ctx.fill();
  ctx.stroke();

  // Four-point star inside shield
  ctx.fillStyle = "#5e4416";
  ctx.beginPath();
  ctx.moveTo(0, 17);
  ctx.lineTo(2.6, 23.4);
  ctx.lineTo(9, 26);
  ctx.lineTo(2.6, 28.6);
  ctx.lineTo(0, 35);
  ctx.lineTo(-2.6, 28.6);
  ctx.lineTo(-9, 26);
  ctx.lineTo(-2.6, 23.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawGoldSeal(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.save();
  ctx.translate(cx, cy);

  // Emerald ribbons
  ctx.fillStyle = "#0d4f3a";
  ctx.beginPath();
  ctx.moveTo(-18, 28);
  ctx.lineTo(-34, 82);
  ctx.lineTo(-16, 72);
  ctx.lineTo(-4, 86);
  ctx.lineTo(6, 28);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#13664b";
  ctx.beginPath();
  ctx.moveTo(18, 28);
  ctx.lineTo(34, 82);
  ctx.lineTo(16, 72);
  ctx.lineTo(4, 86);
  ctx.lineTo(-6, 28);
  ctx.closePath();
  ctx.fill();

  // Outer scalloped ring
  ctx.beginPath();
  ctx.arc(0, 0, 48, 0, Math.PI * 2);
  ctx.fillStyle = "#9a7732";
  ctx.fill();
  ctx.strokeStyle = "#f0d797";
  ctx.lineWidth = 3;
  ctx.setLineDash([4.5, 3]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Metallic gold face
  const grad = ctx.createRadialGradient(-14, -16, 6, 0, 0, 46);
  grad.addColorStop(0, "#f3d88c");
  grad.addColorStop(0.5, "#c59c47");
  grad.addColorStop(0.86, "#946f27");
  grad.addColorStop(1, "#6c4f18");
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = "#f6e3ad";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Inner embossed ring & star
  ctx.beginPath();
  ctx.arc(0, 0, 32, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255, 242, 204, 0.85)";
  ctx.lineWidth = 1.2;
  ctx.setLineDash([2.5, 2.5]);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = "#fff6da";
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(3.5, -3.5);
  ctx.lineTo(13, 0);
  ctx.lineTo(3.5, 3.5);
  ctx.lineTo(0, 13);
  ctx.lineTo(-3.5, 3.5);
  ctx.lineTo(-13, 0);
  ctx.lineTo(-3.5, -3.5);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

export async function renderCertificateBlob(data: CertificateData): Promise<Blob> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready.catch(() => {});
  }

  const width = 1600;
  const height = 1220;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  // Parchment base
  const bg = ctx.createRadialGradient(width * 0.5, height * 0.24, 80, width * 0.5, height * 0.5, width * 0.72);
  bg.addColorStop(0, "#fffcf4");
  bg.addColorStop(0.65, "#f5ecd8");
  bg.addColorStop(1, "#e5d7ba");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle parchment weave
  ctx.fillStyle = "rgba(94, 68, 22, 0.025)";
  for (let y = 0; y < height; y += 6) ctx.fillRect(0, y, width, 1);

  // Ornamental frames
  ctx.strokeStyle = "#5e4416";
  ctx.lineWidth = 5;
  ctx.strokeRect(22, 22, width - 44, height - 44);
  ctx.strokeStyle = "#8c6a2b";
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, width - 72, height - 72);
  ctx.strokeStyle = "rgba(140, 106, 43, 0.4)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(46, 46, width - 92, height - 92);

  drawCornerFiligree(ctx, 56, 56, 1, 1);
  drawCornerFiligree(ctx, width - 56, 56, -1, 1);
  drawCornerFiligree(ctx, 56, height - 56, 1, -1);
  drawCornerFiligree(ctx, width - 56, height - 56, -1, -1);

  const blackletter = '"Manufacturing Consent", "Cinzel", Georgia, serif';
  const display = '"Cinzel", Georgia, serif';
  const serif = '"Cormorant Garamond", Georgia, serif';
  const script = '"Miss Fajardose", Georgia, cursive';

  // Header
  drawCrest(ctx, width / 2, 74);

  ctx.textAlign = "center";
  ctx.fillStyle = "#1b1611";
  ctx.font = `400 44px ${blackletter}`;
  ctx.fillText("Bureau of Unconditional Repatriation", width / 2, 174);

  ctx.fillStyle = "#5e503d";
  ctx.font = `italic 600 26px ${serif}`;
  ctx.fillText("Be it known to all whom these presents may come", width / 2, 214);

  ctx.fillStyle = "#1b1611";
  ctx.font = `400 84px ${blackletter}`;
  ctx.fillText("BBL Certification", width / 2, 304);

  // Divider with centered diamond
  const divY = 330;
  ctx.strokeStyle = "#8c6a2b";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 260, divY);
  ctx.lineTo(width / 2 - 18, divY);
  ctx.moveTo(width / 2 + 18, divY);
  ctx.lineTo(width / 2 + 260, divY);
  ctx.stroke();
  ctx.save();
  ctx.translate(width / 2, divY);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = "#f6efe0";
  ctx.fillRect(-6, -6, 12, 12);
  ctx.strokeStyle = "#5e4416";
  ctx.strokeRect(-6, -6, 12, 12);
  ctx.restore();

  // Attestation
  const playerLabel = data.username || "The player";
  const attestation = `${playerLabel} hereby acknowledges the unconditional return of the Benin Bronzes and authorizes their subsequent liquidation pursuant to the articles below.`;
  ctx.fillStyle = "#1b1611";
  ctx.font = `600 28px ${serif}`;
  const attLines = wrapLines(ctx, attestation, width - 320);
  let cursorY = 382;
  for (const line of attLines) {
    ctx.fillText(line, width / 2, cursorY);
    cursorY += 38;
  }

  // Ledger block
  const ledgerTop = cursorY + 18;
  const ledgerX = 60;
  const ledgerW = width - 120;
  const rows: Array<[string, string, boolean]> = [
    ["Benin Bronzes liquidated", data.lots.toLocaleString("en-US"), false],
    ["Proceeds from liquidation", usd(data.proceeds), false],
    ["BBL expenditure", usd(data.personal), false],
    ["Remaining balance", usd(data.balance), true],
  ];
  const rowH = 52;
  const ledgerH = rows.length * rowH + 14;

  ctx.fillStyle = "rgba(140, 106, 43, 0.065)";
  ctx.fillRect(ledgerX, ledgerTop, ledgerW, ledgerH);
  ctx.strokeStyle = "#8c6a2b";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ledgerX, ledgerTop);
  ctx.lineTo(ledgerX + ledgerW, ledgerTop);
  ctx.moveTo(ledgerX, ledgerTop + 5);
  ctx.lineTo(ledgerX + ledgerW, ledgerTop + 5);
  ctx.moveTo(ledgerX, ledgerTop + ledgerH - 5);
  ctx.lineTo(ledgerX + ledgerW, ledgerTop + ledgerH - 5);
  ctx.moveTo(ledgerX, ledgerTop + ledgerH);
  ctx.lineTo(ledgerX + ledgerW, ledgerTop + ledgerH);
  ctx.stroke();

  rows.forEach(([label, value, isFinal], index) => {
    const y = ledgerTop + 38 + index * rowH;
    if (index > 0) {
      ctx.strokeStyle = isFinal ? "#8c6a2b" : "rgba(140, 106, 43, 0.35)";
      ctx.lineWidth = isFinal ? 1.5 : 1;
      ctx.beginPath();
      ctx.moveTo(ledgerX + 54, ledgerTop + 8 + index * rowH);
      ctx.lineTo(ledgerX + ledgerW - 54, ledgerTop + 8 + index * rowH);
      ctx.stroke();
    }
    ctx.textAlign = "left";
    ctx.fillStyle = isFinal ? "#1b1611" : "#5e503d";
    ctx.font = `${isFinal ? 700 : 600} 26px ${serif}`;
    ctx.fillText(label, ledgerX + 64, y);
    ctx.textAlign = "right";
    ctx.fillStyle = "#1b1611";
    ctx.font = `700 27px ${serif}`;
    ctx.fillText(value, ledgerX + ledgerW - 64, y);
  });

  // Articles I & II
  const articlesTop = ledgerTop + ledgerH + 34;
  const colGap = 56;
  const colW = (ledgerW - 128 - colGap) / 2;
  const leftX = ledgerX + 64;
  const rightX = leftX + colW + colGap;

  const articles: Array<[number, string, string]> = [
    [
      leftX,
      "Article I: Unconditional Title",
      "The recipient reserves the right to deaccession, alter, exchange, or otherwise transfer returned Benin Bronzes without the authorization of the returning Museum.",
    ],
    [
      rightX,
      "Article II: Unconditional Allocation",
      "Proceeds from returned Benin Bronzes may be allocated toward the cosmetic modification and maintenance of the recipient’s body.",
    ],
  ];

  let maxArticleBottom = articlesTop;
  for (const [colX, heading, body] of articles) {
    ctx.textAlign = "left";
    ctx.fillStyle = "#1b1611";
    ctx.font = `400 32px ${blackletter}`;
    ctx.fillText(heading, colX, articlesTop + 14);
    ctx.fillStyle = "#2d251d";
    ctx.font = `500 23px ${serif}`;
    const lines = wrapLines(ctx, body, colW);
    let y = articlesTop + 48;
    for (const line of lines) {
      ctx.fillText(line, colX, y);
      y += 31;
    }
    maxArticleBottom = Math.max(maxArticleBottom, y);
  }

  // Vertical rule between articles + bottom rule
  ctx.strokeStyle = "rgba(140, 106, 43, 0.34)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(width / 2, articlesTop - 16);
  ctx.lineTo(width / 2, maxArticleBottom + 6);
  ctx.moveTo(ledgerX, maxArticleBottom + 16);
  ctx.lineTo(ledgerX + ledgerW, maxArticleBottom + 16);
  ctx.stroke();

  // Footer signatures + embossed gold seal
  const footerCenterY = Math.min(height - 150, maxArticleBottom + 96);
  drawGoldSeal(ctx, width / 2, footerCenterY - 8);

  ctx.textAlign = "center";
  ctx.fillStyle = "#105c43";
  ctx.font = `600 15px ${display}`;
  ctx.fillText("CERTIFIED · IGÙN STREET", width / 2, footerCenterY + 96);

  // Left signature (Player)
  const leftSigX = width * 0.24;
  const rightSigX = width * 0.76;
  const sigRuleY = footerCenterY + 34;

  ctx.fillStyle = "#1b1611";
  ctx.font = `400 54px ${script}`;
  ctx.fillText(playerLabel, leftSigX, sigRuleY - 14, 420);
  ctx.strokeStyle = "#5e4416";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(leftSigX - 150, sigRuleY);
  ctx.lineTo(leftSigX + 150, sigRuleY);
  ctx.stroke();
  ctx.fillStyle = "#5e503d";
  ctx.font = `600 16px ${display}`;
  ctx.fillText("AUTHORIZED SIGNATORY", leftSigX, sigRuleY + 26);

  // Right signature (Venus)
  ctx.fillStyle = "#1b1611";
  ctx.font = `400 62px ${script}`;
  ctx.fillText("Venus", rightSigX, sigRuleY - 14, 420);
  ctx.strokeStyle = "#5e4416";
  ctx.beginPath();
  ctx.moveTo(rightSigX - 150, sigRuleY);
  ctx.lineTo(rightSigX + 150, sigRuleY);
  ctx.stroke();
  ctx.fillStyle = "#5e503d";
  ctx.font = `600 16px ${display}`;
  ctx.fillText("RECIPIENT", rightSigX, sigRuleY + 26);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error("Could not export certificate PNG"));
    }, "image/png");
  });
}

export async function downloadCertificate(data: CertificateData): Promise<void> {
  const blob = await renderCertificateBlob(data);
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement("a");
    link.href = url;
    link.download = certificateFilename(data.username || "player");
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
