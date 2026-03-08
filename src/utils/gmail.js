/**
 * gmail.js — All Gmail REST API calls for the Gmail AI Agent
 *
 * Functions:
 *   fetchUnreadIds(token, limit)  → array of { id }
 *   getEmail(token, id)           → { subject, sender, snippet }
 *   createGmailLabels(token)      → { 'AI-Important': labelId, ... }
 *   applyLabel(token, id, labelId)→ void
 *   trashEmail(token, id)         → void
 */

const BASE = 'https://gmail.googleapis.com/gmail/v1/users/me'

// Helper: authenticated fetch with error handling
async function gFetch(token, path, options = {}) {
  const url = path.startsWith('http') ? path : `${BASE}${path}`
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  })

  if (!res.ok) {
    let errBody = ''
    try { errBody = await res.text() } catch (_) {}
    throw new Error(`Gmail API ${res.status}: ${errBody || res.statusText}`)
  }

  // Some write endpoints return empty body
  const text = await res.text()
  return text ? JSON.parse(text) : null
}

/**
 * Fetch unread email IDs, up to `limit` results.
 * @returns Array of { id, threadId }
 */
export async function fetchUnreadIds(token, limit = 25) {
  const data = await gFetch(
    token,
    `/messages?q=is:unread&maxResults=${limit}`
  )
  return data.messages || []
}

/**
 * Fetch metadata for a single email by ID.
 * Returns only subject, sender (From), and snippet — not the full body.
 */
export async function getEmail(token, id) {
  const data = await gFetch(token, `/messages/${id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`)

  const headers = data.payload?.headers || []
  const get = (name) =>
    headers.find(h => h.name.toLowerCase() === name.toLowerCase())?.value || ''

  return {
    subject: get('Subject') || '(No subject)',
    sender:  get('From')    || '(Unknown sender)',
    snippet: data.snippet   || '',
  }
}

/**
 * Create the five AI labels in Gmail if they don't already exist.
 * Returns a map of labelName → labelId.
 */
export async function createGmailLabels(token) {
  const LABEL_NAMES = [
    'AI-Important',
    'AI-FYI',
    'AI-Spam',
    'AI-Promotions',
    'AI-Other',
  ]

  // Fetch existing labels
  const data = await gFetch(token, '/labels')
  const existing = data.labels || []

  const idMap = {}

  for (const name of LABEL_NAMES) {
    const found = existing.find(l => l.name === name)
    if (found) {
      idMap[name] = found.id
    } else {
      // Create if not found
      try {
        const created = await gFetch(token, '/labels', {
          method: 'POST',
          body: JSON.stringify({ name, labelListVisibility: 'labelShow', messageListVisibility: 'show' }),
        })
        idMap[name] = created.id
      } catch (err) {
        console.warn(`Could not create label "${name}":`, err.message)
      }
    }
  }

  return idMap
}

/**
 * Apply a Gmail label to a message.
 * labelId comes from createGmailLabels().
 */
export async function applyLabel(token, messageId, labelId) {
  if (!labelId) throw new Error('No labelId provided — label may not have been created.')
  await gFetch(token, `/messages/${messageId}/modify`, {
    method: 'POST',
    body: JSON.stringify({ addLabelIds: [labelId] }),
  })
}

/**
 * Move a Gmail message to Trash.
 * This is recoverable — stays in Trash for 30 days.
 */
export async function trashEmail(token, messageId) {
  await gFetch(token, `/messages/${messageId}/trash`, { method: 'POST' })
}
