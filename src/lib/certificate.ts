import { jsPDF } from "jspdf";
import type { ExamResult } from "@/types/exam";

export interface CertificateInput {
  studentName: string;
  studentId: string;
  courseName: string;
  gradeLabel: string;
  submittedAt?: string | null;
}

const SCRIPT_FONT =
  '"Brush Script MT", "Segoe Script", "Lucida Handwriting", "Apple Chancery", cursive';

function drawGoldRibbonBanner(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  w: number,
  h: number,
  text: string
) {
  const half = w / 2;
  const notch = 16;
  const grad = ctx.createLinearGradient(cx - half, y, cx + half, y);
  grad.addColorStop(0, "#d4932a");
  grad.addColorStop(0.5, "#f3ba4c");
  grad.addColorStop(1, "#d4932a");

  ctx.save();
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx - half, y);
  ctx.lineTo(cx + half, y);
  ctx.lineTo(cx + half - notch, y + h / 2);
  ctx.lineTo(cx + half, y + h);
  ctx.lineTo(cx - half, y + h);
  ctx.lineTo(cx - half + notch, y + h / 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = 'bold 21px "Inter", "Segoe UI", Arial, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, cx, y + h / 2 + 1);
  ctx.restore();
}

function drawAwardSeal(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.save();

  // Hanging ribbons
  const drawRibbon = (angle: number) => {
    ctx.save();
    ctx.translate(cx, cy + 36);
    ctx.rotate(angle);
    ctx.fillStyle = "#08286b";
    ctx.strokeStyle = "#eab308";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-24, 0);
    ctx.lineTo(24, 0);
    ctx.lineTo(24, 128);
    ctx.lineTo(0, 102);
    ctx.lineTo(-24, 128);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };
  drawRibbon(0.32);
  drawRibbon(-0.32);

  // Scalloped gold medal
  const teeth = 18;
  const outerR = 76;
  const innerR = 66;
  const goldGrad = ctx.createLinearGradient(cx - outerR, cy - outerR, cx + outerR, cy + outerR);
  goldGrad.addColorStop(0, "#facc15");
  goldGrad.addColorStop(0.45, "#fef08a");
  goldGrad.addColorStop(0.75, "#d97706");
  goldGrad.addColorStop(1, "#b45309");

  ctx.fillStyle = goldGrad;
  ctx.shadowColor = "rgba(0,0,0,0.22)";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 6;
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / teeth;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.shadowColor = "transparent";

  // Inner navy disc + gold ring
  ctx.fillStyle = "#072156";
  ctx.beginPath();
  ctx.arc(cx, cy, 50, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#fde047";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = "#fef08a";
  ctx.font = 'bold 20px "Inter", Arial, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("BEST", cx, cy - 13);
  ctx.fillText("AWARD", cx, cy + 9);

  ctx.font = '12px Arial, sans-serif';
  ctx.fillText("★ ★ ★ ★ ★", cx, cy + 28);

  ctx.restore();
}

function wrapCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  startY: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = text.split(" ");
  let line = "";
  let y = startY;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, cx, y);
      line = word;
      y += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, cx, y);
}

