import { useEffect } from 'react'
import { ExternalLink, MoreVertical, PlusSquare, Share, Smartphone, X } from 'lucide-react'
import { IMAGES } from '../../data/content'

interface PwaInstallModalProps {
  open: boolean
  isIos: boolean
  isMobile: boolean
  isInAppBrowser: boolean
  onClose: () => void
}

export function PwaInstallModal({
  open,
  isIos,
  isMobile,
  isInAppBrowser,
  onClose,
}: PwaInstallModalProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      id="orcamento-pwa-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="orcamento-pwa-modal-title"
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-slate-900/55 p-4 backdrop-blur-xs sm:items-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-sky-200 bg-white p-6 text-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#0284c7] p-1.5 shadow-sm">
              <img src={IMAGES.logo} alt="MSI Orçamentos" className="h-full w-full object-contain" />
            </div>
            <div>
              <h2 id="orcamento-pwa-modal-title" className="font-display text-base font-bold text-slate-900">
                Instalar MSI Orçamentos
              </h2>
              <p className="text-xs text-slate-500">Abra direto da tela inicial como aplicativo</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isInAppBrowser ? (
          <div className="mt-4 space-y-3 text-sm text-slate-700">
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900">
              Você abriu o site dentro de um navegador interno (como app do Google, WhatsApp ou Instagram), que não
              permite instalar aplicativos. Abra primeiro no navegador do celular:
            </p>
            <ol className="space-y-2.5 text-sm">
              <li className="flex items-start gap-2.5">
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-sky-100 text-xs font-bold text-[#0284c7]">
                  1
                </span>
                <span>
                  Toque no menu e escolha{' '}
                  <strong className="inline-flex items-center gap-1 text-slate-900">
                    {isIos ? <ExternalLink className="h-3.5 w-3.5 text-[#0284c7]" /> : <MoreVertical className="h-3.5 w-3.5 text-[#0284c7]" />}
                    {isIos ? 'Abrir no Safari' : 'Abrir no Chrome'}
                  </strong>
                  .
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-sky-100 text-xs font-bold text-[#0284c7]">
                  2
                </span>
                <span>Toque novamente no ícone de baixar aqui no topo do painel.</span>
              </li>
            </ol>
          </div>
        ) : isIos ? (
          <ol className="mt-4 space-y-2.5 text-sm text-slate-700">
            <li className="flex items-start gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
              <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-sky-100 text-xs font-bold text-[#0284c7]">
                1
              </span>
              <span>
                Toque no ícone{' '}
                <strong className="inline-flex items-center gap-1 text-slate-900">
                  <Share className="h-3.5 w-3.5 text-[#0284c7]" /> Compartilhar
                </strong>{' '}
                na barra do Safari.
              </span>
            </li>
            <li className="flex items-start gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
              <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-sky-100 text-xs font-bold text-[#0284c7]">
                2
              </span>
              <span>
                Role as opções e toque em{' '}
                <strong className="inline-flex items-center gap-1 text-slate-900">
                  <PlusSquare className="h-3.5 w-3.5 text-[#0284c7]" /> Adicionar à Tela de Início
                </strong>
                .
              </span>
            </li>
            <li className="flex items-start gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
              <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-sky-100 text-xs font-bold text-[#0284c7]">
                3
              </span>
              <span>
                Toque em <strong className="text-slate-900">Adicionar</strong> no canto superior direito.
              </span>
            </li>
          </ol>
        ) : isMobile ? (
          <ol className="mt-4 space-y-2.5 text-sm text-slate-700">
            <li className="flex items-start gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
              <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-sky-100 text-xs font-bold text-[#0284c7]">
                1
              </span>
              <span>
                Toque no menu{' '}
                <strong className="inline-flex items-center gap-1 text-slate-900">
                  <MoreVertical className="h-3.5 w-3.5 text-[#0284c7]" /> (⋮)
                </strong>{' '}
                no canto superior direito do navegador.
              </span>
            </li>
            <li className="flex items-start gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
              <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-sky-100 text-xs font-bold text-[#0284c7]">
                2
              </span>
              <span>
                Toque em{' '}
                <strong className="inline-flex items-center gap-1 text-slate-900">
                  <Smartphone className="h-3.5 w-3.5 text-[#0284c7]" /> Instalar aplicativo
                </strong>{' '}
                ou <strong className="text-slate-900">Adicionar à tela inicial</strong>.
              </span>
            </li>
          </ol>
        ) : (
          <p className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-sm text-slate-700">
            No Chrome ou Edge, clique no ícone de instalação na barra de endereços (à direita do link) ou abra o menu do
            navegador e escolha <strong className="text-slate-900">Instalar MSI Orçamentos</strong>.
          </p>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full rounded-xl bg-[#0284c7] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#0369a1]"
        >
          Entendi
        </button>
      </div>
    </div>
  )
}
