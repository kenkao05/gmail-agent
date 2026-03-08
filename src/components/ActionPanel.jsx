import { useState } from 'react'
import { applyLabel, trashEmail } from '../utils/gmail'

export default function ActionPanel({ emails, token, labelIds, onUpdateEmail }) {
  const [bulkMsg, setBulkMsg] = useState(null)
  const [applying, setApplying] = useState(false)

  const total = emails.length
  const classified = emails.filter(e => e.category !== null).length
  const trashableCount = emails.filter(e => e.category === 'Spam' || e.category === 'Promotions').length
  const processedCount = emails.filter(e => e.status === 'processed').length
  const confirmedNonSpam = emails.filter(
    e => e.status === 'confirmed' && e.category !== 'Spam' && e.category !== 'Promotions'
  )
  // All non-trashable, labellable, unprocessed emails (for bulk apply)
  const pendingLabel = emails.filter(
    e => e.category && e.category !== 'Spam' && e.category !== 'Promotions' && e.status === 'pending'
  )

  const handleBulkApply = async () => {
    if (pendingLabel.length === 0) {
      setBulkMsg('No pending emails to label.')
      return
    }
    setApplying(true)
    setBulkMsg(null)
    let done = 0
    let failed = 0

    for (const email of pendingLabel) {
      const labelKey = `AI-${email.category}`
      const labelId = labelIds[labelKey]
      setBulkMsg(`Labelling ${done + 1} of ${pendingLabel.length}…`)
      try {
        if (labelId) {
          await applyLabel(token, email.id, labelId)
        }
        onUpdateEmail(email.id, { status: 'processed' })
        done++
      } catch (err) {
        console.error(`Bulk apply failed for ${email.id}:`, err)
        failed++
      }
      // Small delay between writes to avoid rate limits
      await new Promise(r => setTimeout(r, 150))
    }

    setApplying(false)
    setBulkMsg(
      failed > 0
        ? `✅ ${done} labelled · ❌ ${failed} failed`
        : `✅ ${done} email${done !== 1 ? 's' : ''} labelled!`
    )
  }

  const pendingTrash = emails.filter(
    e => (e.category === 'Spam' || e.category === 'Promotions') && e.status === 'pending'
  )

  const handleBulkTrash = async () => {
    if (pendingTrash.length === 0) return
    setApplying(true)
    setBulkMsg(null)
    let done = 0
    let failed = 0

    for (const email of pendingTrash) {
      setBulkMsg(`Trashing ${done + 1} of ${pendingTrash.length}…`)
      try {
        await trashEmail(token, email.id)
        onUpdateEmail(email.id, { status: 'processed' })
        done++
      } catch (err) {
        console.error(`Bulk trash failed for ${email.id}:`, err)
        failed++
      }
      await new Promise(r => setTimeout(r, 150)) // rate limit protection
    }

    setApplying(false)
    setBulkMsg(
      failed > 0
        ? `✅ ${done} trashed · ❌ ${failed} failed`
        : `🗑️ ${done} email${done !== 1 ? 's' : ''} moved to trash!`
    )
  }

  return (
    <div className="bg-gray-900 border-t border-gray-800 px-6 py-4">
      <div className="max-w-4xl mx-auto flex items-center justify-between flex-wrap gap-3">
        {/* Stats */}
        <div className="text-sm text-gray-400 space-x-4">
          <span>
            <span className="text-white font-medium">{classified}</span> / {total} classified
          </span>
          <span>
            <span className="text-orange-400 font-medium">{trashableCount}</span> spam/promos found
          </span>
          <span>
            <span className="text-green-400 font-medium">{processedCount}</span> processed
          </span>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-3 flex-wrap">
          {bulkMsg && (
            <span className="text-xs text-green-400">{bulkMsg}</span>
          )}

          {pendingTrash.length > 0 && (
            <button
              onClick={handleBulkTrash}
              disabled={applying}
              className="px-4 py-2 bg-red-900/60 hover:bg-red-800 border border-red-700 disabled:opacity-40 disabled:cursor-not-allowed text-red-200 text-sm rounded-lg font-medium transition-all active:scale-95"
            >
              Trash Spam & Promos ({pendingTrash.length})
            </button>
          )}

          <button
            onClick={handleBulkApply}
            disabled={applying || pendingLabel.length === 0}
            className="px-4 py-2 bg-blue-700 hover:bg-blue-600 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm rounded-lg font-medium transition-all active:scale-95"
          >
            {applying ? 'Applying…' : `Apply All Labels (${pendingLabel.length})`}
          </button>
        </div>
      </div>
    </div>
  )
}
