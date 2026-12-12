import { motion, useReducedMotion } from "framer-motion";

// Decorative only: a faint terminal grid plus one slow amber glow behind the
// page. Freezes in place under prefers-reduced-motion.
export default function AmbientBackground() {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none" aria-hidden="true">
      <div className="absolute inset-0 terminal-grid" />
      <motion.div
        className="absolute -top-[30vh] left-1/2 h-[70vh] w-[90vw] -translate-x-1/2 rounded-full"
        style={{
          background: "radial-gradient(ellipse, rgb(var(--color-brand) / 0.10) 0%, transparent 65%)",
          filter: "blur(40px)",
        }}
        animate={shouldReduceMotion ? {} : { opacity: [0.7, 1, 0.7] }}
        transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
      />
    </div>
  );
}
