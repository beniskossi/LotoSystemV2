"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { GlobalErrorBoundary } from "@/components/ui/GlobalErrorBoundary"
import { AppStateProvider } from "@/contexts/AppStateContext"

function ThemeScript() {
  useEffect(() => {
    try {
      const stored = localStorage.getItem("theme")
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches
      if (stored === "dark" || (!stored && prefersDark)) {
        document.documentElement.classList.add("dark")
      } else {
        document.documentElement.classList.remove("dark")
      }
    } catch {}
  }, [])
  return null
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ThemeScript />
      <AppStateProvider>
        <GlobalErrorBoundary>{children}</GlobalErrorBoundary>
      </AppStateProvider>
    </>
  )
}
