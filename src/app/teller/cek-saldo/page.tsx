"use client";

import React, { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { PaginationBar } from "@/components/PaginationBar";
import { formatRupiah } from "@/lib/format";

interface LookupAccount {
  id: number;
  accountNumber: string;
  balance: number;
  status: string;
  minBalanceEffective: number;
  canWithdraw: boolean;
  maxWithdrawable: number;
  specialWithdrawalAllowed: boolean;
  specialWithdrawalReason: string | null;
  customer: {
    cifNumber: string;
    identityNumber: string;
    fullName: string;
    customerType: string;
    classOrUnit: string;
  };
  product: { name: string; code: string; allowWithdrawal: boolean };
}

export default function TellerLookupPage() {
  const [accounts, setAccounts] = useState<LookupAccount[]>([]);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 15;
  const [loading, setLoading] = useState(true);

  async function loadAccounts(query = q) {
    setLoading(true);
    try {
      const qs = query ? `?q=${encodeURIComponent(query)}&includeClosed=1` : "?includeClosed=1";
      const res = await fetch(`/api/teller/accounts/lookup${qs}`, { cache: "no-store" });
      const d = await res.json();
      if (res.ok) {
        setAccounts(d.accounts || []);
        setPage(1);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAccounts("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <AppShell allowedRoles={["SISWA_TELLER"]}>
      <PageHeader
        title="Cek Saldo Nasabah"
        subtitle="Pencarian informasi rekening dan batas penarikan nasabah"
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadAccounts(q);
        }}
        className="mb-5 flex gap-2 max-w-lg"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nomor rekening, NIS/NIP, atau nama nasabah..."
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-mist bg-white text-sm"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2.5 rounded-lg bg-tosca hover:bg-tosca-hover text-white text-sm font-semibold"
        >
          Cari
        </button>
      </form>

      <div className="bg-white border border-mist rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-cloud border-b border-mist text-xs uppercase text-slate-500">
              <tr>
                <th className="text-left px-5 py-3">No. Rekening</th>
                <th className="text-left px-4 py-3">Nasabah</th>
                <th className="text-left px-4 py-3">Produk</th>
                <th className="text-right px-4 py-3">Saldo Buku</th>
                <th className="text-right px-4 py-3">Dapat Ditarik</th>
                <th className="text-left px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-mist">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                    Mencari rekening...
                  </td>
                </tr>
              ) : (
                accounts
                  .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
                  .map((a) => (
                  <tr key={a.id} className="hover:bg-cloud/50">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-slate-900">
                      {a.accountNumber}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900">{a.customer.fullName}</div>
                      <div className="text-xs text-slate-500">
                        {a.customer.identityNumber} · {a.customer.classOrUnit}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700">{a.product.name}</td>
                    <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-slate-900">
                      {formatRupiah(a.balance)}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-tosca font-semibold">
                      {formatRupiah(a.maxWithdrawable)}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <StatusBadge status={a.status} />
                        {a.specialWithdrawalAllowed && (
                          <StatusBadge status="PENDING" label="Izin Khusus" />
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar
          page={page}
          totalItems={accounts.length}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </div>
    </AppShell>
  );
}
