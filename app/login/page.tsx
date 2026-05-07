"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });

      if (res.ok) {
        router.push("/");
      } else {
        const data = await res.json();
        setError(data.error || "Login failed");
      }
    } catch (err) {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-layout" style={{ justifyContent: "center", alignItems: "center", background: "var(--bg-base)" }}>
      <div className="glass-panel animate-fade-in" style={{ padding: "3rem", width: "100%", maxWidth: "400px", textAlign: "center" }}>
        
        <div style={{ marginBottom: "2rem" }}>
          <h1 style={{ fontSize: "2.5rem", background: "linear-gradient(to right, #60a5fa, #3b82f6)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", marginBottom: "0.5rem" }}>
            InTouch
          </h1>
          <p>Personal WhatsApp Automation</p>
        </div>

        <form onSubmit={handleLogin} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div>
            <input
              type="password"
              placeholder="Enter Dashboard PIN"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              style={{ textAlign: "center", letterSpacing: "0.5em", fontSize: "1.2rem", padding: "1rem" }}
              autoFocus
            />
          </div>
          
          {error && (
            <div style={{ color: "var(--accent-danger)", fontSize: "0.875rem", background: "rgba(239, 68, 68, 0.1)", padding: "0.5rem", borderRadius: "4px" }}>
              {error}
            </div>
          )}

          <button type="submit" disabled={loading} style={{ padding: "1rem", fontSize: "1.1rem" }}>
            {loading ? "Authenticating..." : "Unlock Dashboard"}
          </button>
        </form>

      </div>
      
      {/* Background decoration */}
      <div style={{
        position: "absolute",
        width: "600px",
        height: "600px",
        background: "radial-gradient(circle, rgba(59,130,246,0.15) 0%, rgba(15,23,42,0) 70%)",
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
        zIndex: -1,
        pointerEvents: "none"
      }} />
    </div>
  );
}
