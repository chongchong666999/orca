const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]'])
export const EDITOR_TAB_MARKER = ['cocos-agent', 'editor'] as const

/** The service origin and token identify an editor independently of its current document. */
export function editorIdentity(url: string, requireMarker: boolean): string | null {
  try {
    const parsed = new URL(url)
    const token = parsed.searchParams.get('token')
    const isEditorPage =
      parsed.protocol === 'http:' &&
      LOOPBACK_HOSTS.has(parsed.hostname) &&
      parsed.pathname === '/' &&
      Boolean(token) &&
      (!requireMarker || parsed.searchParams.get(EDITOR_TAB_MARKER[0]) === EDITOR_TAB_MARKER[1])
    return isEditorPage ? `${parsed.origin}\0${token}` : null
  } catch {
    return null
  }
}

export function isCocosEditorPageUrl(url: string): boolean {
  return editorIdentity(url, true) !== null
}
