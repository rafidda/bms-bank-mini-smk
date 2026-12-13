"use client";

import React, { useEffect, useState } from "react";
import { DatabaseBackup, Download, RotateCcw, Upload } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AlertBanner, Modal, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { formatDateID, formatDateTimeID, roleLabel } from "@/lib/format";

interface BackupRow {
  id: number;
  backupCode: string;
  backupType: string;
  businessDate: string;
  recordSummaryJson: string;
  checksumSha256: string;
  sizeBytes: number;
  notes: string | null;
  createdAt: string;
  createdBy: { userCode: string; fullName: string; role: string } | null;
}

export default function BackupRestorePage() {
  const [backups, setBackups] = useState<BackupRow[]>([]);
  const [canRestore, setCanRestore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState("");
  const [creating, setCreating] = useState(false);
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [restoreTarget, setRestoreTarget] = useState<BackupRow | null>(null);
  const [confirmText, setConfirmText] = useState("");
  const [restoring, setRestoring] = useState(false);

  const [uploadModal, setUploadModal] = useState(false);
  const [uploadContent, setUploadContent] = useState("");
  const [uploadFileName, setUploadFileName] = useState("");

  async function loadData() {
    setLoading(true);
    try {
      const res = await fetch("/api/backups", { cache: "no-store" });
      const data = await res.json();
      if (res.ok) {
        setBackups(data.backups || []);
        setCanRestore(Boolean(data.canRestore));
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleCreateBackup(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setCreating(true);
    try {
      const res = await fetch("/api/backups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "error", text: data.error || "Gagal membuat backup." });
      } else {
        setMsg({
          type: "success",
          text: `Snapshot backup ${data.backup.backupCode} berhasil dibuat.`,
        });
        setNotes("");
        await loadData();
      }
    } finally {
      setCreating(false);
    }
  }

  async function handleConfirmRestore() {
    if (!restoreTarget || confirmText !== "RESTORE") return;
    setRestoring(true);
    setMsg(null);
    try {
      const res = await fetch("/api/backups/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ backupId: restoreTarget.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "error", text: data.error || "Restore gagal." });
      } else {
        setMsg({ type: "success", text: data.message });
        setRestoreTarget(null);
        setConfirmText("");
        await loadData();
      }
    } finally {
      setRestoring(false);
    }
  }

  async function handleUploadRestore() {
    if (!uploadContent || confirmText !== "RESTORE") return;
    setRestoring(true);
    setMsg(null);
    try {
      const res = await fetch("/api/backups/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payloadJson: uploadContent, fileName: uploadFileName }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "error", text: data.error || "Restore dari berkas gagal." });
      } else {
        setMsg({ type: "success", text: data.message });
        setUploadModal(false);
        setUploadContent("");
        setUploadFileName("");
        setConfirmText("");
        await loadData();
      }
    } finally {
      setRestoring(false);
    }
  }

  return (
    <AppShell>
      <PageHeader
        title={canRestore ? "Backup & Restore Data" : "Backup Data Harian"}
        subtitle={
          canRestore
            ? "Capture snapshot harian, unduh arsip JSON, dan pemulihan data terverifikasi SHA-256"
            : "Capture snapshot cadangan harian dan unduh arsip JSON"
        }
        action={
          canRestore ? (
            <button
              onClick={() => {
                setConfirmText("");
                setUploadModal(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white border border-mist text-slate-700 hover:bg-tosca-pastel text-sm font-medium"
            >
              <Upload className="w-4 h-4" />
              Restore dari File JSON
            </button>
          ) : undefined
        }
      />

      {msg && <AlertBanner type={msg.type} message={msg.text} onClose={() => setMsg(null)} />}

      {/* Form Capture Snapshot Manual */}
      <form
        onSubmit={handleCreateBackup}
        className="bg-white border border-mist rounded-xl p-5 mb-6 flex flex-col sm:flex-row gap-3 items-end"
      >
        <div className="flex-1 w-full">
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Catatan Snapshot (opsional)
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Contoh: Backup sebelum istirahat siang"
            className="w-full px-3.5 py-2.5 rounded-lg border border-mist text-sm focus:outline-none focus:border-tosca"
          />
        </div>
        <button
          type="submit"
          disabled={creating}
          className="shrink-0 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-tosca hover:bg-tosca-hover text-white text-sm font-semibold disabled:opacity-60"
        >
          <DatabaseBackup className="w-4 h-4" />
          {creating ? "Membuat Snapshot..." : "Buat Backup Sekarang"}
        </button>
      </form>

      {/* Riwayat Snapshot */}
      <div className="bg-white border border-mist rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-mist">
          <h2 className="text-sm font-semibold text-slate-900">Riwayat Snapshot Backup</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-cloud border-b border-mist text-xs uppercase text-slate-500">
              <tr>
                <th className="text-left px-5 py-3">Kode Snapshot</th>
                <th className="text-left px-4 py-3">Jenis</th>
                <th className="text-left px-4 py-3">Tgl Operasional</th>
                <th className="text-left px-4 py-3">Dibuat Oleh</th>
                <th className="text-right px-4 py-3">Ukuran</th>
                <th className="text-left px-4 py-3">SHA-256</th>
                <th className="text-right px-5 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-mist">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                    Memuat daftar backup...
                  </td>
                </tr>
              ) : backups.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                    Belum ada snapshot backup.
                  </td>
                </tr>
              ) : (
                backups.map((b) => (
                  <tr key={b.id} className="hover:bg-cloud/60">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900 font-mono text-xs">
                        {b.backupCode}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {formatDateTimeID(b.createdAt)}
                      </div>
                      {b.notes && (
                        <div className="text-xs text-slate-400 mt-0.5">{b.notes}</div>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge
                        status={b.backupType}
                        label={
                          b.backupType === "DAILY_AUTO"
                            ? "Auto Harian"
                            : b.backupType === "PRE_RESTORE"
                            ? "Pre-Restore"
                            : "Manual"
                        }
                      />
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">
                      {formatDateID(b.businessDate)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="text-slate-900 font-medium text-xs">
                        {b.createdBy?.fullName ?? "Sistem"}
                      </div>
                      {b.createdBy && (
                        <div className="text-[11px] text-slate-500">
                          {roleLabel(b.createdBy.role)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-slate-700">
                      {(b.sizeBytes / 1024).toFixed(1)} KB
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-500">
                      {b.checksumSha256.slice(0, 12)}...
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <a
                          href={`/api/backups/${b.id}/download`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-cloud hover:bg-tosca-pastel text-tosca border border-mist"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Unduh
                        </a>
                        {canRestore && (
                          <button
                            onClick={() => {
                              setConfirmText("");
                              setRestoreTarget(b);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Restore
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Konfirmasi Restore dari Riwayat */}
      <Modal
        open={Boolean(restoreTarget)}
        onClose={() => setRestoreTarget(null)}
        title="Konfirmasi Pemulihan Data (Restore)"
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-butter-pastel border border-butter-border text-xs text-butter-text">
            Sistem akan otomatis membuat <strong>Safety Backup (PRE_RESTORE)</strong> sebelum memulihkan data dari snapshot{" "}
            <strong className="font-mono">{restoreTarget?.backupCode}</strong>.
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Ketik <span className="font-mono text-rose-700">RESTORE</span> untuk mengonfirmasi:
            </label>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="RESTORE"
              className="w-full px-3.5 py-2 rounded-lg border border-mist text-sm font-mono"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              onClick={() => setRestoreTarget(null)}
              className="px-4 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-100"
            >
              Batal
            </button>
            <button
              disabled={confirmText !== "RESTORE" || restoring}
              onClick={handleConfirmRestore}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-rose-700 hover:bg-rose-800 text-white disabled:opacity-50"
            >
              {restoring ? "Memulihkan..." : "Jalankan Restore"}
            </button>
          </div>
        </div>
      </Modal>

      {/* Modal Restore dari Upload File JSON */}
      <Modal
        open={uploadModal}
        onClose={() => setUploadModal(false)}
        title="Restore dari File Backup (.json)"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Pilih Berkas Backup (.json)
            </label>
            <input
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setUploadFileName(file.name);
                const reader = new FileReader();
                reader.onload = () => setUploadContent(String(reader.result || ""));
                reader.readAsText(file);
              }}
              className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-mist file:bg-cloud file:text-tosca file:font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Ketik <span className="font-mono text-rose-700">RESTORE</span> untuk mengonfirmasi:
            </label>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="RESTORE"
              className="w-full px-3.5 py-2 rounded-lg border border-mist text-sm font-mono"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              onClick={() => setUploadModal(false)}
              className="px-4 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-100"
            >
              Batal
            </button>
            <button
              disabled={!uploadContent || confirmText !== "RESTORE" || restoring}
              onClick={handleUploadRestore}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-rose-700 hover:bg-rose-800 text-white disabled:opacity-50"
            >
              {restoring ? "Memulihkan..." : "Restore File"}
            </button>
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}
