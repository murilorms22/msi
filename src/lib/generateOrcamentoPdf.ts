import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { IMAGES } from '../data/content'
import {
  formatCurrencyBRL,
  formatIsoDateToBR,
  type OrcamentoItem,
} from './orcamentosApi'

export interface GenerateOrcamentoPdfInput {
  clienteNome: string
  clienteEmpresa: string
  itens: OrcamentoItem[]
  totalGeral: number
  observacoesGarantia: string
  validadeDias: number | null
  cidade: string
  dataOrcamento: string
}

const MSI_BLUE: [number, number, number] = [2, 132, 199] // #0284c7
const MSI_BLUE_DARK: [number, number, number] = [3, 105, 161] // #0369a1
const MSI_SKY_BG: [number, number, number] = [240, 249, 255] // #f0f9ff
const SLATE_900: [number, number, number] = [15, 23, 42]
const SLATE_800: [number, number, number] = [30, 41, 59]
const SLATE_700: [number, number, number] = [51, 65, 85]
const SLATE_600: [number, number, number] = [71, 85, 105]
const SLATE_300: [number, number, number] = [203, 213, 225]
const SLATE_200: [number, number, number] = [226, 232, 240]

/** Remove apenas caracteres proibidos em nomes de arquivo, mantendo acentos e espaços. */
export function buildOrcamentoFilename(clienteNome: string): string {
  const cleanName = clienteNome
    .trim()
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, 80)

  return cleanName ? `Orçamento - ${cleanName}` : 'Orçamento - MSI'
}

interface LoadedImage {
  dataUrl: string
  ratio: number
}

function loadLogoAsPng(src: string): Promise<LoadedImage | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = img.naturalWidth || 256
        canvas.height = img.naturalHeight || 256
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(null)
          return
        }
        ctx.drawImage(img, 0, 0)
        resolve({
          dataUrl: canvas.toDataURL('image/png'),
          ratio: canvas.width / canvas.height,
        })
      } catch {
        resolve(null)
      }
    }
    img.onerror = () => resolve(null)
    img.src = src
  })
}

/** Desenha um ícone vetorial minimalista de pessoa (alinhado com a linha de texto). */
function drawPersonIcon(doc: jsPDF, x: number, yCenter: number) {
  doc.setDrawColor(...MSI_BLUE)
  doc.setLineWidth(0.35)
  // Cabeça
  doc.circle(x + 1.6, yCenter - 1.15, 0.9, 'S')
  // Ombros (arco simples)
  doc.lines(
    [
      [0.4, -0.75, 2.2, -0.75, 2.6, 0],
    ],
    x + 0.3,
    yCenter + 1.45,
    [1, 1],
    'S',
    false,
  )
}

/** Desenha um ícone vetorial minimalista de prédio/empresa. */
function drawCompanyIcon(doc: jsPDF, x: number, yCenter: number) {
  doc.setDrawColor(...MSI_BLUE)
  doc.setLineWidth(0.35)
  // Prédio principal
  doc.rect(x + 0.4, yCenter - 1.75, 2.4, 3.2, 'S')
  // Janelinhas
  doc.setFillColor(...MSI_BLUE)
  doc.rect(x + 0.95, yCenter - 1.15, 0.45, 0.45, 'F')
  doc.rect(x + 1.8, yCenter - 1.15, 0.45, 0.45, 'F')
  doc.rect(x + 0.95, yCenter - 0.35, 0.45, 0.45, 'F')
  doc.rect(x + 1.8, yCenter - 0.35, 0.45, 0.45, 'F')
  // Porta
  doc.rect(x + 1.35, yCenter + 0.55, 0.5, 0.9, 'S')
}

function formatQty(qty: number): string {
  if (!Number.isFinite(qty)) return '0'
  return Number.isInteger(qty) ? String(qty) : String(qty).replace('.', ',')
}

