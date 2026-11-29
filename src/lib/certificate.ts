import { jsPDF } from "jspdf";
import type { ExamResult } from "@/types/exam";

/**
 * Generates and downloads a formal landscape PDF certificate without printing the percentage.
 */
export function downloadCertificatePdf(result: ExamResult): void {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const centerX = pageWidth / 2;

  // Background tint
  doc.setFillColor(248, 250, 252);
  doc.rect(0, 0, pageWidth, pageHeight, "F");

  // Outer & inner decorative borders
  doc.setDrawColor(30, 58, 138);
  doc.setLineWidth(1.6);
  doc.rect(10, 10, pageWidth - 20, pageHeight - 20);

  doc.setDrawColor(59, 130, 246);
  doc.setLineWidth(0.5);
  doc.rect(14, 14, pageWidth - 28, pageHeight - 28);

  // Header badge
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(37, 99, 235);
  doc.text("NIIT EXAMINATION & ASSESSMENT CENTER", centerX, 34, {
    align: "center",
  });

  // Main Title
  doc.setFont("times", "bold");
  doc.setFontSize(32);
  doc.setTextColor(15, 23, 42);
  doc.text("CERTIFICATE OF ACHIEVEMENT", centerX, 54, { align: "center" });

  doc.setDrawColor(59, 130, 246);
  doc.setLineWidth(0.8);
  doc.line(centerX - 55, 60, centerX + 55, 60);

  // Body text
  doc.setFont("helvetica", "normal");
  doc.setFontSize(13);
  doc.setTextColor(71, 85, 105);
  doc.text("This is to certify that", centerX, 76, { align: "center" });

  // Student Name
  doc.setFont("times", "bold");
  doc.setFontSize(28);
  doc.setTextColor(15, 23, 42);
  doc.text(result.student.name, centerX, 92, { align: "center" });

  // Student ID
  doc.setFont("courier", "bold");
  doc.setFontSize(11);
  doc.setTextColor(59, 130, 246);
  doc.text(`Student ID: ${result.student.studentId}`, centerX, 102, {
    align: "center",
  });

  // Course & Assessment description
  doc.setFont("helvetica", "normal");
  doc.setFontSize(13);
  doc.setTextColor(71, 85, 105);
  doc.text(
    "has successfully appeared for and completed the official examination for",
    centerX,
    116,
    { align: "center" }
  );

  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.setTextColor(30, 58, 138);
  doc.text(result.student.courseName, centerX, 128, { align: "center" });

  // Qualitative Performance Remark (no percentage printed)
  doc.setFont("helvetica", "normal");
  doc.setFontSize(12);
  doc.setTextColor(71, 85, 105);
  doc.text("with overall performance rated as", centerX, 142, {
    align: "center",
  });

  doc.setFillColor(224, 242, 254);
  doc.setDrawColor(59, 130, 246);
  doc.roundedRect(centerX - 38, 147, 76, 14, 3, 3, "FD");

  doc.setFont("times", "bold");
  doc.setFontSize(18);
  doc.setTextColor(30, 58, 138);
  doc.text(result.gradeLabel.toUpperCase(), centerX, 156.5, {
    align: "center",
  });

  // Footer metadata
  const dateText = new Date(result.submittedAt).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(51, 65, 85);

  doc.line(32, 180, 92, 180);
  doc.text(`Date: ${dateText}`, 62, 187, { align: "center" });

  doc.line(pageWidth - 92, 180, pageWidth - 32, 180);
  doc.text("Authorized Signatory", pageWidth - 62, 187, { align: "center" });

  const safeId = result.student.studentId.replace(/[^a-zA-Z0-9_-]/g, "_");
  doc.save(`Certificate_${safeId}.pdf`);
}

