"use client"

import { AnimatePresence, motion } from "motion/react"
import type { LucideIcon } from "lucide-react"

export type GestureToast = {
  id: string
  /** Icon representing the detected gesture */
  icon: LucideIcon
  /** Human label of the gesture, e.g. "Open Palm" */
  gesture: string
  /** Action that was executed, e.g. "Play / Pause" */
  action: string
  /** Cooldown duration in ms; drives the progress ring */
  cooldown?: number
}

type GestureHudToastProps = {
  toast: GestureToast | null
  onCooldownComplete?: (id: string) => void
}

const RING_SIZE = 52
const RING_STROKE = 2.5
const RADIUS = (RING_SIZE - RING_STROKE) / 2
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

export function GestureHudToast({ toast, onCooldownComplete }: GestureHudToastProps) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-10 z-50 flex justify-center px-4"
    >
      <AnimatePresence mode="wait">
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 24, scale: 0.9, filter: "blur(8px)" }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: 12, scale: 0.95, filter: "blur(6px)" }}
            transition={{ type: "spring", stiffness: 420, damping: 30, mass: 0.7 }}
            className="pointer-events-auto flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.06] py-3 pl-3 pr-5 shadow-2xl shadow-black/60 backdrop-blur-xl"
          >
            {/* Icon + cooldown ring */}
            <div className="relative flex items-center justify-center" style={{ width: RING_SIZE, height: RING_SIZE }}>
              <svg
                width={RING_SIZE}
                height={RING_SIZE}
                viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
                className="absolute inset-0 -rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx={RING_SIZE / 2}
                  cy={RING_SIZE / 2}
                  r={RADIUS}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={RING_STROKE}
                  className="text-white/10"
                />
                <motion.circle
                  key={`${toast.id}-ring`}
                  cx={RING_SIZE / 2}
                  cy={RING_SIZE / 2}
                  r={RADIUS}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={RING_STROKE}
                  strokeLinecap="round"
                  className="text-emerald-400"
                  strokeDasharray={CIRCUMFERENCE}
                  initial={{ strokeDashoffset: 0 }}
                  animate={{ strokeDashoffset: CIRCUMFERENCE }}
                  transition={{ duration: (toast.cooldown ?? 2000) / 1000, ease: "linear" }}
                  onAnimationComplete={() => onCooldownComplete?.(toast.id)}
                />
              </svg>
              <motion.div
                key={`${toast.id}-icon`}
                initial={{ scale: 0.4, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 500, damping: 22, delay: 0.05 }}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-400/15 text-emerald-300"
              >
                <toast.icon className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
              </motion.div>
            </div>

            {/* Text */}
            <div className="flex flex-col gap-0.5">
              <span className="text-[0.65rem] font-medium uppercase tracking-[0.18em] text-white/40">
                {toast.gesture}
              </span>
              <span className="text-sm font-semibold leading-tight text-white">{toast.action}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
