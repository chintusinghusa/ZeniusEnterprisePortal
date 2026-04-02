import type { ReactNode } from "react";
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Zenius Enterprise Portal",
  description:
    "Modular enterprise workspace for Zenius employees with Microsoft SSO, Supabase-backed features, and extensible integrations."
};

export default function RootLayout({
  children
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
