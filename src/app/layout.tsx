import type { Metadata } from "next";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { ToastProvider } from "@/components/shared/ToastProvider";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: "Log Book",
  description: "Catatan pekerjaan harian talent Padepokan",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>
        <ToastProvider>
          <AuthProvider>{children}</AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
