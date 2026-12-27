import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";

const inter = Inter({
  variable: "--font-brand",
  subsets: ["latin", "cyrillic"],
});

export const metadata: Metadata = {
  title: "Платёжный календарь",
  description: "Внеси платежи, поступления и остатки — получи платёжный календарь в Excel",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <SiteHeader />
        <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">{children}</main>
        {/* ID деплоя: по нему видно, что отвечает именно новая сборка. */}
        <footer className="px-4 py-3 text-center text-xs break-all text-muted-foreground">
          Сборка: {process.env.VERCEL_DEPLOYMENT_ID ?? "local"}
        </footer>
      </body>
    </html>
  );
}
