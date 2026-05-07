"use client";

import { usePathname } from "next/navigation";
import Sidebar from "./Sidebar";
import ConnectionBanner from "./ConnectionBanner";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  // If we are on the login page, render standard layout without sidebar
  if (pathname === "/login") {
    return <>{children}</>;
  }

  return (
    <div className="app-layout">
      <Sidebar />
      <main className="main-content">
        <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
          <ConnectionBanner />
          <div className="animate-fade-in">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
