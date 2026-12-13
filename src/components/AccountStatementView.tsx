"use client";

import React, { useEffect, useState } from "react";
import { CalendarRange, Download, FileText } from "lucide-react";
import { AccountPicker, PickerAccount } from "@/components/AccountPicker";
import { PaginationBar } from "@/components/PaginationBar";
import { StatusBadge } from "@/components/ui/Primitives";
import { useSession } from "@/components/SessionContext";
import { formatDateID, formatRupiah, txTypeLabel } from "@/lib/format";
import { exportAccountStatementPdf } from "@/lib/export-docs";

interface StatementRow {
  id: number;
  date: string;
  txCode: string;
  txType: string;
  description: string;
  debit: number;
  credit: number;
  runningBalance: number;
  status: string;
  tellerName: string;
}

interface StatementResponse {
  account: {
    id: number;
    accountNumber: string;
    customerName: string;
    identityNumber: string;
    classOrUnit: string;
    productName: string;
    status: string;
    currentBalance: number;
  };
  startDate: string;
  endDate: string;
  broughtForwardBalance: number;
  totalCredit: number;
  totalDebit: number;
  closingBalance: number;
  rows: StatementRow[];
}

type PresetKey = "bulan_ini" | "semester_ganjil" | "tahun_ajaran" | "kustom";

const PRESETS: { key: PresetKey; label: string; start: string; end: string }[] = [
  { key: "bulan_ini", label: "Bulan Ini (Des 2026)", start: "2026-12-01", end: "2026-12-31" },
  { key: "semester_ganjil", label: "Semester Ganjil (Jul–Des 2026)", start: "2026-07-01", end: "2026-12-31" },
  { key: "tahun_ajaran", label: "Tahun Ajaran 2026/2027", start: "2026-06-01", end: "2027-06-30" },
];

