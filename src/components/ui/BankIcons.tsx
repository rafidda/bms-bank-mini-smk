"use client";

import React from "react";

/**
 * Custom Duotone Multi-Layer SVG Icons khusus BMS SMK Islamiyah.
 * Memberikan dimensi warna tosca, emerald, dan emas hangat agar dashboard terlihat hidup & khas perbankan.
 */
export function VaultIcon({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className}>
      <rect x="4" y="6" width="24" height="20" rx="4" fill="#CCFBF1" stroke="#0F766E" strokeWidth="1.8" />
      <rect x="8" y="10" width="16" height="12" rx="2" fill="#FFFFFF" stroke="#0B3B36" strokeWidth="1.4" />
      <circle cx="16" cy="16" r="3.5" fill="#FDE68A" stroke="#0F766E" strokeWidth="1.6" />
      <path d="M16 12.5V10.5M16 21.5V19.5M12.5 16H10.5M21.5 16H19.5" stroke="#0B3B36" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M9 26V28M23 26V28" stroke="#0B3B36" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function CashStackIcon({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className}>
      <rect x="5" y="12" width="22" height="14" rx="3" fill="#DCFCE7" stroke="#0F766E" strokeWidth="1.8" />
      <rect x="3" y="8" width="22" height="14" rx="3" fill="#FFFFFF" stroke="#0B3B36" strokeWidth="1.8" />
      <circle cx="14" cy="15" r="3.5" fill="#99F6E4" stroke="#0F766E" strokeWidth="1.5" />
      <path d="M7 12H8M20 18H21" stroke="#D97706" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function BankBuildingIcon({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className}>
      <path d="M4 12L16 5L28 12H4Z" fill="#FEF9C3" stroke="#0B3B36" strokeWidth="1.8" strokeLinejoin="round" />
      <rect x="6" y="12" width="20" height="12" fill="#E6F7F5" />
      <path d="M9 12V24M14 12V24M18 12V24M23 12V24" stroke="#0F766E" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="4" y="24" width="24" height="3" rx="1.5" fill="#0B3B36" />
      <circle cx="16" cy="9" r="1.4" fill="#D97706" />
    </svg>
  );
}

export function CustomersGroupIcon({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className}>
      <circle cx="12.5" cy="11" r="4.2" fill="#CCFBF1" stroke="#0B3B36" strokeWidth="1.8" />
      <path d="M5 25C5 20.8 8.3 18 12.5 18C16.7 18 20 20.8 20 25" fill="#E6F7F5" stroke="#0F766E" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="22" cy="12.5" r="3" fill="#FEF9C3" stroke="#0F766E" strokeWidth="1.5" />
      <path d="M21 18.5C24.2 18.7 26.8 21 27 24.5" stroke="#0B3B36" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function DepositFlowIcon({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className}>
      <circle cx="16" cy="16" r="12" fill="#DCFCE7" stroke="#0F766E" strokeWidth="1.8" />
      <path d="M16 10V21M16 21L11.5 16.5M16 21L20.5 16.5" stroke="#0B3B36" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function WithdrawFlowIcon({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className}>
      <circle cx="16" cy="16" r="12" fill="#FFE4E6" stroke="#BE123C" strokeWidth="1.8" />
      <path d="M16 22V11M16 11L11.5 15.5M16 11L20.5 15.5" stroke="#9F1239" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ReversalShieldIcon({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className}>
      <path d="M16 4L26 8V15.5C26 21.5 21.8 26.2 16 28C10.2 26.2 6 21.5 6 15.5V8L16 4Z" fill="#FEF9C3" stroke="#854D0E" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M12.5 15.5A4 4 0 1 1 16 19.5M12.5 15.5L10.5 13.5M12.5 15.5L14.8 13.8" stroke="#0B3B36" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function BackupCloudIcon({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className}>
      <path d="M9 23H23C25.8 23 28 20.8 28 18C28 15.4 26 13.3 23.5 13C22.8 9.6 19.8 7 16.2 7C12.2 7 9 10.1 8.8 14C6.1 14.4 4 16.7 4 19.5C4 21.5 6.2 23 9 23Z" fill="#E6F7F5" stroke="#0F766E" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M16 13V20M16 20L13 17M16 20L19 17" stroke="#0B3B36" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ClockAlertIcon({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className}>
      <circle cx="16" cy="16" r="11.5" fill="#FFE4E6" stroke="#BE123C" strokeWidth="1.8" />
      <path d="M16 10V16.5L20 19" stroke="#881337" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
