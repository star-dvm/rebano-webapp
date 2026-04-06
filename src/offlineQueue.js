const KEY = 'rebano_offline_queue_v1'

export function getQueue() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]')
  } catch {
    return []
  }
}

export function addToQueue(item) {
  const queue = getQueue()
  queue.push({ ...item, queuedAt: new Date().toISOString() })
  localStorage.setItem(KEY, JSON.stringify(queue))
}

export function clearQueue() {
  localStorage.removeItem(KEY)
}

export function removeQueueItems(count) {
  const queue = getQueue()
  localStorage.setItem(KEY, JSON.stringify(queue.slice(count)))
}
