"use client";

import { useEffect, useState } from "react";
import QRCode from "react-qr-code";
import { motion } from "framer-motion";
import { Wifi, WifiOff, QrCode } from "lucide-react";
import { Modal } from "../ui/Modal";

export default function ConnectionBanner() {
  const [status, setStatus] = useState<"connecting" | "connected" | "disconnected" | "qr">("connecting");
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [phone, setPhone] = useState<string | null>(null);
  const [disconnectReason, setDisconnectReason] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const res = await fetch("/api/whatsapp/status");
        if (res.ok) {
          const data = await res.json();
          if (data.status === "booting") {
            setStatus("connecting");
            setIsModalOpen(false);
          } else if (data.status === "connected") {
            setStatus("connected");
            setPhone(data.phone ?? null);
            setQrCode(null);
            setIsModalOpen(false);
          } else if (data.status === "qr") {
            setQrCode(data.qr);
            setStatus((prev) => {
              if (prev !== "qr") setIsModalOpen(true);
              return "qr";
            });
          } else {
            setStatus("disconnected");
            setQrCode(null);
            setIsModalOpen(false);
          }
        }
      } catch (err) {
        // Ignore fetch errors to avoid flashing
      }
    };

    fetchStatus();
    const interval = setInterval(fetchStatus, 3000);

    return () => clearInterval(interval);
  }, []);

  if (status === "connecting") return null;

  return (
    <>
      <div className="glass-panel mb-8 p-5 flex items-center justify-between border-white/5 bg-midnight-800/40">
        <div className="flex items-center gap-4">
          
          <div className="relative flex items-center justify-center">
            {status === "connected" ? (
              <>
                <motion.div 
                  className="absolute inset-0 rounded-full bg-emerald-500/20 blur-md"
                  animate={{ scale: [1, 1.5, 1], opacity: [0.5, 0.8, 0.5] }}
                  transition={{ duration: 2, repeat: Infinity }}
                />
                <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400 relative z-10 border border-emerald-500/30">
                  <Wifi size={20} />
                </div>
              </>
            ) : status === "qr" ? (
              <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400 border border-blue-500/30">
                <QrCode size={20} />
              </div>
            ) : (
              <div className="w-10 h-10 rounded-full bg-rose-500/20 flex items-center justify-center text-rose-400 border border-rose-500/30">
                <WifiOff size={20} />
              </div>
            )}
          </div>

          <div>
            <h2 className="text-lg font-semibold text-white tracking-tight leading-none mb-1">
              WhatsApp Engine
            </h2>
            <div className="flex items-center gap-2">
              <span className={`text-sm font-medium ${
                status === "connected" ? "text-emerald-400" : 
                status === "qr" ? "text-blue-400" : "text-rose-400"
              }`}>
                {status === "connected" ? `Active Tunnel${phone ? ` • ${phone}` : ""}` : 
                 status === "qr" ? "Action Required: Authentication" : 
                 "Disconnected"}
              </span>
            </div>
            {disconnectReason && status === "disconnected" && (
              <p className="text-xs text-rose-500 mt-1">Reason: {disconnectReason}</p>
            )}
          </div>
        </div>

        {status === "qr" && (
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setIsModalOpen(true)}
            className="bg-blue-500/10 text-blue-400 border border-blue-500/30 hover:bg-blue-500/20 px-4 py-2 rounded-lg text-sm font-medium shadow-none"
          >
            Show QR Code
          </motion.button>
        )}
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)}>
        <div className="p-8 flex flex-col items-center justify-center">
          <div className="w-16 h-16 rounded-2xl bg-blue-500/20 flex items-center justify-center text-blue-400 mb-6 border border-blue-500/30 shadow-[0_0_30px_rgba(59,130,246,0.3)]">
            <QrCode size={32} />
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Scan QR Code</h2>
          <p className="text-slate-400 text-center mb-8 text-sm">
            Open WhatsApp on your phone and link a device to start the automation engine.
          </p>
          
          <div className="bg-white p-4 rounded-2xl shadow-xl">
            {qrCode && <QRCode value={qrCode} size={200} />}
          </div>
        </div>
      </Modal>
    </>
  );
}