export function AccountStatementView() {
  const { user } = useSession();
  const [accounts, setAccounts] = useState<PickerAccount[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [preset, setPreset] = useState<PresetKey>("bulan_ini");
  const [startDate, setStartDate] = useState("2026-12-01");
  const [endDate, setEndDate] = useState("2026-12-31");
  const [statement, setStatement] = useState<StatementResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 20;

  useEffect(() => {
    fetch("/api/statements", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        const list: PickerAccount[] = (d.accounts || []).map(
          (a: {
            id: number;
            accountNumber: string;
            balance: string | number;
            status: string;
            customer: { fullName: string; identityNumber: string; classOrUnit: string };
            product: { name: string; code: string };
          }) => ({
            id: a.id,
            accountNumber: a.accountNumber,
            balance: Number(a.balance),
            status: a.status,
            customer: a.customer,
            product: a.product,
          })
        );
        setAccounts(list);
        if (list.length > 0) {
          setSelectedId(String(list[0].id));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedId || !startDate || !endDate) return;
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({
      accountId: selectedId,
      startDate,
      endDate,
    });
    fetch(`/api/statements?${params.toString()}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (active && d.account) {
          setStatement(d);
          setPage(1);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedId, startDate, endDate]);

  function applyPreset(key: PresetKey) {
    setPreset(key);
    const found = PRESETS.find((p) => p.key === key);
    if (found) {
      setStartDate(found.start);
      setEndDate(found.end);
    }
  }

  function currentPeriodLabel() {
    if (preset === "kustom") {
      return `${formatDateID(startDate)} s.d. ${formatDateID(endDate)}`;
    }
    return PRESETS.find((p) => p.key === preset)?.label ?? `${startDate} s.d. ${endDate}`;
  }

  async function handlePrintPdf() {
    if (!statement) return;
    setPrinting(true);
    try {
      await exportAccountStatementPdf({
        account: statement.account,
        periodLabel: currentPeriodLabel(),
        startDate: statement.startDate,
        endDate: statement.endDate,
        broughtForwardBalance: statement.broughtForwardBalance,
        totalCredit: statement.totalCredit,
        totalDebit: statement.totalDebit,
        closingBalance: statement.closingBalance,
        rows: statement.rows,
        printedBy: user?.fullName,
      });
    } finally {
      setPrinting(false);
    }
  }

  const pagedRows = (statement?.rows ?? []).slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-5">
      {/* Pemilih Rekening & Periode Cut-off */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-mist rounded-xl p-5">
          <AccountPicker
            accounts={accounts}
            selectedId={selectedId}
            onSelect={(acc) => setSelectedId(String(acc.id))}
            label="Pilih Rekening Nasabah (Rekening Koran)"
          />
        </div>

        <div className="lg:col-span-5 bg-white border border-mist rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <CalendarRange className="w-4 h-4 text-tosca" />
              Periode Cut-Off &amp; Saldo Pindahan
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => applyPreset(p.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    preset === p.key
                      ? "bg-tosca text-white border-tosca"
                      : "bg-cloud text-slate-700 border-mist hover:bg-tosca-pastel"
                  }`}
                >
                  {p.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPreset("kustom")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  preset === "kustom"
                    ? "bg-tosca text-white border-tosca"
                    : "bg-cloud text-slate-700 border-mist hover:bg-tosca-pastel"
                }`}
              >
                Kustom
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Mulai Tanggal
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setPreset("kustom");
                    setStartDate(e.target.value);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-mist text-xs bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Sampai Tanggal
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setPreset("kustom");
                    setEndDate(e.target.value);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-mist text-xs bg-white"
                />
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-mist flex items-center justify-between gap-3">
            <div className="text-[11px] text-slate-500">
              Mutasi sebelum <strong className="text-slate-700">{formatDateID(startDate)}</strong> diringkas menjadi <strong>Saldo Pindahan</strong>.
            </div>
            <button
              type="button"
              disabled={!statement || printing}
              onClick={handlePrintPdf}
              className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-tosca hover:bg-tosca-hover text-white text-xs font-semibold disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              {printing ? "Menyiapkan..." : "Cetak PDF"}
            </button>
          </div>
        </div>
      </div>

      {/* Ringkasan Rekening Koran */}
      {statement && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-tosca-pastel/70 border border-tosca/25 rounded-xl p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-emeraldDeep">
              Saldo Pindahan (Awal)
            </div>
            <div className="text-lg font-bold text-emeraldDeep tabular-nums mt-1">
              {formatRupiah(statement.broughtForwardBalance)}
            </div>
            <div className="text-[11px] text-slate-600 mt-0.5">
              Akumulasi sebelum {formatDateID(statement.startDate)}
            </div>
          </div>

          <div className="bg-white border border-mist rounded-xl p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Total Kredit (Setoran)
            </div>
            <div className="text-lg font-bold text-emerald-700 tabular-nums mt-1">
              +{formatRupiah(statement.totalCredit)}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Mutasi masuk dalam periode
            </div>
          </div>

          <div className="bg-white border border-mist rounded-xl p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Total Debit (Penarikan)
            </div>
            <div className="text-lg font-bold text-rose-700 tabular-nums mt-1">
              -{formatRupiah(statement.totalDebit)}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Mutasi keluar dalam periode
            </div>
          </div>

          <div className="bg-emeraldDeep text-white rounded-xl p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-teal-200">
              Saldo Akhir Periode
            </div>
            <div className="text-lg font-bold tabular-nums mt-1">
              {formatRupiah(statement.closingBalance)}
            </div>
            <div className="text-[11px] text-teal-100/80 mt-0.5">
              {statement.rows.length} transaksi pada periode ini
            </div>
          </div>
        </div>
      )}

      {/* Tabel Rekening Koran */}
      <div className="bg-white border border-mist rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-mist bg-cloud/60 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-tosca" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {statement
                  ? `${statement.account.accountNumber} — ${statement.account.customerName}`
                  : "Rekening Koran Nasabah"}
              </h3>
              {statement && (
                <p className="text-[11px] text-slate-500">
                  {statement.account.productName} · {statement.account.classOrUnit} · NIS/NIP {statement.account.identityNumber}
                </p>
              )}
            </div>
          </div>
          {statement && <StatusBadge status={statement.account.status} />}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-cloud border-b border-mist text-xs uppercase text-slate-500">
              <tr>
                <th className="text-left px-4 py-3">Tanggal</th>
                <th className="text-left px-3 py-3">Kode Tx</th>
                <th className="text-left px-3 py-3">Uraian Mutasi</th>
                <th className="text-right px-3 py-3">Debit (Keluar)</th>
                <th className="text-right px-3 py-3">Kredit (Masuk)</th>
                <th className="text-right px-4 py-3">Saldo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-mist">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                    Menghitung Saldo Pindahan &amp; mutasi rekening...
                  </td>
                </tr>
              ) : !statement ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                    Pilih rekening di atas untuk menampilkan Rekening Koran.
                  </td>
                </tr>
              ) : (
                <>
                  {/* Baris Pertama: SALDO PINDAHAN (Brought Forward) */}
                  <tr className="bg-tosca-pastel/75 font-semibold text-emeraldDeep">
                    <td className="px-4 py-3 text-xs whitespace-nowrap">
                      &lt; {formatDateID(statement.startDate)}
                    </td>
                    <td className="px-3 py-3 font-mono text-xs whitespace-nowrap">
                      SALDO-AWAL
                    </td>
                    <td className="px-3 py-3 text-xs">
                      SALDO PINDAHAN (BROUGHT FORWARD)
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-xs">—</td>
                    <td className="px-3 py-3 text-right tabular-nums text-xs">—</td>
                    <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">
                      {formatRupiah(statement.broughtForwardBalance)}
                    </td>
                  </tr>

                  {pagedRows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-6 text-center text-xs text-slate-400">
                        Tidak ada mutasi tambahan dalam rentang tanggal ini.
                      </td>
                    </tr>
                  ) : (
                    pagedRows.map((row) => (
                      <tr key={row.id} className="hover:bg-cloud/50">
                        <td className="px-4 py-2.5 text-xs text-slate-600 whitespace-nowrap">
                          {formatDateID(row.date)}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                          {row.txCode}
                        </td>
                        <td className="px-3 py-2.5 text-xs">
                          <div className="flex items-center gap-2">
                            <StatusBadge status={row.txType} label={txTypeLabel(row.txType)} />
                            <span className="text-slate-700">{row.description}</span>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-xs text-rose-700 font-medium whitespace-nowrap">
                          {row.debit > 0 ? formatRupiah(row.debit) : "—"}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-xs text-emerald-700 font-medium whitespace-nowrap">
                          {row.credit > 0 ? formatRupiah(row.credit) : "—"}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-xs font-bold text-slate-900 whitespace-nowrap">
                          {formatRupiah(row.runningBalance)}
                        </td>
                      </tr>
                    ))
                  )}

                  {/* Baris Total Akhir Periode */}
                  <tr className="bg-cloud font-bold text-slate-900 border-t-2 border-mist">
                    <td colSpan={3} className="px-4 py-3 text-xs uppercase tracking-wider">
                      Total Mutasi Periode &amp; Saldo Akhir
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-xs text-rose-700 whitespace-nowrap">
                      {formatRupiah(statement.totalDebit)}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-xs text-emerald-700 whitespace-nowrap">
                      {formatRupiah(statement.totalCredit)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-sm text-emeraldDeep whitespace-nowrap">
                      {formatRupiah(statement.closingBalance)}
                    </td>
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </div>

        {statement && statement.rows.length > PAGE_SIZE && (
          <PaginationBar
            page={page}
            totalItems={statement.rows.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        )}
      </div>
    </div>
  );
}
