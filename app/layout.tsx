import "./globals.css";

import DashboardLayout from "@/components/layout/DashboardLayout";

export const metadata = {
  title: "InTouch",
  description: "Personal WhatsApp automation to stay connected",
};

import { initializeEngine } from "@/src/engine";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Fallback: Ensure engine boots if instrumentation hook fails in standalone mode
  if (typeof window === "undefined" && process.env.NEXT_RUNTIME === "nodejs") {
    initializeEngine().catch(console.error);
  }

  return (
    <html lang="en">
      <body>
        <DashboardLayout>{children}</DashboardLayout>
      </body>
    </html>
  );
}