function renderCertificateCanvas(input: CertificateInput): string | null {
  if (typeof document === "undefined") return null;

  const W = 1984;
  const H = 1403;
  const cx = W / 2;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // 1. Soft pearl-white background + subtle diagonal lines
  ctx.fillStyle = "#f4f5f7";
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.strokeStyle = "rgba(15, 23, 42, 0.045)";
  ctx.lineWidth = 2;
  for (let i = -H; i < W + H; i += 68) {
    ctx.beginPath();
    ctx.moveTo(i, H);
    ctx.lineTo(i + H * 0.72, 0);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Gold gradient rectangular frame
  const fx = 128;
  const fy = 126;
  const fw = W - fx * 2;
  const fh = H - fy * 2;
  const frameGrad = ctx.createLinearGradient(fx, fy, fx + fw, fy + fh);
  frameGrad.addColorStop(0, "#ca8a04");
  frameGrad.addColorStop(0.25, "#fde047");
  frameGrad.addColorStop(0.5, "#d97706");
  frameGrad.addColorStop(0.75, "#fef08a");
  frameGrad.addColorStop(1, "#b45309");

  ctx.save();
  ctx.shadowColor = "rgba(15, 23, 42, 0.14)";
  ctx.shadowBlur = 24;
  ctx.strokeStyle = frameGrad;
  ctx.lineWidth = 24;
  ctx.strokeRect(fx, fy, fw, fh);
  ctx.restore();

  // 3. Top-left sweeping royal blue & gold waves
  ctx.save();
  const blueTop = ctx.createLinearGradient(0, 0, 760, 760);
  blueTop.addColorStop(0, "#021849");
  blueTop.addColorStop(0.6, "#062f7a");
  blueTop.addColorStop(1, "#0b46a8");

  ctx.fillStyle = blueTop;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(860, 0);
  ctx.bezierCurveTo(500, 120, 180, 420, 0, 860);
  ctx.closePath();
  ctx.fill();

  // Gold ribbon wave (top-left)
  const goldRibbon1 = ctx.createLinearGradient(0, 620, 620, 0);
  goldRibbon1.addColorStop(0, "#b45309");
  goldRibbon1.addColorStop(0.5, "#fde047");
  goldRibbon1.addColorStop(1, "#ca8a04");

  ctx.fillStyle = goldRibbon1;
  ctx.beginPath();
  ctx.moveTo(0, 740);
  ctx.bezierCurveTo(140, 390, 390, 140, 700, 0);
  ctx.lineTo(645, 0);
  ctx.bezierCurveTo(350, 140, 120, 370, 0, 685);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#041f5e";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(540, 0);
  ctx.bezierCurveTo(310, 125, 130, 305, 0, 560);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 4. Bottom-right sweeping royal blue & gold waves
  ctx.save();
  const blueBot = ctx.createLinearGradient(W - 760, H - 760, W, H);
  blueBot.addColorStop(0, "#0b46a8");
  blueBot.addColorStop(0.5, "#062f7a");
  blueBot.addColorStop(1, "#021849");

  ctx.fillStyle = blueBot;
  ctx.beginPath();
  ctx.moveTo(W, H);
  ctx.lineTo(W - 860, H);
  ctx.bezierCurveTo(W - 500, H - 120, W - 180, H - 420, W, H - 860);
  ctx.closePath();
  ctx.fill();

  const goldRibbon2 = ctx.createLinearGradient(W - 620, H, W, H - 620);
  goldRibbon2.addColorStop(0, "#b45309");
  goldRibbon2.addColorStop(0.5, "#fde047");
  goldRibbon2.addColorStop(1, "#ca8a04");

  ctx.fillStyle = goldRibbon2;
  ctx.beginPath();
  ctx.moveTo(W, H - 740);
  ctx.bezierCurveTo(W - 140, H - 390, W - 390, H - 140, W - 700, H);
  ctx.lineTo(W - 645, H);
  ctx.bezierCurveTo(W - 350, H - 140, W - 120, H - 370, W, H - 685);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#041f5e";
  ctx.beginPath();
  ctx.moveTo(W, H);
  ctx.lineTo(W - 540, H);
  ctx.bezierCurveTo(W - 310, H - 125, W - 130, H - 305, W, H - 560);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 5. Top-right Gold Award Seal
  drawAwardSeal(ctx, W - 340, 325);

  // 6. Top Organization Header: NIIT FOUNDATION
  ctx.fillStyle = "#0b2256";
  ctx.font = 'bold 28px "Inter", "Segoe UI", Arial, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("NIIT FOUNDATION", cx, 240);

  ctx.strokeStyle = "#d97706";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - 260, 231);
  ctx.lineTo(cx - 155, 231);
  ctx.moveTo(cx + 155, 231);
  ctx.lineTo(cx + 260, 231);
  ctx.stroke();

  // 7. Header: CERTIFICATE OF ACHIEVEMENT
  ctx.fillStyle = "#0b2256";
  ctx.font = 'bold 90px "Georgia", "Times New Roman", serif';
  ctx.fillText("CERTIFICATE", cx, 326);

  ctx.font = '600 34px "Georgia", "Times New Roman", serif';
  ctx.fillText("O F   A C H I E V E M E N T", cx, 378);

  // 8. Gold ribbon banner
  drawGoldRibbonBanner(
    ctx,
    cx,
    420,
    780,
    46,
    "THIS CERTIFICATE IS PROUDLY PRESENTED TO"
  );

  // 9. Student Name in script font
  const name = input.studentName || "Student";
  const nameSize = name.length > 26 ? 76 : name.length > 18 ? 92 : 108;
  ctx.fillStyle = "#0b3b8c";
  ctx.font = `italic ${nameSize}px ${SCRIPT_FONT}`;
  ctx.textAlign = "center";
  ctx.fillText(name, cx, 580);

  // Underline below name
  ctx.strokeStyle = "#1e3a8a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 460, 612);
  ctx.lineTo(cx + 460, 612);
  ctx.stroke();

  // 10. Details & focused Grade badge (no percentage)
  ctx.fillStyle = "#1e3a8a";
  ctx.font = '600 27px "Inter", "Segoe UI", Arial, sans-serif';
  ctx.fillText(
    `Student ID: ${input.studentId}   •   ${input.courseName}`,
    cx,
    670
  );

  ctx.fillStyle = "#334155";
  ctx.font = '400 26px "Inter", "Segoe UI", Arial, sans-serif';
  wrapCenteredText(
    ctx,
    "has successfully appeared for and completed the official examination conducted by NIIT Foundation, with overall performance rated as",
    cx,
    724,
    1140,
    40
  );

  // Focused Grade Pill
  const gradeText = input.gradeLabel.toUpperCase();
  ctx.font = 'bold 42px "Georgia", "Times New Roman", serif';
  const badgeW = Math.max(380, ctx.measureText(gradeText).width + 120);
  const badgeH = 82;
  const badgeX = cx - badgeW / 2;
  const badgeY = 810;

  ctx.save();
  ctx.fillStyle = "#072156";
  ctx.strokeStyle = "#d97706";
  ctx.lineWidth = 5;
  ctx.shadowColor = "rgba(7, 33, 86, 0.22)";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 5;
  ctx.beginPath();
  ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 16);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.stroke();

  ctx.fillStyle = "#fef08a";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(gradeText, cx, badgeY + badgeH / 2 + 2);
  ctx.restore();

  // 10. Footer Signature Lines (Left: Date, Right: Tarun Sharma script signature)
  const dateText = new Date(input.submittedAt || Date.now()).toLocaleDateString(
    "en-IN",
    { day: "2-digit", month: "short", year: "numeric" }
  );

  const leftSigX = cx - 320;
  const rightSigX = cx + 320;
  const lineY = 1095;

  // Date value above left line
  ctx.fillStyle = "#0f172a";
  ctx.font = '600 28px "Inter", Arial, sans-serif';
  ctx.fillText(dateText, leftSigX, lineY - 22);

  // Tarun Sharma script signature above right line
  ctx.save();
  ctx.translate(rightSigX, lineY - 36);
  ctx.rotate(-0.04);
  ctx.fillStyle = "#0b3b8c";
  ctx.font = `italic 64px ${SCRIPT_FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("Tarun Sharma", 0, 0);
  ctx.restore();

  // Signature lines
  ctx.strokeStyle = "#1e3a8a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(leftSigX - 130, lineY);
  ctx.lineTo(leftSigX + 130, lineY);
  ctx.moveTo(rightSigX - 150, lineY);
  ctx.lineTo(rightSigX + 150, lineY);
  ctx.stroke();

  ctx.fillStyle = "#1e293b";
  ctx.font = '600 22px "Inter", Arial, sans-serif';
  ctx.fillText("DATE", leftSigX, lineY + 38);
  ctx.fillText("TARUN SHARMA · SIGNATURE", rightSigX, lineY + 38);

  return canvas.toDataURL("image/png");
}

/**
 * Generates and downloads a formal royal-blue & gold landscape A4 PDF certificate
 * (qualitative grade only, no percentage).
 */
export function downloadCertificatePdf(result: ExamResult): void {
  downloadStudentCertificate({
    studentName: result.student.name,
    studentId: result.student.studentId,
    courseName: result.student.courseName,
    gradeLabel: result.gradeLabel,
    submittedAt: result.submittedAt,
  });
}

export function downloadStudentCertificate(input: CertificateInput): void {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const img = renderCertificateCanvas(input);

  if (img) {
    doc.addImage(img, "PNG", 0, 0, W, H);
  } else {
    doc.setFont("times", "bold");
    doc.setFontSize(26);
    doc.text("CERTIFICATE OF ACHIEVEMENT", W / 2, 50, { align: "center" });
    doc.text(input.studentName, W / 2, 85, { align: "center" });
    doc.setFontSize(16);
    doc.text(`${input.courseName} — ${input.gradeLabel.toUpperCase()}`, W / 2, 110, {
      align: "center",
    });
  }

  const safeId = input.studentId.replace(/[^a-zA-Z0-9_-]/g, "_");
  doc.save(`Certificate_${safeId}.pdf`);
}
