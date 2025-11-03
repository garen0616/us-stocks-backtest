import { NextResponse } from "next/server";

import { fetchQuote } from "@/lib/yahoo";

export async function GET(_request, { params }) {
  const symbol = params?.symbol?.toString().trim().toUpperCase();

  if (!symbol) {
    return NextResponse.json({ error: "請輸入股票代號。" }, { status: 400 });
  }

  try {
    const quote = await fetchQuote(symbol);
    return NextResponse.json(quote);
  } catch (error) {
    return NextResponse.json(
      { error: error.message ?? "無法取得即時報價。" },
      { status: 502 }
    );
  }
}
