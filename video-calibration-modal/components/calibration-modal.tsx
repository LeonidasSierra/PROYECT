"use client"

import { useState } from "react"
import { Check, Hand, Grab, Fingerprint, X, Video, RotateCcw } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

type Step = {
  id: string
  title: string
  hint: string
  icon: React.ElementType
}

const STEPS: Step[] = [
  {
    id: "open-hand",
    title: "Show open hand",
    hint: "Hold your palm flat, fingers spread, facing the camera.",
    icon: Hand,
  },
  {
    id: "fist",
    title: "Make a fist",
    hint: "Curl all fingers into a closed fist and hold steady.",
    icon: Grab,
  },
  {
    id: "pinch",
    title: "Perform a pinch",
    hint: "Touch your thumb and index finger together.",
    icon: Fingerprint,
  },
]

export function CalibrationModal({ onClose }: { onClose?: () => void }) {
  const [completed, setCompleted] = useState<Set<string>>(new Set())

  // The first not-yet-completed step is the active one the user should perform.
  const activeIndex = STEPS.findIndex((s) => !completed.has(s.id))
  const activeStep = activeIndex === -1 ? null : STEPS[activeIndex]
  const allDone = activeIndex === -1

  const progress = Math.round((completed.size / STEPS.length) * 100)

  function detect(id: string) {
    setCompleted((prev) => {
      const next = new Set(prev)
      next.add(id)
      return next
    })
  }

  function reset() {
    setCompleted(new Set())
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="calibration-title"
    >
      <div className="flex w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-border bg-card shadow-2xl md:flex-row">
        {/* Camera area */}
        <div className="relative flex-1 md:min-h-[440px]">
          <div className="flex h-full min-h-[260px] flex-col items-center justify-center gap-3 bg-foreground/95 text-background">
            {/* Placeholder for the camera canvas */}
            <canvas
              aria-label="Camera preview"
              className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
            />
            <div className="flex flex-col items-center gap-3 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full border border-background/20 bg-background/10">
                <Video className="h-6 w-6" aria-hidden="true" />
              </span>
              <p className="text-sm font-medium text-background/80">Camera canvas</p>
              <p className="max-w-[16rem] text-pretty text-xs text-background/50">
                Live hand-tracking preview will render here once the camera is active.
              </p>
            </div>

            {/* Framing guide */}
            <div className="pointer-events-none absolute inset-6 rounded-lg border border-dashed border-background/20" />

            {/* Live status pill */}
            <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full bg-background/10 px-3 py-1.5 text-xs font-medium">
              <span
                className={cn(
                  "h-2 w-2 rounded-full",
                  allDone ? "bg-success" : "animate-pulse bg-destructive",
                )}
                aria-hidden="true"
              />
              {allDone ? "Calibrated" : "Detecting gesture"}
            </div>
          </div>
        </div>

        {/* Checklist side panel */}
        <div className="flex w-full flex-col border-t border-border md:w-80 md:border-l md:border-t-0">
          <div className="flex items-start justify-between gap-4 border-b border-border p-5">
            <div>
              <h2 id="calibration-title" className="text-base font-semibold text-card-foreground">
                Calibrate hand tracking
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Complete each gesture to finish setup.
              </p>
            </div>
            <button
              onClick={onClose}
              className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label="Close calibration"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Progress */}
          <div className="px-5 pt-4">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Progress</span>
              <span className="font-medium tabular-nums text-card-foreground">
                {completed.size}/{STEPS.length}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-success transition-all duration-500 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          {/* Steps */}
          <ul className="flex flex-col gap-2 p-5">
            {STEPS.map((step, index) => {
              const isDone = completed.has(step.id)
              const isActive = !isDone && index === activeIndex
              const Icon = step.icon
              return (
                <li key={step.id}>
                  <div
                    className={cn(
                      "rounded-lg border p-3 transition-colors",
                      isDone
                        ? "border-success/40 bg-success-muted"
                        : isActive
                          ? "border-ring bg-muted/60"
                          : "border-border bg-transparent opacity-70",
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          "flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors",
                          isDone
                            ? "bg-success text-success-foreground"
                            : "bg-muted text-muted-foreground",
                        )}
                        aria-hidden="true"
                      >
                        {isDone ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p
                          className={cn(
                            "text-sm font-medium",
                            isDone ? "text-success" : "text-card-foreground",
                          )}
                        >
                          {step.title}
                        </p>
                        {isActive && (
                          <p className="mt-0.5 text-xs text-muted-foreground">{step.hint}</p>
                        )}
                      </div>
                      {isDone && (
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-success">
                          Done
                        </span>
                      )}
                    </div>

                    {isActive && (
                      <Button
                        size="sm"
                        className="mt-3 w-full"
                        onClick={() => detect(step.id)}
                      >
                        Simulate detection
                      </Button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>

          {/* Footer */}
          <div className="mt-auto flex items-center gap-2 border-t border-border p-5">
            {allDone ? (
              <>
                <Button className="flex-1" onClick={onClose}>
                  Finish
                </Button>
                <Button variant="outline" size="icon" onClick={reset} aria-label="Recalibrate">
                  <RotateCcw className="h-4 w-4" />
                </Button>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">
                {activeStep ? `Next: ${activeStep.title}` : ""}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
