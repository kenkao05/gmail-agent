import { useState, useCallback } from 'react'
import LoginButton from './components/LoginButton'
import EmailDashboard from './components/EmailDashboard'
import ActionPanel from './components/ActionPanel'
import { fetchUnreadIds, getEmail, createGmailLabels } from './utils/gmail'
import { classifyEmail } from './utils/classify'

// Maximum emails to fetch during development (fast + cheap)
const EMAIL_FETCH_LIMIT = 25

export default function App() {
  const [token, setToken] = useState(null)
  const [userInfo, setUserInfo] = useState(null)
  const [emails, setEmails] = useState([])   // { id, subject, sender, snippet, category, reason, confidence, status }
  const [fetchStatus, setFetchStatus] = useState('idle')  // idle | fetching | classifying | done | error
  const [fetchProgress, setFetchProgress] = useState('')
  const [labelIds, setLabelIds] = useState({})  // { 'Important': 'Label_xxx', ... }
  const [globalError, setGlobalError] = useState(null)

  // Called by LoginButton when OAuth succeeds
  const handleLoginSuccess = useCallback(async (accessToken, profile) => {
    setToken(accessToken)
    setUserInfo(profile)
    setGlobalError(null)

    try {
      // ── Step 1: Create Gmail labels ────────────────────────────────────────
      setFetchStatus('fetching')
      setFetchProgress('Setting up Gmail labels…')
      let ids = {}
      try {
        ids = await createGmailLabels(accessToken)
        setLabelIds(ids)
      } catch (err) {
        console.warn('Label creation warning (non-fatal):', err.message)
      }

      // ── Step 2: Fetch unread email IDs ─────────────────────────────────────
      setFetchProgress('Fetching unread emails…')
      const rawIds = await fetchUnreadIds(accessToken, EMAIL_FETCH_LIMIT)

      if (rawIds.length === 0) {
        setEmails([])
        setFetchStatus('done')
        setFetchProgress('')
        return
      }

      // ── Step 3: Get metadata for each email ────────────────────────────────
      const emailData = []
      for (let i = 0; i < rawIds.length; i++) {
        setFetchProgress(`Fetching email ${i + 1} of ${rawIds.length}…`)
        try {
          const meta = await getEmail(accessToken, rawIds[i].id)
          emailData.push({
            id: rawIds[i].id,
            ...meta,
            category: null,
            reason: null,
            confidence: null,
            status: 'pending',  // pending | confirmed | processed | overriding
          })
        } catch (err) {
          console.warn(`Skipping email ${rawIds[i].id}:`, err.message)
        }
      }
      setEmails(emailData)

      // ── Step 4: Classify each email with Claude ────────────────────────────
      setFetchStatus('classifying')
      const classified = [...emailData]
      for (let i = 0; i < classified.length; i++) {
        setFetchProgress(`Classifying with AI… (${i + 1} of ${classified.length})`)
        try {
          const result = await classifyEmail(
            classified[i].subject,
            classified[i].sender,
            classified[i].snippet
          )
          classified[i] = { ...classified[i], ...result }
        } catch (err) {
          console.warn(`Classification failed for email ${classified[i].id}:`, err.message)
          classified[i] = {
            ...classified[i],
            category: 'Other',
            reason: `Error: ${err.message}`,
            confidence: 0,
          }
        }
        // Update state progressively so user sees cards appear
        setEmails([...classified])
        // 300ms delay between API calls to avoid rate limits
        if (i < classified.length - 1) {
          await new Promise(r => setTimeout(r, 300))
        }
      }

      setFetchStatus('done')
      setFetchProgress('')
    } catch (err) {
      console.error('Fatal error during fetch/classify:', err)
      setFetchStatus('error')
      setFetchProgress('')
      setGlobalError(err.message || 'Unknown error. Check the browser console for details.')
    }
  }, [])

  // Update a single email in state (used by ActionPanel via callbacks)
  const updateEmail = useCallback((id, changes) => {
    setEmails(prev => prev.map(e => e.id === id ? { ...e, ...changes } : e))
  }, [])

  // ── Render ───────────────────────────────────────────────────────────────────
  if (!token) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-950">
        <div className="mb-10 text-center">
          <h1 className="text-4xl font-bold text-white mb-2">📬 Gmail AI Agent</h1>
          <p className="text-gray-400 text-lg">Sign in to triage your inbox with Claude AI</p>
        </div>
        <LoginButton onSuccess={handleLoginSuccess} />
      </div>
    )
  }

  const isLoading = fetchStatus === 'fetching' || fetchStatus === 'classifying'

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col">
      {/* Header */}
      <header className="bg-gray-900 border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-2xl">📬</span>
          <h1 className="text-xl font-bold text-white">Gmail AI Agent</h1>
        </div>
        <div className="flex items-center gap-3 text-sm text-gray-400">
          {userInfo && (
            <span>Signed in as <span className="text-white font-medium">{userInfo.email}</span></span>
          )}
        </div>
      </header>

      {/* Loading bar */}
      {isLoading && (
        <div className="bg-blue-950 border-b border-blue-800 px-6 py-3 flex items-center gap-3">
          <div className="animate-spin h-4 w-4 border-2 border-blue-400 border-t-transparent rounded-full" />
          <span className="text-blue-300 text-sm">{fetchProgress}</span>
        </div>
      )}

      {/* Global error */}
      {globalError && (
        <div className="bg-red-950 border-b border-red-800 px-6 py-3 text-red-300 text-sm">
          ⚠️ <strong>Error:</strong> {globalError}
        </div>
      )}

      {/* Main content */}
      <main className="flex-1 flex flex-col">
        {fetchStatus === 'done' && emails.length === 0 ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <div className="text-6xl mb-4">🎉</div>
              <h2 className="text-2xl font-bold text-white mb-2">You're all caught up!</h2>
              <p className="text-gray-400">No unread emails found.</p>
            </div>
          </div>
        ) : (
          <>
            <EmailDashboard
              emails={emails}
              isLoading={isLoading}
              onUpdateEmail={updateEmail}
              token={token}
              labelIds={labelIds}
            />
            {emails.length > 0 && (
              <ActionPanel
                emails={emails}
                token={token}
                labelIds={labelIds}
                onUpdateEmail={updateEmail}
              />
            )}
          </>
        )}
      </main>
    </div>
  )
}
