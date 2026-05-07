"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();

  const links = [
    { href: "/", label: "Dashboard", icon: "📊" },
    { href: "/contacts", label: "Contacts", icon: "👥" },
    { href: "/messages", label: "Message Pool", icon: "💬" },
  ];

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  };

  return (
    <aside style={{
      width: "260px",
      background: "var(--bg-surface)",
      borderRight: "1px solid var(--border-color)",
      display: "flex",
      flexDirection: "column",
      padding: "2rem 1rem",
    }}>
      <div style={{ marginBottom: "3rem", paddingLeft: "1rem" }}>
        <h1 style={{ fontSize: "1.5rem", background: "linear-gradient(to right, #60a5fa, #3b82f6)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", margin: 0 }}>
          InTouch
        </h1>
        <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", letterSpacing: "0.05em", textTransform: "uppercase", marginTop: "0.25rem" }}>
          Automation Daemon
        </div>
      </div>

      <nav style={{ flex: 1, display: "flex", flexDirection: "column", gap: "0.5rem" }}>
        {links.map((link) => {
          const isActive = pathname === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.75rem",
                padding: "0.75rem 1rem",
                borderRadius: "8px",
                textDecoration: "none",
                color: isActive ? "white" : "var(--text-secondary)",
                background: isActive ? "var(--accent-primary)" : "transparent",
                fontWeight: isActive ? 500 : 400,
                transition: "all 0.2s",
              }}
            >
              <span style={{ fontSize: "1.2rem" }}>{link.icon}</span>
              {link.label}
            </Link>
          );
        })}
      </nav>

      <div style={{ marginTop: "auto", borderTop: "1px solid var(--border-color)", paddingTop: "1rem" }}>
        <button 
          onClick={handleLogout}
          className="secondary"
          style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem" }}
        >
          <span>🔒</span> Lock Session
        </button>
      </div>
    </aside>
  );
}
