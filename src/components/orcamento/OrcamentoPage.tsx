import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  Building2,
  Calendar,
  CheckCircle2,
  Download,
  FilePlus2,
  FolderOpen,
  Loader2,
  Lock,
  MapPin,
  Plus,
  Printer,
  Save,
  UserRound,
  X,
} from 'lucide-react'
import { IMAGES } from '../../data/content'
import {
  DEFAULT_GARANTIA_TEXT,
  createEmptyItem,
  createOrcamento,
  deleteOrcamento,
  formatCurrencyBRL,
  formatIsoDateToBR,
  getTodayIsoDate,
  listOrcamentos,
  updateOrcamento,
  type OrcamentoItem,
  type OrcamentoRecord,
} from '../../lib/orcamentosApi'
import { isSupabaseConfigured } from '../../lib/supabase'
import { initOrcamentoPwa, useOrcamentoPwa } from '../../lib/useOrcamentoPwa'
import { AutoTextarea } from './AutoTextarea'
import { CurrencyInput } from './CurrencyInput'
import { PinGate, clearPinAuthentication, isPinAuthenticated } from './PinGate'
import { PwaInstallModal } from './PwaInstallModal'
import { SavedQuotesModal } from './SavedQuotesModal'

interface ToastState {
  type: 'success' | 'error'
  message: string
}

function buildClientDocumentTitle(clienteNome: string): string {
  const cleanName = clienteNome
    .trim()
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, 80)

  return cleanName ? `Orçamento - ${cleanName}` : 'Orçamento - MSI'
}

