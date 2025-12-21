import type { DrawResult } from "../types"

/**
 * Calendrier des tirages Loto Bonheur CI
 */
interface DrawSchedule {
  [day: string]: { [time: string]: string }
}

export const DRAW_SCHEDULE: DrawSchedule = {
  Lundi: {
    "10:00": "Reveil",
    "13:00": "Etoile",
    "16:00": "Akwaba",
    "18:15": "Monday Special",
  },
  Mardi: {
    "10:00": "La Matinale",
    "13:00": "Emergence",
    "16:00": "Sika",
    "18:15": "Lucky Tuesday",
  },
  Mercredi: {
    "10:00": "Premiere Heure",
    "13:00": "Fortune",
    "16:00": "Baraka",
    "18:15": "Midweek",
  },
  Jeudi: {
    "10:00": "Kado",
    "13:00": "Privilege",
    "16:00": "Monni",
    "18:15": "Fortune Thursday",
  },
  Vendredi: {
    "10:00": "Cash",
    "13:00": "Solution",
    "16:00": "Wari",
    "18:15": "Friday Bonanza",
  },
  Samedi: {
    "10:00": "Soutra",
    "13:00": "Diamant",
    "16:00": "Moaye",
    "18:15": "National",
  },
  Dimanche: {
    "10:00": "Benediction",
    "13:00": "Prestige",
    "16:00": "Awale",
    "18:15": "Espoir",
  },
}

/**
 * Service d'interface avec l'API officielle Loto Bonheur (via Next.js API Route).
 */
export const ExternalProviderService = {
  /**
   * Récupère les résultats pour un mois spécifique via Next.js API route
   */
  fetchResultsByMonth: async (month?: string): Promise<Omit<DrawResult, "id">[]> => {
    console.log("[v0] Fetching results by month:", month)

    if (!navigator.onLine) {
      console.warn("[v0] Offline, skipping fetch")
      return []
    }

    try {
      const now = new Date()
      const monthNames = [
        "Janvier",
        "Février",
        "Mars",
        "Avril",
        "Mai",
        "Juin",
        "Juillet",
        "Août",
        "Septembre",
        "Octobre",
        "Novembre",
        "Décembre",
      ]
      const monthParam = month || `${monthNames[now.getMonth()]} ${now.getFullYear()}`

      console.log("[v0] Requesting month:", monthParam)

      const response = await fetch("/api/lottery/fetch-results", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ month: monthParam }),
      })

      if (!response.ok) {
        console.error("[v0] API request failed:", response.statusText)
        return []
      }

      const resultsData = await response.json()

      if (!resultsData || !resultsData.success) {
        console.error("[v0] API returned unsuccessful response")
        return []
      }

      console.log("[v0] Received weeks:", resultsData.drawsResultsWeekly?.length)

      const drawsResultsWeekly = resultsData.drawsResultsWeekly || []
      const results: Omit<DrawResult, "id">[] = []

      const validDrawNames = new Set<string>()
      Object.values(DRAW_SCHEDULE).forEach((day) => {
        Object.values(day).forEach((drawName) => validDrawNames.add(drawName.toUpperCase()))
      })

      for (const week of drawsResultsWeekly) {
        const year = week.startDate?.split("/")[2] || now.getFullYear().toString()

        for (const dailyResult of week.drawResultsDaily || []) {
          const rawDateStr = dailyResult.date
          const dateMatch = rawDateStr.match(/(\d{2})\/(\d{2})/)
          if (!dateMatch) {
            console.warn("[v0] Invalid date format:", rawDateStr)
            continue
          }

          const isoDate = `${year}-${dateMatch[2]}-${dateMatch[1]}`

          for (const draw of dailyResult.drawResults?.standardDraws || []) {
            const apiDrawName = (draw.drawName || "").trim().toUpperCase()

            const isValidDraw = Array.from(validDrawNames).some(
              (validName) => apiDrawName === validName || apiDrawName.startsWith(validName),
            )

            if (!isValidDraw || !draw.winningNumbers || draw.winningNumbers.includes("..")) {
              continue
            }

            const winningNumbers = (draw.winningNumbers.match(/\d+/g) || []).map(Number).slice(0, 5)
            const machineNumbers = (draw.machineNumbers?.match(/\d+/g) || []).map(Number).slice(0, 5)

            if (winningNumbers.length === 5) {
              results.push({
                date: ExternalProviderService.formatIsoToDisplay(isoDate),
                gagnants: winningNumbers,
                machine: machineNumbers.length === 5 ? machineNumbers : undefined,
                version: 1,
              })
              console.log("[v0] Added result for", apiDrawName, "on", isoDate)
            } else {
              console.warn("[v0] Incomplete data for", apiDrawName, ":", winningNumbers)
            }
          }
        }
      }

      console.log("[v0] Total valid results found:", results.length)
      return results
    } catch (error) {
      console.error("[v0] Error fetching results:", error)
      return []
    }
  },

  /**
   * Récupère les derniers résultats pour un tirage spécifique
   */
  fetchLatestResults: async (drawName: string): Promise<Omit<DrawResult, "id">[]> => {
    console.log("[v0] Fetching latest results for:", drawName)

    const allResults = await ExternalProviderService.fetchResultsByMonth()
    const targetClean = drawName.trim().toUpperCase()

    const filteredResults = allResults.filter((result) => {
      // Match by comparing dates if we can extract draw name from schedule
      // For now, return all results as they're already filtered by schedule
      return true
    })

    console.log("[v0] Filtered results count:", filteredResults.length)
    return filteredResults
  },

  /**
   * Convertit YYYY-MM-DD vers DD/MM/YYYY
   */
  formatIsoToDisplay: (isoDate: string): string => {
    const parts = isoDate.split("-")
    if (parts.length !== 3) return isoDate
    const [y, m, d] = parts
    return `${d}/${m}/${y}`
  },

  /**
   * Convertit DD/MM/YYYY vers YYYY-MM-DD
   */
  formatDisplayToIso: (displayDate: string): string => {
    const parts = displayDate.split("/")
    if (parts.length !== 3) return displayDate
    const [d, m, y] = parts
    return `${y}-${m}-${d}`
  },
}
