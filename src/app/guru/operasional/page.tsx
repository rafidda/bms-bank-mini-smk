"use client";

import React, { useEffect, useState } from "react";
import { CalendarPlus, Download } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AlertBanner, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { PaginationBar } from "@/components/PaginationBar";
import { formatDateID, formatDateTimeID, formatRupiah } from "@/lib/format";
import { exportDailyCashCountPdf } from "@/lib/export-docs";

interface BusinessDayRow {
  id: number;
  businessDate: string;
  status: "OPEN" | "CLOSED";
  openingCashBalance: string;
  systemClosingCash: string | null;
  physicalCashCount: string | null;
  cashVariance: string | null;
  closingNotes: string | null;
  closedAt: string | null;
  openedBy: { fullName: string; userCode: string } | null;
  closedBy: { fullName: string; userCode: string } | null;
  _count: { transactions: number };
}

export default function GuruOperasionalPage() {
  const [days, setDays] = useState<BusinessDayRow[]>([]);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 15;
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  async function loadData() {
    const res = await fetch("/api/guru/business-days", { cache: "no-store" });
    const d = await res.json();
    if (res.ok) setDays(d.days || []);
  }

  useEffect(() => {
    loadData();
  }, []);

  const hasOpen = days.some((d) => d.status === "OPEN");
  const pagedDays = days.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  async function openNewDay() {
    setMsg(null);
    const res = await fetch("/api/guru/business-days", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const d = await res.json();
    if (!res.ok) {
      setMsg({ type: "error", text: d.error || "Gagal membuka hari operasional." });
      return;
    }
    setMsg({
      type: "success",
      text: `Hari operasional baru (${formatDateID(d.day.businessDate)}) berhasil dibuka.`,
    });
    await loadData();
  }

  return (
    <AppShell allowedRoles={["GURU_PEMBINA"]}>
      <PageHeader
        title="Hari Operasional & Arsip Cash Count"
        subtitle="Pantau riwayat tutup buku harian teller dan cetak Berita Acara Cash Count PDF"
        action={
          !hasOpen ? (
            <button
              onClick={openNewDay}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-tosca hover:bg-tosca-hover text-white text-sm font-semibold"
            >
              <CalendarPlus className="w-4 h-4" />
              Buka Hari Operasional
            </button>
          ) : undefined
        }
      />

      {msg && <AlertBanner type={msg.type} message={msg.text} onClose={() => setMsg(null)} />}

      <div className="bg-white border border-mist rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-cloud border-b border-mist text-xs uppercase text-slate-500">
              <tr>
                <th className="text-left px-4 py-3">Tanggal</th>
                <th className="text-left px-3 py-3">Status</th>
                <th className="text-right px-3 py-3">Tx</th>
                <th className="text-right px-3 py-3">Kas Awal</th>
                <th className="text-right px-3 py-3">Kas Sistem</th>
                <th className="text-right px-3 py-3">Cash Count</th>
                <th className="text-right px-3 py-3">Selisih</th>
                <th className="text-left px-3 py-3">Ditutup Oleh</th>
                <th className="text-right px-4 py-3">Arsip PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-mist">
              {pagedDays.map((d) => (
                <tr key={d.id} className="hover:bg-cloud/50">
                  <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">
                    {formatDateID(d.businessDate)}
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge status={d.status} />
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-700">
                    {d._count.transactions}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-700 whitespace-nowrap">
                    {formatRupiah(d.openingCashBalance)}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-700 whitespace-nowrap">
                    {d.systemClosingCash !== null ? formatRupiah(d.systemClosingCash) : "-"}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-700 whitespace-nowrap">
                    {d.physicalCashCount !== null ? formatRupiah(d.physicalCashCount) : "-"}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums font-semibold whitespace-nowrap">
                    {d.cashVariance !== null ? (
                      <span
                        className={
                          Number(d.cashVariance) === 0 ? "text-emerald-700" : "text-rose-700"
                        }
                      >
                        {formatRupiah(d.cashVariance)}
                      </span>
                    ) : (
                      "-"
                    )}
                  </td>
                  <td className="px-3 py-3 text-xs text-slate-500">
                    {d.closedBy ? (
                      <div>
                        <div className="font-medium text-slate-800">{d.closedBy.fullName}</div>
                        <div className="text-[11px]">{formatDateTimeID(d.closedAt)}</div>
                      </div>
                    ) : (
                      "-"
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {d.status === "CLOSED" ? (
                      <button
                        onClick={() =>
                          exportDailyCashCountPdf({
                            businessDate: d.businessDate,
                            openingCash: Number(d.openingCashBalance),
                            totalDeposit: 0,
                            totalWithdrawal: 0,
                            totalBankPlacement: 0,
                            systemCash: Number(d.systemClosingCash ?? 0),
                            physicalCash: Number(d.physicalCashCount ?? 0),
                            variance: Number(d.cashVariance ?? 0),
                            notes: d.closingNotes ?? "Balance",
                            txCount: d._count.transactions,
                            tellerName: d.closedBy?.fullName,
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-cloud hover:bg-tosca-pastel text-tosca border border-mist"
                      >
                        <Download className="w-3 h-3" />
                        PDF
                      </button>
                    ) : (
                      <span className="text-xs text-slate-300">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar
          page={page}
          totalItems={days.length}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </div>
    </AppShell>
  );
}
