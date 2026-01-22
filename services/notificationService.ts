/**
 * Service de notifications push et alertes en temps réel
 */

import { getWatchlist } from "./userPreferencesService"

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || ""
const NOTIFICATION_PERMISSION_KEY = "lotopro_notification_permission"

interface NotificationPayload {
  title: string
  body: string
  icon?: string
  badge?: string
  tag?: string
  data?: Record<string, any>
  actions?: Array<{ action: string; title: string; icon?: string }>
}

/**
 * Vérifie si les notifications sont supportées et autorisées
 */
export const isNotificationSupported = (): boolean => {
  return typeof window !== "undefined" && "Notification" in window && "serviceWorker" in navigator
}

/**
 * Demande la permission pour les notifications
 */
export const requestNotificationPermission = async (): Promise<NotificationPermission> => {
  if (!isNotificationSupported()) {
    console.warn("[Notification] Not supported in this browser")
    return "denied"
  }

  const permission = await Notification.requestPermission()
  localStorage.setItem(NOTIFICATION_PERMISSION_KEY, permission)
  return permission
}

/**
 * Obtient le statut actuel de la permission
 */
export const getNotificationPermission = (): NotificationPermission => {
  if (!isNotificationSupported()) return "denied"
  return Notification.permission
}

/**
 * Envoie une notification locale
 */
export const sendLocalNotification = async (payload: NotificationPayload): Promise<boolean> => {
  if (!isNotificationSupported() || Notification.permission !== "granted") {
    console.warn("[Notification] Permission not granted")
    return false
  }

  try {
    const registration = await navigator.serviceWorker.ready

    await registration.showNotification(payload.title, {
      body: payload.body,
      icon: payload.icon || "/pwa-icon.svg",
      badge: payload.badge || "/pwa-icon.svg",
      tag: payload.tag || "lotopro-notification",
      data: payload.data,
      actions: payload.actions,
      vibrate: [200, 100, 200],
      requireInteraction: false,
    })

    return true
  } catch (error) {
    console.error("[Notification] Error sending:", error)
    return false
  }
}

/**
 * Notification pour un résultat de tirage
 */
export const notifyDrawResult = async (
  drawName: string,
  numbers: number[],
  watchlistHits: number[],
): Promise<boolean> => {
  const hasWatchlistHits = watchlistHits.length > 0

  const payload: NotificationPayload = {
    title: hasWatchlistHits ? `Alerte Watchlist - ${drawName}` : `Résultat ${drawName}`,
    body: hasWatchlistHits
      ? `Vos numéros ${watchlistHits.join(", ")} sont sortis ! Tirage: ${numbers.join("-")}`
      : `Numéros gagnants: ${numbers.join("-")}`,
    tag: `draw-result-${drawName}-${Date.now()}`,
    data: {
      type: "draw_result",
      drawName,
      numbers,
      watchlistHits,
      timestamp: Date.now(),
    },
    actions: [
      { action: "view", title: "Voir détails" },
      { action: "dismiss", title: "Fermer" },
    ],
  }

  return sendLocalNotification(payload)
}

/**
 * Notification pour une prédiction générée
 */
export const notifyPredictionReady = async (
  drawName: string,
  confidence: number,
  topNumbers: number[],
): Promise<boolean> => {
  const payload: NotificationPayload = {
    title: `Prédiction ${drawName} prête`,
    body: `Confiance: ${confidence}% | Focus: ${topNumbers.slice(0, 3).join(", ")}...`,
    tag: `prediction-${drawName}-${Date.now()}`,
    data: {
      type: "prediction_ready",
      drawName,
      confidence,
      topNumbers,
      timestamp: Date.now(),
    },
    actions: [{ action: "view", title: "Voir analyse" }],
  }

  return sendLocalNotification(payload)
}

/**
 * Notification de rappel avant un tirage
 */
export const notifyUpcomingDraw = async (drawName: string, minutesUntil: number): Promise<boolean> => {
  const payload: NotificationPayload = {
    title: `Tirage imminent - ${drawName}`,
    body: `Le tirage ${drawName} commence dans ${minutesUntil} minutes. Vérifiez vos prédictions !`,
    tag: `upcoming-${drawName}`,
    data: {
      type: "upcoming_draw",
      drawName,
      minutesUntil,
      timestamp: Date.now(),
    },
    actions: [{ action: "predict", title: "Voir prédictions" }],
  }

  return sendLocalNotification(payload)
}

/**
 * Vérifie les hits de la watchlist et envoie une notification si nécessaire
 */
export const checkWatchlistAndNotify = async (drawName: string, winningNumbers: number[]): Promise<void> => {
  const watchlist = getWatchlist()
  const hits = watchlist.filter((n) => winningNumbers.includes(n))

  if (hits.length > 0) {
    await notifyDrawResult(drawName, winningNumbers, hits)
  }
}

/**
 * Planifie les notifications de rappel pour les tirages du jour
 */
export const scheduleDrawReminders = async (
  schedule: Record<string, string>,
  reminderMinutes = 15,
): Promise<void> => {
  if (getNotificationPermission() !== "granted") return

  const now = new Date()
  const currentTime = now.getHours() * 60 + now.getMinutes()

  for (const [time, drawName] of Object.entries(schedule)) {
    const [hours, minutes] = time.split(":").map(Number)
    const drawTimeMinutes = hours * 60 + minutes
    const minutesUntilDraw = drawTimeMinutes - currentTime

    // Si le tirage est dans moins de reminderMinutes et pas encore passé
    if (minutesUntilDraw > 0 && minutesUntilDraw <= reminderMinutes) {
      // Délai avant d'envoyer la notification
      const delay = Math.max(0, (minutesUntilDraw - reminderMinutes) * 60 * 1000)

      setTimeout(() => {
        notifyUpcomingDraw(drawName, reminderMinutes)
      }, delay)
    }
  }
}

/**
 * Abonnement aux notifications push (si un backend est configuré)
 */
export const subscribeToPush = async (): Promise<PushSubscription | null> => {
  if (!isNotificationSupported() || !VAPID_PUBLIC_KEY) {
    console.warn("[Push] Not supported or VAPID key missing")
    return null
  }

  try {
    const registration = await navigator.serviceWorker.ready

    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    })

    // Envoyer l'abonnement au serveur (à implémenter si nécessaire)
    // await fetch('/api/push/subscribe', { method: 'POST', body: JSON.stringify(subscription) });

    console.log("[Push] Subscribed successfully")
    return subscription
  } catch (error) {
    console.error("[Push] Subscription failed:", error)
    return null
  }
}

/**
 * Convertit une clé VAPID en Uint8Array
 */
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/")

  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

export const NotificationService = {
  isNotificationSupported,
  requestNotificationPermission,
  getNotificationPermission,
  sendLocalNotification,
  notifyDrawResult,
  notifyPredictionReady,
  notifyUpcomingDraw,
  checkWatchlistAndNotify,
  scheduleDrawReminders,
  subscribeToPush,
}