export function OrcamentoPage() {
  const [authenticated, setAuthenticated] = useState<boolean>(() => isPinAuthenticated())

  // Estado do formulário da folha
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingNumero, setEditingNumero] = useState<number | null>(null)
  const [clienteNome, setClienteNome] = useState('')
  const [clienteEmpresa, setClienteEmpresa] = useState('')
  const [itens, setItens] = useState<OrcamentoItem[]>(() => [createEmptyItem()])
  const [observacoesGarantia, setObservacoesGarantia] = useState(DEFAULT_GARANTIA_TEXT)
  const [validadeDias, setValidadeDias] = useState<number | null>(15)
  const [cidade, setCidade] = useState('Pelotas')
  const [dataOrcamento, setDataOrcamento] = useState<string>(() => getTodayIsoDate())

  // Estado do banco / UI
  const [orcamentos, setOrcamentos] = useState<OrcamentoRecord[]>([])
  const [loadingList, setLoadingList] = useState(false)
  const [listError, setListError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [downloadingPdf, setDownloadingPdf] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [showPrintValidation, setShowPrintValidation] = useState(false)
  const [toast, setToast] = useState<ToastState | null>(null)
  const toastTimerRef = useRef<number | null>(null)
  const pwa = useOrcamentoPwa()

  const showToast = useCallback((type: ToastState['type'], message: string) => {
    setToast({ type, message })
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null)
    }, 3800)
  }, [])

  // Configura título, theme-color azul MSI e registra Service Worker para PWA
  useEffect(() => {
    const prevTitle = document.title
    document.title = 'MSI Orçamentos · MSI IT Solutions'

    const themeMeta = document.querySelector('meta[name="theme-color"]')
    const prevTheme = themeMeta?.getAttribute('content')
    if (themeMeta) {
      themeMeta.setAttribute('content', '#0284c7')
    }

    initOrcamentoPwa()

    return () => {
      document.title = prevTitle
      if (themeMeta && prevTheme) themeMeta.setAttribute('content', prevTheme)
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    }
  }, [])

  // Busca orçamentos do Supabase somente após autenticação por PIN
  const fetchOrcamentos = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setListError(
        'Supabase não configurado. Adicione VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no arquivo .env.',
      )
      return
    }

    setLoadingList(true)
    setListError(null)
    try {
      const records = await listOrcamentos()
      setOrcamentos(records)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Não foi possível carregar os orçamentos.'
      setListError(msg)
    } finally {
      setLoadingList(false)
    }
  }, [])

  useEffect(() => {
    if (authenticated) {
      void fetchOrcamentos()
    }
  }, [authenticated, fetchOrcamentos])

  const totalGeral = useMemo(
    () =>
      itens.reduce((acc, item) => {
        const qty = Number.isFinite(item.quantidade) ? item.quantidade : 0
        const unit = Number.isFinite(item.valor_unitario) ? item.valor_unitario : 0
        return acc + qty * unit
      }, 0),
    [itens],
  )

  // Ações de itens
  const handleAddItem = () => {
    setItens((prev) => [...prev, createEmptyItem()])
  }

  const handleUpdateItem = (id: string, patch: Partial<OrcamentoItem>) => {
    setItens((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)))
  }

  const handleRemoveItem = (id: string) => {
    setItens((prev) => {
      if (prev.length <= 1) return [createEmptyItem()]
      return prev.filter((item) => item.id !== id)
    })
  }

  // Limpar / Novo orçamento
  const handleResetForm = () => {
    setEditingId(null)
    setEditingNumero(null)
    setClienteNome('')
    setClienteEmpresa('')
    setItens([createEmptyItem()])
    setObservacoesGarantia(DEFAULT_GARANTIA_TEXT)
    setValidadeDias(15)
    setCidade('Pelotas')
    setDataOrcamento(getTodayIsoDate())
    setShowPrintValidation(false)
    showToast('success', 'Novo orçamento em branco pronto para preenchimento.')
  }

  // Salvar (cria novo ou atualiza orçamento carregado)
  const handleSave = async () => {
    if (!isSupabaseConfigured) {
      showToast(
        'error',
        'Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no .env para salvar.',
      )
      return
    }

    setSaving(true)
    try {
      const payload = {
        cliente_nome: clienteNome.trim(),
        cliente_empresa: clienteEmpresa.trim(),
        itens: itens.map((item) => ({
          id: item.id,
          quantidade: Number.isFinite(item.quantidade) ? item.quantidade : 0,
          descricao: item.descricao,
          valor_unitario: Number.isFinite(item.valor_unitario) ? item.valor_unitario : 0,
        })),
        observacoes_garantia: observacoesGarantia.trim() || DEFAULT_GARANTIA_TEXT,
        validade_dias:
          validadeDias !== null && Number.isFinite(validadeDias) && validadeDias > 0
            ? validadeDias
            : 0,
        cidade: cidade.trim() || 'Pelotas',
        data_orcamento: dataOrcamento || getTodayIsoDate(),
        total_geral: Math.round(totalGeral * 100) / 100,
      }

      if (editingId) {
        const updated = await updateOrcamento(editingId, payload)
        setEditingNumero(updated.numero)
        setOrcamentos((prev) => [updated, ...prev.filter((o) => o.id !== updated.id)])
        showToast(
          'success',
          `Orçamento #${String(updated.numero).padStart(4, '0')} atualizado com sucesso!`,
        )
      } else {
        const created = await createOrcamento(payload)
        setEditingId(created.id)
        setEditingNumero(created.numero)
        setOrcamentos((prev) => [created, ...prev])
        showToast(
          'success',
          `Orçamento #${String(created.numero).padStart(4, '0')} salvo com sucesso!`,
        )
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao salvar orçamento.'
      showToast('error', msg)
    } finally {
      setSaving(false)
    }
  }

  // Carregar orçamento para edição
  const handleLoadRecord = (record: OrcamentoRecord) => {
    setEditingId(record.id)
    setEditingNumero(record.numero)
    setClienteNome(record.cliente_nome)
    setClienteEmpresa(record.cliente_empresa)
    setItens(
      record.itens.length > 0
        ? record.itens.map((i) => ({ ...i }))
        : [createEmptyItem()],
    )
    setObservacoesGarantia(record.observacoes_garantia || DEFAULT_GARANTIA_TEXT)
    setValidadeDias(record.validade_dias > 0 ? record.validade_dias : null)
    setCidade(record.cidade || 'Pelotas')
    setDataOrcamento(record.data_orcamento || getTodayIsoDate())
    setShowPrintValidation(false)
    showToast(
      'success',
      `Orçamento #${String(record.numero).padStart(4, '0')} carregado para edição.`,
    )
  }

  // Duplicar orçamento (carrega dados como novo registro sem ID)
  const handleDuplicateRecord = (record: OrcamentoRecord) => {
    setEditingId(null)
    setEditingNumero(null)
    setClienteNome(record.cliente_nome)
    setClienteEmpresa(record.cliente_empresa)
    setItens(
      record.itens.length > 0
        ? record.itens.map((i) => ({
          ...createEmptyItem(),
          quantidade: i.quantidade,
          descricao: i.descricao,
          valor_unitario: i.valor_unitario,
        }))
        : [createEmptyItem()],
    )
    setObservacoesGarantia(record.observacoes_garantia || DEFAULT_GARANTIA_TEXT)
    setValidadeDias(record.validade_dias > 0 ? record.validade_dias : null)
    setCidade(record.cidade || 'Pelotas')
    setDataOrcamento(getTodayIsoDate())
    setShowPrintValidation(false)
    showToast(
      'success',
      `Orçamento #${String(record.numero).padStart(4, '0')} duplicado como novo.`,
    )
  }

  // Excluir orçamento
  const handleDeleteRecord = async (record: OrcamentoRecord) => {
    try {
      await deleteOrcamento(record.id)
      setOrcamentos((prev) => prev.filter((o) => o.id !== record.id))
      if (editingId === record.id) {
        setEditingId(null)
        setEditingNumero(null)
      }
      showToast(
        'success',
        `Orçamento #${String(record.numero).padStart(4, '0')} excluído.`,
      )
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao excluir orçamento.'
      showToast('error', msg)
    }
  }

  const isNomeMissing = clienteNome.trim().length === 0
  const isDataMissing = dataOrcamento.trim().length === 0

  const hasInvalidPdfItems = useMemo(
    () =>
      itens.length === 0 ||
      itens.some(
        (item) =>
          !(Number.isFinite(item.quantidade) && item.quantidade > 0) ||
          item.descricao.trim().length === 0 ||
          !(Number.isFinite(item.valor_unitario) && item.valor_unitario > 0),
      ),
    [itens],
  )

  const validateBeforePdfOrPrint = (actionLabel: string): boolean => {
    if (isNomeMissing || hasInvalidPdfItems || isDataMissing) {
      setShowPrintValidation(true)
      showToast(
        'error',
        `Preencha nome do cliente, data, quantidade, descrição e valor unitário de todos os itens para ${actionLabel}.`,
      )
      if (isNomeMissing) {
        const nomeEl = document.getElementById('cliente-nome')
        nomeEl?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        nomeEl?.focus()
      } else if (hasInvalidPdfItems) {
        document.getElementById('orcamento-itens')?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        })
      } else if (isDataMissing) {
        const dataEl = document.getElementById('orcamento-data')
        dataEl?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        dataEl?.focus()
      }
      return false
    }

    setShowPrintValidation(false)
    return true
  }

  // Baixar PDF automaticamente com nome "Orçamento - Nome do cliente.pdf"
  const handleDownloadPdf = async () => {
    if (!validateBeforePdfOrPrint('baixar o PDF')) return

    setDownloadingPdf(true)
    try {
      const { downloadOrcamentoPdf } = await import('../../lib/generateOrcamentoPdf')
      const filename = await downloadOrcamentoPdf({
        clienteNome,
        clienteEmpresa,
        itens,
        totalGeral,
        observacoesGarantia,
        validadeDias,
        cidade,
        dataOrcamento,
      })
      showToast('success', `PDF "${filename}" baixado com sucesso!`)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Não foi possível gerar o PDF.'
      showToast('error', msg)
    } finally {
      setDownloadingPdf(false)
    }
  }

  // Imprimir orçamento via janela nativa de impressão
  const handlePrintPdf = () => {
    if (!validateBeforePdfOrPrint('imprimir o orçamento')) return

    const previousTitle = document.title
    document.title = buildClientDocumentTitle(clienteNome)

    const restoreTitle = () => {
      document.title = previousTitle
      window.removeEventListener('afterprint', restoreTitle)
    }
    window.addEventListener('afterprint', restoreTitle)
    window.print()
    window.setTimeout(restoreTitle, 1500)
  }

    const handleLock = () => {
      clearPinAuthentication()
      setAuthenticated(false)
    }

    if (!authenticated) {
      return <PinGate onSuccess={() => setAuthenticated(true)} />
    }

    return (
      <div className="orcamento-root min-h-screen bg-[#eef6f9] pb-14 text-slate-900 print:min-h-0 print:bg-white print:pb-0">
        {/* BARRA FIXA MOBILE (< lg) — 4 botões grandes e claros */}
        <header className="no-print sticky top-0 z-30 border-b border-sky-200/80 bg-white/95 px-3 py-3 shadow-sm backdrop-blur-md lg:hidden">
          <div className="mx-auto max-w-[210mm]">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <img src={IMAGES.logo} alt="MSI" className="h-6 w-6 object-contain" />
                <span className="font-display text-sm font-bold text-slate-900">
                  MSI <span className="text-[#0284c7]">· IT SOLUTIONS</span>
                </span>
                {editingNumero !== null && (
                  <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-[#0284c7]">
                    #{String(editingNumero).padStart(4, '0')}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {!pwa.isInstalled && (
                  <button
                    type="button"
                    id="orcamento-install-pwa-mobile"
                    onClick={() => void pwa.install()}
                    title="Baixar aplicativo MSI Orçamentos"
                    aria-label="Baixar aplicativo MSI Orçamentos"
                    className="grid h-8 w-8 place-items-center rounded-lg bg-sky-50 text-[#0284c7] ring-1 ring-sky-200/80 transition hover:bg-sky-100 active:scale-[0.97]"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleLock}
                  title="Bloquear acesso (pedir PIN novamente)"
                  aria-label="Bloquear acesso"
                  className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  <Lock className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setModalOpen(true)
                  void fetchOrcamentos()
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm font-bold text-slate-800 shadow-2xs transition active:scale-[0.99]"
              >
                <FolderOpen className="h-4 w-4 text-[#0284c7]" />
                <span>Salvos ({orcamentos.length})</span>
              </button>

              <button
                type="button"
                onClick={handleResetForm}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3 py-3 text-sm font-bold text-slate-700 shadow-2xs transition active:scale-[0.99]"
              >
                <FilePlus2 className="h-4 w-4 text-slate-500" />
                <span>Limpar / Novo</span>
              </button>

              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-65"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                <span>{editingId ? 'Atualizar' : 'Salvar orçamento'}</span>
              </button>

              <button
                type="button"
                onClick={handlePrintPdf}
                className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#0284c7] bg-sky-50 px-3 py-3 text-sm font-bold text-[#0284c7] shadow-2xs transition hover:bg-sky-100 active:scale-[0.99]"
              >
                <Printer className="h-4 w-4" />
                <span>Imprimir</span>
              </button>

              <button
                type="button"
                onClick={() => void handleDownloadPdf()}
                disabled={downloadingPdf}
                className="col-span-2 inline-flex items-center justify-center gap-2 rounded-xl bg-[#0284c7] px-3 py-3 text-sm font-extrabold text-white shadow-md shadow-sky-600/25 transition hover:bg-[#0369a1] disabled:opacity-65"
              >
                {downloadingPdf ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                <span>{downloadingPdf ? 'Gerando PDF...' : 'Baixar PDF'}</span>
              </button>
            </div>
          </div>
        </header>

        {/* LAYOUT PRINCIPAL: Folha A4 + Painel Lateral Fixo à Direita (Desktop) */}
        <div className="mx-auto flex w-full max-w-[1120px] items-start justify-center gap-6 px-3 pt-5 sm:px-5 lg:pt-8 print:block print:max-w-none print:p-0">
          {/* FOLHA A4 */}
          <main className="w-full min-w-0 max-w-[210mm] flex-1 print:m-0 print:max-w-none print:p-0">
            <article
              id="orcamento-sheet"
              className="orcamento-sheet flex w-full flex-col rounded-2xl border border-slate-200/80 bg-white px-5 py-7 shadow-[0_18px_45px_-20px_rgba(2,132,199,0.22)] sm:px-12 sm:py-10 print:rounded-none print:border-0 print:p-0 print:shadow-none"
            >
              {/* 1. CABEÇALHO DA FOLHA */}
              <header className="flex flex-col items-center text-center">
                <div className="flex items-center justify-center gap-3.5">
                  <img
                    src={IMAGES.logo}
                    alt="Logo MSI IT Solution"
                    className="h-14 w-auto object-contain sm:h-16 print:h-14"
                  />
                  <div className="text-left leading-none">
                    <div className="font-display text-3xl font-extrabold tracking-tight text-[#0284c7] sm:text-[2.25rem] print:text-[32px]">
                      MSI
                    </div>
                    <div className="mt-1 text-[11px] font-bold uppercase tracking-[0.28em] text-slate-600 print:text-[10px]">
                      IT SOLUTION
                    </div>
                  </div>
                </div>
                <div className="mt-5 h-px w-full bg-gradient-to-r from-transparent via-sky-300 to-transparent print:mt-3.5 print:via-[#0284c7]" />
              </header>

              {/* 2. DESTINATÁRIO — claro, profissional e neutro em gênero */}
              <section className="mt-6 rounded-xl border border-sky-200/90 bg-sky-50/45 p-4 print:mt-4 print:rounded-none print:border-0 print:bg-transparent print:p-0">
                <div className="mb-2.5 flex items-center gap-2 print:mb-1 print:block">
                  <span className="rounded-md bg-[#0284c7] px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-white print:hidden">
                    Cliente
                  </span>
                  <p className="text-xs font-semibold text-sky-900 print:text-[11.5px] print:font-semibold print:text-slate-600">
                    Orçamento preparado para:
                  </p>
                </div>

                <div className="grid flex-1 gap-3 sm:grid-cols-2 print:block print:space-y-1">
                  <div className={!clienteNome.trim() ? 'print:hidden' : ''}>
                    <label
                      htmlFor="cliente-nome"
                      className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600 print:hidden"
                    >
                      Nome <span className="text-red-500">*</span>
                    </label>
                    <div
                      className={`flex items-center gap-2 rounded-lg border-2 px-3 py-2 shadow-2xs transition print:gap-1.5 print:rounded-none print:border-0 print:bg-transparent print:p-0 print:shadow-none ${showPrintValidation && isNomeMissing
                          ? 'border-red-400 bg-red-50/70 focus-within:border-red-500 focus-within:bg-white focus-within:ring-3 focus-within:ring-red-500/20'
                          : 'border-sky-200 bg-white hover:border-sky-300 focus-within:border-[#0284c7] focus-within:ring-3 focus-within:ring-sky-500/20'
                        }`}
                    >
                      <UserRound
                        className={`h-4 w-4 shrink-0 print:h-3.5 print:w-3.5 ${showPrintValidation && isNomeMissing
                            ? 'text-red-500 print:text-[#0284c7]'
                            : 'text-[#0284c7]'
                          }`}
                        aria-hidden="true"
                      />
                      <input
                        id="cliente-nome"
                        type="text"
                        value={clienteNome}
                        onChange={(e) => setClienteNome(e.target.value)}
                        placeholder="Nome do cliente"
                        className="w-full bg-transparent text-[15px] font-semibold text-slate-900 outline-none placeholder:font-normal placeholder:text-slate-400 print:text-[13.5px] print:font-bold print:placeholder-transparent"
                      />
                    </div>
                    {showPrintValidation && isNomeMissing && (
                      <p className="no-print mt-1 text-xs font-medium text-red-600">
                        Informe o nome para gerar o PDF.
                      </p>
                    )}
                  </div>

                  <div className={!clienteEmpresa.trim() ? 'print:hidden' : ''}>
                    <label
                      htmlFor="cliente-empresa"
                      className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600 print:hidden"
                    >
                      Empresa / Instituição
                    </label>
                    <div className="flex items-center gap-2 rounded-lg border-2 border-sky-200 bg-white px-3 py-2 shadow-2xs transition hover:border-sky-300 focus-within:border-[#0284c7] focus-within:ring-3 focus-within:ring-sky-500/20 print:gap-1.5 print:rounded-none print:border-0 print:bg-transparent print:p-0 print:shadow-none">
                      <Building2
                        className="h-4 w-4 shrink-0 text-[#0284c7] print:h-3.5 print:w-3.5"
                        aria-hidden="true"
                      />
                      <input
                        id="cliente-empresa"
                        type="text"
                        value={clienteEmpresa}
                        onChange={(e) => setClienteEmpresa(e.target.value)}
                        placeholder="Empresa ou instituição (opcional)..."
                        className="w-full bg-transparent text-[15px] font-medium text-slate-800 outline-none placeholder:font-normal placeholder:text-slate-400 print:text-[12.5px] print:text-slate-700 print:placeholder-transparent"
                      />
                    </div>
                  </div>
                </div>
              </section>

              {/* 3. TÍTULO CENTRALIZADO */}
              <div className="mt-7 mb-5 text-center print:mt-5 print:mb-3.5">
                <h1 className="font-display text-lg font-extrabold uppercase tracking-[0.22em] text-slate-900 sm:text-xl print:text-[17px]">
                  ORÇAMENTO
                </h1>
                <div className="mx-auto mt-1.5 h-[2px] w-12 rounded-full bg-[#0284c7]" />
              </div>

              {/* 4. TABELA DINÂMICA DE ITENS */}
              <section id="orcamento-itens" className="w-full">
                {showPrintValidation && hasInvalidPdfItems && (
                  <div
                    role="alert"
                    className="no-print mb-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 text-red-500" />
                    <span>
                      Para gerar o PDF, preencha <strong>Quantidade</strong>,{' '}
                      <strong>Descrição</strong> e <strong>Valor Unitário</strong> em todos os itens destacados abaixo.
                    </span>
                  </div>
                )}

                {/* Mobile (< 640px na tela): cartões limpos sem rolagem horizontal */}
                <div className="space-y-3 sm:hidden print:hidden">
                  {itens.map((item, idx) => {
                    const subtotal =
                      (Number.isFinite(item.quantidade) ? item.quantidade : 0) *
                      (Number.isFinite(item.valor_unitario) ? item.valor_unitario : 0)
                    const qtyInvalid =
                      showPrintValidation && !(Number.isFinite(item.quantidade) && item.quantidade > 0)
                    const descInvalid = showPrintValidation && item.descricao.trim().length === 0
                    const unitInvalid =
                      showPrintValidation &&
                      !(Number.isFinite(item.valor_unitario) && item.valor_unitario > 0)

                    return (
                      <div
                        key={item.id}
                        className={`rounded-xl border p-3.5 ${qtyInvalid || descInvalid || unitInvalid
                          ? 'border-red-300 bg-red-50/30'
                          : 'border-slate-200/90 bg-slate-50/40'
                          }`}
                      >
                        <div className="flex items-center justify-between gap-2 pb-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            Item {idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.id)}
                            title="Remover item"
                            aria-label={`Remover item ${idx + 1}`}
                            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-red-500 transition hover:bg-red-50"
                          >
                            <X className="h-3.5 w-3.5" />
                            Remover
                          </button>
                        </div>

                        <AutoTextarea
                          value={item.descricao}
                          onChange={(val) => handleUpdateItem(item.id, { descricao: val })}
                          placeholder="Descrição do serviço ou produto..."
                          aria-label={`Descrição do item ${idx + 1}`}
                          rows={2}
                          className={`w-full rounded-lg border px-3 py-2 text-sm text-slate-800 outline-none placeholder:text-slate-300 ${descInvalid
                            ? 'border-red-400 bg-red-50/70 focus:border-red-500 focus:bg-white'
                            : 'border-slate-200 bg-white focus:border-[#0284c7]'
                            }`}
                        />

                        <div className="mt-2.5 grid grid-cols-3 items-end gap-2">
                          <div>
                            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                              Quant.
                            </span>
                            <input
                              type="number"
                              min={0}
                              step="any"
                              value={item.quantidade === 0 ? '' : item.quantidade}
                              placeholder="1"
                              onChange={(e) => {
                                const raw = e.target.value
                                const val = raw === '' ? 0 : Number.parseFloat(raw)
                                handleUpdateItem(item.id, {
                                  quantidade: Number.isFinite(val) && val >= 0 ? val : 0,
                                })
                              }}
                              className={`w-full rounded-lg border px-2.5 py-1.5 text-center text-sm tabular-nums text-slate-800 outline-none ${qtyInvalid
                                ? 'border-red-400 bg-red-50/70 focus:border-red-500 focus:bg-white'
                                : 'border-slate-200 bg-white focus:border-[#0284c7]'
                                }`}
                            />
                          </div>

                          <div>
                            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                              Valor Unitário
                            </span>
                            <div
                              className={`rounded-lg border bg-white ${unitInvalid ? 'border-red-400' : 'border-slate-200'
                                }`}
                            >
                              <CurrencyInput
                                value={item.valor_unitario}
                                invalid={unitInvalid}
                                onChange={(val) =>
                                  handleUpdateItem(item.id, { valor_unitario: val })
                                }
                                ariaLabel={`Valor unitário do item ${idx + 1}`}
                              />
                            </div>
                          </div>

                          <div className="text-right">
                            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                              Total
                            </span>
                            <p className="py-1.5 text-sm font-bold tabular-nums text-slate-900">
                              {formatCurrencyBRL(subtotal)}
                            </p>
                          </div>
                        </div>
                      </div>
                    )
                  })}

                  <div className="flex items-center justify-between rounded-xl border border-sky-200 bg-sky-50 px-4 py-3">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-sky-950">
                      TOTAL GERAL
                    </span>
                    <span className="text-base font-extrabold tabular-nums text-[#0284c7]">
                      {formatCurrencyBRL(totalGeral)}
                    </span>
                  </div>
                </div>

                {/* Desktop (sm+) e Impressão/PDF (sempre tabela A4 de 4 colunas) */}
                <table className="orcamento-table hidden w-full border-collapse text-left text-sm sm:table print:table print:text-[12px]">
                  <thead>
                    <tr className="border-y border-sky-200 bg-sky-50/80 text-[11px] font-bold uppercase tracking-wider text-[#0369a1] print:border-y-2 print:border-[#0284c7] print:bg-sky-50">
                      <th className="w-[68px] px-2 py-2.5 text-center print:w-[52px] print:py-1.5">
                        Quant.
                      </th>
                      <th className="px-3 py-2.5 print:px-2 print:py-1.5">Descrição</th>
                      <th className="w-[132px] px-2 py-2.5 text-right print:w-[100px] print:py-1.5">
                        Valor Unitário
                      </th>
                      <th className="w-[126px] px-3 py-2.5 text-right print:w-[104px] print:px-2 print:py-1.5">
                        Total
                      </th>
                      <th className="w-[34px] py-2.5 print:hidden">
                        <span className="sr-only">Remover</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 print:divide-slate-200">
                    {itens.map((item, idx) => {
                      const subtotal =
                        (Number.isFinite(item.quantidade) ? item.quantidade : 0) *
                        (Number.isFinite(item.valor_unitario) ? item.valor_unitario : 0)
                      const qtyInvalid =
                        showPrintValidation && !(Number.isFinite(item.quantidade) && item.quantidade > 0)
                      const descInvalid = showPrintValidation && item.descricao.trim().length === 0
                      const unitInvalid =
                        showPrintValidation &&
                        !(Number.isFinite(item.valor_unitario) && item.valor_unitario > 0)

                      return (
                        <tr
                          key={item.id}
                          className="group align-top transition-colors hover:bg-slate-50/70 print:break-inside-avoid print:hover:bg-transparent"
                        >
                          {/* Quant. */}
                          <td className="px-1.5 py-2 text-center print:py-1.5">
                            <input
                              type="number"
                              min={0}
                              step="any"
                              aria-label={`Quantidade do item ${idx + 1}`}
                              value={item.quantidade === 0 ? '' : item.quantidade}
                              placeholder=""
                              onChange={(e) => {
                                const raw = e.target.value
                                const val = raw === '' ? 0 : Number.parseFloat(raw)
                                handleUpdateItem(item.id, {
                                  quantidade: Number.isFinite(val) && val >= 0 ? val : 0,
                                })
                              }}
                              className={`w-full rounded-md border px-1.5 py-1.5 text-center text-sm tabular-nums text-slate-800 outline-none transition print:rounded-none print:border-0 print:bg-transparent print:p-0 print:text-[12px] ${qtyInvalid
                                ? 'border-red-400 bg-red-50/70 focus:border-red-500 focus:bg-white'
                                : 'border-transparent bg-transparent hover:border-slate-200 hover:bg-sky-50/40 focus:border-[#0284c7] focus:bg-sky-50/50'
                                }`}
                            />
                          </td>

                          {/* Descrição */}
                          <td className="px-2 py-2 print:py-1.5">
                            <AutoTextarea
                              value={item.descricao}
                              onChange={(val) => handleUpdateItem(item.id, { descricao: val })}
                              placeholder="Descreva o serviço, peça ou equipamento..."
                              aria-label={`Descrição do item ${idx + 1}`}
                              className={`w-full rounded-md border px-2 py-1.5 text-sm leading-snug text-slate-800 outline-none transition placeholder:text-slate-300 ${descInvalid
                                ? 'border-red-400 bg-red-50/70 focus:border-red-500 focus:bg-white'
                                : 'border-transparent bg-transparent hover:border-slate-200 hover:bg-sky-50/40 focus:border-[#0284c7] focus:bg-sky-50/50'
                                }`}
                              printClassName="text-[12px] leading-snug text-slate-900"
                            />
                          </td>

                          {/* V. Unitário */}
                          <td className="px-1.5 py-2 text-right print:py-1.5">
                            <CurrencyInput
                              value={item.valor_unitario}
                              invalid={unitInvalid}
                              onChange={(val) =>
                                handleUpdateItem(item.id, { valor_unitario: val })
                              }
                              ariaLabel={`Valor unitário do item ${idx + 1}`}
                            />
                          </td>

                          {/* Total */}
                          <td className="px-3 py-3.5 text-right text-sm font-semibold tabular-nums text-slate-900 print:px-2 print:py-1.5 print:text-[12px]">
                            {formatCurrencyBRL(subtotal)}
                          </td>

                          {/* Remover linha (oculto no PDF) */}
                          <td className="py-2.5 text-center print:hidden">
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(item.id)}
                              title="Remover item"
                              aria-label={`Remover item ${idx + 1}`}
                              className="grid h-7 w-7 place-items-center rounded-md text-slate-300 transition hover:bg-red-50 hover:text-red-500 group-hover:text-red-400"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>

                  <tfoot>
                    <tr className="border-y-2 border-[#0284c7] bg-sky-50/80 print:break-inside-avoid print:bg-sky-50">
                      <td
                        colSpan={3}
                        className="px-3 py-3 text-right text-xs font-extrabold uppercase tracking-wider text-slate-800 print:py-2 print:text-[12px]"
                      >
                        TOTAL GERAL
                      </td>
                      <td className="px-3 py-3 text-right text-[15px] font-extrabold tabular-nums text-[#0284c7] print:px-2 print:py-2 print:text-[13.5px]">
                        {formatCurrencyBRL(totalGeral)}
                      </td>
                      <td className="print:hidden" />
                    </tr>
                  </tfoot>
                </table>

                {/* BOTÃO ÚNICO DE + ADICIONAR ITEM — grande destaque abaixo dos itens (oculto no PDF) */}
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="no-print group mt-4 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#0284c7] bg-sky-50 py-3.5 text-sm font-extrabold text-[#0284c7] shadow-sm shadow-sky-600/10 transition hover:bg-[#0284c7] hover:text-white active:scale-[0.99]"
                >
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-[#0284c7] text-white transition group-hover:bg-white group-hover:text-[#0284c7]">
                    <Plus className="h-4 w-4 stroke-[2.5]" />
                  </span>
                  <span>Adicionar item ao orçamento</span>
                </button>
              </section>

              {/* 5. TEXTO DE GARANTIA, SITE E VALIDADE — mais próximos dos itens */}
              <section className="mt-7 print:mt-6 print:break-inside-avoid">
                <AutoTextarea
                  value={observacoesGarantia}
                  onChange={setObservacoesGarantia}
                  rows={3}
                  aria-label="Observações e garantia"
                  className="w-full rounded-lg border border-transparent bg-transparent px-2.5 py-2 text-justify text-[13px] leading-relaxed text-slate-600 outline-none transition hover:border-slate-200 hover:bg-slate-50/60 focus:border-[#0284c7] focus:bg-sky-50/30"
                  printClassName="text-justify text-[11.5px] leading-relaxed text-slate-800"
                />

                <div className="mt-4 space-y-2 text-center text-[13px] text-slate-700 print:mt-4 print:space-y-1.5 print:text-[12px]">
                  <p>
                    Visite nosso site{' '}
                    <a
                      href="https://msiitsolutions.com.br"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#0284c7] underline decoration-sky-300 underline-offset-2 transition hover:decoration-[#0284c7]"
                    >
                      https://msiitsolutions.com.br
                    </a>
                  </p>

                    <p
                      className={`flex flex-wrap items-center justify-center gap-1.5 ${!validadeDias || validadeDias <= 0 ? 'print:hidden' : ''
                        }`}
                    >
                      <span>Esse Orçamento tem validade de</span>
                      <input
                        type="number"
                        min={1}
                        max={365}
                        value={validadeDias ?? ''}
                        placeholder="—"
                        onChange={(e) => {
                          const raw = e.target.value.trim()
                          if (!raw) {
                            setValidadeDias(null)
                            return
                          }
                          const val = Number.parseInt(raw, 10)
                          setValidadeDias(Number.isFinite(val) && val > 0 ? val : null)
                        }}
                        aria-label="Validade em dias (opcional)"
                        className="w-14 rounded-lg border-2 border-sky-200 bg-sky-50/50 py-1 text-center font-bold text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 hover:border-sky-300 focus:border-[#0284c7] focus:bg-white focus:ring-2 focus:ring-sky-500/20 print:hidden"
                      />
                      <span className="hidden font-semibold print:inline">{validadeDias}</span>
                      <span>{validadeDias === 1 ? 'dia.' : 'dias.'}</span>
                    </p>
                </div>
              </section>

              {/* 6. FORMALIDADES: LOCAL, DATA E ASSINATURA — um pouco mais abaixo, sem exagero */}
              <section className="mt-10 flex flex-col items-center text-center print:mt-10 print:break-inside-avoid">
                {/* Cidade e Data destacados na tela */}
                <div className="mx-auto flex max-w-md flex-wrap items-center justify-center gap-2.5 rounded-xl border border-sky-200/90 bg-sky-50/45 px-4 py-3 text-[13px] text-slate-700 print:m-0 print:block print:max-w-none print:rounded-none print:border-0 print:bg-transparent print:p-0 print:text-[12px]">
                  <div className="flex items-center gap-1.5 print:hidden">
                    <MapPin className="h-4 w-4 shrink-0 text-[#0284c7]" />
                    <input
                      type="text"
                      value={cidade}
                      onChange={(e) => setCidade(e.target.value)}
                      aria-label="Cidade"
                      placeholder="Cidade"
                      className="w-32 rounded-lg border-2 border-sky-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-900 shadow-2xs outline-none transition hover:border-sky-300 focus:border-[#0284c7] focus:ring-3 focus:ring-sky-500/20"
                    />
                  </div>
                  <span className="font-bold text-slate-400 print:hidden">,</span>
                  <div className="flex items-center gap-1.5 print:hidden">
                    <Calendar
                      className={`h-4 w-4 shrink-0 ${showPrintValidation && isDataMissing ? 'text-red-500' : 'text-[#0284c7]'
                        }`}
                    />
                    <input
                      id="orcamento-data"
                      type="date"
                      value={dataOrcamento}
                      onChange={(e) => setDataOrcamento(e.target.value)}
                      aria-label="Data do orçamento"
                      className={`rounded-lg border-2 px-3 py-1.5 text-sm font-semibold text-slate-900 shadow-2xs outline-none transition ${showPrintValidation && isDataMissing
                          ? 'border-red-400 bg-red-50/70 focus:border-red-500 focus:bg-white focus:ring-3 focus:ring-red-500/20'
                          : 'border-sky-200 bg-white hover:border-sky-300 focus:border-[#0284c7] focus:ring-3 focus:ring-sky-500/20'
                        }`}
                    />
                  </div>

                  {showPrintValidation && isDataMissing && (
                    <p className="no-print w-full text-center text-xs font-medium text-red-600">
                      Informe a data para gerar o PDF.
                    </p>
                  )}

                  {/* Versão impressa limpa */}
                  <p className="hidden font-medium text-slate-900 print:block">
                    {cidade.trim() || 'Pelotas'}, {formatIsoDateToBR(dataOrcamento)}
                  </p>
                </div>

                {/* Assinatura */}
                <div className="mt-10 w-full max-w-md pt-3 text-center print:mt-12 print:pt-2">
                  <div className="mx-auto mb-3 h-px w-64 bg-slate-400 print:w-72" />
                  <p className="text-sm font-bold text-slate-900 print:text-[12px]">
                    Vitor Hugo A. Ângelo
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 print:text-[11px] print:text-slate-700">
                    Técnico Responsável
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-[#0284c7] print:text-[11px]">
                    MSI - IT Solutions
                  </p>
                </div>
              </section>

              {/* 7. RODAPÉ FIXO DA MSI — sempre ancorado no rodapé da folha A4 */}
              <footer className="mt-12 w-full pt-4 print:mt-auto print:pt-8 print:break-inside-avoid">
                <div className="w-full border-t border-slate-200 pt-4 text-center text-[11px] leading-relaxed text-slate-500 print:border-slate-300 print:pt-3 print:text-[10px] print:leading-snug print:text-slate-700">
                  <p>Rua Dr. João Pessoa 486 – Porto – Cep: 96010-470 – Pelotas/RS</p>
                  <p>CNPJ: 57.994.276/0001-50 – Cel: (53)99977-7050</p>
                  <p>e-mail: manutencaomsi2022@gmail.com</p>
                  <p className="font-medium text-[#0284c7]">https://msiitsolutions.com.br</p>
                </div>
              </footer>
            </article>

            {/* Texto de ajuda discreto (oculto na impressão) */}
            <p className="no-print mt-4 text-center text-xs text-slate-400">
              Preencha os campos da folha ao lado e use o painel fixo à direita para salvar ou gerar o PDF A4.
            </p>
          </main>

          {/* PAINEL LATERAL FIXO À DIREITA DA FOLHA (Desktop lg+) — botões grandes empilhados */}
          <aside className="no-print sticky top-8 hidden w-60 shrink-0 self-start lg:block xl:w-64">
            <div className="rounded-2xl border border-sky-200/80 bg-white/95 p-4 shadow-lg shadow-sky-950/10 backdrop-blur-md">
              {/* Identificação + status */}
              <div className="mb-4 flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex min-w-0 items-center gap-2">
                  <img src={IMAGES.logo} alt="MSI" className="h-7 w-7 shrink-0 object-contain" />
                  <div className="min-w-0">
                    <p className="truncate font-display text-xs font-extrabold tracking-wide text-slate-900">
                      MSI · IT SOLUTIONS
                    </p>
                    <p className="text-[11px] font-semibold text-[#0284c7]">
                      {editingNumero !== null
                        ? `Editando #${String(editingNumero).padStart(4, '0')}`
                        : 'Novo orçamento'}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {!pwa.isInstalled && (
                    <button
                      type="button"
                      id="orcamento-install-pwa-desktop"
                      onClick={() => void pwa.install()}
                      title="Baixar aplicativo MSI Orçamentos"
                      aria-label="Baixar aplicativo MSI Orçamentos"
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-sky-50 text-[#0284c7] ring-1 ring-sky-200/80 transition hover:bg-sky-100 active:scale-[0.97]"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleLock}
                    title="Bloquear acesso (pedir PIN novamente)"
                    aria-label="Bloquear acesso"
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                  >
                    <Lock className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* 4 Botões Grandes Empilhados na Ordem Solicitada */}
              <div className="flex flex-col gap-3">
                {/* 1. Salvos */}
                <button
                  type="button"
                  onClick={() => {
                    setModalOpen(true)
                    void fetchOrcamentos()
                  }}
                  className="flex w-full items-center justify-between rounded-xl border-2 border-slate-200 bg-white px-4 py-3.5 text-left text-[15px] font-bold text-slate-800 shadow-2xs transition hover:border-[#0284c7] hover:bg-sky-50/70 hover:text-[#0284c7] active:scale-[0.99]"
                >
                  <span className="flex items-center gap-2.5">
                    <FolderOpen className="h-5 w-5 text-[#0284c7]" />
                    <span>Salvos</span>
                  </span>
                  <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-extrabold text-[#0284c7]">
                    {orcamentos.length}
                  </span>
                </button>

                {/* 2. Limpar / Novo */}
                <button
                  type="button"
                  onClick={handleResetForm}
                  className="flex w-full items-center gap-2.5 rounded-xl border-2 border-slate-200 bg-slate-50 px-4 py-3.5 text-left text-[15px] font-bold text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 active:scale-[0.99]"
                >
                  <FilePlus2 className="h-5 w-5 text-slate-500" />
                  <span>Limpar / Novo</span>
                </button>

                {/* 3. Salvar orçamento */}
                <button
                  type="button"
                  onClick={() => void handleSave()}
                  disabled={saving}
                  className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-emerald-600 px-4 py-4 text-[15px] font-bold text-white shadow-md shadow-emerald-600/25 transition hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-65"
                >
                  {saving ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <Save className="h-5 w-5" />
                  )}
                  <span>{editingId ? 'Atualizar orçamento' : 'Salvar orçamento'}</span>
                </button>

                {/* 4. Baixar PDF (download automático direto) */}
                <button
                  type="button"
                  onClick={() => void handleDownloadPdf()}
                  disabled={downloadingPdf}
                  className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#0284c7] px-4 py-4 text-base font-extrabold text-white shadow-lg shadow-sky-600/30 transition hover:bg-[#0369a1] active:scale-[0.99] disabled:opacity-65"
                >
                  {downloadingPdf ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <Download className="h-5 w-5" />
                  )}
                  <span>{downloadingPdf ? 'Gerando PDF...' : 'Baixar PDF'}</span>
                </button>

                {/* 5. Imprimir orçamento (abre diálogo de impressão) */}
                <button
                  type="button"
                  onClick={handlePrintPdf}
                  className="flex w-full items-center justify-center gap-2.5 rounded-xl border-2 border-[#0284c7] bg-sky-50 px-4 py-3.5 text-[15px] font-bold text-[#0284c7] shadow-2xs transition hover:bg-sky-100 active:scale-[0.99]"
                >
                  <Printer className="h-5 w-5" />
                  <span>Imprimir orçamento</span>
                </button>
              </div>
            </div>
          </aside>
        </div>

        {/* MODAL DE INSTALAÇÃO DO APP (iOS / navegadores sem prompt nativo) */}
        <PwaInstallModal
          open={pwa.guideOpen}
          isIos={pwa.isIos}
          isMobile={pwa.isMobile}
          isInAppBrowser={pwa.isInAppBrowser}
          onClose={pwa.closeGuide}
        />

        {/* MODAL / GAVETA DE ORÇAMENTOS SALVOS */}
        <SavedQuotesModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          orcamentos={orcamentos}
          activeId={editingId}
          loading={loadingList}
          error={listError}
          onRefresh={() => void fetchOrcamentos()}
          onLoad={handleLoadRecord}
          onDuplicate={handleDuplicateRecord}
          onDelete={handleDeleteRecord}
        />

        {/* TOAST DE FEEDBACK (oculto na impressão) */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className={`no-print fixed bottom-4 right-4 z-50 flex max-w-sm items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium shadow-lg backdrop-blur-md sm:text-sm ${toast.type === 'success'
              ? 'border-emerald-200 bg-emerald-50/95 text-emerald-900'
              : 'border-red-200 bg-red-50/95 text-red-900'
              }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
            )}
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Fechar aviso"
              className="ml-1 rounded p-0.5 opacity-60 transition hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    )
  }
