import { jsPDF } from "jspdf";
import type { ExamResult } from "@/types/exam";

function renderScriptSignature(text: string): string | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = 140;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2 + 6);
  ctx.rotate(-0.045);
  ctx.font =
    'italic 66px "Brush Script MT", "Segoe Script", "Lucida Handwriting", "Apple Chancery", cursive';
  ctx.fillStyle = "#e2e8f0";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 0, 0);
  ctx.restore();
  return canvas.toDataURL("image/png");
}

export interface CertificateInput {
  studentName: string;
  studentId: string;
  courseName: string;
  gradeLabel: string;
  submittedAt?: string | null;
}

/**
 * Generates and downloads a dark glassmorphic landscape A4 PDF certificate
 * matching the Exam Portal design (qualitative grade only, no percentage).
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

  const W = doc.internal.pageSize.getWidth(); // 297mm
  const H = doc.internal.pageSize.getHeight(); // 210mm
  const cx = W / 2;

  // 1. Deep dark canvas background
  doc.setFillColor(10, 12, 18);
  doc.rect(0, 0, W, H, "F");

  // 2. Subtle dot-matrix background grid
  doc.setFillColor(28, 34, 48);
  for (let x = 14; x <= W - 14; x += 8) {
    for (let y = 14; y <= H - 14; y += 8) {
      doc.circle(x, y, 0.38, "F");
    }
  }

  // 3. Outer card border & subtle inner frame
  doc.setDrawColor(45, 62, 95);
  doc.setLineWidth(0.7);
  doc.roundedRect(8, 8, W - 16, H - 16, 6, 6, "S");

  doc.setDrawColor(30, 58, 138);
  doc.setLineWidth(0.35);
  doc.roundedRect(11.5, 11.5, W - 23, H - 23, 4.5, 4.5, "S");

  // 4. Top header: geometric blue mark + divider + center title
  const headerY = 25;
  const markX = cx - 64;
  // Geometric 3-square brand mark
  doc.setFillColor(59, 130, 246);
  doc.roundedRect(markX, headerY - 5.5, 4.5, 4.5, 0.8, 0.8, "F");
  doc.setFillColor(37, 99, 235);
  doc.roundedRect(markX + 5.5, headerY - 5.5, 4.5, 4.5, 0.8, 0.8, "F");
  doc.setFillColor(29, 78, 216);
  doc.roundedRect(markX, headerY, 4.5, 4.5, 0.8, 0.8, "F");
  doc.setFillColor(96, 165, 250);
  doc.roundedRect(markX + 5.5, headerY, 4.5, 4.5, 0.8, 0.8, "F");

  // Vertical divider
  doc.setDrawColor(71, 85, 105);
  doc.setLineWidth(0.4);
  doc.line(markX + 14.5, headerY - 6, markX + 14.5, headerY + 5);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  doc.setTextColor(241, 245, 249);
  doc.text("NIIT EXAMINATION & ASSESSMENT CENTER", markX + 19, headerY + 1);

  // 5. Blue banner pill: CERTIFICATE OF ACHIEVEMENT
  const bannerW = 196;
  const bannerH = 15;
  doc.setFillColor(20, 82, 232);
  doc.roundedRect(cx - bannerW / 2, 39, bannerW, bannerH, 3.5, 3.5, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(19.5);
  doc.setTextColor(255, 255, 255);
  doc.text("CERTIFICATE OF ACHIEVEMENT", cx, 49, { align: "center" });

  // 6. "This is to certify that"
  doc.setFont("helvetica", "normal");
  doc.setFontSize(12);
  doc.setTextColor(186, 198, 216);
  doc.text("This is to certify that", cx, 67, { align: "center" });

  // 7. Student Name (auto-fit font size for long names)
  const studentName = input.studentName || "Student";
  const nameFontSize =
    studentName.length > 26 ? 21 : studentName.length > 20 ? 24 : 28;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(nameFontSize);
  doc.setTextColor(255, 255, 255);
  doc.text(studentName, cx, 81, { align: "center" });

  // 8. Student ID pill
  const idText = `Student ID: ${input.studentId}`;
  doc.setFont("courier", "bold");
  doc.setFontSize(10.5);
  const idPillW = Math.max(54, doc.getTextWidth(idText) + 14);
  doc.setFillColor(17, 24, 39);
  doc.setDrawColor(59, 130, 246);
  doc.setLineWidth(0.45);
  doc.roundedRect(cx - idPillW / 2, 87, idPillW, 8.5, 4.25, 4.25, "FD");
  doc.setTextColor(226, 232, 240);
  doc.text(idText, cx, 92.6, { align: "center" });

  // 9. Completion line
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11.5);
  doc.setTextColor(186, 198, 216);
  doc.text(
    "has successfully appeared for and completed the official examination for",
    cx,
    108,
    { align: "center" }
  );

  // 10. Course pill
  const courseText = input.courseName;
  const courseFontSize = courseText.length > 44 ? 13 : 15;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(courseFontSize);
  const coursePillW = Math.min(W - 44, Math.max(150, doc.getTextWidth(courseText) + 26));
  doc.setFillColor(13, 18, 30);
  doc.setDrawColor(37, 99, 235);
  doc.setLineWidth(0.55);
  doc.roundedRect(cx - coursePillW / 2, 114, coursePillW, 13.5, 4, 4, "FD");
  doc.setTextColor(248, 250, 252);
  doc.text(courseText, cx, 122.7, { align: "center" });

  // 11. Performance rating line + grade pill (no percentage)
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11.5);
  doc.setTextColor(186, 198, 216);
  doc.text("with overall performance rated as", cx, 139, { align: "center" });

  const gradeText = input.gradeLabel.toUpperCase();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  const gradePillW = Math.max(58, doc.getTextWidth(gradeText) + 24);
  doc.setFillColor(15, 23, 42);
  doc.setDrawColor(59, 130, 246);
  doc.setLineWidth(0.6);
  doc.roundedRect(cx - gradePillW / 2, 144.5, gradePillW, 13, 3.5, 3.5, "FD");
  doc.setTextColor(255, 255, 255);
  doc.text(gradeText, cx, 153, { align: "center" });

  // 12. Footer metadata
  const dateText = new Date(input.submittedAt || Date.now()).toLocaleDateString(
    "en-IN",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }
  );

  const sigPng = renderScriptSignature("Tarun Sharma");
  if (sigPng) {
    doc.addImage(sigPng, "PNG", W - 78, 162, 50, 14.5);
  } else {
    doc.setFont("times", "bolditalic");
    doc.setFontSize(15);
    doc.setTextColor(226, 232, 240);
    doc.text("Tarun Sharma", W - 53, 174, { align: "center" });
  }

  doc.setDrawColor(51, 65, 85);
  doc.setLineWidth(0.4);
  doc.line(24, 178, 82, 178);
  doc.line(W - 82, 178, W - 24, 178);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(226, 232, 240);
  doc.text(`Date: ${dateText}`, 53, 185, { align: "center" });
  doc.text("Authorized Signatory", W - 53, 185, { align: "center" });

  doc.setFont("courier", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text("VERIFIED DIGITAL CERTIFICATE · NIIT EXAM PORTAL", cx, 185, {
    align: "center",
  });

  const safeId = input.studentId.replace(/[^a-zA-Z0-9_-]/g, "_");
  doc.save(`Certificate_${safeId}.pdf`);
}
