"use client"

import { useState, useEffect, useRef } from "react"
import { Check, Hand, Grab, Fingerprint, X, Video, RotateCcw, VideoOff, Radar } from "lucide-react"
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
    title: "Paso 1: Mano abierta frente al sensor",
    hint: "Coloca la palma extendida con los dedos separados frente a la cámara.",
    icon: Hand,
  },
  {
    id: "fist",
    title: "Paso 2: Cerrar puño",
    hint: "Cierra todos los dedos en un puño firme y mantenlo estable.",
    icon: Grab,
  },
  {
    id: "pinch",
    title: "Paso 3: Realizar pinza (índice y pulgar)",
    hint: "Une las puntas de tus dedos pulgar e índice.",
    icon: Fingerprint,
  },
]

export function CalibrationModal({ onClose }: { onClose?: () => void }) {
  const [completed, setCompleted] = useState<Set<string>>(new Set())
  
  // Webcam state
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [cameraState, setCameraState] = useState<"loading" | "granted" | "denied" | "not-found">("loading")

  useEffect(() => {
    let active = true
    setCameraState("loading")

    navigator.mediaDevices
      .getUserMedia({ video: { width: 1280, height: 720 } })
      .then((stream) => {
        if (active) {
          streamRef.current = stream
          setCameraState("granted")
          if (videoRef.current) {
            videoRef.current.srcObject = stream
          }
        } else {
          stream.getTracks().forEach((track) => track.stop())
        }
      })
      .catch((err) => {
        console.error("Camera access failed in calibration modal:", err)
        if (active) {
          if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
            setCameraState("denied")
          } else {
            setCameraState("not-found")
          }
        }
      })

    return () => {
      active = false
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop())
        streamRef.current = null
      }
    }
  }, [])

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="calibration-title"
    >
      <div className="flex w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 shadow-2xl md:flex-row text-white">
        
        {/* Camera area */}
        <div className="relative flex-grow flex-shrink flex items-center justify-center bg-zinc-950 md:min-h-[440px] min-h-[300px] overflow-hidden">
          {cameraState === "granted" && (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="absolute inset-0 h-full w-full object-cover scale-x-[-1]"
            />
          )}

          {cameraState === "loading" && (
            <div className="z-10 flex flex-col items-center gap-3 text-center text-zinc-400">
              <span className="flex h-14 w-14 items-center justify-center rounded-full border border-white/20 bg-white/10 animate-pulse">
                <Radar className="h-6 w-6 text-white animate-spin" aria-hidden="true" />
              </span>
              <p className="text-sm font-medium">Iniciando cámara...</p>
            </div>
          )}

          {cameraState === "denied" && (
            <div className="z-10 flex flex-col items-center gap-3 text-center text-red-500 max-w-xs p-6">
              <span className="flex h-14 w-14 items-center justify-center rounded-full border border-red-500/20 bg-red-500/10">
                <VideoOff className="h-6 w-6 text-red-500" aria-hidden="true" />
              </span>
              <p className="text-sm font-bold font-mono">Permiso Denegado</p>
              <p className="text-xs text-zinc-500 leading-relaxed mx-auto">
                Por favor, permite el acceso a la cámara en tu navegador para realizar el seguimiento gestual.
              </p>
            </div>
          )}

          {cameraState === "not-found" && (
            <div className="z-10 flex flex-col items-center gap-3 text-center text-zinc-400 max-w-xs p-6">
              <span className="flex h-14 w-14 items-center justify-center rounded-full border border-zinc-800 bg-zinc-900">
                <VideoOff className="h-6 w-6 text-zinc-500" aria-hidden="true" />
              </span>
              <p className="text-sm font-bold font-mono">Cámara No Detectada</p>
              <p className="text-xs text-zinc-500 leading-relaxed mx-auto">
                No se encontró ninguna cámara conectada. Por favor conecta una webcam.
              </p>
            </div>
          )}

          {/* Framing guide */}
          <div className="pointer-events-none absolute inset-6 rounded-lg border border-dashed border-zinc-800/80 z-20" />

          {/* Live status pill */}
          <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full bg-black/85 border border-zinc-800 px-3 py-1.5 text-[10px] font-mono font-medium z-20">
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                allDone ? "bg-white" : "animate-pulse bg-zinc-500",
              )}
              aria-hidden="true"
            />
            {allDone ? "CALIBRADO" : "DETECTANDO GESTO"}
          </div>
        </div>

        {/* Checklist side panel */}
        <div className="flex w-full flex-col border-t border-zinc-800 md:w-80 md:border-l md:border-t-0 bg-zinc-900">
          <div className="flex items-start justify-between gap-4 border-b border-zinc-800 p-5">
            <div>
              <h2 id="calibration-title" className="text-base font-semibold text-white font-mono">
                Calibrar Seguimiento
              </h2>
              <p className="mt-1 text-[11px] text-zinc-400">
                Realiza cada gesto frente a la cámara para completar la configuración.
              </p>
            </div>
            <button
              onClick={onClose}
              className="rounded-md p-1 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white"
              aria-label="Cerrar calibración"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Progress */}
          <div className="px-5 pt-4">
            <div className="mb-2 flex items-center justify-between text-xs font-mono">
              <span className="text-zinc-400">PROGRESO</span>
              <span className="font-medium tabular-nums text-white">
                {completed.size}/{STEPS.length}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full rounded-full bg-white transition-all duration-500 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          {/* Steps */}
          <ul className="flex flex-col gap-2 p-5 overflow-y-auto">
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
                        ? "border-zinc-850 bg-zinc-900/60"
                        : isActive
                          ? "border-white bg-zinc-800"
                          : "border-zinc-850 bg-transparent opacity-40",
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          "flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors",
                          isDone
                            ? "bg-white text-black"
                            : "bg-zinc-800 text-zinc-400",
                        )}
                        aria-hidden="true"
                      >
                        {isDone ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p
                          className={cn(
                            "text-sm font-medium leading-snug",
                            isDone ? "text-white/60" : "text-zinc-200",
                          )}
                        >
                          {step.title}
                        </p>
                        {isActive && (
                          <p className="mt-1 text-[11px] text-zinc-400 leading-normal">{step.hint}</p>
                        )}
                      </div>
                      {isDone && (
                        <span className="text-[9px] font-bold font-mono uppercase tracking-wide text-white">
                          LISTO
                        </span>
                      )}
                    </div>

                    {isActive && (
                      <Button
                        size="sm"
                        className="mt-3 w-full bg-white text-black hover:bg-zinc-200 font-medium text-xs"
                        onClick={() => detect(step.id)}
                      >
                        Simular detección
                      </Button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>

          {/* Footer */}
          <div className="mt-auto flex items-center gap-2 border-t border-zinc-800 p-5 bg-zinc-900/90">
            {allDone ? (
              <>
                <Button className="flex-1 bg-white text-black hover:bg-zinc-200 text-xs py-4 font-semibold" onClick={onClose}>
                  Guardar y Finalizar
                </Button>
                <Button variant="outline" size="icon" className="border-zinc-800 text-white hover:bg-zinc-800" onClick={reset} aria-label="Reiniciar">
                  <RotateCcw className="h-4 w-4" />
                </Button>
              </>
            ) : (
              <p className="text-[10px] text-zinc-400 font-mono tracking-wider uppercase">
                {activeStep ? `SIGUIENTE: ${activeStep.title.split(":")[0]}` : ""}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}


