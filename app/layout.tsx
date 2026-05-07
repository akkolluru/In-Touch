import "./globals.css";

import DashboardLayout from "@/components/layout/DashboardLayout";

export const metadata = {
  title: "InTouch",
  description: "Personal WhatsApp automation to stay connected",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <DashboardLayout>{children}</DashboardLayout>
      </body>
    </html>
  );
}
