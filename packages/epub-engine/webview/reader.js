import './foliate-js/view.js'

const post = msg => {
  window.ReactNativeWebView?.postMessage(JSON.stringify(msg))
}

const view = document.createElement('foliate-view')
document.body.append(view)

let book = null
let currentTheme = null
let pendingLocator = null

function applyThemeCss(theme) {
  const { colors } = theme
  let style = document.getElementById('reader-theme')
  if (!style) {
    style = document.createElement('style')
    style.id = 'reader-theme'
    document.head.append(style)
  }
  style.textContent = `
    * { background-color: transparent !important; }
    body { background-color: ${colors.bg} !important; }
    foliate-view { background-color: ${colors.bg} !important; }
    foliate-view::part(filter) {
      filter: ${theme.isDark ? 'brightness(.85)' : 'none'};
    }
  `
  const doc = view.renderer?.querySelector?.('iframe')?.contentDocument
  if (doc) injectContentTheme(doc, theme)
}

function injectContentTheme(doc, theme) {
  const { colors, typography } = theme
  let style = doc.getElementById('reader-content-theme')
  if (!style) {
    style = doc.createElement('style')
    style.id = 'reader-content-theme'
    doc.head.append(style)
  }
  style.textContent = `
    :root {
      color-scheme: ${theme.isDark ? 'dark' : 'light'};
    }
    html {
      background-color: ${colors.bg} !important;
    }
    body, body * {
      color: ${colors.fg} !important;
      border-color: ${colors.muted} !important;
      background-color: transparent !important;
    }
    body {
      font-family: ${typography.fontFamily}, serif !important;
      font-size: ${typography.fontSize}px !important;
      font-weight: ${typography.weight} !important;
      line-height: ${typography.lineHeight} !important;
      letter-spacing: ${typography.letterSpacing}em;
      text-align: ${typography.justify ? 'justify' : 'start'};
      hyphens: ${typography.hyphenate ? 'auto' : 'manual'};
    }
    p { margin-block: ${typography.paragraphSpacing}px; }
    p:first-of-type { text-indent: ${typography.firstLineIndent}em; }
    img { max-width: 100%; filter: ${theme.isDark ? 'brightness(.85)' : 'none'}; }
  `
}

function applyRendererLayout(theme) {
  const r = view.renderer
  if (!r) return
  const { layout, behavior } = theme
  r.setAttribute('flow', layout.mode === 'scrolled' ? 'scrolled' : 'paginated')
  r.setAttribute('margin', String(layout.marginV))
  r.setAttribute('gap', `${Math.max(2, layout.marginH * 100 / 100)}%`)
  r.setAttribute('max-inline-size', String(layout.maxColumnWidth))
  if (behavior.turnAnimation === 'none') r.removeAttribute('animated')
  else r.setAttribute('animated', '')
}

const spineHref = index => view.book?.sections?.[index]?.id

function handleRelocate(e) {
  const { fraction, section, cfi } = e.detail
  const href = spineHref(section?.current)
  const locator = {
    href: href ?? `index:${section?.current ?? 0}`,
    progression: 0,
    cfi: cfi ?? undefined,
    totalProgression: fraction ?? 0,
  }
  post({ t: 'relocated', locator })
}

view.addEventListener('relocate', handleRelocate)
view.addEventListener('load', e => injectContentTheme(e.detail.doc, currentTheme))

document.addEventListener('click', e => {
  if (e.target.closest('a[href]')) return
  if (e.target.closest('iframe')?.contentWindow?.getSelection()?.toString()) return
  const w = window.innerWidth
  const h = window.innerHeight
  post({ t: 'tap', x: e.clientX, y: e.clientY, w, h })
}, true)

async function open({ data, theme }) {
  currentTheme = theme
  try {
    const bin = atob(data)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    book = await view.open(new Blob([bytes], { type: 'application/epub+zip' }))
    applyRendererLayout(theme)
    applyThemeCss(theme)
    const m = view.book.metadata ?? {}
    const flat = v => (typeof v === 'string' ? v : v?.en ?? v?.main ?? undefined)
    post({
      t: 'ready',
      id: 0,
      info: {
        title: flat(m.title),
        author: Array.isArray(m.author) ? m.author.map(flat).filter(Boolean).join(', ') : flat(m.author),
        language: typeof m.language === 'string' ? m.language : flat(m.language),
        parseStatus: 'ok',
        warnings: [],
      },
      toc: flattenToc(view.book.toc ?? []),
    })
    if (pendingLocator) {
      const target = pendingLocator
      pendingLocator = null
      await goTo(target)
    }
  } catch (err) {
    post({ t: 'error', code: String(err?.message ?? err), recoverable: false })
  }
}

function flattenToc(items) {
  return items.map(item => ({
    label: item.label,
    href: item.href,
    subitems: item.subitems?.length ? flattenToc(item.subitems) : undefined,
  }))
}

async function goTo({ href, progression }) {
  const resolved = href?.startsWith('index:')
    ? { index: Number(href.slice(6)), anchor: progression }
    : view.book.resolveHref(href)
  if (!resolved) return
  await view.renderer.goTo({ index: resolved.index, anchor: progression ?? 0 })
}

const handle = async raw => {
  let msg
  try {
    msg = JSON.parse(raw)
  } catch {
    return
  }
  switch (msg.t) {
    case 'open': return open(msg)
    case 'goTo': {
      if (!book) {
        pendingLocator = msg.locator
        return
      }
      return goTo(msg.locator)
    }
    case 'next': return view.renderer?.next()
    case 'prev': return view.renderer?.prev()
    case 'locatorAt': return view.goToFraction(msg.fraction)
    case 'theme': {
      currentTheme = msg.theme
      applyRendererLayout(msg.theme)
      return applyThemeCss(msg.theme)
    }
    default: return undefined
  }
}

window.__readerHost = { handle }

post({ t: 'bridge-alive' })
