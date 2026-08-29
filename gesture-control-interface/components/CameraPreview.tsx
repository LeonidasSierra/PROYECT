"use client"

import { useEffect, useRef, useState } from "react"
import { Radar, Video, VideoOff } from "lucide-react"

export function CameraPreview({ enabled }: { enabled: boolean }) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [permissionState, setPermissionState] = useState<"loading" | "granted" | "denied" | "not-found">("loading")

  useEffect(() => {
    if (!enabled) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop())
        streamRef.current = null
      }
      setPermissionState("loading")
      return
    }

    let active = true
    setPermissionState("loading")

    navigator.mediaDevices
      .getUserMedia({ video: { width: 1280, height: 720 } })
      .then((stream) => {
        if (active) {
          streamRef.current = stream
          setPermissionState("granted")
          if (videoRef.current) {
            videoRef.current.srcObject = stream
          }
        } else {
          stream.getTracks().forEach((track) => track.stop())
        }
      })
      .catch((err) => {
        console.error("Camera access error:", err)
        if (active) {
          if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
            setPermissionState("denied")
          } else {
            setPermissionState("not-found")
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
  }, [enabled])

  if (!enabled) {
    return (
      <div className="tactical-grid-fine flex aspect-video items-center justify-center rounded-lg bg-zinc-950 text-zinc-500 border border-zinc-800">
        <div className="flex flex-col items-center gap-2">
          <VideoOff className="size-6 text-zinc-600" />
          <span className="font-mono text-[10px] uppercase tracking-wider">Cámara Desactivada</span>
        </div>
      </div>
    )
  }

  if (permissionState === "loading") {
    return (
      <div className="tactical-grid-fine flex aspect-video items-center justify-center rounded-lg bg-zinc-950 text-zinc-400 border border-zinc-800 animate-pulse">
        <div className="flex flex-col items-center gap-2">
          <Radar className="size-7 text-white animate-spin" />
          <span className="font-mono text-[10px] uppercase tracking-wider">Iniciando Cámara...</span>
        </div>
      </div>
    )
  }

  if (permissionState === "denied") {
    return (
      <div className="tactical-grid-fine flex aspect-video items-center justify-center rounded-lg bg-zinc-950 text-red-500 border border-red-950/40 p-4 text-center">
        <div className="flex flex-col items-center gap-1.5">
          <VideoOff className="size-6 text-red-500" />
          <span className="text-xs font-bold font-mono">Permiso Denegado</span>
          <p className="text-[10px] text-zinc-500 max-w-[180px] leading-relaxed mx-auto">
            Habilita los permisos de cámara en tu navegador para ver la previsualización.
          </p>
        </div>
      </div>
    )
  }

  if (permissionState === "not-found") {
    return (
      <div className="tactical-grid-fine flex aspect-video items-center justify-center rounded-lg bg-zinc-950 text-zinc-400 border border-zinc-800 p-4 text-center">
        <div className="flex flex-col items-center gap-1.5">
          <VideoOff className="size-6 text-zinc-500" />
          <span className="text-xs font-bold font-mono">Cámara No Encontrada</span>
          <p className="text-[10px] text-zinc-500 max-w-[180px] leading-relaxed mx-auto">
            No se detectó ningún dispositivo de video disponible en el sistema.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-black border border-zinc-800">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className="h-full w-full object-cover scale-x-[-1]"
      />
      <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-black/75 border border-zinc-800 px-2.5 py-1 text-[9px] font-mono text-zinc-400">
        <span className="relative flex size-1.5">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-white opacity-75" />
          <span className="relative inline-flex size-1.5 rounded-full bg-white" />
        </span>
        VISTA EN VIVO
      </div>
    </div>
  )
}
