"use client"

import type React from "react"
import { useState } from "react"
import { DRAW_SCHEDULE } from "../constants"
import type { Draw } from "../types"

interface DrawSelectorProps {
  onDrawSelect: (draw: Draw) => void
}

export const DrawSelector: React.FC<DrawSelectorProps> = ({ onDrawSelect }) => {
  const days = Object.keys(DRAW_SCHEDULE)
  const [selectedDay, setSelectedDay] = useState<string>(days[0])
  const [activeDrawName, setActiveDrawName] = useState<string | null>(null)

  const handleDayChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedDay(e.target.value)
    setActiveDrawName(null)
  }

  const handleDrawClick = (time: string, name: string) => {
    onDrawSelect({ day: selectedDay, time, name })
    setActiveDrawName(name)
  }

  const drawsForDay = DRAW_SCHEDULE[selectedDay]

  return (
    <div className="space-y-6">
      <div>
        <label htmlFor="day-select" className="block text-sm font-medium text-foreground mb-2">
          Choisissez un jour de la semaine
        </label>
        <select
          id="day-select"
          value={selectedDay}
          onChange={handleDayChange}
          className="block w-full p-3 border border-border rounded-lg shadow-sm focus:ring-2 focus:ring-ring focus:border-primary bg-background text-foreground transition-all"
        >
          {days.map((day) => (
            <option key={day} value={day}>
              {day}
            </option>
          ))}
        </select>
      </div>
      <div>
        <h3 className="text-lg font-semibold mb-4 text-foreground">Tirages pour le {selectedDay}</h3>
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-3">
          {Object.entries(drawsForDay).map(([time, name]) => (
            <button
              key={name}
              onClick={() => handleDrawClick(time, name)}
              aria-pressed={activeDrawName === name}
              className={`p-4 rounded-xl text-left transition-all duration-300 transform focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background ${
                activeDrawName === name
                  ? "bg-primary text-primary-foreground shadow-xl scale-[1.02]"
                  : "bg-card hover:bg-accent hover:text-accent-foreground hover:shadow-md hover:-translate-y-0.5"
              }`}
            >
              <span className="font-bold block text-sm opacity-80">{time}</span>
              <span className="block text-base font-semibold mt-1">{name}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
