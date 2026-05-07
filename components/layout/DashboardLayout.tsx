"use client";

import { usePathname } from "next/navigation";
import TopNav from "./TopNav";
import ConnectionBanner from "./ConnectionBanner";
import { PageTransition } from "./PageTransition";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  // If we are on the login page, render standard layout without sidebar
  if (pathname === "/login") {
    return <>{children}</>;
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-midnight-950">
      <TopNav />
      <main className="flex-1 overflow-y-auto relative z-0">
        <div className="max-w-[1600px] w-full mx-auto p-8 lg:p-12">
          <ConnectionBanner />
          <div key={pathname}>
            <PageTransition>
              {children}
            </PageTransition>
          </div>
        </div>
      </main>
    </div>
  );
}
