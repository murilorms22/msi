import { useSyncExternalStore } from 'react'

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[]
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
  prompt(): Promise<void>
}

interface NavigatorWithStandalone extends Navigator {
  standalone?: boolean
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as NavigatorWithStandalone).standalone === true ||
    document.referrer.startsWith('android-app://')
  )
}

function detectPlatform() {
  if (typeof navigator === 'undefined') {
    return { isIos: false, isAndroid: false, isMobile: false, isInAppBrowser: false }
  }
  const ua = navigator.userAgent || ''
  const isIos =
    /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const isAndroid = /android/i.test(ua)
  const isInAppBrowser =
    /FBAN|FBAV|Instagram|WhatsApp|Line\/|TikTok|Snapchat|GSA\/|GoogleApp|\bwv\b/i.test(ua)
  const isCoarsePointer =
    typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
  const isMobile = isIos || isAndroid || /mobile/i.test(ua) || isCoarsePointer
  return { isIos, isAndroid, isMobile, isInAppBrowser }
}

interface OrcamentoPwaState {
  deferredPrompt: BeforeInstallPromptEvent | null
  isInstalled: boolean
  isIos: boolean
  isAndroid: boolean
  isMobile: boolean
  isInAppBrowser: boolean
  guideOpen: boolean
}

let initialized = false

let state: OrcamentoPwaState = {
  deferredPrompt: null,
  isInstalled: detectStandalone(),
  ...detectPlatform(),
  guideOpen: false,
}

const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((l) => l())
}

function setState(patch: Partial<OrcamentoPwaState>) {
  state = { ...state, ...patch }
  emit()
}

/**
 * Inicializa Service Worker e captura `beforeinstallprompt` cedo (antes mesmo do PinGate),
 * chamado apenas quando o usuário acessa `/orcamento`.
 */
export function initOrcamentoPwa(): void {
  if (initialized || typeof window === 'undefined') return
  initialized = true

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    setState({ deferredPrompt: event as BeforeInstallPromptEvent })
  })

  window.addEventListener('appinstalled', () => {
    setState({ deferredPrompt: null, isInstalled: true, guideOpen: false })
  })

  const mq = window.matchMedia('(display-mode: standalone)')
  const onDisplayChange = (e: MediaQueryListEvent) => {
    if (e.matches) {
      setState({ isInstalled: true, deferredPrompt: null, guideOpen: false })
    }
  }
  mq.addEventListener?.('change', onDisplayChange)

  if ('serviceWorker' in navigator) {
    const registerSw = () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
        // Ignora falha silenciosa em ambientes sem HTTPS/SW
      })
    }
    if (document.readyState === 'complete') {
      registerSw()
    } else {
      window.addEventListener('load', registerSw, { once: true })
    }
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function getSnapshot(): OrcamentoPwaState {
  return state
}

export async function triggerOrcamentoPwaInstall(): Promise<'accepted' | 'dismissed' | 'guide'> {
  const promptEvent = state.deferredPrompt
  if (promptEvent) {
    try {
      await promptEvent.prompt()
      const { outcome } = await promptEvent.userChoice
      setState({ deferredPrompt: null })
      if (outcome === 'accepted') {
        setState({ isInstalled: true, guideOpen: false })
      }
      return outcome
    } catch {
      setState({ deferredPrompt: null, guideOpen: true })
      return 'guide'
    }
  }

  setState({ guideOpen: true })
  return 'guide'
}

export function closeOrcamentoPwaGuide(): void {
  setState({ guideOpen: false })
}

export function useOrcamentoPwa() {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
  return {
    ...snap,
    canPromptNative: snap.deferredPrompt !== null,
    install: triggerOrcamentoPwaInstall,
    closeGuide: closeOrcamentoPwaGuide,
  }
}
