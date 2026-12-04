import type { Metadata } from "next";
import "./globals.css";
import { TerminalProvider } from "@/context/TerminalContext";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "FINVEST AI Enterprise — Indian Financial Intelligence Terminal",
  description: "AI-powered NSE & BSE stock research, multi-factor scoring, ML forecasting, SIP/MF & IPO intelligence, portfolio risk, and strategy backtesting.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body>
        <TerminalProvider>
          <AppShell>{children}</AppShell>
        </TerminalProvider>
      </body>
    </html>
  );
}
