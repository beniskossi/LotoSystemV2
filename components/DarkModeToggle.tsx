"use client"

import React from "react"
import { Sun, Moon, Monitor } from "lucide-react"

interface DarkModeToggleProps {
  theme: string
  setTheme: (theme: string) => void
}

const themes = [
  { name: "light", icon: Sun, label: "Clair" },
  { name: "dark", icon: Moon, label: "Sombre" },
  { name: "system", icon: Monitor, label: "Systeme" },
] as const

export const DarkModeToggle: React.FC<DarkModeToggleProps> = ({ theme, setTheme }) => {
  const cycleTheme = () => {
    const currentIndex = themes.findIndex((t) => t.name === theme)
    const nextIndex = (currentIndex + 1) % themes.length
    setTheme(themes[nextIndex].name)
  }

  const currentTheme = themes.find((t) => t.name === theme) || themes[2]
  const Icon = currentTheme.icon

  return (
    <button
      onClick={cycleTheme}
      className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all"
      aria-label={`Changer le theme, actuel: ${currentTheme.label}`}
    >
      <Icon className="w-4 h-4 text-slate-600 dark:text-slate-300" />
    </button>
  )
}
