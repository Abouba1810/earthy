"use client";

import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import type { Certificate } from "@/types";
import { levelFor } from "@/lib/permissions/roles";

type Snapshot = {
  display_name?: string;
  username?: string;
  missions?: { quest_title: string; organization_name: string; validated_at: string; points: number }[];
  skills?: string[];
  organization_name?: string | null;
  quest_title?: string | null;
  issuer?: string;
  note?: string;
};

type Rgb = [number, number, number];

// Earthy palette (see tailwind.config.ts and globals.css).
const INK: Rgb = [27, 42, 74];
const SOFT: Rgb = [51, 65, 95];
const MUTED: Rgb = [91, 107, 133];
const BG: Rgb = [234, 244, 255];
const GRID: Rgb = [211, 227, 247];
const FRAME_SHADOW: Rgb = [197, 220, 243];
const CREAM: Rgb = [255, 233, 184];
const BANNER: Rgb = [255, 246, 224];
const MINT_BOX: Rgb = [232, 248, 236];
const MINT_HEAD: Rgb = [159, 221, 174];
const PEACH_BOX: Rgb = [255, 243, 223];
const PEACH_HEAD: Rgb = [255, 176, 160];
const PILL_YELLOW: Rgb = [255, 216, 107];
const LEAF: Rgb = [126, 208, 137];

const LEVEL_LABEL: Record<string, string> = {
  explorer: "Explorer",
  contributor: "Contributor",
  changemaker: "Changemaker",
  impact_leader: "Impact Leader",
};

type Line = { text: string; bold?: boolean };

type Content = {
  pill: string;
  title: string;
  subtitle: string;
  roleLine: string;
  leftHead: string;
  leftLines: Line[];
  note: string;
};

function buildContent(cert: Certificate, snap: Snapshot): Content {
  const missions = snap.missions ?? [];
  const skills = snap.skills ?? [];
  const totalPoints = missions.reduce((sum, m) => sum + (m.points || 0), 0);
  const levelLabel = LEVEL_LABEL[levelFor(totalPoints).level] ?? "Explorer";
  const orgNames = Array.from(new Set(missions.map((m) => m.organization_name).filter(Boolean)));

  if (cert.certificate_type === "mission_certificate") {
    const m = missions[0];
    const lines: Line[] = [
      { text: `QUÊTE : ${(snap.quest_title || m?.quest_title || "").toUpperCase()}`, bold: true },
    ];
    const org = snap.organization_name || m?.organization_name;
    if (org) lines.push({ text: `Organisation : ${org}` });
    if (skills.length) lines.push({ text: `Compétences : ${skills.slice(0, 3).join(" · ")}` });
    lines.push({ text: `MISSION VALIDÉE • +${m?.points ?? totalPoints} POINTS`, bold: true });
    return {
      pill: "EARTHY MISSION RECORD",
      title: "CERTIFICAT DE MISSION",
      subtitle: "Ce certificat atteste de la réalisation d'une mission validée sur Earthy.",
      roleLine: "Bénéficiaire officiel des missions Earthy",
      leftHead: "IMPACT & RÉALISATIONS / IMPACT RECORD",
      leftLines: lines,
      note: "Certificate issued for a validated mission. Not an official academic diploma.",
    };
  }

  if (cert.certificate_type === "skills_record") {
    const lines: Line[] = [
      { text: `COMPÉTENCES : ${(skills.slice(0, 4).join(", ") || "Engagement citoyen").toUpperCase()}`, bold: true },
      { text: `${missions.length} mission${missions.length > 1 ? "s" : ""} validée${missions.length > 1 ? "s" : ""}` },
      { text: `NIVEAU : ${levelLabel.toUpperCase()} • STATUT : Acteur de l'impact`, bold: true },
    ];
    return {
      pill: "EARTHY SKILLS RECORD",
      title: "RELEVÉ DE COMPÉTENCES",
      subtitle: "Ce relevé présente les compétences validées lors des missions Earthy.",
      roleLine: "Bénéficiaire officiel des missions Earthy",
      leftHead: "COMPÉTENCES & RÉALISATIONS / SKILLS RECORD",
      leftLines: lines,
      note: "Summary of skills linked to validated missions. Not a professional certification.",
    };
  }

  const lines: Line[] = [
    {
      text: `PARCOURS : ${missions.length} MISSION${missions.length > 1 ? "S" : ""} VALIDÉE${missions.length > 1 ? "S" : ""}${orgNames.length ? ` • ${orgNames.length} ORGANISATION${orgNames.length > 1 ? "S" : ""}` : ""}`,
      bold: true,
    },
  ];
  if (skills.length) {
    lines.push({ text: `Compétences : ${skills.slice(0, 3).join(" · ")}` });
  } else {
    lines.push({ text: "Contribution à la biodiversité locale • Exploration & observation de la nature" });
  }
  lines.push({ text: `NIVEAU : ${levelLabel.toUpperCase()} • STATUT : Acteur de l'impact`, bold: true });
  return {
    pill: "EARTHY IMPACT RECORD",
    title: "CERTIFICAT D'ENGAGEMENT ÉCOLOGIQUE",
    subtitle: "Ce certificat atteste de l'engagement et des actions concrètes en faveur de l'environnement.",
    roleLine: "Bénéficiaire officiel de la quête d'impact Earthy",
    leftHead: "IMPACT & RÉALISATIONS / IMPACT RECORD",
    leftLines: lines,
    note: "Personal record of contributions. Issued by Earthy. Not an official diploma.",
  };
}

