import { inspectDocument } from '../runtime/editor/document.js'
import { createConfig } from '../vendor/fragment-kit-v0.12.1/src/core/config.js'
import { recordStep } from '../vendor/fragment-kit-v0.12.1/src/core/runtime-context.js'
import { createStorage } from '../vendor/fragment-kit-v0.12.1/src/core/storage.js'
import { LocalDrafts } from '../vendor/fragment-kit-v0.12.1/src/drafts/local-drafts.js'
import { HashBinPanel } from '../vendor/fragment-kit-v0.12.1/src/hashbin/panel.js'
import { HashBinStore } from '../vendor/fragment-kit-v0.12.1/src/hashbin/store.js'
import { createShareDialog } from '../vendor/fragment-kit-v0.12.1/src/share/share-dialog.js'
import { element } from '../vendor/fragment-kit-v0.12.1/src/ui/dialog.js'
import { showFailure } from '../vendor/fragment-kit-v0.12.1/src/ui/on-error.js'
import { createShell } from '../vendor/fragment-kit-v0.12.1/src/ui/shell.js'
import { createEditors } from './editor.js'
import { createFileDialogs } from './files.js'
import { createDocumentLoader, createWorkspaceUrls } from './links.js'
import { mountOffline } from './offline.js'
import { createSlideOverview } from './overview.js'
import { createPresenterChannel } from './presenter-sync.js'
import { createPreviewBridge } from './preview-bridge.js'
import { mountWorkspace } from './workspace.js'
import '../vendor/fragment-kit-v0.12.1/src/feedback/panel.js'

