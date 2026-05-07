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
    <div className="flex h-screen items-center justify-center bg-slate-900 relative z-0">
      <div className="glass-panel animate-fade-in p-12 w-full max-w-md text-center relative z-10">
        
        <div className="mb-8">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-400 to-blue-600 bg-clip-text text-transparent mb-2">
            InTouch
          </h1>
          <p className="text-slate-400">Personal WhatsApp Automation</p>
        </div>

        <form onSubmit={handleLogin} className="flex flex-col gap-4">
          <div>
            <input
              type="password"
              placeholder="Enter Dashboard PIN"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              className="text-center tracking-[0.5em] text-lg"
              autoFocus
            />
          </div>
          
          {error && (
            <div className="text-red-500 text-sm bg-red-500/10 p-2 rounded">
              {error}
            </div>
          )}

          <button type="submit" disabled={loading} className="py-4 text-lg">
            {loading ? "Authenticating..." : "Unlock Dashboard"}
          </button>
        </form>

      </div>
      
      {/* Background decoration */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-[radial-gradient(circle,rgba(59,130,246,0.15)_0%,rgba(15,23,42,0)_70%)] -z-10 pointer-events-none" />
    </div>
  );
}
