"use client";

import React, { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { PaginationBar } from "@/components/PaginationBar";
import { AccountStatementView } from "@/components/AccountStatementView";
import { formatDateID, formatRupiah, txTypeLabel } from "@/lib/format";
import { downloadTransactionSlipPdf, exportTableToPdf } from "@/lib/export-docs";

interface TellerTx {
  id: number;
  txCode: string;
  txType: string;
  businessDate: string;
  amount: string;
  balanceBefore: string | null;
  balanceAfter: string | null;
  description: string;
  status: string;
  savingAccount?: {
    accountNumber: string;
    customer: { fullName: string };
    product: { name: string };
  } | null;
  journalEntry?: {
    journalNo: string;
    lines: { debit: string; credit: string; sbbAccount: { code: string; name: string } }[];
  } | null;
}

export default function TellerReportsPage() {
  const [tab, setTab] = useState<"mutasi" | "rekening_koran">("mutasi");
  const [txs, setTxs] = useState<TellerTx[]>([]);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 15;
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/teller/reports", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setTxs(d.myTransactions || []))
      .finally(() => setLoading(false));
  }, []);

  function exportMinePdf() {
    exportTableToPdf({
      title: "LAPORAN MUTASI PRIBADI TELLER",
      subtitle: `Dicetak pada ${formatDateID(new Date())}`,
      headers: ["Kode", "Tanggal", "Jenis", "Nasabah / Ket", "Nominal", "Status"],
      rows: txs.map((t) => [
        t.txCode,
        formatDateID(t.businessDate),
        txTypeLabel(t.txType),
        t.savingAccount
          ? `${t.savingAccount.accountNumber} - ${t.savingAccount.customer.fullName}`
          : t.description,
        formatRupiah(t.amount),
        t.status,
      ]),
      filename: "BMS-Laporan-Teller",
      withSignatures: true,
    });
  }

  return (
    <AppShell allowedRoles={["SISWA_TELLER"]}>
      <PageHeader
        title="Laporan Teller & Rekening Koran"
        subtitle="Mutasi loket pribadi, cetak ulang Slip Mini 1/4 A4, dan Rekening Koran Nasabah"
        action={
          tab === "mutasi" ? (
            <button
              onClick={exportMinePdf}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-tosca hover:bg-tosca-hover text-white text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              Cetak PDF Mutasi Teller
            </button>
          ) : undefined
        }
      />

      <div className="inline-flex flex-wrap p-1 rounded-xl bg-white border border-mist mb-5 gap-1">
        {(
          [
            ["mutasi", "Mutasi Pribadi Teller"],
            ["rekening_koran", "Rekening Koran Nasabah (Saldo Pindahan)"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold ${
              tab === k ? "bg-tosca text-white" : "text-slate-600 hover:bg-cloud"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "rekening_koran" ? (
        <AccountStatementView />
      ) : (
        <div className="bg-white border border-mist rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-cloud border-b border-mist text-xs uppercase text-slate-500">
                <tr>
                  <th className="text-left px-5 py-3">Kode &amp; Tgl</th>
                  <th className="text-left px-4 py-3">Jenis</th>
                  <th className="text-left px-4 py-3">Rekening / Keterangan</th>
                  <th className="text-right px-4 py-3">Nominal</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-right px-5 py-3">Slip Mini</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mist">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                      Memuat mutasi teller...
                    </td>
                  </tr>
                ) : (
                  txs
                    .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
                    .map((t) => (
                      <tr key={t.id} className="hover:bg-cloud/50">
                        <td className="px-5 py-3 whitespace-nowrap">
                          <div className="font-mono text-xs font-semibold">{t.txCode}</div>
                          <div className="text-[11px] text-slate-500">{formatDateID(t.businessDate)}</div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <StatusBadge status={t.txType} label={txTypeLabel(t.txType)} />
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {t.savingAccount && (
                            <div className="font-semibold text-slate-900">
                              {t.savingAccount.accountNumber} · {t.savingAccount.customer.fullName}
                            </div>
                          )}
                          <div className="text-slate-500">{t.description}</div>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold tabular-nums whitespace-nowrap">
                          {formatRupiah(t.amount)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={t.status} />
                        </td>
                        <td className="px-5 py-3 text-right whitespace-nowrap">
                          <button
                            onClick={() =>
                              downloadTransactionSlipPdf({
                                txCode: t.txCode,
                                journalNo: t.journalEntry?.journalNo ?? "-",
                                txType: t.txType,
                                businessDate: t.businessDate,
                                amount: Number(t.amount),
                                description: t.description,
                                accountNumber: t.savingAccount?.accountNumber,
                                customerName: t.savingAccount?.customer.fullName,
                                productName: t.savingAccount?.product.name,
                                balanceBefore: t.balanceBefore ? Number(t.balanceBefore) : null,
                                balanceAfter: t.balanceAfter ? Number(t.balanceAfter) : null,
                                journalLines: t.journalEntry?.lines.map((l) => ({
                                  code: l.sbbAccount.code,
                                  name: l.sbbAccount.name,
                                  debit: Number(l.debit),
                                  credit: Number(l.credit),
                                })),
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-cloud hover:bg-tosca-pastel text-tosca border border-mist"
                          >
                            <Download className="w-3 h-3" />
                            Slip 1/4 A4
                          </button>
                        </td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
          <PaginationBar
            page={page}
            totalItems={txs.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        </div>
      )}
    </AppShell>
  );
}