const status = document.querySelector('#preview-status')
async function main() {
  const params = new URLSearchParams(location.search)
  if ((params.has('code') && params.has('state')) || (params.has('error') && window.opener)) {
    const { handleAiCallback } = await import('../vendor/fragment-kit-v0.12.1/src/ai/connections/oauth.js')
    if (handleAiCallback())
      return
  }
  const response = await fetch('fragment-kit.config.json')
  if (!response.ok)
    throw new Error('App configuration is unavailable')
  const input = await response.json()
  const config = createConfig({ ...input, canonicalOrigin: input.canonicalOrigin ?? input.recoveryOrigin })
  let slide = 1
  let click = 0
  let total = 0
  let dark = false
  let run = true
  let docVersion = 0
  let presenterSession
  let presenterChannel
  let view
  let timer
  let metadata = []
  let extensions = {}
  let saved
  let loader
  let editors
  let preview
  let share
  let qr
  let qrSave
  let hashbin
  let openDialog
  let downloads
  let renderedSource
  let renderedCSS
  let cursorSlide
  let initialPosition = false
  let hasDocument = false
  let ai
  let aiLoading
  const reportError = (message) => {
    status.textContent = message
  }
  // For errors that may be the app's own. What a slide's code or source causes goes to reportError.
  const failed = (error, doing) => showFailure(status, error, { doing })
  const urlState = createWorkspaceUrls({
    config,
    getSlide: () => slide,
  })
  const store = new HashBinStore({ config, type: urlState.documents.adapter })
  const drafts = new LocalDrafts({
    storage: createStorage({ prefix: config.storagePrefix }),
    key: 'draft',
    serialize: value => urlState.documents.serialize(value),
    parse: value => urlState.documents.parse(value),
  })
  const getDocument = () => urlState.documents.normalize({
    src: editors.getSource(),
    slidev: {
      ...extensions,
      css: editors.getCSS(),
    },
  })
  const fingerprint = () => JSON.stringify(getDocument())
  function writeURL() {
    urlState.write(getDocument(), { run, view })
  }
  function rememberLink(href) {
    // Recovery and canonical links open in this workspace, including local QA.
    const incoming = new URL(href)
    const local = new URL(location.href)
    local.search = incoming.search
    local.hash = incoming.hash
    history.pushState(history.state, '', local.href)
  }
  function updateNavigation() {
    document.querySelector('#slide-position').textContent = total
      ? `${slide} / ${total}`
      : 'No preview'
    document.querySelector('#previous-slide').disabled = !total || slide <= 1
    document.querySelector('#next-slide').disabled = !total || slide >= total
    document.querySelector('#present').disabled = !total
    document.querySelector('#presenter').disabled = !total
    document.querySelector('#dark-mode').disabled = !total
    document.querySelector('#overview').disabled = !total || editors.getSource() !== renderedSource
    const note = metadata[slide - 1]?.note ?? ''
    document.querySelector('#slide-notes').textContent = note
    document.querySelector('#notes').hidden = !note
  }
  function inspect() {
    metadata = inspectDocument(editors.getSource())
    updateNavigation()
  }
  function persist() {
    const doc = getDocument()
    drafts.attempt(doc, true)
    writeURL()
  }
  function sendPresenterDocument() {
    if (!presenterChannel || !hasDocument)
      return
    try {
      const doc = getDocument()
      presenterChannel.post({
        type: 'document',
        docVersion,
        src: doc.src,
        css: doc.slidev.css,
        slide,
        click,
        total,
        dark,
        run,
        notes: metadata.map(item => item.note ?? ''),
        titles: metadata.map(item => item.title ?? ''),
      })
    }
    catch {}
  }
  function sendPresenterPosition() {
    if (!presenterChannel)
      return
    presenterChannel.post({
      type: 'position',
      docVersion,
      slide,
      click,
      total,
      dark,
      run,
    })
  }
  function render() {
    clearTimeout(timer)
    timer = undefined
    try {
      const doc = getDocument()
      if (!docVersion || doc.src !== renderedSource || doc.slidev.css !== renderedCSS)
        docVersion++
      renderedSource = doc.src
      renderedCSS = doc.slidev.css
      inspect()
      editors.annotate('')
      initialPosition = true
      preview.render({
        src: doc.src,
        css: doc.slidev.css,
        slide,
        click,
        dark,
      })
    }
    catch (error) {
      reportError(error.message)
      editors.annotate(error.message)
    }
  }
  function changed() {
    loader?.cancel()
    hashbin?.cancelLoad()
    clearTimeout(timer)
    saved = undefined
    qrSave = undefined
    hasDocument = true
    try {
      persist()
      inspect()
      ai?.refresh()
      status.textContent = run ? 'Changes saved in this browser. Updating preview…' : 'Changes saved in this browser. Press Render to preview.'
      if (run)
        timer = setTimeout(render, 500)
    }
    catch (error) { reportError(error.message) }
  }
  const overview = createSlideOverview({
    getSlides: () => metadata,
    getPosition: () => slide,
    onSelect: no => preview.goto(no),
  })
  // Hide inactive phone panels before Ace measures either editor.
  const tabs = mountWorkspace({
    onOverview: () => overview.open(),
    onPrevious: () => preview.goto(Math.max(1, slide - 1)),
    onNext: () => preview.goto(Math.min(total, slide + 1)),
    onDark(value) {
      dark = value
      render()
    },
  })
  editors = createEditors({
    markdown: document.querySelector('#markdown-editor'),
    css: document.querySelector('#css-editor'),
    onChange: changed,
    onCursor(row) {
      if (!total || !run || editors.getSource() !== renderedSource)
        return
      const index = metadata.findLastIndex(item => row >= item.start)
      if (index >= 0 && index + 1 !== slide) {
        cursorSlide = index + 1
        preview.goto(index + 1)
      }
    },
  })
  let startOffline
  preview = createPreviewBridge({
    container: document.querySelector('#preview'),
    getSource: editors.getSource,
    onSourceChange(src) {
      editors.replaceSource(src)
      renderedSource = src
      // The sandbox has already applied the move. Do not rerun author code.
      saved = undefined
      try {
        persist()
        inspect()
      }
      catch (error) { reportError(error.message) }
    },
    onStatus(state, detail) {
      document.body.dataset.ready = String(state === 'rendered')
      if (state === 'loading') {
        total = 0
        status.textContent = 'Rendering slides…'
      }
      else if (state === 'rendered') {
        total = detail.slides
        status.textContent = 'Slides ready'
        recordStep('rendered', { slides: total })
        editors.annotate('')
        sendPresenterDocument()
      }
      else {
        total = 0
        recordStep('the preview failed')
        sendPresenterPosition()
      }
      updateNavigation()
      if (state === 'rendered' || state === 'error')
        startOffline?.()
    },
    onPosition(position) {
      const fromEditor = cursorSlide === position.slide
      const fromRender = initialPosition
      cursorSlide = undefined
      initialPosition = false
      slide = position.slide
      click = position.click
      updateNavigation()
      sendPresenterPosition()
      if (!fromEditor && !fromRender && editors.getSource() === renderedSource)
        editors.reveal(metadata[slide - 1]?.contentStart ?? 0)
      const url = new URL(location.href)
      if (slide > 1)
        url.searchParams.set('slide', String(slide))
      else
        url.searchParams.delete('slide')
      history.replaceState(history.state, '', url)
    },
    onError(message, location) {
      const current = editors.getSource() === renderedSource && editors.getCSS() === renderedCSS
      if (location && current) {
        reportError(`${location.file}:${location.line}:${location.column}: ${message}`)
        editors.annotate(message, location.line - 1, location.column - 1, location.file)
      }
      else {
        reportError(message)
        if (current)
          editors.annotate(message, metadata[slide - 1]?.contentStart ?? 0)
      }
    },
    onDragError: reportError,
  })
  function renderAction() {
    run = true
    try {
      writeURL()
    }
    catch (error) { reportError(error.message) }
    render()
  }
  async function present() {
    const frame = document.querySelector('#preview iframe')
    if (!frame || !total)
      return
    try {
      await frame.requestFullscreen()
      frame.focus()
    }
    catch { reportError('Fullscreen is unavailable. Select Slides to present in this window.') }
  }
  function openPresenter() {
    if (!hasDocument || !total)
      return
    if (!presenterChannel) {
      presenterSession = crypto.randomUUID()
      presenterChannel = createPresenterChannel(presenterSession, (message) => {
        if (message.type === 'hello') {
          sendPresenterDocument()
        }
        else if (message.type === 'next') {
          preview.next()
        }
        else if (message.type === 'prev') {
          preview.prev()
        }
        else if (message.type === 'goto') {
          preview.goto(message.slide, message.click)
        }
        else if (message.type === 'dark') {
          dark = message.dark
          const darkToggle = document.querySelector('#dark-mode')
          if (darkToggle) {
            darkToggle.setAttribute('aria-pressed', String(dark))
            darkToggle.textContent = dark ? 'Light slides' : 'Dark slides'
          }
          render()
        }
      })
    }
    const url = new URL('presenter.html', location.href)
    url.searchParams.set('session', presenterSession)
    const popup = window.open(url.href, 'slidevonline-presenter')
    recordStep('opened Presenter')
    if (!popup)
      reportError('Allow popups to open Presenter view in a second window.')
    else
      popup.focus()
  }
  async function openAi(action) {
    if (!hasDocument) {
      reportError('Open a document before using AI editing.')
      return
    }
    try {
      aiLoading ??= import('./ai.mjs').then(({ mountAi }) => mountAi({
        config,
        getSnapshot: getDocument,
        getFingerprint: fingerprint,
        onApply(doc) {
          // Acceptance, including Undo and blind comparisons, never runs code.
          run = false
          clearTimeout(timer)
          preview.stop()
          total = 0
          click = 0
          document.body.dataset.ready = 'false'
          editors.setDocument(doc)
          changed()
          status.textContent = 'AI change applied — press Render to preview.'
          updateNavigation()
          sendPresenterPosition()
        },
        urlState: {
          commit(doc, options) {
            const preserve = value => ({
              ...value,
              slidev: { ...extensions, css: value.slidev.css },
            })
            return urlState.commit(preserve(doc), {
              ...options,
              previous: preserve(options.previous),
              run: false,
              view,
            })
          },
        },
      })).catch((error) => {
        aiLoading = undefined
        throw error
      })
      ai = await aiLoading
      recordStep('opened AI', { for: action })
      await ai[action]()
    }
    catch (error) { failed(error, 'Opening AI') }
  }
  const shell = createShell({
    config,
    actions: [
      {
        label: 'Render',
        id: 'render',
        primary: true,
        onClick: renderAction,
      },
      {
        label: 'Present',
        id: 'present',
        primary: true,
        onClick: present,
      },
      {
        label: 'Presenter',
        id: 'presenter',
        primary: true,
        extra: true,
        onClick: openPresenter,
      },
      {
        label: 'Share',
        id: 'share',
        primary: true,
        onClick: () => safely(() => share.open()),
      },
      {
        label: 'QR',
        id: 'qr',
        primary: true,
        extra: true,
        onClick: () => { void openQr().catch(error => failed(error, 'Making a QR code')) },
      },
      {
        label: 'Save to HashBin',
        id: 'save',
        primary: true,
        extra: true,
        onClick: () => hashbin.openSave(),
      },
      {
        label: 'Open',
        id: 'open',
        primary: true,
        extra: true,
        onClick: () => openDialog.open(),
      },
      {
        label: 'Download',
        id: 'download',
        primary: true,
        extra: true,
        onClick: () => downloads.open(),
      },
      {
        label: 'Print / PDF',
        id: 'print-pdf',
        primary: true,
        extra: true,
        onClick: () => downloads.open(),
      },
      {
        label: 'Ask AI',
        id: 'ask-ai',
        primary: true,
        extra: true,
        onClick: () => { void openAi('ask') },
      },
      {
        label: 'AI settings',
        id: 'ai-settings-action',
        primary: true,
        extra: true,
        onClick: () => { void openAi('settings') },
      },
      {
        label: 'Compare models',
        id: 'ai-compare-action',
        primary: true,
        extra: true,
        onClick: () => { void openAi('compare') },
      },
    ],
  })
  // The kit's bar stays one slim line; the deck's own actions have the row below it.
  const actionBar = element('div', null, { className: 'fk-compact action-bar' })
  actionBar.append(shell.toolbar)
  shell.header.after(actionBar)
  for (const [label, href] of [
    ['Slidev docs', 'https://sli.dev/guide/'],
    ['Syntax', 'https://sli.dev/guide/syntax'],
  ]) {
    for (const container of [
      shell.header.querySelector('.fk-nav'),
      shell.drawer.body,
    ])
      container.append(element('a', label, { href, target: '_blank', rel: 'noopener noreferrer' }))
  }

  function safely(work) {
    try {
      return work()
    }
    catch (error) { failed(error, 'Sharing') }
  }
  function opened(doc, options = {}) {
    recordStep('opened a deck', { from: options.kind ?? (options.savedCid ? 'cid' : 'file or draft') })
    ai?.cancel()
    overview.close()
    clearTimeout(timer)
    urlState.cancel()
    preview.stop()
    total = 0
    qrSave = undefined
    cursorSlide = undefined
    document.body.dataset.ready = 'false'
    drafts.opened()
    editors.setDocument(doc)
    hasDocument = true
    extensions = { ...doc.slidev }
    slide = options.slide ?? 1
    click = 0
    run = options.run ?? true
    view = options.view
    if (options.kind === 'example')
      writeURL()
    saved = options.savedCid
      ? {
          fingerprint: fingerprint(),
          href: urlState.link(location.href, options.savedCid),
        }
      : undefined
    if (options.savedCid)
      history.replaceState(history.state, '', saved.href)
    if (view) {
      tabs.select(view === 'edit'
        ? 1
        : 0)
    }
    try {
      inspect()
    }
    catch (error) { reportError(error.message) }
    editors.reveal(metadata[slide - 1]?.contentStart ?? 0)
    updateNavigation()
    if (run) {
      render()
    }
    else {
      status.textContent = 'Document opened. Press Render to preview.'
      sendPresenterPosition()
      startOffline?.()
    }
  }
  loader = createDocumentLoader({
    urlState,
    store,
    onOpen: opened,
    onPending() {
      ai?.cancel()
      clearTimeout(timer)
      urlState.cancel()
      status.textContent = 'Opening document…'
    },
    onError(_message, error) {
      failed(error, 'Opening the link')
      startOffline?.()
    },
  })
  drafts.mount(shell.drawer.body, (doc) => {
    loader.cancel()
    opened(doc, { run: false, view: 'edit' })
    writeURL()
  })
  hashbin = new HashBinPanel({
    store,
    urlState,
    getSnapshot: getDocument,
    onLoad(doc, cid) {
      loader.cancel()
      opened(doc, { savedCid: cid })
      if (!cid)
        writeURL()
    },
    onSaved(cid, current, href) {
      saved = { fingerprint: current, href }
      urlState.cancel()
      history.replaceState(history.state, '', href)
      if (qrSave === current && hashbin.dialog.open) {
        qrSave = undefined
        hashbin.dialog.close()
        qr.open(href)
      }
    },
    container: shell.drawer.body,
  })
  hashbin.dialog.addEventListener('close', () => {
    qrSave = undefined
  })
  share = createShareDialog({
    urlState,
    getSnapshot: getDocument,
    onSave: () => hashbin.openSave(),
  })
  async function openQr() {
    // The scanner is optional. Loading a deck must not fetch or parse it.
    const { createQrDialog } = await import('../vendor/fragment-kit-v0.12.1/src/qr/qr-dialog.js')
    qr ??= createQrDialog({
      config,
      urlState,
      async onLoad(outcome) {
        const href = outcome.href ?? urlState.link(location.href, outcome.cid)
        if (await loader.open(href))
          rememberLink(href)
      },
      onSave() {
        qrSave = fingerprint()
        qr.dialog.close()
        void hashbin.openSave()
      },
    })
    qr.open(saved?.fingerprint === fingerprint()
      ? saved.href
      : urlState.build(getDocument(), { run, view }).qrCandidate)
  }
  const files = createFileDialogs({
    config,
    urlState,
    store,
    getDocument,
    getDark: () => dark,
    async onLink(href) {
      if (!await loader.open(href))
        return false
      rememberLink(href)
      return true
    },
    onImport(doc) {
      loader.cancel()
      opened(doc, { run: false, view: 'edit' })
      writeURL()
    },
    onError: reportError,
    onFailure: failed,
  })
  openDialog = files.open
  downloads = files.downloads
  const offline = mountOffline({
    container: shell.drawer.body,
    statusNode: shell.offlineStatus,
    onBeforeActivate() {
      if (!hasDocument)
        return
      const doc = getDocument()
      drafts.attempt(doc, true)
      urlState.cancel()
      history.replaceState(history.state, '', urlState.build(doc, { run, view }).href)
    },
  })
  startOffline = () => {
    startOffline = undefined
    void offline.start()
  }
  let navigatingHref
  const navigate = () => {
    const href = location.href
    // WebKit can deliver both popstate and hashchange for one navigation.
    // A Publish callback consumes its transaction, so resolve it only once.
    if (navigatingHref === href)
      return
    navigatingHref = href
    hashbin.cancelLoad()
    void loader.open(href).finally(() => {
      if (navigatingHref === href)
        navigatingHref = undefined
    })
  }
  addEventListener('hashchange', navigate)
  addEventListener('popstate', navigate)
  addEventListener('pagehide', () => {
    loader.cancel()
    urlState.cancel()
    clearTimeout(timer)
    preview.stop()
    presenterChannel?.close()
    presenterChannel = undefined
    ai?.destroy()
    ai = aiLoading = undefined
  })
  addEventListener('pageshow', (event) => {
    if (event.persisted && hasDocument && run)
      render()
  })
  updateNavigation()
  await loader.open(location.href)
  document.body.dataset.editorReady = 'true'
}
void main().catch((error) => {
  document.body.dataset.ready = 'false'
  showFailure(status, error, { doing: 'Starting the editor' })
})
