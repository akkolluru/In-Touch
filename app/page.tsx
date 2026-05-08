"use client";

import { motion, useMotionTemplate, useMotionValue } from "framer-motion";
import { Bot, Activity, Users } from "lucide-react";
import Link from "next/link";
import { MouseEvent } from "react";

export default function LandingPage() {
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  function handleMouseMove({ currentTarget, clientX, clientY }: MouseEvent) {
    const { left, top } = currentTarget.getBoundingClientRect();
    mouseX.set(clientX - left);
    mouseY.set(clientY - top);
  }

  return (
    <div 
      className="relative w-full h-[80vh] flex flex-col items-center justify-center overflow-hidden rounded-3xl group border border-midnight-800/50 bg-midnight-950/30"
      onMouseMove={handleMouseMove}
    >
      {/* Background Glow that follows mouse */}
      <motion.div
        className="pointer-events-none absolute -inset-px rounded-3xl opacity-0 transition duration-300 group-hover:opacity-100 z-0"
        style={{
          background: useMotionTemplate`
            radial-gradient(
              650px circle at ${mouseX}px ${ mouseY }px,
              rgba(234, 236, 227, 0.05),
              transparent 80%
            )
          `,
        }}
      />
      
      {/* Content */}
      <div className="z-10 flex flex-col items-center text-center space-y-6 p-8 max-w-3xl">
        <motion.div 
          initial={{ opacity: 0, scale: 0.8, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 200, damping: 20 }}
          className="w-24 h-24 rounded-[2rem] bg-midnight-900 flex items-center justify-center border border-midnight-600 text-primary-400 mb-6 shadow-2xl"
        >
          <Bot size={48} className="text-primary-500" />
        </motion.div>
        
        <motion.h1 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="text-5xl md:text-7xl font-bold text-white tracking-tight leading-tight"
        >
          Welcome to <span className="text-primary-500">InTouch</span>
        </motion.h1>
        
        <motion.p 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="text-lg md:text-xl text-slate-400 max-w-2xl leading-relaxed"
        >
          Your personal communication daemon is running flawlessly. The engine is monitoring your contacts and waiting in the shadows.
        </motion.p>
        
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="flex items-center gap-4 pt-10"
        >
          <Link href="/contacts" passHref legacyBehavior>
            <motion.a 
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="flex items-center gap-2 bg-primary-500 text-black px-8 py-4 rounded-full font-bold shadow-[0_0_30px_rgba(234,236,227,0.15)] hover:shadow-[0_0_50px_rgba(234,236,227,0.3)] transition-all"
            >
              <Users size={18} />
              Manage Contacts
            </motion.a>
          </Link>
          
          <Link href="/system" passHref legacyBehavior>
            <motion.a 
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="flex items-center gap-2 bg-midnight-800 text-white border border-midnight-600 px-8 py-4 rounded-full font-medium hover:bg-midnight-700 transition-all"
            >
              <Activity size={18} />
              Engine Status
            </motion.a>
          </Link>
        </motion.div>
      </div>
    </div>
  );
}
