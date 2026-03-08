import { useState } from 'react'
import { applyLabel, trashEmail } from '../utils/gmail'

// Category metadata
const CATEGORIES = [
  { key: 'Important', emoji: '🔴', label: 'Important', color: 'border-red-700 bg-red-950/30' },
  { key: 'FYI',       emoji: '🟡', label: 'FYI',       color: 'border-yellow-700 bg-yellow-950/30' },
  { key: 'Spam',      emoji: '🟠', label: 'Spam',      color: 'border-orange-700 bg-orange-950/30' },
  { key: 'Promotions',emoji: '🔵', label: 'Promotions',color: 'border-blue-700 bg-blue-950/30' },
  { key: 'Other',     emoji: '⚪', label: 'Other',     color: 'border-gray-600 bg-gray-900/30' },
]

const CATEGORY_KEYS = CATEGORIES.map(c => c.key)

function EmailCard({ email, onUpdateEmail, token, labelIds }) {
  const [overriding, setOverriding] = useState(false)
  const [actionMsg, setActionMsg] = useState(null)
  const [confirming, setConfirming] = useState(false)   // second-confirm for spam trash

  const isTrashable = email.category === 'Spam' || email.category === 'Promotions'
  const isConfirmed = email.status === 'confirmed' || email.status === 'processed'
  const isProcessed = email.status === 'processed'

  const handleConfirm = async () => {
    if (isTrashable && !confirming) {
      // First click on spam/promos — show warning, require second click
      setConfirming(true)
      return
    }
    setConfirming(false)

    // Apply label via Gmail API
    const catMeta = CATEGORIES.find(c => c.key === email.category)
    const labelKey = `AI-${email.category}`
    const labelId = labelIds[labelKey]

    try {
      if (isTrashable) {
        setActionMsg('Moving to Trash…')
        await trashEmail(token, email.id)
      } else {
        if (labelId) {
          setActionMsg('Applying label…')
          await applyLabel(token, email.id, labelId)
        }
      }
      onUpdateEmail(email.id, { status: 'processed' })
      setActionMsg(isTrashable ? '🗑️ Moved to Trash' : '✅ Label applied')
    } catch (err) {
      setActionMsg(`❌ Failed: ${err.message}`)
    }
  }

  const handleOverride = (newCategory) => {
    onUpdateEmail(email.id, { category: newCategory, status: 'pending' })
    setOverriding(false)
    setConfirming(false)
  }

  const truncate = (str, max = 150) =>
    str && str.length > max ? str.slice(0, max) + '…' : (str || '')

  return (
    <div
      className={`rounded-lg border p-4 transition-opacity ${isProcessed ? 'opacity-40' : 'opacity-100'} ${
        CATEGORIES.find(c => c.key === email.category)?.color || 'border-gray-700 bg-gray-900'
      }`}
    >
      {/* Email header */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex-1 min-w-0">
          <p className="text-white font-semibold text-sm truncate">
            {email.subject || '(No subject)'}
          </p>
          <p className="text-gray-400 text-xs truncate">{email.sender}</p>
        </div>
        {email.confidence !== null && (
          <span className="text-xs text-gray-500 whitespace-nowrap">
            {Math.round((email.confidence || 0) * 100)}% confident
          </span>
        )}
      </div>

      {/* Snippet */}
      {email.snippet && (
        <p className="text-gray-400 text-xs mb-2 leading-relaxed">
          {truncate(email.snippet)}
        </p>
      )}

      {/* Claude reason */}
      {email.reason && (
        <p className="text-gray-500 text-xs italic mb-3">
          AI: {email.reason}
        </p>
      )}

      {/* Action message */}
      {actionMsg && (
        <p className="text-green-400 text-xs mb-2">{actionMsg}</p>
      )}

      {/* Spam double-confirm warning */}
      {confirming && (
        <div className="bg-red-900/60 border border-red-700 rounded p-2 mb-2 text-xs text-red-200">
          ⚠️ This will move the email to Gmail Trash (recoverable for 30 days). Click Confirm again to proceed.
        </div>
      )}

      {/* Classification still loading */}
      {email.category === null && (
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <div className="animate-spin h-3 w-3 border border-gray-400 border-t-transparent rounded-full" />
          Classifying…
        </div>
      )}

      {/* Buttons */}
      {email.category !== null && !isProcessed && (
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleConfirm}
            className="px-3 py-1.5 bg-green-700 hover:bg-green-600 active:scale-95 text-white text-xs rounded-md font-medium transition-all"
          >
            {confirming ? '⚠️ Confirm Trash' : '✅ Confirm'}
          </button>

          <button
            onClick={() => { setOverriding(o => !o); setConfirming(false) }}
            className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 active:scale-95 text-white text-xs rounded-md font-medium transition-all"
          >
            ✏️ Override
          </button>

          {confirming && (
            <button
              onClick={() => setConfirming(false)}
              className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs rounded-md transition-all"
            >
              Cancel
            </button>
          )}
        </div>
      )}

      {/* Override dropdown */}
      {overriding && (
        <div className="mt-2 flex flex-wrap gap-1">
          {CATEGORY_KEYS.filter(k => k !== email.category).map(k => (
            <button
              key={k}
              onClick={() => handleOverride(k)}
              className="px-2 py-1 text-xs bg-gray-800 hover:bg-gray-700 text-gray-200 rounded border border-gray-600 transition-all"
            >
              {CATEGORIES.find(c => c.key === k)?.emoji} {k}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function CategorySection({ cat, emails, onUpdateEmail, token, labelIds }) {
  const catEmails = emails.filter(e => e.category === cat.key)
  if (catEmails.length === 0) return null

  return (
    <div className="mb-8">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-lg">{cat.emoji}</span>
        <h2 className="text-white font-bold text-base">{cat.label}</h2>
        <span className="bg-gray-700 text-gray-300 text-xs px-2 py-0.5 rounded-full">
          {catEmails.length}
        </span>
      </div>
      <div className="grid grid-cols-1 gap-3">
        {catEmails.map(email => (
          <EmailCard
            key={email.id}
            email={email}
            onUpdateEmail={onUpdateEmail}
            token={token}
            labelIds={labelIds}
          />
        ))}
      </div>
    </div>
  )
}

export default function EmailDashboard({ emails, isLoading, onUpdateEmail, token, labelIds }) {
  // Emails that are still being classified (category === null)
  const pendingClassification = emails.filter(e => e.category === null)

  return (
    <div className="flex-1 px-6 py-6 max-w-4xl mx-auto w-full">
      {/* Summary bar */}
      {emails.length > 0 && (
        <div className="mb-6 flex items-center gap-4 flex-wrap">
          <p className="text-gray-400 text-sm">
            {emails.length} email{emails.length !== 1 ? 's' : ''} fetched
            {pendingClassification.length > 0
              ? ` · Classifying ${pendingClassification.length} more…`
              : ' · All classified'}
          </p>
          {CATEGORIES.map(cat => {
            const count = emails.filter(e => e.category === cat.key).length
            if (!count) return null
            return (
              <span key={cat.key} className="text-xs text-gray-400">
                {cat.emoji} {count}
              </span>
            )
          })}
        </div>
      )}

      {/* Category sections */}
      {emails.length === 0 && isLoading && (
        <div className="flex items-center gap-3 text-gray-500">
          <div className="animate-spin h-4 w-4 border-2 border-gray-500 border-t-transparent rounded-full" />
          Loading emails…
        </div>
      )}

      {CATEGORIES.map(cat => (
        <CategorySection
          key={cat.key}
          cat={cat}
          emails={emails}
          onUpdateEmail={onUpdateEmail}
          token={token}
          labelIds={labelIds}
        />
      ))}
    </div>
  )
}
