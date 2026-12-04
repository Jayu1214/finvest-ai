"use client";
import React from "react";
import { StockResearchWorkspace } from "@/components/modules/StockResearchWorkspace";

export default function CompanyWorkspacePage({ params }: { params: { symbol: string } }) {
  return <StockResearchWorkspace symbolOverride={params.symbol} mode="full" />;
}
