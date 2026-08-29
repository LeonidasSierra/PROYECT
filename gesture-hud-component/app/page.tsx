"use client"

import { useCallback, useState } from "react"
import { Hand, ThumbsUp, Pointer, Grab, Waves, Zap } from "lucide-react"
import { GestureHudToast, type GestureToast } from "@/components/gesture-hud-toast"

const GESTURES: Omit<GestureToast, "id">[] = [
  { icon: Hand, gesture: "Open Palm", action: "Play / Pause", cooldown: 2400 },
  { icon: ThumbsUp, gesture: "Thumbs Up", action: "Volume Up", cooldown: 1800 },
  { icon: Pointer, gesture: "Point Up", action: "Next Track", cooldown: 2000 },
  { icon: Grab, gesture: "Closed Fist", action: "Mute", cooldown: 2200 },
  { icon: Waves, gesture: "Swipe Left", action: "Previous Track", cooldown: 2000 },
  { icon: Zap, gesture: "Snap", action: "Toggle Lights", cooldown: 1600 },
]

export default function Page() {
  const [toast, setToast] = useState<GestureToast | null>(null)

  const trigger = useCallback((g: Omit<GestureToast, "id">) => {
    setToast({ ...g, id: crypto.randomUUID() })
  }, [])

  const handleCooldownComplete = useCallback((id: string) => {
    setToast((current) => (current?.id === id ? null : current))
  }, [])

  return (
    <main className="dark relative flex min-h-svh flex-col items-center justify-center overflow-hidden bg-neutral-950 px-6 text-white">
      <div
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background:
            "radial-gradient(60rem 40rem at 50% -10%, oklch(0.3 0.05 160 / 0.25), transparent 60%)",
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 mx-auto flex max-w-md flex-col items-center text-center">
        <span className="mb-4 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[0.7rem] font-medium uppercase tracking-[0.2em] text-white/50">
          Gesture Control
        </span>
        <h1 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
          HUD Toast Preview
        </h1>
        <p className="mt-3 text-pretty text-sm leading-relaxed text-white/50">
          Trigger a gesture to see the floating heads-up display. The ring counts down the action
          cooldown before the next detection.
        </p>

        <div className="mt-10 grid w-full grid-cols-2 gap-3">
          {GESTURES.map((g) => (
            <button
              key={g.gesture}
              onClick={() => trigger(g)}
              className="group flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-left transition-colors hover:border-emerald-400/40 hover:bg-white/[0.06]"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-white/70 transition-colors group-hover:bg-emerald-400/15 group-hover:text-emerald-300">
                <g.icon className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </span>
              <span className="flex flex-col">
                <span className="text-[0.7rem] uppercase tracking-wider text-white/40">
                  {g.gesture}
                </span>
                <span className="text-sm font-medium text-white/90">{g.action}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      <GestureHudToast toast={toast} onCooldownComplete={handleCooldownComplete} />
    </main>
  )
}
