import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { PersistentPortalLayout } from "@/components/SessionContext";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "BMS — Bank Mini SMK Islamiyah",
  description:
    "Sistem Informasi Bank Mini untuk mendukung praktik transaksi perbankan siswa/siswi SMK.",
  icons: {
    icon: [
      { url: "/images/bms-favicon.png", type: "image/png", sizes: "256x256" },
    ],
    shortcut: "/images/bms-favicon.png",
    apple: "/images/bms-favicon.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" className={jakarta.variable}>
      <body className="font-sans antialiased bg-cloud text-slate-900 min-h-screen">
        <PersistentPortalLayout>{children}</PersistentPortalLayout>
      </body>
    </html>
  );
}
