import { useEffect, useState } from 'react'
import { formatCurrencyBRL } from '../../lib/orcamentosApi'

interface CurrencyInputProps {
  value: number
  onChange: (value: number) => void
  ariaLabel?: string
  invalid?: boolean
}

function parseBrazilianNumber(raw: string): number {
  const cleaned = raw.replace(/[^\d.,]/g, '')
  if (!cleaned) return 0

  const lastComma = cleaned.lastIndexOf(',')
  const lastDot = cleaned.lastIndexOf('.')

  let normalized = cleaned
  if (lastComma > lastDot) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.')
  } else if (lastDot > lastComma && lastComma === -1) {
    const afterDot = cleaned.slice(lastDot + 1)
    if (afterDot.length === 3 && cleaned.indexOf('.') === lastDot && cleaned.length > 4) {
      normalized = cleaned.replace(/\./g, '')
    }
  } else {
    normalized = cleaned.replace(/,/g, '')
  }

  const parsed = Number.parseFloat(normalized)
  return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed * 100) / 100 : 0
}

function formatInputValue(value: number): string {
  if (!value) return ''
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

/**
 * Input monetário BRL limpo: transparente em repouso (como papel timbrado)
 * e com destaque sutil ao passar o mouse ou focar.
 */
export function CurrencyInput({ value, onChange, ariaLabel, invalid = false }: CurrencyInputProps) {
  const [focused, setFocused] = useState(false)
  const [draft, setDraft] = useState(() => formatInputValue(value))

  useEffect(() => {
    if (!focused) {
      setDraft(formatInputValue(value))
    }
  }, [value, focused])

  return (
    <>
      <div
        className={`flex items-center justify-end gap-1 rounded-md border px-2 py-1.5 transition-colors print:hidden ${
          invalid
            ? 'border-red-400 bg-red-50/70 focus-within:border-red-500 focus-within:bg-white'
            : 'border-transparent hover:border-slate-200 hover:bg-sky-50/40 focus-within:border-[#0284c7] focus-within:bg-sky-50/50'
        }`}
      >
        <span className="select-none text-xs font-medium text-slate-400">R$</span>
        <input
          type="text"
          inputMode="decimal"
          aria-label={ariaLabel}
          value={draft}
          placeholder="0,00"
          onFocus={() => {
            setFocused(true)
            setDraft(value ? String(value).replace('.', ',') : '')
          }}
          onBlur={() => {
            setFocused(false)
            const parsed = parseBrazilianNumber(draft)
            onChange(parsed)
            setDraft(formatInputValue(parsed))
          }}
          onChange={(e) => {
            const next = e.target.value
            setDraft(next)
            onChange(parseBrazilianNumber(next))
          }}
          className="w-full min-w-[66px] bg-transparent text-right text-sm tabular-nums text-slate-800 outline-none placeholder:text-slate-300"
        />
      </div>
      <span className="hidden text-right text-[12px] tabular-nums text-slate-900 print:block">
        {formatCurrencyBRL(value)}
      </span>
    </>
  )
}
