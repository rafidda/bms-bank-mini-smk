"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import { formatDateID, formatRupiah, txTypeLabel } from "./format";

export interface SlipData {
  txCode: string;
  journalNo: string;
  txType: string;
  businessDate: string;
  amount: number;
  description: string;
  referenceNo?: string | null;
  accountNumber?: string;
  customerName?: string;
  productName?: string;
  balanceBefore?: number | null;
  balanceAfter?: number | null;
  tellerName?: string;
  journalLines?: { code: string; name: string; debit: number; credit: number }[];
}

export interface StatementPdfPayload {
  account: {
    accountNumber: string;
    customerName: string;
    identityNumber: string;
    classOrUnit: string;
    productName: string;
    status: string;
    currentBalance: number;
  };
  periodLabel: string;
  startDate: string;
  endDate: string;
  broughtForwardBalance: number;
  totalCredit: number;
  totalDebit: number;
  closingBalance: number;
  rows: {
    date: string;
    txCode: string;
    txType: string;
    description: string;
    debit: number;
    credit: number;
    runningBalance: number;
  }[];
  printedBy?: string;
}

const logoCache: Record<string, string | null> = {};

async function loadImageDataUrl(url: string): Promise<string | null> {
  if (url in logoCache) return logoCache[url];
  try {
    const res = await fetch(url);
    if (!res.ok) {
      logoCache[url] = null;
      return null;
    }
    const blob = await res.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    logoCache[url] = dataUrl;
    return dataUrl;
  } catch {
    logoCache[url] = null;
    return null;
  }
}

