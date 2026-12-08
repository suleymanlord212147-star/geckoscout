import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "GeckoScout AI — Autonomous Solana Research & Monitoring Agent",
  description:
    "Autonomous multi-step Solana market & on-chain research agent grounded 100% in live CoinGecko API, GeckoTerminal, and Solana Mainnet RPC evidence.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-[#070812] text-slate-100">{children}</body>
    </html>
  );
}
