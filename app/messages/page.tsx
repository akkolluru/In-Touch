"use client";

import { useEffect, useState } from "react";
import { Message } from "@prisma/client";
import { motion, AnimatePresence } from "framer-motion";
import { MessageSquarePlus, Trash2, MessageCircle } from "lucide-react";

export default function MessagesPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [content, setContent] = useState("");

  const fetchMessages = async () => {
    const res = await fetch("/api/messages");
    const data = await res.json();
    setMessages(data);
  };

  useEffect(() => {
    fetchMessages();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    
    await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });
    setContent("");
    fetchMessages();
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/messages?id=${id}`, { method: "DELETE" });
    fetchMessages();
  };

  return (
    <div className="pt-2">
      <div className="flex items-center gap-3 mb-8">
        <div className="w-10 h-10 rounded-xl bg-primary-500/20 flex items-center justify-center text-primary-400 border border-primary-500/30">
          <MessageCircle size={20} />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">Global Message Pool</h1>
          <p className="text-slate-400 text-sm">The engine randomly selects from these templates to send to inactive contacts.</p>
        </div>
      </div>

      <div className="glass-panel p-6 mb-8 border-midnight-600">
        <form onSubmit={handleAdd} className="flex gap-4">
          <div className="flex-1 relative">
            <input
              type="text"
              placeholder="e.g. Hey! It's been a while, how have you been?"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full pr-12"
              required
            />
          </div>
          <motion.button 
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            type="submit"
            className="shadow-[0_0_20px_rgba(14,165,233,0.3)]"
          >
            <MessageSquarePlus size={18} />
            Add to Pool
          </motion.button>
        </form>
      </div>

      <div className="space-y-4">
        <AnimatePresence>
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              layout
              initial={{ opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.2 } }}
              className="glass-panel p-5 flex items-center justify-between border-midnight-600 hover:border-white/10 transition-colors group"
            >
              <p className="text-slate-200 text-lg leading-relaxed pr-8">{msg.content}</p>
              
              <motion.button
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => handleDelete(msg.id)}
                className="opacity-0 group-hover:opacity-100 p-2 text-rose-500 hover:bg-rose-500/20 bg-rose-500/10 rounded-xl transition-all border border-rose-500/20 shadow-none flex-shrink-0"
              >
                <Trash2 size={18} />
              </motion.button>
            </motion.div>
          ))}
        </AnimatePresence>
        
        {messages.length === 0 && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center py-12 text-slate-500 glass-panel border-white/5 border-dashed"
          >
            <MessageCircle size={48} className="mx-auto mb-4 opacity-20" />
            <p>Your message pool is empty. Add a template above.</p>
          </motion.div>
        )}
      </div>
    </div>
  );
}