async function drawDualLogoHeader(
  doc: jsPDF,
  title: string,
  subtitle: string,
  headerHeight = 25
) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const [schoolLogo, bmsLogo] = await Promise.all([
    loadImageDataUrl("/images/smk-islamiyah-logo.jpg"),
    loadImageDataUrl("/images/bms-logo.jpg"),
  ]);

  doc.setFillColor(11, 59, 54);
  doc.rect(0, 0, pageWidth, headerHeight, "F");

  const logoSize = Math.min(headerHeight - 6, 17);
  const logoY = (headerHeight - logoSize) / 2;

  if (schoolLogo) {
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(10, logoY - 0.5, logoSize + 1, logoSize + 1, 2, 2, "F");
    doc.addImage(schoolLogo, "JPEG", 10.5, logoY, logoSize, logoSize);
  }

  if (bmsLogo) {
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(
      pageWidth - 11 - logoSize,
      logoY - 0.5,
      logoSize + 1,
      logoSize + 1,
      2,
      2,
      "F"
    );
    doc.addImage(
      bmsLogo,
      "JPEG",
      pageWidth - 10.5 - logoSize,
      logoY,
      logoSize,
      logoSize
    );
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(headerHeight <= 20 ? 10.5 : 13);
  doc.text(title, pageWidth / 2, headerHeight * 0.44, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(headerHeight <= 20 ? 7.5 : 8.8);
  doc.text(subtitle, pageWidth / 2, headerHeight * 0.76, { align: "center" });
}

function appendSignatureBlock(
  doc: jsPDF,
  startY: number,
  options?: {
    leftTitle?: string;
    leftName?: string;
    rightTitle?: string;
    rightName?: string;
  }
) {
  const pageHeight = doc.internal.pageSize.getHeight();
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = startY + 11;

  if (y + 34 > pageHeight) {
    doc.addPage();
    y = 22;
  }

  const leftX = 22;
  const rightX = pageWidth - 82;
  const todayStr = formatDateID(new Date());

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(8.8);
  doc.setFont("helvetica", "normal");

  doc.text("Mengetahui & Menyetujui,", leftX, y);
  doc.text(`Tangerang Selatan, ${todayStr}`, rightX, y);

  doc.setFont("helvetica", "bold");
  doc.text(options?.leftTitle ?? "Guru Pembina Bank Mini", leftX, y + 4.8);
  doc.text(options?.rightTitle ?? "Petugas Teller / Pembuat Laporan", rightX, y + 4.8);

  doc.setDrawColor(148, 163, 184);
  doc.line(leftX, y + 23, leftX + 58, y + 23);
  doc.line(rightX, y + 23, rightX + 58, y + 23);

  doc.setFont("helvetica", "normal");
  doc.text(options?.leftName ?? "Ratna Sari, S.Pd., M.Ak.", leftX, y + 28);
  doc.text(options?.rightName ?? "( ...................................... )", rightX, y + 28);
}

/**
 * SLIP BUKTI TRANSAKSI MINI — Ukuran 1/4 A4 (A6 Landscape: 148mm x 105mm)
 * Hemat kertas, dilengkapi Logo Sekolah SMK Islamiyah + Logo BMS.
 */
export async function downloadTransactionSlipPdf(slip: SlipData) {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: [148, 105],
  });

  await drawDualLogoHeader(
    doc,
    "BMS — BANK MINI SMK ISLAMIYAH",
    `BUKTI ${txTypeLabel(slip.txType).toUpperCase()} · ${slip.txCode}`,
    18
  );

  // Kotak Nominal Utama di Kanan Atas Area Kerja
  doc.setFillColor(230, 247, 245);
  doc.setDrawColor(15, 118, 110);
  doc.roundedRect(94, 21.5, 45, 14, 2, 2, "FD");
  doc.setTextColor(15, 118, 110);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.text("NOMINAL TRANSAKSI", 116.5, 25.5, { align: "center" });
  doc.setTextColor(11, 59, 54);
  doc.setFontSize(11);
  doc.text(formatRupiah(slip.amount), 116.5, 32, { align: "center" });

  // Info Identitas Kiri Atas
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(7.8);
  doc.setFont("helvetica", "bold");
  doc.text(`Tanggal: ${formatDateID(slip.businessDate)}  |  Jurnal: ${slip.journalNo}`, 9, 25);
  doc.setFont("helvetica", "normal");
  if (slip.accountNumber) {
    doc.text(`Rekening: ${slip.accountNumber} (${slip.productName ?? "-"})`, 9, 29.8);
    doc.text(`Nasabah : ${slip.customerName ?? "-"}`, 9, 34.4);
  } else {
    doc.text(`No. Ref : ${slip.referenceNo ?? "-"}`, 9, 29.8);
    doc.text(`Jenis   : ${txTypeLabel(slip.txType)}`, 9, 34.4);
  }

  // Tabel ringkas saldo & keterangan
  const detailRows: [string, string, string, string][] = [
    [
      "Saldo Sebelum",
      slip.balanceBefore !== undefined && slip.balanceBefore !== null
        ? formatRupiah(slip.balanceBefore)
        : "-",
      "Saldo Sesudah",
      slip.balanceAfter !== undefined && slip.balanceAfter !== null
        ? formatRupiah(slip.balanceAfter)
        : "-",
    ],
    ["Keterangan", slip.description.slice(0, 62), "Petugas", slip.tellerName ?? "Teller BMS"],
  ];

  autoTable(doc, {
    startY: 38.5,
    theme: "grid",
    styles: { fontSize: 7.2, cellPadding: 1.6 },
    columnStyles: {
      0: { cellWidth: 23, fontStyle: "bold", fillColor: [244, 249, 248] },
      1: { cellWidth: 46 },
      2: { cellWidth: 22, fontStyle: "bold", fillColor: [244, 249, 248] },
      3: { cellWidth: 39 },
    },
    body: detailRows,
    margin: { left: 9, right: 9 },
  });

  const afterDetailY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 55;

  if (slip.journalLines && slip.journalLines.length > 0) {
    autoTable(doc, {
      startY: afterDetailY + 2.5,
      theme: "striped",
      styles: { fontSize: 6.8, cellPadding: 1.3 },
      headStyles: { fillColor: [15, 118, 110] },
      head: [["Jurnal Otomatis SBB", "Debit", "Kredit"]],
      body: slip.journalLines.map((l) => [
        `${l.code} — ${l.name}`,
        l.debit > 0 ? formatRupiah(l.debit) : "-",
        l.credit > 0 ? formatRupiah(l.credit) : "-",
      ]),
      margin: { left: 9, right: 9 },
    });
  }

  // Baris Paraf Ringkas di Bawah Slip Mini
  doc.setDrawColor(203, 213, 225);
  doc.line(9, 85, 139, 85);
  doc.setFontSize(7.2);
  doc.setTextColor(71, 85, 105);
  doc.text("Teller,", 26, 89.5, { align: "center" });
  doc.text("Nasabah / Penyetor,", 118, 89.5, { align: "center" });
  doc.text("( .......................... )", 26, 99, { align: "center" });
  doc.text("( .......................... )", 118, 99, { align: "center" });
  doc.setFontSize(6.5);
  doc.text("Slip Mini 1/4 A4 · Validasi Elektronik BMS SMK Islamiyah", 74, 102.5, {
    align: "center",
  });

  doc.save(`Slip-Mini-${slip.txCode}.pdf`);
}

