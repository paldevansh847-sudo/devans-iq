// SSRF Protection & Bounded HTTP Fetching for Website Ingestion

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal',
  'metadata',
])

export class SsrfBlockedError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'SsrfBlockedError'
  }
}

function parseIpv4(ip: string): number[] | null {
  const parts = ip.split('.')
  if (parts.length !== 4) return null
  const nums = parts.map((p) => (/^\d+$/.test(p) ? Number(p) : -1))
  if (nums.some((n) => n < 0 || n > 255)) return null
  return nums
}

export function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase().replace(/^\[|\]$/g, '')

  // IPv4-mapped IPv6 e.g. ::ffff:127.0.0.1 or WHATWG-normalized ::ffff:7f00:1
  if (ip.startsWith('::ffff:')) {
    const rest = ip.slice(7)
    if (rest.includes('.')) {
      return isPrivateOrReservedIp(rest)
    }
    const hexParts = rest.split(':')
    if (hexParts.length === 2) {
      const hi = parseInt(hexParts[0], 16)
      const lo = parseInt(hexParts[1], 16)
      if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
        const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`
        return isPrivateOrReservedIp(ipv4)
      }
    }
    return true
  }

  const v4 = parseIpv4(ip)
  if (v4) {
    const [a, b] = v4
    if (a === 0) return true // 0.0.0.0/8
    if (a === 10) return true // 10.0.0.0/8
    if (a === 100 && b >= 64 && b <= 127) return true // 100.64.0.0/10 CGNAT
    if (a === 127) return true // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true // 169.254.0.0/16 link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true // 172.16.0.0/12
    if (a === 192 && b === 0 && v4[2] === 0) return true // 192.0.0.0/24
    if (a === 192 && b === 0 && v4[2] === 2) return true // TEST-NET-1
    if (a === 192 && b === 168) return true // 192.168.0.0/16
    if (a === 198 && (b === 18 || b === 19)) return true // benchmarking
    if (a >= 224) return true // multicast / reserved
    return false
  }

  // IPv6 checks
  if (ip === '::' || ip === '::1') return true
  if (ip.startsWith('fc') || ip.startsWith('fd')) return true // fc00::/7 ULA
  if (ip.startsWith('fe8') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb')) {
    return true // fe80::/10 link-local
  }
  if (ip.startsWith('ff')) return true // multicast

  return false
}

export function validateSafeUrl(rawUrl: string): URL {
  let parsed: URL
  try {
    parsed = new URL(rawUrl.trim())
  } catch {
    throw new SsrfBlockedError('Invalid URL format.')
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new SsrfBlockedError('Only HTTP and HTTPS URLs are permitted.')
  }

  if (parsed.username || parsed.password) {
    throw new SsrfBlockedError('URLs with embedded credentials are not permitted.')
  }

  const host = parsed.hostname.toLowerCase()
  if (
    !host ||
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    throw new SsrfBlockedError(`Blocked restricted hostname: ${host}`)
  }

  if (isPrivateOrReservedIp(host)) {
    throw new SsrfBlockedError(`Blocked private or reserved IP address: ${host}`)
  }

  return parsed
}

export async function assertDnsIsPublic(hostname: string): Promise<void> {
  if (isPrivateOrReservedIp(hostname)) {
    throw new SsrfBlockedError(`Blocked private IP: ${hostname}`)
  }
  if (typeof Deno === 'undefined' || typeof Deno.resolveDns !== 'function') {
    return
  }

  const [aRecords, aaaaRecords] = await Promise.all([
    Deno.resolveDns(hostname, 'A').catch(() => [] as string[]),
    Deno.resolveDns(hostname, 'AAAA').catch(() => [] as string[]),
  ])

  const allIps = [...aRecords, ...aaaaRecords]
  if (allIps.length === 0) {
    throw new SsrfBlockedError(`Hostname could not be resolved: ${hostname}`)
  }

  for (const ip of allIps) {
    if (isPrivateOrReservedIp(ip)) {
      throw new SsrfBlockedError(`DNS resolved to private or reserved IP: ${ip}`)
    }
  }
}

export async function safeFetchHtml(
  rawUrl: string,
  maxBytes = 2_000_000,
  maxRedirects = 3,
): Promise<{ finalUrl: string; html: string }> {
  let currentUrl = validateSafeUrl(rawUrl).toString()

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const parsed = validateSafeUrl(currentUrl)
    await assertDnsIsPublic(parsed.hostname)

    const response = await fetch(currentUrl, {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; DevansIQ-KnowledgeBot/1.0)',
        Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: AbortSignal.timeout(10_000),
    })

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location')
      if (!location) {
        throw new Error(`Redirect (${response.status}) missing Location header.`)
      }
      currentUrl = new URL(location, currentUrl).toString()
      continue
    }

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} while fetching ${currentUrl}`)
    }

    const contentType = (response.headers.get('content-type') ?? '').toLowerCase()
    if (
      contentType &&
      !contentType.includes('text/html') &&
      !contentType.includes('application/xhtml+xml') &&
      !contentType.includes('text/plain')
    ) {
      throw new Error(`Unsupported content type for URL ingestion: ${contentType}`)
    }

    const contentLength = Number(response.headers.get('content-length') ?? '0')
    if (contentLength > maxBytes) {
      throw new Error(`Page exceeds maximum allowed size (${maxBytes} bytes).`)
    }

    const reader = response.body?.getReader()
    if (!reader) {
      return { finalUrl: currentUrl, html: '' }
    }

    const chunks: Uint8Array[] = []
    let total = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > maxBytes) {
        await reader.cancel()
        throw new Error(`Response exceeded ${maxBytes} bytes limit.`)
      }
      chunks.push(value)
    }

    const merged = new Uint8Array(total)
    let offset = 0
    for (const c of chunks) {
      merged.set(c, offset)
      offset += c.byteLength
    }

    return {
      finalUrl: currentUrl,
      html: new TextDecoder('utf-8', { fatal: false }).decode(merged),
    }
  }

  throw new SsrfBlockedError(`Exceeded maximum redirects (${maxRedirects}).`)
}
