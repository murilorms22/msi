import { isSupabaseConfigured, supabase } from './supabase'

/**
 * Interface de um item da tabela de orçamento.
 * Armazenado no campo JSONB `itens` da tabela `orcamentos`.
 */
export interface OrcamentoItem {
  id: string
  quantidade: number
  descricao: string
  valor_unitario: number
}

/** Registro completo da tabela `orcamentos` no Supabase. */
export interface OrcamentoRecord {
  id: string
  numero: number
  cliente_nome: string
  cliente_empresa: string
  itens: OrcamentoItem[]
  observacoes_garantia: string
  validade_dias: number
  cidade: string
  data_orcamento: string // formato YYYY-MM-DD
  total_geral: number
  created_at: string
  updated_at: string
}

/** Payload usado ao criar ou atualizar um orçamento. */
export interface OrcamentoPayload {
  cliente_nome: string
  cliente_empresa: string
  itens: OrcamentoItem[]
  observacoes_garantia: string
  validade_dias: number
  cidade: string
  data_orcamento: string
  total_geral: number
}

export const DEFAULT_GARANTIA_TEXT =
  'A MSI Soluções em Informática, tem a melhor garantia do mercado, trabalhamos com um prazo de 6 meses de todas as instalações e manutenções que realizamos, ainda contamos com venda de equipamento de informática em geral e sistema de segurança predial e empresarial.'

const TABLE_NAME = 'orcamentos' as const

function ensureClient() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase não configurado. Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no arquivo .env.',
    )
  }
  return supabase
}

function normalizeItems(raw: unknown): OrcamentoItem[] {
  if (!Array.isArray(raw)) return []
  return raw.map((entry, idx) => {
    const obj = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>
    return {
      id: typeof obj.id === 'string' && obj.id ? obj.id : `item-${idx}-${Date.now()}`,
      quantidade: Number.isFinite(Number(obj.quantidade)) ? Number(obj.quantidade) : 1,
      descricao: typeof obj.descricao === 'string' ? obj.descricao : '',
      valor_unitario: Number.isFinite(Number(obj.valor_unitario)) ? Number(obj.valor_unitario) : 0,
    }
  })
}

function normalizeRecord(row: Record<string, unknown>): OrcamentoRecord {
  return {
    id: String(row.id),
    numero: Number(row.numero ?? 0),
    cliente_nome: String(row.cliente_nome ?? ''),
    cliente_empresa: String(row.cliente_empresa ?? ''),
    itens: normalizeItems(row.itens),
    observacoes_garantia: String(row.observacoes_garantia ?? DEFAULT_GARANTIA_TEXT),
    validade_dias: Number.isFinite(Number(row.validade_dias)) ? Number(row.validade_dias) : 15,
    cidade: String(row.cidade ?? 'Pelotas'),
    data_orcamento: String(row.data_orcamento ?? getTodayIsoDate()),
    total_geral: Number(row.total_geral ?? 0),
    created_at: String(row.created_at ?? ''),
    updated_at: String(row.updated_at ?? ''),
  }
}

export function getTodayIsoDate(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function formatCurrencyBRL(value: number): string {
  const safe = Number.isFinite(value) ? value : 0
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe)
}

export function formatIsoDateToBR(isoDate: string): string {
  if (!isoDate) return ''
  const [year, month, day] = isoDate.slice(0, 10).split('-')
  if (!year || !month || !day) return isoDate
  return `${day}/${month}/${year}`
}

export function createEmptyItem(): OrcamentoItem {
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  return {
    id,
    quantidade: 1,
    descricao: '',
    valor_unitario: 0,
  }
}

/**
 * Lista todos os orçamentos da tabela `orcamentos` (mais recentes primeiro).
 * Nota: interage exclusivamente com `orcamentos`; a trigger do banco cuida de `backup_orcamentos`.
 */
export async function listOrcamentos(): Promise<OrcamentoRecord[]> {
  const client = ensureClient()
  const { data, error } = await client
    .from(TABLE_NAME)
    .select(
      'id, numero, cliente_nome, cliente_empresa, itens, observacoes_garantia, validade_dias, cidade, data_orcamento, total_geral, created_at, updated_at',
    )
    .order('updated_at', { ascending: false })

  if (error) {
    throw new Error(`Erro ao buscar orçamentos: ${error.message}`)
  }

  return (data ?? []).map((row) => normalizeRecord(row as Record<string, unknown>))
}

/** Cria um novo orçamento na tabela `orcamentos`. */
export async function createOrcamento(payload: OrcamentoPayload): Promise<OrcamentoRecord> {
  const client = ensureClient()
  const { data, error } = await client
    .from(TABLE_NAME)
    .insert({
      cliente_nome: payload.cliente_nome,
      cliente_empresa: payload.cliente_empresa,
      itens: payload.itens,
      observacoes_garantia: payload.observacoes_garantia,
      validade_dias: payload.validade_dias,
      cidade: payload.cidade,
      data_orcamento: payload.data_orcamento,
      total_geral: payload.total_geral,
    })
    .select(
      'id, numero, cliente_nome, cliente_empresa, itens, observacoes_garantia, validade_dias, cidade, data_orcamento, total_geral, created_at, updated_at',
    )
    .single()

  if (error || !data) {
    throw new Error(`Erro ao salvar orçamento: ${error?.message ?? 'resposta vazia'}`)
  }

  return normalizeRecord(data as Record<string, unknown>)
}

/** Atualiza um orçamento existente na tabela `orcamentos`. */
export async function updateOrcamento(
  id: string,
  payload: OrcamentoPayload,
): Promise<OrcamentoRecord> {
  const client = ensureClient()
  const { data, error } = await client
    .from(TABLE_NAME)
    .update({
      cliente_nome: payload.cliente_nome,
      cliente_empresa: payload.cliente_empresa,
      itens: payload.itens,
      observacoes_garantia: payload.observacoes_garantia,
      validade_dias: payload.validade_dias,
      cidade: payload.cidade,
      data_orcamento: payload.data_orcamento,
      total_geral: payload.total_geral,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select(
      'id, numero, cliente_nome, cliente_empresa, itens, observacoes_garantia, validade_dias, cidade, data_orcamento, total_geral, created_at, updated_at',
    )
    .single()

  if (error || !data) {
    throw new Error(`Erro ao atualizar orçamento: ${error?.message ?? 'resposta vazia'}`)
  }

  return normalizeRecord(data as Record<string, unknown>)
}

/** Exclui um orçamento da tabela `orcamentos`. */
export async function deleteOrcamento(id: string): Promise<void> {
  const client = ensureClient()
  const { error } = await client.from(TABLE_NAME).delete().eq('id', id)
  if (error) {
    throw new Error(`Erro ao excluir orçamento: ${error.message}`)
  }
}
