import "./globals.css";

export const metadata = {
  title: "US Stocks Backtest",
  description: "Run quick SMA backtests on US stocks."
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="bg-slate-950 text-slate-100 min-h-screen">
        {children}
      </body>
    </html>
  );
}
