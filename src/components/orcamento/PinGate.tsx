import { useState, type FormEvent } from 'react'
import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react'
import { IMAGES } from '../../data/content'

const PIN_STORAGE_KEY = 'msi_orcamento_pin_auth_v1'

export function getExpectedPin(): string | null {
  const configured = (import.meta.env.VITE_ORCAMENTO_PIN as string | undefined)?.trim()
  return configured ? configured : null
}

function buildAuthToken(pin: string): string {
  // Token determinístico simples vinculado ao PIN atual — se o PIN mudar no .env, exige nova validação
  let hash = 5381
  const payload = `msi-orcamentos::${pin}`
  for (let i = 0; i < payload.length; i++) {
    hash = (hash * 33) ^ payload.charCodeAt(i)
  }
  return `pin_${(hash >>> 0).toString(16)}`
}

export function isPinAuthenticated(): boolean {
  const expected = getExpectedPin()
  if (!expected) return false
  try {
    const saved = window.localStorage.getItem(PIN_STORAGE_KEY)
    return saved === buildAuthToken(expected)
  } catch {
    return false
  }
}

export function persistPinAuthentication(): void {
  const expected = getExpectedPin()
  if (!expected) return
  try {
    window.localStorage.setItem(PIN_STORAGE_KEY, buildAuthToken(expected))
  } catch {
    // Ignora caso localStorage esteja indisponível (modo privado restrito)
  }
}

export function clearPinAuthentication(): void {
  try {
    window.localStorage.removeItem(PIN_STORAGE_KEY)
  } catch {
    // noop
  }
}

interface PinGateProps {
  onSuccess: () => void
}

export function PinGate({ onSuccess }: PinGateProps) {
  const [pin, setPin] = useState('')
  const [showPin, setShowPin] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const expectedPin = getExpectedPin()

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!expectedPin) {
      setError('PIN não configurado. Defina VITE_ORCAMENTO_PIN nas variáveis de ambiente.')
      return
    }
    if (pin.trim() === expectedPin) {
      persistPinAuthentication()
      setError(null)
      onSuccess()
    } else {
      setError('PIN incorreto. Tente novamente.')
      setPin('')
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#eef6f9] px-4 py-10">
      <div className="w-full max-w-sm rounded-2xl border border-sky-100 bg-white p-7 shadow-xl shadow-sky-900/10 sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-sky-50 ring-1 ring-sky-200/80">
            <img
              src={IMAGES.logo}
              alt="MSI IT Solutions"
              className="h-12 w-12 object-contain"
            />
          </div>
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0284c7]">
            <ShieldCheck className="h-3.5 w-3.5" />
            MSI · IT SOLUTIONS
          </span>
          <h1 className="mt-3 font-display text-2xl font-bold text-slate-900">
            MSI Orçamentos
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Digite o PIN de acesso para abrir o gerador e consultar orçamentos salvos.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="orcamento-pin"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
            >
              PIN de acesso
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="orcamento-pin"
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                autoComplete="current-password"
                autoFocus
                required
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value)
                  if (error) setError(null)
                }}
                placeholder="Digite o PIN"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-11 text-center text-lg font-semibold tracking-[0.35em] text-slate-900 outline-none transition focus:border-[#0284c7] focus:bg-white focus:ring-2 focus:ring-sky-500/20"
              />
              <button
                type="button"
                onClick={() => setShowPin((v) => !v)}
                aria-label={showPin ? 'Ocultar PIN' : 'Mostrar PIN'}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
              >
                {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-center text-xs font-medium text-red-700"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full rounded-xl bg-[#0284c7] px-4 py-3 text-sm font-semibold text-white shadow-md shadow-sky-600/25 transition hover:bg-[#0369a1] active:scale-[0.99]"
          >
            Entrar
          </button>
        </form>

        <div className="mt-6 border-t border-slate-100 pt-4 text-center">
          <a
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition hover:text-[#0284c7]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar para o site MSI
          </a>
        </div>
      </div>
    </div>
  )
}