/** Crop the mascot (character only, without the baked-in wordmark) into a round sticker. */
async function mascotSticker(): Promise<string | null> {
  try {
    const res = await fetch("/mascot.jpg");
    if (!res.ok) return null;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    URL.revokeObjectURL(url);
    const size = 256;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFDF2";
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2);
    ctx.clip();
    // Character area of public/mascot.jpg (1024x1024). The wordmark sits at the bottom.
    const sx = 260, sy = 70, sw = 580, sh = 660;
    const scale = Math.max(size / sw, size / sh);
    const dw = sw * scale, dh = sh * scale;
    ctx.drawImage(img, sx, sy, sw, sh, (size - dw) / 2, (size - dh) / 2 + 4, dw, dh);
    ctx.restore();
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

function fitFontSize(doc: jsPDF, text: string, maxWidth: number, start: number, min: number, style = "bold"): number {
  let size = start;
  doc.setFont("helvetica", style);
  while (size > min) {
    doc.setFontSize(size);
    if (doc.getTextWidth(text) <= maxWidth) break;
    size -= 1;
  }
  return size;
}

export async function buildCertificatePdf(cert: Certificate, verifyUrl: string): Promise<jsPDF> {
  const snap = (cert.snapshot ?? {}) as Snapshot;
  const content = buildContent(cert, snap);
  const doc = new jsPDF({ unit: "pt", format: "a4", orientation: "landscape" });
  const W = doc.internal.pageSize.getWidth(); // 842
  const H = doc.internal.pageSize.getHeight(); // 595
  const code = cert.certificate_code;
  const issued = new Date(cert.issued_at).toLocaleDateString("fr-FR");
  // Full name of the person; fall back to the username only if the name is empty.
  const name = snap.display_name?.trim() || snap.username?.trim() || "-";

  // --- Background with a light grid and a double rounded frame (sticker look).
  doc.setFillColor(...BG);
  doc.rect(0, 0, W, H, "F");
  doc.setFillColor(...FRAME_SHADOW);
  doc.roundedRect(15, 16, 822, 575, 18, 18, "F");
  doc.setFillColor(...BG);
  doc.setDrawColor(...INK);
  doc.setLineWidth(1.6);
  doc.roundedRect(10, 10, 822, 575, 18, 18, "FD");
  doc.setDrawColor(...GRID);
  doc.setLineWidth(0.5);
  for (let x = 30; x < 826; x += 21) doc.line(x, 26, x, 568);
  for (let y = 30; y < 572; y += 21) doc.line(26, y, 816, y);
  doc.setDrawColor(...INK);
  doc.setLineWidth(0.7);
  doc.roundedRect(18, 18, 806, 559, 14, 14, "S");

  // --- Header: mascot sticker + wordmark + tagline, centered.
  const sticker = await mascotSticker();
  const logoCx = 342;
  if (sticker) {
    doc.addImage(sticker, "PNG", 308, 28, 64, 64);
    doc.setDrawColor(...INK);
    doc.setLineWidth(2);
    doc.circle(340, 60, 32, "S");
  } else {
    doc.setFillColor(255, 253, 242);
    doc.setDrawColor(...INK);
    doc.setLineWidth(2);
    doc.circle(340, 60, 32, "FD");
  }
  doc.setTextColor(...INK);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(44);
  doc.text("earthy", 380, 70);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...SOFT);
  doc.text("See closer. Act locally. Grow further.", 382, 85);

  // --- Top right: pill badge + identifier.
  doc.setFillColor(...CREAM);
  doc.roundedRect(614, 35, 178, 25, 11, 11, "F");
  doc.setFillColor(...PILL_YELLOW);
  doc.setDrawColor(...INK);
  doc.setLineWidth(1.4);
  doc.roundedRect(610, 30, 178, 25, 11, 11, "FD");
  doc.setFillColor(...LEAF);
  doc.setLineWidth(1.1);
  doc.roundedRect(616, 35, 16, 15, 5, 5, "FD");
  // Small leaf inside the icon.
  doc.setFillColor(...INK);
  doc.ellipse(626, 41, 3, 1.7, "F");
  doc.setDrawColor(...INK);
  doc.setLineWidth(1);
  doc.line(621, 44.5, 628, 39.5);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...INK);
  doc.text(content.pill, 638, 43);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...SOFT);
  doc.text(`Identifier: ${code}`, 790, 70, { align: "right" });

  // --- Main card with hard offset shadow.
  doc.setFillColor(...CREAM);
  doc.roundedRect(52, 116, 750, 404, 18, 18, "F");
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...INK);
  doc.setLineWidth(2.4);
  doc.roundedRect(46, 108, 750, 404, 18, 18, "FD");

  // Title + subtitle.
  const titleSize = fitFontSize(doc, content.title, 690, 25, 16, "bold");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(titleSize);
  doc.setTextColor(...INK);
  doc.text(content.title, 421, 148, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...SOFT);
  doc.text(content.subtitle, 421, 167, { align: "center" });

  // Awarded to label.
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...INK);
  doc.setCharSpace(0.6);
  doc.text("DÉCERNÉ À / AWARDED TO", 421, 191, { align: "center" });
  doc.setCharSpace(0);

  // Name banner: cream ticket with hard shadow.
  doc.setFillColor(...CREAM);
  doc.roundedRect(263, 208, 330, 46, 9, 9, "F");
  doc.setFillColor(...BANNER);
  doc.setDrawColor(...INK);
  doc.setLineWidth(1.7);
  doc.roundedRect(258, 203, 330, 46, 9, 9, "FD");
  const nameSize = fitFontSize(doc, name, 294, 25, 12, "bold");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(nameSize);
  doc.setTextColor(...INK);
  doc.text(name, 423, 232, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...INK);
  doc.text(content.roleLine, 421, 268, { align: "center" });

  // --- Two info boxes with overlapping header pills.
  const boxY = 289;
  const boxH = 122;

  // Left box: impact & achievements.
  const lx = 66;
  const lw = 348;
  doc.setFillColor(...CREAM);
  doc.roundedRect(lx + 3, boxY + 4, lw, boxH, 10, 10, "F");
  doc.setFillColor(...MINT_BOX);
  doc.setDrawColor(...INK);
  doc.setLineWidth(1.6);
  doc.roundedRect(lx, boxY, lw, boxH, 10, 10, "FD");
  doc.setFillColor(...MINT_HEAD);
  doc.setLineWidth(1.4);
  doc.roundedRect(lx + 6, boxY - 10, 224, 21, 7, 7, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...INK);
  doc.text(content.leftHead, lx + 16, boxY + 4);

  let ly = boxY + 26;
  for (const line of content.leftLines) {
    doc.setFont("helvetica", line.bold ? "bold" : "normal");
    doc.setFontSize(8.8);
    doc.setTextColor(...INK);
    const wrapped = doc.splitTextToSize(line.text, lw - 24) as string[];
    for (const w of wrapped.slice(0, 2)) {
      if (ly > boxY + boxH - 10) break;
      doc.text(w, lx + 12, ly);
      ly += 12.5;
    }
    ly += 1.5;
  }

  // Right box: verification data + QR code.
  const rx = 428;
  const rw = 348;
  doc.setFillColor(...CREAM);
  doc.roundedRect(rx + 3, boxY + 4, rw, boxH, 10, 10, "F");
  doc.setFillColor(...PEACH_BOX);
  doc.setDrawColor(...INK);
  doc.setLineWidth(1.6);
  doc.roundedRect(rx, boxY, rw, boxH, 10, 10, "FD");
  doc.setFillColor(...PEACH_HEAD);
  doc.setLineWidth(1.4);
  doc.roundedRect(rx + 6, boxY - 10, 236, 21, 7, 7, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...INK);
  doc.text("DONNÉES DE VÉRIFICATION / VERIFICATION", rx + 16, boxY + 4);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.3);
  let ry = boxY + 28;
  const rightLines: [string, boolean][] = [
    [`Délivré le : ${issued}`, true],
    [`Identifiant unique : ${code}`, true],
    ["Lieu d'action : Impact Local & Communautaire", false],
  ];
  for (const [text, bold] of rightLines) {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setTextColor(...INK);
    doc.text(text, rx + 14, ry);
    ry += 15;
  }

  try {
    const qr = await QRCode.toDataURL(verifyUrl, { margin: 1, width: 220 });
    const qrSize = 64;
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...INK);
    doc.setLineWidth(1.4);
    doc.roundedRect(rx + rw - 82, boxY + 48, qrSize + 8, qrSize + 8, 6, 6, "FD");
    doc.addImage(qr, "PNG", rx + rw - 78, boxY + 52, qrSize, qrSize);
  } catch {
    /* QR stays optional. */
  }

  // --- Signature + stamp (left) and verification URL (right).
  const baseY = 438;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.6);
  doc.setTextColor(...INK);
  doc.text("SIGNATURE DE L'ÉQUIPE EARTHY", 66, baseY);

  doc.setFont("times", "italic");
  doc.setFontSize(17);
  doc.setTextColor(...INK);
  doc.text("L'Équipe Earthy", 68, baseY + 24);
  doc.setDrawColor(...INK);
  doc.setLineWidth(0.9);
  doc.setLineDashPattern([1, 1.8], 0);
  doc.line(68, baseY + 31, 190, baseY + 31);
  doc.setLineDashPattern([], 0);

  // Round stamp.
  const scx = 228;
  const scy = baseY + 18;
  doc.setDrawColor(...INK);
  doc.setLineWidth(1.3);
  doc.circle(scx, scy, 22, "S");
  doc.setLineWidth(0.7);
  doc.circle(scx, scy, 17.5, "S");
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...INK);
  doc.setFontSize(5.4);
  doc.text("CERTIFIÉ", scx, scy - 6.5, { align: "center" });
  doc.setFontSize(7);
  doc.text("EARTHY", scx, scy + 1.5, { align: "center" });
  doc.setFontSize(4.4);
  doc.text("IMPACT RECORD", scx, scy + 8.5, { align: "center" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...INK);
  doc.text("VÉRIFIER CE DOCUMENT", 776, baseY, { align: "right" });
  const urlSize = fitFontSize(doc, verifyUrl, 230, 8.5, 5.5, "normal");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(urlSize);
  doc.setTextColor(...SOFT);
  doc.text(verifyUrl, 776, baseY + 16, { align: "right" });

  // --- Footer note outside the card.
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.4);
  doc.setTextColor(...MUTED);
  doc.text(`${content.note} • Earthy ${code}`, 421, 540, { align: "center" });

  return doc;
}

export async function downloadCertificate(cert: Certificate, verifyUrl: string) {
  const doc = await buildCertificatePdf(cert, verifyUrl);
  doc.save(`${cert.certificate_code}.pdf`);
}
