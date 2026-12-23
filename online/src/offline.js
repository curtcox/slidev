import { OfflineClient } from '../vendor/fragment-kit-v0.12.1/src/offline/client.js'
import { element } from '../vendor/fragment-kit-v0.12.1/src/ui/dialog.js'
import { showFailure } from '../vendor/fragment-kit-v0.12.1/src/ui/on-error.js'

export function mountOffline({ container, statusNode, onBeforeActivate = () => {} }) {
  const repairButton = element('button', 'Repair offline copy', {
    type: 'button',
    id: 'offline-repair',
  })
  const updateButton = element('button', 'Apply update', {
    type: 'button',
    id: 'offline-update',
    hidden: true,
  })
  const updateStatus = element('p', '', {
    id: 'offline-update-status',
    role: 'status',
  })
  container.append(repairButton, updateButton, updateStatus)

  let client
  let initPromise
  let repairing = false
  let activating = false

  function updateOfflineStatus(result) {
    statusNode.textContent = result.ready
      ? 'Available offline'
      : result.error ?? (result.unsupported ? 'Offline copy unavailable' : 'Preparing offline copy')
  }

  function ensureClient() {
    if (!client) {
      client = new OfflineClient({
        // The ~300-file bundle (themes, icons, Monaco) takes 20-30 s on a warm CDN,
        // so the kit's 30 s default reports a false timeout on a cold cache.
        timeout: 180000,
        onStatus: updateOfflineStatus,
        onUpdate() {
          activating = false
          updateButton.hidden = false
          updateButton.disabled = false
          updateStatus.textContent = 'A new version is ready. Apply update keeps your current slides.'
        },
      })
    }
    return client
  }

  function start() {
    if (initPromise)
      return initPromise
    const instance = ensureClient()
    initPromise = instance.init().then((result) => {
      if (!result?.ready && !instance.registration?.active)
        initPromise = undefined
      return result
    }).catch((error) => {
      initPromise = undefined
      showFailure(statusNode, error ?? new Error('Offline copy unavailable'), { doing: 'Setting up the offline copy' })
      return { ready: false, error: error?.message }
    })
    return initPromise
  }

  repairButton.onclick = async () => {
    if (repairing)
      return
    repairing = true
    repairButton.disabled = true
    statusNode.textContent = 'Repairing offline copy…'
    try {
      await start()
      await ensureClient().repair()
    }
    catch (error) {
      showFailure(statusNode, error ?? new Error('Offline repair failed.'), { doing: 'Repairing the offline copy' })
    }
    finally {
      repairing = false
      repairButton.disabled = false
    }
  }

  updateButton.onclick = () => {
    if (activating)
      return
    const instance = ensureClient()
    if (!instance.registration?.waiting) {
      updateButton.hidden = true
      return
    }
    activating = true
    updateButton.disabled = true
    try {
      onBeforeActivate()
    }
    catch {}
    const sw = globalThis.navigator?.serviceWorker
    if (sw) {
      sw.addEventListener('controllerchange', () => {
        activating = false
        updateButton.hidden = true
        updateStatus.textContent = 'Update applied. Your current slides are preserved; reload when ready.'
      }, { once: true })
    }
    else {
      activating = false
      updateButton.hidden = true
    }
    instance.activateUpdate()
  }

  return {
    start,
    get client() {
      return client
    },
  }
}
