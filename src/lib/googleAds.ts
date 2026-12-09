/**
 * Helper oficial para integração da Tag de Conversão do Google Ads (gtag.js)
 *
 * Configurações fornecidas:
 * - ID de conversão global: AW-17085357710 (também carregado estaticamente em index.html)
 * - Rótulo do evento de conversão "Compra": orH9CJz52MgdEI6999I_
 */

export const GOOGLE_ADS_CONVERSION_ID = 'AW-17085357710'
export const GOOGLE_ADS_PURCHASE_CONVERSION_SEND_TO = 'AW-17085357710/orH9CJz52MgdEI6999I_'

const PENDING_PURCHASE_KEY = 'gads_pending_purchase'

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
  }
}

let isTagInitialized = false

/**
 * Inicializa a tag global do Google Ads (gtag.js) de forma idempotente e segura para SSR/testes.
 * Se o script já estiver no DOM (carregado por index.html), apenas garante a função gtag.
 * Caso contrário, insere o script e envia 'js' e 'config' uma única vez.
 */
export function initGoogleAds(conversionId: string = GOOGLE_ADS_CONVERSION_ID): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return
  }

  // Prepara o dataLayer e a função gtag imediatamente
  window.dataLayer = window.dataLayer || []
  if (typeof window.gtag !== 'function') {
    // gtag.js exige o objeto `arguments` no dataLayer
    window.gtag = function gtag() {
      // gtag.js exige o objeto `arguments` (não um array) no dataLayer
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer?.push(arguments)
    }
  }

  // Se já foi inicializado nesta sessão, não reconfigura nem reinsere script
  if (isTagInitialized) {
    return
  }

  // Verifica se o script já existe no DOM (index.html) para evitar duplicatas
  const existingScript = document.querySelector(
    `script[src*="googletagmanager.com/gtag/js?id=${conversionId}"]`,
  )

  if (!existingScript) {
    // Configuração inicial oficial exigida pelo Google
    window.gtag('js', new Date())
    window.gtag('config', conversionId)

    const script = document.createElement('script')
    script.async = true
    script.src = `https://www.googletagmanager.com/gtag/js?id=${conversionId}`
    document.head.appendChild(script)
  }

  isTagInitialized = true
}

export interface PurchaseConversionOptions {
  transactionId?: string
  value?: number
  currency?: string
}

export interface PendingPurchase {
  value: number
  currency: string
}

/**
 * Guarda o valor do plano escolhido antes de redirecionar para o checkout da Stripe.
 * Usado pela página de sucesso (/obrigado) para enviar o valor real da compra.
 */
export function savePendingPurchase(purchase: PendingPurchase): void {
  try {
    sessionStorage.setItem(PENDING_PURCHASE_KEY, JSON.stringify(purchase))
  } catch {
    // Armazenamento indisponível: a conversão seguirá sem valor
  }
}

/**
 * Lê o valor do plano guardado antes do checkout (sem remover).
 */
export function getPendingPurchase(): PendingPurchase | null {
  try {
    const raw = sessionStorage.getItem(PENDING_PURCHASE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (typeof parsed?.value === 'number' && Number.isFinite(parsed.value)) {
      return {
        value: parsed.value,
        currency: typeof parsed.currency === 'string' ? parsed.currency : 'BRL',
      }
    }
    return null
  } catch {
    return null
  }
}

/**
 * Remove o valor guardado do checkout depois que a conversão foi enviada.
 */
export function clearPendingPurchase(): void {
  try {
    sessionStorage.removeItem(PENDING_PURCHASE_KEY)
  } catch {
    // Ignora armazenamento indisponível
  }
}

/**
 * Dispara o evento de conversão do Google Ads ao carregar a página de agradecimento (/obrigado).
 * Garante que a tag global esteja inicializada antes de enviar o evento.
 */
export function trackPurchaseConversion(
  options: PurchaseConversionOptions = {},
  sendTo: string = GOOGLE_ADS_PURCHASE_CONVERSION_SEND_TO,
): void {
  if (typeof window === 'undefined') {
    return
  }

  // Garante que o gtag e a tag global estejam prontos
  initGoogleAds()

  const payload: Record<string, unknown> = {
    send_to: sendTo,
    transaction_id: options.transactionId || '',
  }

  if (typeof options.value === 'number') {
    payload.value = options.value
    payload.currency = options.currency || 'BRL'
  }

  if (typeof window.gtag === 'function') {
    window.gtag('event', 'conversion', payload)
  }
}

/**
 * Função utilitária para testes: reseta o estado interno de inicialização.
 */
export function _resetGoogleAdsForTesting(): void {
  isTagInitialized = false
}
