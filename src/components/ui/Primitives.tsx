"use client";

import React from "react";
import { X } from "lucide-react";

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          {title}
        </h1>
        {subtitle && (
          <p className="text-sm text-slate-500 mt-0.5">{subtitle}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  subtext,
  icon,
  tone = "tosca",
}: {
  label: string;
  value: string | number;
  subtext?: string;
  icon: React.ReactNode;
  tone?: "tosca" | "butter" | "emerald" | "coral" | "slate";
}) {
  const toneClasses: Record<string, string> = {
    tosca: "bg-tosca-pastel text-tosca",
    butter: "bg-butter-pastel text-butter-text",
    emerald: "bg-emerald-100 text-emerald-800",
    coral: "bg-rose-100 text-rose-800",
    slate: "bg-slate-100 text-slate-700",
  };

  return (
    <div className="bg-white border border-mist rounded-xl p-5 flex items-start justify-between gap-4 shadow-[0_1px_2px_rgba(11,59,54,0.04)] bms-card-interactive relative overflow-hidden group">
      <img
        src="/images/bms-logo.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute -right-4 -bottom-4 w-20 h-20 object-contain opacity-[0.035] group-hover:opacity-[0.08] group-hover:scale-105 transition-all duration-300 mix-blend-multiply"
      />
      <div className="min-w-0 relative z-10">
        <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
          {label}
        </p>
        <p className="text-2xl font-semibold text-slate-900 mt-1.5 tabular-nums truncate">
          {value}
        </p>
        {subtext && (
          <p className="text-xs text-slate-500 mt-1 truncate">{subtext}</p>
        )}
      </div>
      <div className={`p-2.5 rounded-lg shrink-0 relative z-10 ${toneClasses[tone]}`}>
        {icon}
      </div>
    </div>
  );
}

export function StatusBadge({
  status,
  label,
}: {
  status: string;
  label?: string;
}) {
  const s = status.toUpperCase();
  let cls = "bg-slate-100 text-slate-700 border-slate-200";
  if (["ACTIVE", "OPEN", "POSTED", "APPROVED", "DEPOSIT", "DAILY_AUTO"].includes(s)) {
    cls = "bg-emerald-50 text-emerald-800 border-emerald-200";
  } else if (["PENDING", "PENDING_CLOSE", "BANK_PLACEMENT", "BANK_WITHDRAWAL", "PRE_RESTORE"].includes(s)) {
    cls = "bg-butter-pastel text-butter-text border-butter-border";
  } else if (["REVERSED", "REJECTED", "CLOSED", "FROZEN", "INACTIVE", "EXPIRED", "WITHDRAWAL", "REVERSAL"].includes(s)) {
    cls = "bg-rose-50 text-rose-800 border-rose-200";
  } else if (["MANUAL", "REKTUP_TRANSFER"].includes(s)) {
    cls = "bg-tosca-pastel text-tosca border-teal-200";
  }

  return (
    <span
      className={`inline-flex items-center justify-center text-center whitespace-nowrap px-2.5 py-0.5 rounded-full text-[11px] font-semibold leading-tight border ${cls}`}
    >
      {label ?? status}
    </span>
  );
}

export function AlertBanner({
  type = "info",
  message,
  onClose,
}: {
  type?: "success" | "error" | "warning" | "info";
  message: string;
  onClose?: () => void;
}) {
  const styles = {
    success: "bg-emerald-50 border-emerald-200 text-emerald-900",
    error: "bg-rose-50 border-rose-200 text-rose-900",
    warning: "bg-butter-pastel border-butter-border text-butter-text",
    info: "bg-tosca-pastel border-teal-200 text-emeraldDeep",
  };
  return (
    <div
      className={`rounded-xl border px-4 py-3 text-sm flex items-start justify-between gap-3 mb-5 ${styles[type]}`}
    >
      <span>{message}</span>
      {onClose && (
        <button onClick={onClose} className="opacity-60 hover:opacity-100">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidth = "max-w-lg",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
      <div
        className={`glass-card border border-mist rounded-2xl w-full ${maxWidth} shadow-xl max-h-[90vh] overflow-y-auto`}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-mist">
          <h3 className="text-base font-semibold text-slate-900">{title}</h3>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}
