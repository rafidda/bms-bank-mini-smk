"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ClientUser, useSession } from "./SessionContext";

export type { ClientUser };

/**
 * Lightweight role guard wrapper.
 * Sidebar & Header kini persisten di RootLayout (zero flicker saat pindah menu!).
 */
export function AppShell({
  children,
  allowedRoles,
}: {
  children: React.ReactNode;
  allowedRoles?: ClientUser["role"][];
}) {
  const { user, loading } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (loading || !user) return;
    if (allowedRoles && !allowedRoles.includes(user.role)) {
      if (user.role === "ADMIN") router.replace("/admin/dashboard");
      else if (user.role === "GURU_PEMBINA") router.replace("/guru/dashboard");
      else router.replace("/teller/dashboard");
    }
  }, [loading, user, allowedRoles, router]);

  if (!user) return null;
  if (allowedRoles && !allowedRoles.includes(user.role)) return null;

  return <>{children}</>;
}
