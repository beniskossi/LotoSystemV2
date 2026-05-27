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
 * Résultat enrichi avec le nom du tirage (interne au service)
 */
export interface ExternalDrawResult extends Omit<DrawResult, "id"> {
  drawName: string
}

/**
 * Service d'interface avec l'API officielle Loto Bonheur (via Next.js API Route).
 * NE GÉNÈRE JAMAIS DE NUMÉROS ALÉATOIRES — UNIQUEMENT LES VRAIS RÉSULTATS OFFICIELS.
 */
export const ExternalProviderService = {
  /**
   * Récupère TOUS les résultats officiels d'un mois, taggés par drawName.
   */
  fetchAllResultsByMonth: async (month?: string): Promise<ExternalDrawResult[]> => {
    console.log("[v0] Fetching real results by month:", month)

    if (typeof navigator !== "undefined" && !navigator.onLine) {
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
        headers: { "Content-Type": "application/json" },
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

      const drawsResultsWeekly = resultsData.drawsResultsWeekly || []
      const results: ExternalDrawResult[] = []

      // Carte: nom officiel canonique → nom utilisé dans l'app (préserve la casse)
      const canonicalNames = new Map<string, string>()
      Object.values(DRAW_SCHEDULE).forEach((day) => {
        Object.values(day).forEach((drawName) => {
          canonicalNames.set(drawName.toUpperCase(), drawName)
        })
      })

      for (const week of drawsResultsWeekly) {
        const year = week.startDate?.split("/")[2] || now.getFullYear().toString()

        for (const dailyResult of week.drawResultsDaily || []) {
          const rawDateStr = dailyResult.date
          const dateMatch = rawDateStr?.match(/(\d{2})\/(\d{2})/)
          if (!dateMatch) continue

          const isoDate = `${year}-${dateMatch[2]}-${dateMatch[1]}`

          for (const draw of dailyResult.drawResults?.standardDraws || []) {
            const apiDrawNameRaw = (draw.drawName || "").trim()
            const apiDrawName = apiDrawNameRaw.toUpperCase()

            // Trouver la correspondance canonique
            let matchedCanonical: string | null = null
            for (const [upper, original] of canonicalNames) {
              if (apiDrawName === upper || apiDrawName.startsWith(upper)) {
                matchedCanonical = original
                break
              }
            }

            if (!matchedCanonical) continue
            if (!draw.winningNumbers || draw.winningNumbers.includes("..")) continue

            const winningNumbers = (draw.winningNumbers.match(/\d+/g) || []).map(Number).slice(0, 5)
            const machineNumbers = (draw.machineNumbers?.match(/\d+/g) || []).map(Number).slice(0, 5)

            // Validation stricte: 5 numéros entre 1 et 90
            const validWinning =
              winningNumbers.length === 5 && winningNumbers.every((n) => Number.isInteger(n) && n >= 1 && n <= 90)

            if (!validWinning) {
              console.warn("[v0] Invalid winning numbers for", apiDrawNameRaw, winningNumbers)
              continue
            }

            const validMachine =
              machineNumbers.length === 5 && machineNumbers.every((n) => Number.isInteger(n) && n >= 1 && n <= 90)

            results.push({
              drawName: matchedCanonical,
              date: ExternalProviderService.formatIsoToDisplay(isoDate),
              gagnants: winningNumbers,
              machine: validMachine ? machineNumbers : undefined,
              version: 1,
            })
          }
        }
      }

      console.log("[v0] Total real results parsed:", results.length)
      return results
    } catch (error) {
      console.error("[v0] Error fetching results:", error)
      return []
    }
  },

  /**
   * Compatibilité: retourne tous les résultats sans tag (sans drawName).
   * @deprecated Préférez fetchAllResultsByMonth pour le tri par tirage.
   */
  fetchResultsByMonth: async (month?: string): Promise<Omit<DrawResult, "id">[]> => {
    const all = await ExternalProviderService.fetchAllResultsByMonth(month)
    return all.map(({ drawName, ...rest }) => rest)
  },

  /**
   * Récupère UNIQUEMENT les vrais résultats officiels d'un tirage donné.
   */
  fetchLatestResults: async (drawName: string): Promise<Omit<DrawResult, "id">[]> => {
    console.log("[v0] Fetching real latest results for:", drawName)

    const all = await ExternalProviderService.fetchAllResultsByMonth()
    const targetClean = drawName.trim().toUpperCase()

    const filtered = all
      .filter((r) => r.drawName.toUpperCase() === targetClean)
      .map(({ drawName: _dn, ...rest }) => rest)

    console.log(`[v0] Real results for ${drawName}:`, filtered.length)
    return filtered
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
