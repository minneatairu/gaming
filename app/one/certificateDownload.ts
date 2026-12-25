import { formatCertificateElapsed, formatCertificateIssuedDate } from "@/lib/certificates";
import { usd } from "./funding";

export type CertificateData = {
  username: string;
  lots: number;
  proceeds: number;
  personal: number;
  balance: number;
  issuedAt?: Date | string | number | null;
  elapsedSeconds?: number;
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
  ctx.strokeStyle = "#7a5828";
  ctx.fillStyle = "#7a5828";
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
  ctx.strokeStyle = "#4c3416";
  ctx.fillStyle = "#4c3416";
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
  ctx.fillStyle = "rgba(108, 74, 30, 0.14)";
  ctx.fill();
  ctx.stroke();

  // Four-point star inside shield
  ctx.fillStyle = "#4c3416";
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

  // Aged bottle-green ribbons
  ctx.fillStyle = "#183f30";
  ctx.beginPath();
  ctx.moveTo(-18, 28);
  ctx.lineTo(-34, 82);
  ctx.lineTo(-16, 72);
  ctx.lineTo(-4, 86);
  ctx.lineTo(6, 28);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#21503e";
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
  ctx.fillStyle = "#7c5d26";
  ctx.fill();
  ctx.strokeStyle = "#d9be7c";
  ctx.lineWidth = 3;
  ctx.setLineDash([4.5, 3]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Tarnished antique gold face
  const grad = ctx.createRadialGradient(-14, -16, 6, 0, 0, 46);
  grad.addColorStop(0, "#d9bc72");
  grad.addColorStop(0.5, "#a47f36");
  grad.addColorStop(0.86, "#72521d");
  grad.addColorStop(1, "#4f3712");
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = "#e4cb8e";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Inner embossed ring & star
  ctx.beginPath();
  ctx.arc(0, 0, 32, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(240, 223, 176, 0.82)";
  ctx.lineWidth = 1.2;
  ctx.setLineDash([2.5, 2.5]);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = "#f3e3b8";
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
  const height = 1280;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  // Aged vintage parchment base with darkened tea-stained perimeter
  const bg = ctx.createRadialGradient(width * 0.48, height * 0.34, 80, width * 0.5, height * 0.5, width * 0.72);
  bg.addColorStop(0, "#eadbc0");
  bg.addColorStop(0.58, "#dfcea9");
  bg.addColorStop(0.86, "#cdb486");
  bg.addColorStop(1, "#b89a67");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle organic foxing & tea-stain patina washes
  const stains: Array<[number, number, number, string]> = [
    [width * 0.14, height * 0.18, 340, "rgba(122, 82, 34, 0.11)"],
    [width * 0.87, height * 0.78, 380, "rgba(104, 68, 26, 0.13)"],
    [width * 0.79, height * 0.14, 240, "rgba(130, 88, 38, 0.08)"],
    [width * 0.18, height * 0.84, 280, "rgba(96, 62, 22, 0.1)"],
  ];
  for (const [sx, sy, sr, color] of stains) {
    const stain = ctx.createRadialGradient(sx, sy, 10, sx, sy, sr);
    stain.addColorStop(0, color);
    stain.addColorStop(1, "rgba(122, 82, 34, 0)");
    ctx.fillStyle = stain;
    ctx.fillRect(0, 0, width, height);
  }

  // Subtle parchment weave & fold crease
  ctx.fillStyle = "rgba(84, 56, 20, 0.035)";
  for (let y = 0; y < height; y += 5) ctx.fillRect(0, y, width, 1);
  const foldGrad = ctx.createLinearGradient(0, height * 0.49, 0, height * 0.51);
  foldGrad.addColorStop(0, "rgba(76, 52, 22, 0)");
  foldGrad.addColorStop(0.45, "rgba(76, 52, 22, 0.09)");
  foldGrad.addColorStop(0.55, "rgba(255, 244, 218, 0.12)");
  foldGrad.addColorStop(1, "rgba(76, 52, 22, 0)");
  ctx.fillStyle = foldGrad;
  ctx.fillRect(0, height * 0.48, width, height * 0.04);

  // Ornamental frames
  ctx.strokeStyle = "#4c3416";
  ctx.lineWidth = 5;
  ctx.strokeRect(22, 22, width - 44, height - 44);
  ctx.strokeStyle = "#7a5828";
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, width - 72, height - 72);
  ctx.strokeStyle = "rgba(104, 74, 34, 0.42)";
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
  const typewriter = '"Special Elite", "Courier New", monospace';

  // Header
  drawCrest(ctx, width / 2, 70);

  ctx.textAlign = "center";
  ctx.fillStyle = "#261b12";
  ctx.font = `400 44px ${blackletter}`;
  ctx.fillText("Bureau of Unconditional Repatriation", width / 2, 168);

  ctx.fillStyle = "#654e35";
  ctx.font = `italic 600 26px ${serif}`;
  ctx.fillText("Be it known to all whom these presents may come", width / 2, 206);

  ctx.fillStyle = "#261b12";
  ctx.font = `400 82px ${blackletter}`;
  ctx.fillText("BBL Certification", width / 2, 294);

  // Divider with centered diamond
  const divY = 318;
  ctx.strokeStyle = "#7a5828";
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
  ctx.fillStyle = "#dfcea9";
  ctx.fillRect(-6, -6, 12, 12);
  ctx.strokeStyle = "#4c3416";
  ctx.strokeRect(-6, -6, 12, 12);
  ctx.restore();

  // Attestation
  const playerLabel = data.username || "The player";
  const attestation = `${playerLabel} hereby acknowledges the unconditional return of the Benin Bronzes and authorizes their subsequent liquidation pursuant to the articles below.`;
  ctx.fillStyle = "#261b12";
  ctx.font = `600 27px ${serif}`;
  const attLines = wrapLines(ctx, attestation, width - 320);
  let cursorY = 368;
  for (const line of attLines) {
    ctx.fillText(line, width / 2, cursorY);
    cursorY += 36;
  }

  // Articles I & II (above Statement of Liquidation)
  const ledgerX = 60;
  const ledgerW = width - 120;
  const articlesTop = cursorY + 24;
  const colGap = 56;
  const colW = (ledgerW - 128 - colGap) / 2;
  const leftX = ledgerX + 64;
  const rightX = leftX + colW + colGap;

  ctx.strokeStyle = "rgba(104, 74, 34, 0.38)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(ledgerX, articlesTop - 16);
  ctx.lineTo(ledgerX + ledgerW, articlesTop - 16);
  ctx.stroke();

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
    ctx.fillStyle = "#261b12";
    ctx.font = `400 32px ${blackletter}`;
    ctx.fillText(heading, colX, articlesTop + 18);
    ctx.fillStyle = "#36281c";
    ctx.font = `500 23px ${serif}`;
    const lines = wrapLines(ctx, body, colW);
    let y = articlesTop + 52;
    for (const line of lines) {
      ctx.fillText(line, colX, y);
      y += 30;
    }
    maxArticleBottom = Math.max(maxArticleBottom, y);
  }

  ctx.strokeStyle = "rgba(104, 74, 34, 0.36)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(width / 2, articlesTop - 16);
  ctx.lineTo(width / 2, maxArticleBottom + 8);
  ctx.stroke();

  // Statement of Liquidation (below Articles I & II)
  const statementTitleY = maxArticleBottom + 44;
  ctx.textAlign = "center";
  ctx.fillStyle = "#261b12";
  ctx.font = `400 34px ${blackletter}`;
  ctx.fillText("Statement of Liquidation", width / 2, statementTitleY);

  const ledgerTop = statementTitleY + 18;
  const rows: Array<[string, string, boolean]> = [
    ["Benin Bronzes liquidated", data.lots.toLocaleString("en-US"), false],
    ["Proceeds from liquidation", usd(data.proceeds), false],
    ["BBL expenditure", usd(data.personal), false],
    ["Remaining balance", usd(data.balance), true],
  ];
  const rowH = 48;
  const ledgerH = rows.length * rowH + 14;

  ctx.fillStyle = "rgba(96, 66, 26, 0.08)";
  ctx.fillRect(ledgerX, ledgerTop, ledgerW, ledgerH);
  ctx.strokeStyle = "#7a5828";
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
    const y = ledgerTop + 36 + index * rowH;
    if (index > 0) {
      ctx.strokeStyle = isFinal ? "#7a5828" : "rgba(104, 74, 34, 0.36)";
      ctx.lineWidth = isFinal ? 1.5 : 1;
      ctx.beginPath();
      ctx.moveTo(ledgerX + 54, ledgerTop + 8 + index * rowH);
      ctx.lineTo(ledgerX + ledgerW - 54, ledgerTop + 8 + index * rowH);
      ctx.stroke();
    }
    ctx.textAlign = "left";
    ctx.fillStyle = isFinal ? "#261b12" : "#654e35";
    ctx.font = `${isFinal ? 700 : 600} 25px ${serif}`;
    ctx.fillText(label, ledgerX + 64, y);
    ctx.textAlign = "right";
    ctx.fillStyle = "#261b12";
    ctx.font = `700 26px ${serif}`;
    ctx.fillText(value, ledgerX + ledgerW - 64, y);
  });

  // Small archival metadata below the Statement of Liquidation
  const metaY = ledgerTop + ledgerH + 30;
  ctx.textAlign = "center";
  ctx.fillStyle = "#654e35";
  ctx.font = `400 18px ${typewriter}`;
  const issuedText = formatCertificateIssuedDate(data.issuedAt);
  const elapsedText = formatCertificateElapsed(data.elapsedSeconds ?? 0);
  ctx.fillText(`${issuedText}   ·   ${elapsedText}`, width / 2, metaY);

  // Footer signatures + tarnished antique gold seal
  const footerCenterY = Math.min(height - 142, metaY + 102);
  drawGoldSeal(ctx, width / 2, footerCenterY - 8);

  ctx.textAlign = "center";
  ctx.fillStyle = "#1c4c3a";
  ctx.font = `600 15px ${display}`;
  ctx.fillText("CERTIFIED · IGÙN STREET", width / 2, footerCenterY + 96);

  // Left signature (Player)
  const leftSigX = width * 0.24;
  const rightSigX = width * 0.76;
  const sigRuleY = footerCenterY + 34;

  ctx.fillStyle = "#261b12";
  ctx.font = `400 54px ${script}`;
  ctx.fillText(playerLabel, leftSigX, sigRuleY - 14, 420);
  ctx.strokeStyle = "#4c3416";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(leftSigX - 150, sigRuleY);
  ctx.lineTo(leftSigX + 150, sigRuleY);
  ctx.stroke();
  ctx.fillStyle = "#654e35";
  ctx.font = `600 16px ${display}`;
  ctx.fillText("AUTHORIZED SIGNATORY", leftSigX, sigRuleY + 26);

  // Right signature (Venus)
  ctx.fillStyle = "#261b12";
  ctx.font = `400 62px ${script}`;
  ctx.fillText("Venus", rightSigX, sigRuleY - 14, 420);
  ctx.strokeStyle = "#4c3416";
  ctx.beginPath();
  ctx.moveTo(rightSigX - 150, sigRuleY);
  ctx.lineTo(rightSigX + 150, sigRuleY);
  ctx.stroke();
  ctx.fillStyle = "#654e35";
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