/**
 * REKENING KORAN NASABAH PDF (A4 Portrait)
 * Menampilkan baris pertama SALDO PINDAHAN (Brought Forward) sebelum periode terpilih.
 */
export async function exportAccountStatementPdf(payload: StatementPdfPayload) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  await drawDualLogoHeader(
    doc,
    "BMS — BANK MINI SMK ISLAMIYAH",
    `REKENING KORAN NASABAH · PERIODE ${payload.periodLabel.toUpperCase()}`,
    25
  );

  autoTable(doc, {
    startY: 31,
    theme: "grid",
    styles: { fontSize: 8.5, cellPadding: 2.2 },
    columnStyles: {
      0: { cellWidth: 34, fontStyle: "bold", fillColor: [244, 249, 248] },
      1: { cellWidth: 58 },
      2: { cellWidth: 34, fontStyle: "bold", fillColor: [244, 249, 248] },
      3: { cellWidth: 56 },
    },
    body: [
      ["No. Rekening", payload.account.accountNumber, "Periode Cetak", payload.periodLabel],
      ["Nama Nasabah", payload.account.customerName, "Rentang Tanggal", `${formatDateID(payload.startDate)} – ${formatDateID(payload.endDate)}`],
      ["NIS / NIP & Unit", `${payload.account.identityNumber} · ${payload.account.classOrUnit}`, "Saldo Pindahan", formatRupiah(payload.broughtForwardBalance)],
      ["Produk Tabungan", payload.account.productName, "Saldo Akhir Periode", formatRupiah(payload.closingBalance)],
    ],
    margin: { left: 14, right: 14 },
  });

  const infoY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 64;

  const statementRows: (string | number)[][] = [
    [
      `< ${formatDateID(payload.startDate)}`,
      "SALDO-AWAL",
      "SALDO PINDAHAN (BROUGHT FORWARD)",
      "-",
      "-",
      formatRupiah(payload.broughtForwardBalance),
    ],
    ...payload.rows.map((r) => [
      formatDateID(r.date),
      r.txCode,
      `${txTypeLabel(r.txType)} — ${r.description}`,
      r.debit > 0 ? formatRupiah(r.debit) : "-",
      r.credit > 0 ? formatRupiah(r.credit) : "-",
      formatRupiah(r.runningBalance),
    ]),
    [
      "",
      "",
      "TOTAL MUTASI PERIODE & SALDO AKHIR",
      formatRupiah(payload.totalDebit),
      formatRupiah(payload.totalCredit),
      formatRupiah(payload.closingBalance),
    ],
  ];

  autoTable(doc, {
    startY: infoY + 5,
    head: [["Tanggal", "Kode Tx", "Uraian Mutasi", "Debit (Keluar)", "Kredit (Masuk)", "Saldo"]],
    body: statementRows,
    styles: { fontSize: 7.6, cellPadding: 2 },
    headStyles: { fillColor: [15, 118, 110], textColor: 255 },
    columnStyles: {
      0: { cellWidth: 22 },
      1: { cellWidth: 28 },
      2: { cellWidth: 56 },
      3: { cellWidth: 25, halign: "right" },
      4: { cellWidth: 25, halign: "right" },
      5: { cellWidth: 26, halign: "right", fontStyle: "bold" },
    },
    didParseCell(data) {
      if (data.section === "body" && (data.row.index === 0 || data.row.index === statementRows.length - 1)) {
        data.cell.styles.fillColor = [230, 247, 245];
        data.cell.styles.fontStyle = "bold";
      }
    },
    margin: { left: 14, right: 14 },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 180;
  appendSignatureBlock(doc, finalY, {
    rightTitle: "Petugas Pencetak / Teller",
    rightName: payload.printedBy ?? "( ...................................... )",
  });

  doc.save(`Rekening-Koran-${payload.account.accountNumber}.pdf`);
}

export async function exportTableToPdf(params: {
  title: string;
  subtitle: string;
  headers: string[];
  rows: (string | number)[][];
  filename: string;
  withSignatures?: boolean;
  rightSignerName?: string;
}) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  await drawDualLogoHeader(
    doc,
    `BMS — BANK MINI SMK ISLAMIYAH | ${params.title}`,
    params.subtitle,
    25
  );

  autoTable(doc, {
    startY: 31,
    head: [params.headers],
    body: params.rows,
    styles: { fontSize: 8, cellPadding: 2.3 },
    headStyles: { fillColor: [15, 118, 110], textColor: 255 },
    alternateRowStyles: { fillColor: [244, 249, 248] },
    margin: { left: 14, right: 14 },
  });

  if (params.withSignatures !== false) {
    const finalY =
      (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 140;
    appendSignatureBlock(doc, finalY, { rightName: params.rightSignerName });
  }

  doc.save(`${params.filename}.pdf`);
}

export async function exportDailyCashCountPdf(params: {
  businessDate: string;
  openingCash: number;
  totalDeposit: number;
  totalWithdrawal: number;
  totalBankPlacement: number;
  systemCash: number;
  physicalCash: number;
  variance: number;
  notes: string;
  txCount: number;
  tellerName?: string;
}) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  await drawDualLogoHeader(
    doc,
    "BMS — BANK MINI SMK ISLAMIYAH",
    `BERITA ACARA TUTUP KAS HARIAN (CASH COUNT) · ${formatDateID(params.businessDate)}`,
    26
  );

  autoTable(doc, {
    startY: 34,
    theme: "grid",
    styles: { fontSize: 9.5, cellPadding: 3.5 },
    columnStyles: {
      0: { cellWidth: 85, fontStyle: "bold", fillColor: [244, 249, 248] },
      1: { cellWidth: 97, halign: "right" },
    },
    body: [
      ["Tanggal Operasional", formatDateID(params.businessDate)],
      ["Jumlah Transaksi Harian", `${params.txCount} transaksi`],
      ["Saldo Awal Kas Loket (SBB 101)", formatRupiah(params.openingCash)],
      ["Total Setoran Tunai (+)", formatRupiah(params.totalDeposit)],
      ["Total Penarikan Tunai (−)", formatRupiah(params.totalWithdrawal)],
      ["Penempatan ke Bank Umum (−)", formatRupiah(params.totalBankPlacement)],
      ["Saldo Akhir Kas Menurut Sistem (SBB 101)", formatRupiah(params.systemCash)],
      ["Hasil Hitung Fisik Uang Tunai (Cash Count)", formatRupiah(params.physicalCash)],
      [
        "Selisih Kas (Fisik − Sistem)",
        `${formatRupiah(params.variance)} (${params.variance === 0 ? "BALANCE" : "ADA SELISIH"})`,
      ],
      ["Catatan Pemeriksaan", params.notes || "Balance sesuai fisik kas"],
    ],
    margin: { left: 14, right: 14 },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 155;
  appendSignatureBlock(doc, finalY + 8, {
    leftTitle: "Diperiksa & Disahkan Oleh,\nGuru Pembina Bank Mini",
    leftName: "Ratna Sari, S.Pd., M.Ak.",
    rightTitle: "Dilaksanakan Oleh,\nPetugas Siswa Teller",
    rightName: params.tellerName ?? "( ...................................... )",
  });

  doc.save(`Arsip-CashCount-${params.businessDate.slice(0, 10)}.pdf`);
}

export function exportTableToExcel(params: {
  sheetName: string;
  headers: string[];
  rows: (string | number)[][];
  filename: string;
}) {
  const data = [params.headers, ...params.rows];
  const ws = XLSX.utils.aoa_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, params.sheetName.slice(0, 31));
  XLSX.writeFile(wb, `${params.filename}.xlsx`);
}
