"use client";

import { useEffect, useState } from "react";
import { motion, Variants } from "framer-motion";
import { Activity, Users, Send, AlertTriangle, Calendar } from "lucide-react";

interface Stats {
  activeContacts: number;
  totalContacts: number;
  messagesSent7Days: number;
  pendingSends: number;
  escalatedContacts: number;
  nextPendingMessage?: any;
}

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.1 }
  }
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } }
};

export default function DashboardHome() {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    fetch("/api/dashboard/stats")
      .then((res) => res.json())
      .then((data) => setStats(data));
  }, []);

  if (!stats) return null; // Let PageTransition handle the entry once loaded

  return (
    <div className="pt-2">
      <div className="flex items-center gap-3 mb-8">
        <div className="w-10 h-10 rounded-xl bg-primary-500/20 flex items-center justify-center text-primary-400 border border-primary-500/30">
          <Activity size={20} />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">System Overview</h1>
          <p className="text-slate-400 text-sm">Real-time metrics for your automation engine</p>
        </div>
      </div>

      <motion.div 
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8"
      >
        <motion.div variants={itemVariants} className="glass-panel p-6 border-midnight-600 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <Users size={64} />
          </div>
          <p className="text-slate-400 text-sm font-medium mb-1">Active Contacts</p>
          <p className="text-4xl font-bold text-white tracking-tight">
            {stats.activeContacts}
            <span className="text-lg text-slate-500 ml-1">/ {stats.totalContacts}</span>
          </p>
        </motion.div>

        <motion.div variants={itemVariants} className="glass-panel p-6 border-midnight-600 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <Send size={64} />
          </div>
          <p className="text-slate-400 text-sm font-medium mb-1">Sent (7 Days)</p>
          <p className="text-4xl font-bold text-white tracking-tight">{stats.messagesSent7Days}</p>
        </motion.div>

        <motion.div variants={itemVariants} className="glass-panel p-6 border-midnight-600 relative overflow-hidden group">
          <p className="text-slate-400 text-sm font-medium mb-1">Pending Sends</p>
          <p className="text-4xl font-bold text-white tracking-tight">{stats.pendingSends}</p>
        </motion.div>

        <motion.div 
          variants={itemVariants} 
          className={`glass-panel p-6 relative overflow-hidden group ${
            stats.escalatedContacts > 0 ? "border-amber-500/30 bg-amber-500/5 shadow-[0_0_30px_rgba(245,158,11,0.1)]" : "border-midnight-600"
          }`}
        >
          {stats.escalatedContacts > 0 && (
            <motion.div 
              className="absolute top-4 right-4 text-amber-500"
              animate={{ opacity: [1, 0.5, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              <AlertTriangle size={24} />
            </motion.div>
          )}
          <p className={`${stats.escalatedContacts > 0 ? "text-amber-400/80" : "text-slate-400"} text-sm font-medium mb-1`}>
            Needs Attention
          </p>
          <p className={`text-4xl font-bold tracking-tight ${stats.escalatedContacts > 0 ? "text-amber-400" : "text-white"}`}>
            {stats.escalatedContacts}
          </p>
        </motion.div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="glass-panel p-6 border-midnight-600"
      >
        <h3 className="mb-6 text-lg font-medium text-white flex items-center gap-2">
          <Calendar size={18} className="text-primary-400" />
          Upcoming Schedule
        </h3>
        {stats.nextPendingMessage ? (
          <div className="flex items-center justify-between bg-midnight-950/50 border border-midnight-600 p-5 rounded-xl">
            <div>
              <div className="font-medium text-white mb-1 flex items-center gap-2">
                <Users size={14} className="text-slate-400"/>
                {stats.nextPendingMessage.contact.name}
              </div>
              <div className="text-slate-400 text-sm italic">
                "{stats.nextPendingMessage.content}"
              </div>
            </div>
            <div className="badge bg-primary-500/10 text-primary-400 border-primary-500/20 px-4 py-2">
              {new Date(stats.nextPendingMessage.scheduledAt).toLocaleString([], {
                month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
              })}
            </div>
          </div>
        ) : (
          <div className="text-center py-8 text-slate-500 border border-midnight-600 border-dashed rounded-xl">
            No messages are currently scheduled. The engine will pick up inactive contacts on the next scan.
          </div>
        )}
      </motion.div>
    </div>
  );
}
