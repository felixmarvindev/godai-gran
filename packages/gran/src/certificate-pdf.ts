import QRCode from "qrcode";

/** KDPA / GA-051 — must appear on PDF and USSD My Certificates. */
export const CERTIFICATE_DISCLAIMER =
  "GRAN platform-issued training completion — not a government or HCDA regulatory license." as const;

export type CertificatePdfInput = {
  fullName: string;
  courseTitle: string;
  certificateCode: string;
  issuedAt: Date;
  /** When set, embeds a QR pointing at the signed public verifier URL (S9-07). */
  verifyUrl?: string;
};

/**
 * Build a minimal PDF 1.4 certificate (no external PDF deps).
 * Content: title, name, course, date, code, disclaimer, optional QR.
 */
export function generateCertificatePdf(input: CertificatePdfInput): Buffer {
  const issued = input.issuedAt.toISOString().slice(0, 10);
  const lines = [
    "GRAN Certified Avocado Farmer",
    "",
    `Name: ${sanitizePdfText(input.fullName)}`,
    `Course: ${sanitizePdfText(input.courseTitle)}`,
    `Issued: ${issued}`,
    `Code: ${sanitizePdfText(input.certificateCode)}`,
    "",
    sanitizePdfText(CERTIFICATE_DISCLAIMER),
  ];

  const contentLines: string[] = ["BT", "/F1 14 Tf", "50 750 Td", "16 TL"];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? "";
    if (i === 0) {
      contentLines.push("/F1 18 Tf", `(${escapePdfString(line)}) Tj`, "T*", "/F1 12 Tf");
    } else {
      contentLines.push(`(${escapePdfString(line)}) Tj`, "T*");
    }
  }
  contentLines.push("ET");

  if (input.verifyUrl) {
    contentLines.push(...buildQrDrawingOps(input.verifyUrl, 400, 520, 140));
    contentLines.push(
      "BT",
      "/F1 8 Tf",
      "400 500 Td",
      `(${escapePdfString("Scan to verify")}) Tj`,
      "ET"
    );
  }

  const stream = contentLines.join("\n");
  const streamBytes = Buffer.from(stream, "utf8");

  const objects: string[] = [];
  objects.push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
  objects.push("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");
  objects.push(
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n"
  );
  objects.push(
    `4 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n${stream}\nendstream\nendobj\n`
  );
  objects.push("5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n");

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }
  const xrefStart = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n`;
  pdf += `startxref\n${xrefStart}\n%%EOF\n`;

  return Buffer.from(pdf, "utf8");
}

/** Draw QR modules as filled rectangles (no image XObject). */
export function buildQrDrawingOps(
  text: string,
  originX: number,
  originY: number,
  sizePts: number
): string[] {
  const qr = QRCode.create(text, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const module = sizePts / n;
  const ops: string[] = ["q", "0 0 0 rg"];
  for (let row = 0; row < n; row += 1) {
    for (let col = 0; col < n; col += 1) {
      if (!qr.modules.get(row, col)) continue;
      const x = originX + col * module;
      const y = originY - (row + 1) * module;
      ops.push(`${x.toFixed(2)} ${y.toFixed(2)} ${module.toFixed(2)} ${module.toFixed(2)} re f`);
    }
  }
  ops.push("Q");
  return ops;
}

function sanitizePdfText(value: string): string {
  return value
    .replace(/[\r\n]+/g, " ")
    .trim()
    .slice(0, 200);
}

function escapePdfString(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}
