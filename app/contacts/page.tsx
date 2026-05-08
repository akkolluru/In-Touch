"use client";

import { useEffect, useState } from "react";
import { Contact } from "@prisma/client";
import { ContactStatus } from "@/src/types";
import { motion, AnimatePresence, Variants } from "framer-motion";
import { Users, UserPlus, Play, Pause, Bell, CheckCircle2, Phone, Clock, MessageCircle, MoreVertical } from "lucide-react";
import { cn } from "@/src/lib/utils";
import { ContactModal } from "@/components/contacts/ContactModal";

export default function ContactsPage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [newPhone, setNewPhone] = useState("");
  const [newName, setNewName] = useState("");
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);

  const fetchContacts = async () => {
    const res = await fetch("/api/contacts");
    const data = await res.json();
    setContacts(data);
  };

  useEffect(() => {
    fetchContacts();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch("/api/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName, phone: newPhone }),
    });
    setNewName("");
    setNewPhone("");
    fetchContacts();
  };

  const handleTogglePause = async (id: string, currentlyPaused: boolean) => {
    await fetch(`/api/contacts/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "pause", paused: !currentlyPaused }),
    });
    fetchContacts();
  };

  const handleResetEscalation = async (id: string) => {
    await fetch(`/api/contacts/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "resetEscalation" }),
    });
    fetchContacts();
  };

  const [testingId, setTestingId] = useState<string | null>(null);

  const handleTestConnection = async (id: string) => {
    setTestingId(id);
    try {
      const res = await fetch(`/api/contacts/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "testMessage" }),
      });
      if (!res.ok) {
        const data = await res.json();
        alert(`${data.error}`);
      } else {
        alert("Test message sent successfully!");
      }
    } finally {
      setTestingId(null);
    }
  };

  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.1 }
    }
  };

  const cardVariants: Variants = {
    hidden: { opacity: 0, y: 20, scale: 0.95 },
    show: { opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 400, damping: 30 } }
  };

  return (
    <div className="pt-2">
      <div className="flex items-center gap-3 mb-8">
        <div className="w-10 h-10 rounded-xl bg-primary-500/20 flex items-center justify-center text-primary-400 border border-primary-500/30">
          <Users size={20} />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">Contact Directory</h1>
          <p className="text-slate-400 text-sm">Manage who the engine actively monitors</p>
        </div>
      </div>

      <div className="glass-panel p-6 mb-10 border-midnight-600">
        <h3 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
          <UserPlus size={18} className="text-primary-400" />
          Track New Contact
        </h3>
        <form onSubmit={handleAdd} className="flex gap-4">
          <input
            type="text"
            placeholder="Name (e.g. John Doe)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            required
            className="flex-1"
          />
          <input
            type="text"
            placeholder="Phone Number (+1...)"
            value={newPhone}
            onChange={(e) => setNewPhone(e.target.value)}
            required
            className="flex-1"
          />
          <motion.button 
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            type="submit"
            className="whitespace-nowrap shadow-none"
          >
            <UserPlus size={18} />
            Add Contact
          </motion.button>
        </form>
      </div>

      <motion.div 
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6"
      >
        <AnimatePresence>
          {contacts.map((contact) => (
            <motion.div
              key={contact.id}
              variants={cardVariants}
              layout
              className={cn(
                "glass-panel p-6 border transition-all duration-300 relative group",
                contact.status === ContactStatus.ESCALATED 
                  ? "border-amber-500/40 bg-amber-500/5" 
                  : contact.status === ContactStatus.PAUSED
                  ? "border-midnight-600 opacity-70"
                  : "border-midnight-600 hover:border-primary-500/30"
              )}
            >
              <button 
                onClick={() => setSelectedContact(contact)}
                className="absolute top-4 right-4 w-8 h-8 p-0 inline-flex items-center justify-center bg-transparent border-transparent shadow-none text-slate-500 hover:text-white hover:bg-white/5 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
              >
                <MoreVertical size={18} />
              </button>

              <div className="flex justify-between items-start mb-4 pr-10">
                <div>
                  <h3 className="text-xl font-bold text-white mb-1">{contact.name}</h3>
                  <div className="flex items-center gap-2 text-slate-400 text-sm">
                    <Phone size={14} />
                    {contact.phone}
                  </div>
                </div>
              </div>
              
              <div className="mb-4">
                <div className={cn(
                  "badge",
                  contact.status === ContactStatus.ACTIVE && "active",
                  contact.status === ContactStatus.PAUSED && "paused",
                  contact.status === ContactStatus.ESCALATED && "escalated"
                )}>
                  {contact.status}
                </div>
              </div>

              <div className="space-y-2 mb-6">
                <div className="flex items-center gap-2 text-sm text-slate-400">
                  <Clock size={14} className="text-primary-400" />
                  <span>Last Active: {contact.lastActivityAt ? new Date(contact.lastActivityAt).toLocaleDateString() : "Never"}</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-slate-400">
                  <MessageCircle size={14} className="text-emerald-400" />
                  <span>Unanswered: {contact.unansweredCount}</span>
                </div>
              </div>

              <div className="flex gap-2 pt-4 border-t border-midnight-600">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => handleTogglePause(contact.id, contact.status === "PAUSED")}
                  className={cn(
                    "flex-1 px-3 py-2 text-sm rounded-lg border font-medium flex items-center justify-center gap-2 transition-all shadow-none",
                    contact.status === ContactStatus.PAUSED 
                      ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20"
                      : "bg-rose-500/10 text-rose-400 border-rose-500/20 hover:bg-rose-500/20"
                  )}
                >
                  {contact.status === ContactStatus.PAUSED ? <><Play size={16}/> Resume</> : <><Pause size={16}/> Pause</>}
                </motion.button>

                <motion.button
                  whileHover={testingId === contact.id ? {} : { scale: 1.05 }}
                  whileTap={testingId === contact.id ? {} : { scale: 0.95 }}
                  onClick={() => handleTestConnection(contact.id)}
                  disabled={testingId === contact.id}
                  className={cn(
                    "flex-1 px-3 py-2 text-sm rounded-lg border font-medium flex items-center justify-center gap-2 transition-all shadow-none",
                    testingId === contact.id 
                      ? "border-slate-500/20 bg-slate-500/10 text-slate-400 cursor-not-allowed" 
                      : "border-primary-500/20 bg-primary-500/10 text-primary-400 hover:bg-primary-500/20"
                  )}
                >
                  <Bell size={16} className={testingId === contact.id ? "animate-pulse" : ""} /> 
                  {testingId === contact.id ? "Connecting..." : "Test"}
                </motion.button>
                
                {contact.status === ContactStatus.ESCALATED && (
                  <motion.button
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => handleResetEscalation(contact.id)}
                    className="flex-[1.5] px-3 py-2 text-sm rounded-lg border border-amber-500/30 bg-amber-500/20 text-amber-400 font-medium flex items-center justify-center gap-2 hover:bg-amber-500/30 transition-all shadow-none"
                  >
                    <CheckCircle2 size={16} /> Resolve
                  </motion.button>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>
      
      <ContactModal 
        isOpen={!!selectedContact} 
        onClose={() => setSelectedContact(null)} 
        contact={selectedContact} 
        onUpdate={fetchContacts} 
      />
    </div>
  );
}
