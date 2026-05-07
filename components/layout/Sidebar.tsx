"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, Users, MessageSquare, LogOut, Bot } from "lucide-react";
import { motion } from "framer-motion";

const links = [
  { href: "/", label: "Overview", icon: <LayoutDashboard size={20} /> },
  { href: "/contacts", label: "Contacts", icon: <Users size={20} /> },
  { href: "/messages", label: "Message Pool", icon: <MessageSquare size={20} /> },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    // Delete the session cookie by setting its expiration to the past
    document.cookie = "intouch_session=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    router.push("/login");
  };

  return (
    <aside className="w-[280px] bg-midnight-900/40 border-r border-white/5 flex flex-col p-6 relative z-10 backdrop-blur-md">
      <div className="mb-12 px-4 mt-4 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary-500/20 flex items-center justify-center text-primary-400 border border-primary-500/30">
          <Bot size={24} />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight m-0 leading-tight">
            InTouch
          </h1>
          <div className="text-[10px] text-primary-400 tracking-widest uppercase font-semibold">
            Command Center
          </div>
        </div>
      </div>

      <nav className="flex-1 flex flex-col gap-2">
        {links.map((link) => {
          const isActive = pathname === link.href;
          return (
            <Link key={link.href} href={link.href} passHref legacyBehavior>
              <motion.a
                whileHover={{ scale: 1.02, x: 4 }}
                whileTap={{ scale: 0.98 }}
                className={`flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all duration-200 ${
                  isActive 
                    ? "bg-primary-500 text-white font-medium shadow-[0_0_20px_rgba(14,165,233,0.3)] border border-primary-400/50" 
                    : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
                }`}
              >
                <span className={`${isActive ? "text-white" : "text-slate-500"}`}>
                  {link.icon}
                </span>
                {link.label}
              </motion.a>
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto pt-6">
        <motion.button 
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 bg-midnight-800 border border-white/5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 hover:border-rose-500/20 transition-all rounded-xl py-3 shadow-none"
        >
          <LogOut size={18} />
          <span className="font-medium text-sm">Lock Session</span>
        </motion.button>
      </div>
    </aside>
  );
}
