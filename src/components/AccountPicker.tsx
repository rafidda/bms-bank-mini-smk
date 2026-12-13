"use client";

import React, { useMemo, useState } from "react";
import { Check, Search } from "lucide-react";
import { StatusBadge } from "./ui/Primitives";
import { formatRupiah } from "@/lib/format";

export interface PickerAccount {
  id: number;
  accountNumber: string;
  balance: number;
  status: string;
  specialWithdrawalAllowed?: boolean;
  canWithdraw?: boolean;
  maxWithdrawable?: number;
  customer: {
    fullName: string;
    identityNumber?: string;
    classOrUnit: string;
  };
  product: {
    name: string;
    code?: string;
  };
}

/**
 * Daftar Rekening Interaktif dengan pencarian langsung (nama, nomor rekening, NIS, kelas).
 * Memudahkan Siswa Teller memilih saat 1 nasabah memiliki 2+ rekening atau jumlah nasabah banyak.
 */
export function AccountPicker<T extends PickerAccount>({
  accounts,
  selectedId,
  onSelect,
  label = "Pilih Rekening Nasabah",
}: {
  accounts: T[];
  selectedId: string;
  onSelect: (acc: T) => void;
  label?: string;
}) {
  const [query, setQuery] = useState("");
  const [productFilter, setProductFilter] = useState("");

  const productNames = useMemo(
    () => Array.from(new Set(accounts.map((a) => a.product.name))).sort(),
    [accounts]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return accounts.filter((a) => {
      if (productFilter && a.product.name !== productFilter) return false;
      if (!q) return true;
      return (
        a.accountNumber.toLowerCase().includes(q) ||
        a.customer.fullName.toLowerCase().includes(q) ||
        (a.customer.identityNumber ?? "").toLowerCase().includes(q) ||
        a.customer.classOrUnit.toLowerCase().includes(q) ||
        a.product.name.toLowerCase().includes(q)
      );
    });
  }, [accounts, query, productFilter]);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold text-slate-700">{label}</label>
        <span className="text-[11px] text-slate-500 tabular-nums">
          Menampilkan {filtered.length} dari {accounts.length} rekening
        </span>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ketik nama nasabah, no. rekening (0101-...), atau NIS..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-mist bg-white text-sm focus:outline-none focus:border-tosca"
          />
        </div>
        <select
          value={productFilter}
          onChange={(e) => setProductFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-mist bg-white text-xs text-slate-700"
        >
          <option value="">Semua Produk</option>
          {productNames.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      <div className="border border-mist rounded-xl overflow-hidden bg-white">
        <div className="max-h-60 overflow-y-auto divide-y divide-mist">
          {filtered.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-slate-400">
              Rekening tidak ditemukan.
            </div>
          ) : (
            filtered.slice(0, 80).map((acc) => {
              const isSelected = String(acc.id) === selectedId;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => onSelect(acc)}
                  className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                    isSelected
                      ? "bg-tosca-pastel border-l-4 border-l-tosca"
                      : "hover:bg-cloud/70"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {acc.accountNumber}
                      </span>
                      <span className="text-xs font-semibold text-slate-800 truncate">
                        {acc.customer.fullName}
                      </span>
                      {acc.status === "PENDING_CLOSE" && (
                        <StatusBadge status="PENDING" label="Rektup" />
                      )}
                      {acc.specialWithdrawalAllowed && (
                        <StatusBadge status="PENDING" label="Izin Khusus" />
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {acc.product.name} · {acc.customer.classOrUnit}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="text-right">
                      <div className="text-xs font-bold text-emeraldDeep tabular-nums">
                        {formatRupiah(acc.balance)}
                      </div>
                      {acc.maxWithdrawable !== undefined && (
                        <div className="text-[10px] text-slate-400 tabular-nums">
                          Tarik: {formatRupiah(acc.maxWithdrawable)}
                        </div>
                      )}
                    </div>
                    {isSelected && (
                      <span className="w-5 h-5 rounded-full bg-tosca text-white flex items-center justify-center">
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
