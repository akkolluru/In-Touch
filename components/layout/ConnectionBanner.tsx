"use client";

import { useEffect, useState } from "react";
import QRCode from "react-qr-code";

export default function ConnectionBanner() {
  const [status, setStatus] = useState<"connecting" | "connected" | "disconnected" | "qr">("connecting");
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [phone, setPhone] = useState<string | null>(null);
  const [disconnectReason, setDisconnectReason] = useState<string | null>(null);

  useEffect(() => {
    // We connect to the SSE endpoint to stream events
    const eventSource = new EventSource("/api/whatsapp/events");

    eventSource.addEventListener("status", (e) => {
      const data = JSON.parse(e.data);
      if (data.connected) {
        setStatus("connected");
        setPhone(data.phone);
        setQrCode(null);
      } else {
        setStatus("disconnected");
      }
    });

    eventSource.addEventListener("qr", (e) => {
      const data = JSON.parse(e.data);
      setStatus("qr");
      setQrCode(data.qr);
    });

    eventSource.addEventListener("disconnected", (e) => {
      const data = JSON.parse(e.data);
      setStatus("disconnected");
      setDisconnectReason(data.reason);
      setPhone(null);
      setQrCode(null);
    });

    eventSource.addEventListener("error", () => {
      // Reconnection handled automatically by browser EventSource
      if (status !== "disconnected" && status !== "qr") {
         // Keep current status unless it completely fails
      }
    });

    return () => {
      eventSource.close();
    };
  }, []);

  if (status === "connecting") {
    return null; // hide until we know the status
  }

  return (
    <div className="glass-panel mb-8" style={{ padding: "1.5rem" }}>
      <div className="flex items-center justify-between">
        <div>
          <h2 className="mb-2">WhatsApp Connection</h2>
          
          <div className="flex items-center gap-2">
            <span className={`status-dot ${status === "connected" ? "connected" : "disconnected"}`}></span>
            <span style={{ color: status === "connected" ? "var(--accent-success)" : "var(--accent-warning)", fontWeight: 500 }}>
              {status === "connected" ? `Connected as ${phone}` : 
               status === "qr" ? "Action Required: Scan QR Code" : 
               "Disconnected"}
            </span>
          </div>
          
          {disconnectReason && status === "disconnected" && (
            <p className="mt-4" style={{ fontSize: "0.875rem", color: "var(--accent-danger)" }}>
              Reason: {disconnectReason}
            </p>
          )}
        </div>

        {status === "qr" && qrCode && (
          <div style={{ background: "white", padding: "1rem", borderRadius: "8px" }} className="animate-fade-in">
            <QRCode value={qrCode} size={150} />
            <p style={{ color: "#333", fontSize: "0.75rem", marginTop: "0.5rem", textAlign: "center", fontWeight: "bold" }}>
              Scan with WhatsApp
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
