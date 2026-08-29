"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { CalibrationModal } from "@/components/calibration-modal"

export default function Page() {
  const [open, setOpen] = useState(true)

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="text-center">
        <h1 className="text-2xl font-semibold text-foreground">Hand Tracking Setup</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Run calibration to teach the camera your gestures.
        </p>
        <Button className="mt-6" onClick={() => setOpen(true)}>
          Open calibration
        </Button>
      </div>

      {open && <CalibrationModal onClose={() => setOpen(false)} />}
    </main>
  )
}
