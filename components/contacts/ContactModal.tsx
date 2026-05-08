"use client";

import { useEffect, useState } from "react";
import { Contact, Message } from "@prisma/client";
import { Modal } from "../ui/Modal";
import { motion } from "framer-motion";
import { Trash2, Save, MessageSquarePlus, Check, X, CheckSquare, Square } from "lucide-react";

interface ContactModalProps {
  contact: Contact | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdate: () => void;
}

export function ContactModal({ contact, isOpen, onClose, onUpdate }: ContactModalProps) {
  const [activeTab, setActiveTab] = useState<"details" | "pool">("details");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [inactivityDaysOverride, setInactivityDaysOverride] = useState("");
  
  const [globalMessages, setGlobalMessages] = useState<Message[]>([]);
  const [assignedIds, setAssignedIds] = useState<Set<string>>(new Set());
  const [isLoadingPool, setIsLoadingPool] = useState(false);

  useEffect(() => {
    if (contact && isOpen) {
      setName(contact.name);
      setPhone(contact.phone);
      // @ts-ignore - inactivityDaysOverride might not be in the generated Prisma client type yet without a restart, but it's safe
      setInactivityDaysOverride(contact.inactivityDaysOverride ? contact.inactivityDaysOverride.toString() : "");
      setActiveTab("details");
      if (activeTab === "pool") {
        fetchPoolData();
      }
    }
  }, [contact, isOpen]);

  useEffect(() => {
    if (activeTab === "pool" && contact) {
      fetchPoolData();
    }
  }, [activeTab]);

  const fetchPoolData = async () => {
    if (!contact) return;
    setIsLoadingPool(true);
    try {
      const globalRes = await fetch("/api/messages");
      const globalData = await globalRes.json();
      setGlobalMessages(globalData);

      const personalRes = await fetch(`/api/contacts/${contact.id}/pool`);
      const personalData = await personalRes.json();
      
      const assigned = new Set<string>();
      personalData.forEach((cm: any) => assigned.add(cm.messageId));
      setAssignedIds(assigned);
    } finally {
      setIsLoadingPool(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contact) return;
    
    await fetch(`/api/contacts/${contact.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "edit", name, phone, inactivityDaysOverride }),
    });
    onUpdate();
    onClose();
  };

  const handleDelete = async () => {
    if (!contact) return;
    if (!confirm("Are you sure you want to delete this contact and all their logs?")) return;
    
    await fetch(`/api/contacts/${contact.id}`, { method: "DELETE" });
    onUpdate();
    onClose();
  };

  const toggleAssignment = async (messageId: string) => {
    if (!contact) return;
    
    const isAssigned = assignedIds.has(messageId);
    
    if (isAssigned) {
      await fetch(`/api/contacts/${contact.id}/pool?messageId=${messageId}`, { method: "DELETE" });
      const next = new Set(assignedIds);
      next.delete(messageId);
      setAssignedIds(next);
    } else {
      await fetch(`/api/contacts/${contact.id}/pool`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId }),
      });
      const next = new Set(assignedIds);
      next.add(messageId);
      setAssignedIds(next);
    }
  };

  const toggleAll = async () => {
    if (!contact) return;
    
    const allSelected = globalMessages.every(msg => assignedIds.has(msg.id));
    
    if (allSelected) {
      // Deselect all - do sequentially or Promise.all. For simplicity, just use the endpoint for each
      await Promise.all(globalMessages.map(msg => 
        fetch(`/api/contacts/${contact.id}/pool?messageId=${msg.id}`, { method: "DELETE" })
      ));
      setAssignedIds(new Set());
    } else {
      // Select all unselected
      const unselected = globalMessages.filter(msg => !assignedIds.has(msg.id));
      await Promise.all(unselected.map(msg => 
        fetch(`/api/contacts/${contact.id}/pool`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messageId: msg.id }),
        })
      ));
      setAssignedIds(new Set(globalMessages.map(msg => msg.id)));
    }
  };

  if (!contact) return null;

  const allSelected = globalMessages.length > 0 && globalMessages.every(msg => assignedIds.has(msg.id));

  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <div className="flex border-b border-midnight-600 mb-6 relative pr-12">
        <button
          onClick={() => setActiveTab("details")}
          className={`flex-1 py-3 text-sm font-medium border-b-2 rounded-none bg-transparent shadow-none transition-colors ${
            activeTab === "details" ? "border-primary-500 text-white" : "border-transparent text-slate-400 hover:text-slate-300"
          }`}
        >
          Details
        </button>
        <button
          onClick={() => setActiveTab("pool")}
          className={`flex-1 py-3 text-sm font-medium border-b-2 rounded-none bg-transparent shadow-none transition-colors ${
            activeTab === "pool" ? "border-primary-500 text-white" : "border-transparent text-slate-400 hover:text-slate-300"
          }`}
        >
          Personal Pool
        </button>
        <button 
          onClick={onClose}
          className="absolute right-2 top-2 bg-transparent shadow-none w-8 h-8 p-0 inline-flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 rounded-full"
        >
          <X size={20} />
        </button>
      </div>

      <div className="px-6 pb-6 min-h-[300px]">
        {activeTab === "details" ? (
          <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-2">Full Name</label>
                <input 
                  type="text" 
                  value={name} 
                  onChange={(e) => setName(e.target.value)} 
                  required 
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-2">Phone Number</label>
                <input 
                  type="text" 
                  value={phone} 
                  onChange={(e) => setPhone(e.target.value)} 
                  required 
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-2">Custom Inactivity Buffer (Days)</label>
                <input 
                  type="number" 
                  value={inactivityDaysOverride} 
                  onChange={(e) => setInactivityDaysOverride(e.target.value)} 
                  placeholder="Leave blank for global default"
                  min="1"
                />
              </div>
              
              <div className="pt-4 border-t border-midnight-600 flex justify-between items-center mt-6">
                <button
                  type="button"
                  onClick={handleDelete}
                  className="danger px-4 py-2 text-sm bg-transparent border-transparent"
                >
                  <Trash2 size={16} /> Delete Contact
                </button>
                <button type="submit" className="shadow-none">
                  <Save size={16} /> Save Changes
                </button>
              </div>
            </form>
          </motion.div>
        ) : (
          <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }}>
            <div className="flex justify-between items-center mb-4">
              <p className="text-sm text-slate-400 pr-4">
                Select templates for this contact.
              </p>
              {globalMessages.length > 0 && (
                <button 
                  onClick={toggleAll}
                  className="secondary px-3 py-1.5 text-xs rounded-md shadow-none whitespace-nowrap"
                >
                  {allSelected ? "Deselect All" : "Select All"}
                </button>
              )}
            </div>
            
            {isLoadingPool ? (
              <div className="text-center py-8 text-slate-500">Loading templates...</div>
            ) : globalMessages.length === 0 ? (
              <div className="text-center py-8 text-slate-500 border border-midnight-600 border-dashed rounded-xl">
                No messages in the global pool.
              </div>
            ) : (
              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2 mb-6">
                {globalMessages.map(msg => {
                  const isAssigned = assignedIds.has(msg.id);
                  return (
                    <div 
                      key={msg.id}
                      onClick={() => toggleAssignment(msg.id)}
                      className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between gap-4 ${
                        isAssigned 
                          ? "bg-primary-500 text-black border-transparent" 
                          : "bg-midnight-950 border-midnight-600 text-slate-400 hover:border-midnight-500"
                      }`}
                    >
                      <span className="text-sm line-clamp-2">{msg.content}</span>
                      <div className={`w-5 h-5 rounded-full border flex items-center justify-center flex-shrink-0 ${
                        isAssigned ? "bg-black border-black text-white" : "border-midnight-500"
                      }`}>
                        {isAssigned && <Check size={12} strokeWidth={3} />}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
            
            <div className="pt-4 border-t border-midnight-600 flex justify-end items-center">
              <button 
                onClick={onClose}
                className="shadow-none"
              >
                Done
              </button>
            </div>
          </motion.div>
        )}
      </div>
    </Modal>
  );
}
