"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { LayoutDashboard, Users, MessageSquare, LogOut, Bot, Menu, X as CloseIcon, Activity } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const links = [
  { href: "/", label: "Home", icon: <LayoutDashboard size={18} /> },
  { href: "/system", label: "System", icon: <Activity size={18} /> },
  { href: "/contacts", label: "Contacts", icon: <Users size={18} /> },
  { href: "/messages", label: "Message Pool", icon: <MessageSquare size={18} /> },
];

export default function TopNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    document.cookie = "intouch_session=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    router.push("/login");
  };

  return (
    <nav className="w-full bg-midnight-950 border-b border-midnight-600 z-50 sticky top-0">
      <div className="px-6 md:px-8 py-4 flex items-center justify-between">
        <div className="flex items-center gap-8">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary-500 text-black flex items-center justify-center">
              <Bot size={22} />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white tracking-tight m-0 leading-tight">
                InTouch
              </h1>
              <div className="text-[10px] text-slate-400 tracking-widest uppercase font-semibold">
                Command Center
              </div>
            </div>
          </div>

          {/* Desktop Links */}
          <div className="hidden md:flex items-center gap-2 ml-4">
            {links.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link key={link.href} href={link.href} passHref legacyBehavior>
                  <motion.a
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className={`flex items-center gap-2 px-4 py-2 rounded-full transition-all duration-200 text-sm font-medium ${
                      isActive 
                        ? "bg-midnight-800 text-white border border-midnight-600" 
                        : "text-slate-400 hover:bg-midnight-900 hover:text-slate-200 border border-transparent"
                    }`}
                  >
                    <span className={`${isActive ? "text-primary-500" : "text-slate-500"}`}>
                      {link.icon}
                    </span>
                    {link.label}
                  </motion.a>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Desktop Actions & Mobile Toggle */}
        <div className="flex items-center gap-4">
          <motion.button 
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleLogout}
            className="hidden md:flex items-center gap-2 bg-transparent text-slate-400 hover:text-white hover:bg-midnight-800 transition-all rounded-full py-2 px-4 text-sm font-medium shadow-none border border-transparent hover:border-midnight-600"
          >
            <LogOut size={16} />
            <span>Lock Session</span>
          </motion.button>
          
          <button 
            className="md:hidden text-slate-400 p-2 bg-transparent shadow-none border-transparent hover:text-white"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          >
            {isMobileMenuOpen ? <CloseIcon size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden border-t border-midnight-600 bg-midnight-950 overflow-hidden"
          >
            <div className="flex flex-col px-6 py-4 gap-2">
              {links.map((link) => {
                const isActive = pathname === link.href;
                return (
                  <Link key={link.href} href={link.href} passHref legacyBehavior>
                    <a
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 font-medium ${
                        isActive 
                          ? "bg-midnight-800 text-white border border-midnight-600" 
                          : "text-slate-400 hover:bg-midnight-900 hover:text-slate-200"
                      }`}
                    >
                      <span className={`${isActive ? "text-primary-500" : "text-slate-500"}`}>
                        {link.icon}
                      </span>
                      {link.label}
                    </a>
                  </Link>
                );
              })}
              <div className="h-px bg-midnight-600 my-2 w-full" />
              <button 
                onClick={handleLogout}
                className="flex items-center gap-3 bg-transparent text-rose-400 hover:bg-rose-500/10 transition-all rounded-xl py-3 px-4 font-medium shadow-none border border-transparent justify-start w-full"
              >
                <LogOut size={18} />
                <span>Lock Session</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}
