"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { ThemeProvider } from "next-themes"
import { GlobalErrorBoundary } from "@/components/ui/GlobalErrorBoundary"
import { AppStateProvider } from "@/contexts/AppStateContext"

export function Providers({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      enableColorScheme={false}
      nonce={mounted ? undefined : ""}
    >
      <AppStateProvider>
        <GlobalErrorBoundary>{children}</GlobalErrorBoundary>
      </AppStateProvider>
    </ThemeProvider>
  )
}
