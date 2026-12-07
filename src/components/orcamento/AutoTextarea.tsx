import { useEffect, useRef, type TextareaHTMLAttributes } from 'react'

interface AutoTextareaProps
  extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'> {
  value: string
  onChange: (value: string) => void
  printClassName?: string
}

/**
 * Textarea auto-expansível para tela com espelho otimizado para impressão (PDF),
 * garantindo que descrições longas nunca sejam cortadas nem exibam barra de rolagem.
 */
export function AutoTextarea({
  value,
  onChange,
  className = '',
  printClassName = '',
  rows = 1,
  ...rest
}: AutoTextareaProps) {
  const ref = useRef<HTMLTextAreaElement | null>(null)

  const adjustHeight = () => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }

  useEffect(() => {
    adjustHeight()
  }, [value])

  useEffect(() => {
    window.addEventListener('resize', adjustHeight)
    return () => window.removeEventListener('resize', adjustHeight)
  }, [])

  return (
    <>
      <textarea
        ref={ref}
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`resize-none overflow-hidden print:hidden ${className}`}
        {...rest}
      />
      <div
        className={`hidden whitespace-pre-wrap break-words print:block ${printClassName}`}
        aria-hidden="true"
      >
        {value || '\u00A0'}
      </div>
    </>
  )
}