/**
 * Gera e faz download direto do orçamento em formato PDF A4 vetorial nítido,
 * com o nome "Orçamento - Nome do cliente.pdf".
 */
export async function downloadOrcamentoPdf(input: GenerateOrcamentoPdfInput): Promise<string> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  })

  const pageWidth = doc.internal.pageSize.getWidth() // 210mm
  const pageHeight = doc.internal.pageSize.getHeight() // 297mm
  const marginX = 14
  const contentWidth = pageWidth - marginX * 2 // 182mm
  const centerX = pageWidth / 2
  const footerHeight = 22
  const footerTopY = pageHeight - 11 - footerHeight // ~264mm

  let y = 13

  // 1. CABEÇALHO MSI IT SOLUTION
  const logo = await loadLogoAsPng(IMAGES.logo)
  const logoHeight = 14
  const logoWidth = logo ? logoHeight * logo.ratio : 0
  const brandTextWidth = 28
  const gap = logo ? 3.5 : 0
  const totalLockupWidth = logoWidth + gap + brandTextWidth
  const lockupStartX = centerX - totalLockupWidth / 2

  if (logo) {
    doc.addImage(logo.dataUrl, 'PNG', lockupStartX, y, logoWidth, logoHeight)
  }

  const textStartX = lockupStartX + logoWidth + gap
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(24)
  doc.setTextColor(...MSI_BLUE)
  doc.text('MSI', textStartX, y + 8.5)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.5)
  doc.setTextColor(...SLATE_600)
  doc.text('IT SOLUTION', textStartX + 0.3, y + 12.6, { charSpace: 1.1 })

  y += logoHeight + 4.5

  // Linha divisória do cabeçalho
  doc.setDrawColor(...MSI_BLUE)
  doc.setLineWidth(0.35)
  doc.line(marginX, y, pageWidth - marginX, y)

  y += 6.5

  // 2. DADOS DO CLIENTE
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(...SLATE_600)
  doc.text('Orçamento preparado para:', marginX, y)
  y += 5.2

  const nome = input.clienteNome.trim()
  if (nome) {
    drawPersonIcon(doc, marginX, y - 1.1)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.setTextColor(...SLATE_900)
    const nomeLines = doc.splitTextToSize(nome, contentWidth - 6)
    doc.text(nomeLines, marginX + 5.2, y)
    y += nomeLines.length * 4.8
  }

  const empresa = input.clienteEmpresa.trim()
  if (empresa) {
    y += 0.6
    drawCompanyIcon(doc, marginX, y - 1.1)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.setTextColor(...SLATE_700)
    const empresaLines = doc.splitTextToSize(empresa, contentWidth - 6)
    doc.text(empresaLines, marginX + 5.2, y)
    y += empresaLines.length * 4.5
  }

  // 3. TÍTULO ORÇAMENTO
  y += 6
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.setTextColor(...SLATE_900)
  doc.text('ORÇAMENTO', centerX, y, { align: 'center', charSpace: 1.5 })

  doc.setDrawColor(...MSI_BLUE)
  doc.setLineWidth(0.75)
  doc.line(centerX - 8, y + 2, centerX + 8, y + 2)
  y += 7

  // 4. TABELA DE ITENS
  const bodyRows = input.itens.map((item) => {
    const qty = Number.isFinite(item.quantidade) ? item.quantidade : 0
    const unit = Number.isFinite(item.valor_unitario) ? item.valor_unitario : 0
    return [
      formatQty(qty),
      item.descricao.trim(),
      formatCurrencyBRL(unit),
      formatCurrencyBRL(qty * unit),
    ]
  })

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX, top: 14, bottom: 32 },
    head: [['QUANT.', 'DESCRIÇÃO', 'VALOR UNITÁRIO', 'TOTAL']],
    body: bodyRows,
    foot: [['', '', 'TOTAL GERAL', formatCurrencyBRL(input.totalGeral)]],
    showFoot: 'lastPage',
    theme: 'plain',
    styles: {
      font: 'helvetica',
      fontSize: 9.5,
      textColor: SLATE_900,
      cellPadding: { top: 2.6, right: 2.5, bottom: 2.6, left: 2.5 },
      overflow: 'linebreak',
      valign: 'top',
    },
    headStyles: {
      fillColor: MSI_SKY_BG,
      textColor: MSI_BLUE_DARK,
      fontStyle: 'bold',
      fontSize: 8.5,
      cellPadding: { top: 2.8, right: 2.5, bottom: 2.8, left: 2.5 },
    },
    footStyles: {
      fillColor: MSI_SKY_BG,
      textColor: SLATE_900,
      fontStyle: 'bold',
      fontSize: 10,
      cellPadding: { top: 3, right: 2.5, bottom: 3, left: 2.5 },
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 18 },
      1: { halign: 'left' },
      2: { halign: 'right', cellWidth: 34 },
      3: { halign: 'right', cellWidth: 34, fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (data.section === 'head') {
        if (data.column.index === 0) data.cell.styles.halign = 'center'
        if (data.column.index === 2 || data.column.index === 3) data.cell.styles.halign = 'right'
      }
      if (data.section === 'foot') {
        if (data.column.index === 2) {
          data.cell.styles.halign = 'right'
          data.cell.styles.fontSize = 9.5
          data.cell.styles.textColor = SLATE_800
        }
        if (data.column.index === 3) {
          data.cell.styles.halign = 'right'
          data.cell.styles.fontSize = 10.5
          data.cell.styles.textColor = MSI_BLUE
        }
      }
    },
    didDrawCell: (data) => {
      const { x, y: cellY, width, height } = data.cell
      if (data.section === 'head' || data.section === 'foot') {
        doc.setDrawColor(...MSI_BLUE)
        doc.setLineWidth(0.45)
        doc.line(x, cellY, x + width, cellY)
        doc.line(x, cellY + height, x + width, cellY + height)
      } else if (data.section === 'body') {
        doc.setDrawColor(...SLATE_200)
        doc.setLineWidth(0.2)
        doc.line(x, cellY + height, x + width, cellY + height)
      }
    },
  })

  const tableEndY =
    (doc as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y + 30

  // 5. GARANTIA, SITE E VALIDADE (próximos dos itens)
  const garantiaText = input.observacoesGarantia.trim()
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  const garantiaLines = garantiaText
    ? (doc.splitTextToSize(garantiaText, contentWidth) as string[])
    : []
  const garantiaHeight = garantiaLines.length * 4.2
  const hasValidade = input.validadeDias !== null && input.validadeDias > 0

  // Calcula altura total estimada do bloco pós-tabela até a assinatura
  const postTableBlockHeight =
    8 + // gap pós-tabela
    garantiaHeight +
    (garantiaHeight > 0 ? 6 : 0) +
    5 + // site
    (hasValidade ? 5.5 : 0) +
    12 + // gap antes da data
    5.5 + // cidade e data
    14 + // gap antes da assinatura
    18 // assinatura

  y = tableEndY + 8
  if (y + postTableBlockHeight > footerTopY - 4) {
    doc.addPage()
    y = 18
  }

  if (garantiaText) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(...SLATE_800)
    doc.text(garantiaText, marginX, y, { align: 'justify', maxWidth: contentWidth })
    y += garantiaHeight + 5.5
  }

  // Site (com link clicável no PDF)
  doc.setFontSize(9.5)
  const sitePrefix = 'Visite nosso site '
  const siteUrl = 'https://msiitsolutions.com.br'
  doc.setFont('helvetica', 'normal')
  const prefixWidth = doc.getTextWidth(sitePrefix)
  doc.setFont('helvetica', 'bold')
  const urlWidth = doc.getTextWidth(siteUrl)
  const siteStartX = centerX - (prefixWidth + urlWidth) / 2

  doc.setFont('helvetica', 'normal')
  doc.setTextColor(...SLATE_700)
  doc.text(sitePrefix, siteStartX, y)

  doc.setFont('helvetica', 'bold')
  doc.setTextColor(...MSI_BLUE)
  doc.textWithLink(siteUrl, siteStartX + prefixWidth, y, { url: siteUrl })
  doc.setDrawColor(...MSI_BLUE)
  doc.setLineWidth(0.2)
  doc.line(siteStartX + prefixWidth, y + 0.7, siteStartX + prefixWidth + urlWidth, y + 0.7)

  y += 5.5

  // Validade (somente se informada)
  if (hasValidade) {
    const days = input.validadeDias!
    const validadePrefix = 'Esse Orçamento tem validade de '
    const daysText = String(days)
    const validadeSuffix = days === 1 ? ' dia.' : ' dias.'

    doc.setFont('helvetica', 'normal')
    const w1 = doc.getTextWidth(validadePrefix)
    doc.setFont('helvetica', 'bold')
    const w2 = doc.getTextWidth(daysText)
    doc.setFont('helvetica', 'normal')
    const w3 = doc.getTextWidth(validadeSuffix)
    const startX = centerX - (w1 + w2 + w3) / 2

    doc.setTextColor(...SLATE_700)
    doc.setFont('helvetica', 'normal')
    doc.text(validadePrefix, startX, y)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...SLATE_900)
    doc.text(daysText, startX + w1, y)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(...SLATE_700)
    doc.text(validadeSuffix, startX + w1 + w2, y)

    y += 5.5
  }

  // 6. FORMALIDADES: LOCAL, DATA E ASSINATURA
  y += 11
  const cityLabel = input.cidade.trim() || 'Pelotas'
  const dateLabel = formatIsoDateToBR(input.dataOrcamento)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  doc.setTextColor(...SLATE_900)
  doc.text(`${cityLabel}, ${dateLabel}`, centerX, y, { align: 'center' })

  // Assinatura
  y += 16
  doc.setDrawColor(...SLATE_600)
  doc.setLineWidth(0.3)
  doc.line(centerX - 34, y, centerX + 34, y)

  y += 4.5
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...SLATE_900)
  doc.text('Vitor Hugo A. Ângelo', centerX, y, { align: 'center' })

  y += 4.2
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.8)
  doc.setTextColor(...SLATE_700)
  doc.text('Técnico Responsável', centerX, y, { align: 'center' })

  y += 4.2
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.8)
  doc.setTextColor(...MSI_BLUE)
  doc.text('MSI - IT Solutions', centerX, y, { align: 'center' })

  // 7. RODAPÉ INSTITUCIONAL — sempre ancorado no rodapé da última página A4
  doc.setDrawColor(...SLATE_300)
  doc.setLineWidth(0.3)
  doc.line(marginX, footerTopY, pageWidth - marginX, footerTopY)

  let fy = footerTopY + 4.8
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...SLATE_700)
  doc.text('Rua Dr. João Pessoa 486 – Porto – Cep: 96010-470 – Pelotas/RS', centerX, fy, {
    align: 'center',
  })

  fy += 3.8
  doc.text('CNPJ: 57.994.276/0001-50 – Cel: (53)99977-7050', centerX, fy, {
    align: 'center',
  })

  fy += 3.8
  doc.text('e-mail: manutencaomsi2022@gmail.com', centerX, fy, {
    align: 'center',
  })

  fy += 3.8
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(...MSI_BLUE)
  const footerUrlWidth = doc.getTextWidth(siteUrl)
  doc.textWithLink(siteUrl, centerX - footerUrlWidth / 2, fy, { url: siteUrl })

  const baseName = buildOrcamentoFilename(input.clienteNome)
  const filename = `${baseName}.pdf`
  doc.save(filename)
  return filename
}
