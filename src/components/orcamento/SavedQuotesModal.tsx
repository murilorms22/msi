import { useEffect, useMemo, useState } from 'react'
import {
  Copy,
  FileText,
  FolderOpen,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import {
  formatCurrencyBRL,
  formatIsoDateToBR,
  type OrcamentoRecord,
} from '../../lib/orcamentosApi'

interface SavedQuotesModalProps {
  open: boolean
  onClose: () => void
  orcamentos: OrcamentoRecord[]
  activeId: string | null
  loading: boolean
  error: string | null
  onRefresh: () => void
  onLoad: (record: OrcamentoRecord) => void
  onDuplicate: (record: OrcamentoRecord) => void
  onDelete: (record: OrcamentoRecord) => Promise<void>
}

export function SavedQuotesModal({
  open,
  onClose,
  orcamentos,
  activeId,
  loading,
  error,
  onRefresh,
  onLoad,
  onDuplicate,
  onDelete,
}: SavedQuotesModalProps) {
  const [search, setSearch] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  useEffect(() => {
    if (!open) {
      setConfirmDeleteId(null)
      return
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return orcamentos
    return orcamentos.filter((o) => {
      const num = String(o.numero)
      const nome = o.cliente_nome.toLowerCase()
      const empresa = o.cliente_empresa.toLowerCase()
      const itensMatch = o.itens.some((i) => i.descricao.toLowerCase().includes(q))
      return nome.includes(q) || empresa.includes(q) || num.includes(q) || itensMatch
    })
  }, [orcamentos, search])

  if (!open) return null

  const handleConfirmDelete = async (record: OrcamentoRecord) => {
    setDeletingId(record.id)
    try {
      await onDelete(record)
      setConfirmDeleteId(null)
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-xs print:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Orçamentos salvos"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
        {/* Header da gaveta */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-sky-50 text-[#0284c7]">
              <FolderOpen className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Orçamentos Salvos
              </h2>
              <p className="text-xs text-slate-500">
                {orcamentos.length}{' '}
                {orcamentos.length === 1 ? 'registro no banco' : 'registros no banco'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              title="Atualizar lista"
              className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-sky-300 hover:bg-sky-50 hover:text-[#0284c7] disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar"
              className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Busca */}
        <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por cliente, empresa, nº ou serviço..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-800 outline-none transition focus:border-[#0284c7] focus:ring-2 focus:ring-sky-500/20"
            />
          </div>
        </div>

        {/* Lista */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {error && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700">
              {error}
            </div>
          )}

          {loading && orcamentos.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400">
              <Loader2 className="h-7 w-7 animate-spin text-[#0284c7]" />
              <p className="mt-3 text-sm">Carregando orçamentos...</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center text-slate-400">
              <FileText className="h-10 w-10 text-slate-300" />
              <p className="mt-3 text-sm font-medium text-slate-600">
                {search.trim()
                  ? 'Nenhum orçamento encontrado para essa busca.'
                  : 'Nenhum orçamento salvo ainda.'}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {search.trim()
                  ? 'Tente outro nome de cliente ou empresa.'
                  : 'Preencha a folha e clique em "Salvar orçamento".'}
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {filtered.map((record) => {
                const isActive = record.id === activeId
                const isConfirming = confirmDeleteId === record.id
                const isDeleting = deletingId === record.id

                return (
                  <li
                    key={record.id}
                    className={`rounded-xl border p-4 transition ${
                      isActive
                        ? 'border-[#0284c7] bg-sky-50/50 ring-1 ring-sky-200'
                        : 'border-slate-200 bg-white hover:border-sky-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-[#0284c7]">
                            #{String(record.numero).padStart(4, '0')}
                          </span>
                          <span className="text-xs text-slate-500">
                            {formatIsoDateToBR(record.data_orcamento)}
                          </span>
                          {isActive && (
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                              Em edição
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1.5 truncate text-sm font-semibold text-slate-900">
                          {record.cliente_nome.trim() || 'Cliente sem nome'}
                        </h3>
                        {record.cliente_empresa.trim() && (
                          <p className="truncate text-xs text-slate-500">
                            {record.cliente_empresa}
                          </p>
                        )}
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="text-sm font-bold tabular-nums text-[#0284c7]">
                          {formatCurrencyBRL(record.total_geral)}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {record.itens.length}{' '}
                          {record.itens.length === 1 ? 'item' : 'itens'}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => {
                          onLoad(record)
                          onClose()
                        }}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0284c7] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0369a1]"
                      >
                        Carregar / Editar
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onDuplicate(record)
                          onClose()
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-sky-300 hover:bg-sky-50 hover:text-[#0284c7]"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Duplicar
                      </button>

                      {isConfirming ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => handleConfirmDelete(record)}
                            className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
                          >
                            {isDeleting ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              'Confirmar'
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg px-2 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(record.id)}
                          aria-label="Excluir orçamento"
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Excluir
                        </button>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
