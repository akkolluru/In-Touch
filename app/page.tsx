"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

export default function DashboardPage() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/dashboard/stats")
      .then(res => res.json())
      .then(data => setStats(data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div style={{ padding: "2rem" }}>Loading dashboard...</div>;
  }

  return (
    <div>
      <h1 className="mb-8">Overview</h1>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: "1.5rem", marginBottom: "2rem" }}>
        <div className="glass-panel" style={{ padding: "1.5rem" }}>
          <div style={{ color: "var(--text-muted)", fontSize: "0.875rem", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.5rem" }}>
            Total Contacts
          </div>
          <div style={{ fontSize: "2.5rem", fontWeight: 700, color: "var(--accent-primary)" }}>
            {stats?.totalContacts || 0}
          </div>
        </div>

        <div className="glass-panel" style={{ padding: "1.5rem" }}>
          <div style={{ color: "var(--text-muted)", fontSize: "0.875rem", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.5rem" }}>
            Automated Sends (7 Days)
          </div>
          <div style={{ fontSize: "2.5rem", fontWeight: 700, color: "var(--accent-success)" }}>
            {stats?.messagesSentThisWeek || 0}
          </div>
        </div>

        <div className="glass-panel" style={{ padding: "1.5rem", border: stats?.escalatedContacts > 0 ? "1px solid rgba(245, 158, 11, 0.4)" : undefined }}>
          <div style={{ color: "var(--text-muted)", fontSize: "0.875rem", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.5rem" }}>
            Needs Attention
          </div>
          <div style={{ fontSize: "2.5rem", fontWeight: 700, color: stats?.escalatedContacts > 0 ? "var(--accent-warning)" : "var(--text-primary)" }}>
            {stats?.escalatedContacts || 0}
          </div>
          {stats?.escalatedContacts > 0 && (
             <div style={{ fontSize: "0.875rem", marginTop: "0.5rem", color: "var(--accent-warning)" }}>
               Contacts have not replied to multiple messages!
             </div>
          )}
        </div>
      </div>

      <div className="glass-panel" style={{ padding: "1.5rem" }}>
        <h3 className="mb-4">Upcoming Schedule</h3>
        {stats?.nextPendingMessage ? (
          <div className="flex items-center justify-between" style={{ background: "rgba(255,255,255,0.03)", padding: "1rem", borderRadius: "8px" }}>
            <div>
              <div style={{ fontWeight: 500, marginBottom: "0.25rem" }}>
                To: {stats.nextPendingMessage.contact.name}
              </div>
              <div style={{ color: "var(--text-secondary)", fontSize: "0.875rem", fontStyle: "italic" }}>
                "{stats.nextPendingMessage.content}"
              </div>
            </div>
            <div className="badge" style={{ background: "rgba(59,130,246,0.1)", color: "var(--accent-primary)" }}>
              {new Date(stats.nextPendingMessage.scheduledAt).toLocaleString()}
            </div>
          </div>
        ) : (
          <p>No messages currently scheduled.</p>
        )}
      </div>
    </div>
  );
}
