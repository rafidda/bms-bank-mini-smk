"use client";

import React from "react";
import { Scale } from "lucide-react";
import { StatusBadge } from "./ui/Primitives";
import { formatRupiah } from "@/lib/format";

export interface SbbBalanceItem {
  id?: number;
  code: string;
  name: string;
  category: "ASSET" | "LIABILITY" | "REVENUE" | "EXPENSE" | string;
  normalBalance?: string;
  description?: string | null;
  totalDebit?: number;
  totalCredit?: number;
  balance: number;
}

/**
 * Tampilan Neraca SBB 2 Sisi (Kiri: AKTIVA / ASET, Kanan: PASIVA / KEWAJIBAN)
 * Sesuai standar praktik perbankan & akuntansi SMK.
 */
export function SbbBalanceSheet({
  accounts,
  compact = false,
  title = "Neraca Sub Buku Bank (SBB)",
}: {
  accounts: SbbBalanceItem[];
  compact?: boolean;
  title?: string;
}) {
  const aktiva = accounts.filter((a) => a.category === "ASSET");
  const pasiva = accounts.filter((a) => a.category !== "ASSET");

  const totalAktiva = aktiva.reduce((s, a) => s + Number(a.balance || 0), 0);
  const totalPasiva = pasiva.reduce((s, a) => s + Number(a.balance || 0), 0);
  const diff = totalAktiva - totalPasiva;
  const isBalanced = Math.abs(diff) < 1;

  return (
    <div className="bg-white border border-mist rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(11,59,54,0.04)]">
      <div className="px-5 py-3.5 border-b border-mist flex flex-wrap items-center justify-between gap-2 bg-cloud/70">
        <div className="flex items-center gap-2">
          <Scale className="w-4 h-4 text-tosca" />
          <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge
            status={isBalanced ? "ACTIVE" : "REVERSED"}
            label={
              isBalanced
                ? "BALANCE (Aktiva = Pasiva)"
                : `SELISIH ${formatRupiah(diff)}`
            }
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-mist">
        {/* KIRI: AKTIVA (ASET) */}
        <div className="flex flex-col justify-between">
          <div>
            <div className="px-5 py-2.5 bg-tosca-pastel/60 border-b border-mist flex justify-between text-xs font-semibold uppercase tracking-wider text-emeraldDeep">
              <span>AKTIVA (Penggunaan Dana / Kas)</span>
              <span>Saldo (Debit)</span>
            </div>
            <div className="divide-y divide-mist">
              {aktiva.map((a) => (
                <div
                  key={a.code}
                  className={`px-5 ${compact ? "py-2.5" : "py-3.5"} flex items-center justify-between gap-3 hover:bg-cloud/50 transition-colors`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-cloud border border-mist text-emeraldDeep">
                        {a.code}
                      </span>
                      <span className="text-sm font-medium text-slate-900 truncate">
                        {a.name}
                      </span>
                    </div>
                    {!compact && a.description && (
                      <p className="text-xs text-slate-500 mt-1 pl-11">{a.description}</p>
                    )}
                  </div>
                  <span className="text-sm font-semibold tabular-nums text-slate-900 shrink-0">
                    {formatRupiah(a.balance)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="px-5 py-3.5 bg-emeraldDeep text-white flex items-center justify-between border-t border-mist">
            <span className="text-xs font-semibold uppercase tracking-wider">
              TOTAL AKTIVA
            </span>
            <span className="text-base font-bold tabular-nums">
              {formatRupiah(totalAktiva)}
            </span>
          </div>
        </div>

        {/* KANAN: PASIVA (KEWAJIBAN / DPK) */}
        <div className="flex flex-col justify-between">
          <div>
            <div className="px-5 py-2.5 bg-butter-pastel/70 border-b border-mist flex justify-between text-xs font-semibold uppercase tracking-wider text-butter-text">
              <span>PASIVA (Sumber Dana / Liabilitas)</span>
              <span>Saldo (Kredit)</span>
            </div>
            <div className="divide-y divide-mist">
              {pasiva.map((p) => (
                <div
                  key={p.code}
                  className={`px-5 ${compact ? "py-2.5" : "py-3.5"} flex items-center justify-between gap-3 hover:bg-cloud/50 transition-colors`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-cream border border-mist text-slate-800">
                        {p.code}
                      </span>
                      <span className="text-sm font-medium text-slate-900 truncate">
                        {p.name}
                      </span>
                    </div>
                    {!compact && p.description && (
                      <p className="text-xs text-slate-500 mt-1 pl-11">{p.description}</p>
                    )}
                  </div>
                  <span className="text-sm font-semibold tabular-nums text-slate-900 shrink-0">
                    {formatRupiah(p.balance)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="px-5 py-3.5 bg-tosca text-white flex items-center justify-between border-t border-mist">
            <span className="text-xs font-semibold uppercase tracking-wider">
              TOTAL PASIVA
            </span>
            <span className="text-base font-bold tabular-nums">
              {formatRupiah(totalPasiva)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
