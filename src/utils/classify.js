/**
 * classify.js
 * Classifies emails using Ollama running locally.
 * No API key needed. No billing. Runs 100% on your laptop.
 * Make sure Ollama is running: ollama serve
 * Model: llama3.1 at http://localhost:11434
 */

const OLLAMA_URL = 'http://localhost:11434/api/generate'
const MODEL = 'gemma2'

export async function classifyEmail(subject, sender, snippet) {
  const prompt = `You are an email triage assistant. Classify the following email into exactly one category: Important, Promotions, Spam, FYI, or Other.

ALWAYS classify as Important:
- UPI transactions, UPI payment confirmations, any email mentioning UPI, IMPS, NEFT, RTGS
- Any email containing amounts in INR or the ₹ symbol
- Bank alerts, account statements, credit card statements
- OTPs and two-factor authentication emails
- Order receipts and purchase confirmations (e.g. Epic Games receipts, actual Swiggy order placed confirmations)
- Flight or travel booking confirmations
- Job application status updates from actual companies
- Emails addressed to the recipient by name with specific personal details

ALWAYS classify as Promotions (never Important):
- Swiggy/Zomato/Blinkit discount offers, "order now", cashback offers
- Spotify plan upgrade emails, Premium offers
- LinkedIn "people viewed your profile", "X people appeared in searches", "jobs you may like", "grow your network"
- Naukri, Naukri Campus, Internshala mass recruitment blast emails
- Any app sending "we miss you", "come back", "special offer for you"
- Amazon/Flipkart/Meesho sale announcements

ALWAYS classify as Spam:
- Emails with words like "winner", "prize", "claim now", "you have been selected", "limited time offer", "act now"
- Emails not addressed to the recipient personally
- Bulk unsolicited emails from unknown senders

ALWAYS classify as FYI:
- GitHub notifications, pull request updates
- Google account security summaries
- Delivery tracking updates (order is out for delivery etc.)
- Newsletter content the user actually subscribed to

Everything else goes to Other.

Email:
From: ${sender}
Subject: ${subject}
Preview: ${snippet}

Respond ONLY with valid JSON, no other text, no markdown, no explanation:
{"category": "Important", "reason": "your reason here", "confidence": 0.95}`

  try {
    const response = await fetch(OLLAMA_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        prompt: prompt,
        stream: false
      })
    })

    if (!response.ok) {
      throw new Error(`Ollama error: ${response.status}. Is ollama serve running?`)
    }

    const data = await response.json()
    const text = data.response.trim()

    // Strip any accidental markdown fences
    const clean = text.replace(/```json|```/g, '').trim()
    const parsed = JSON.parse(clean)
    return parsed

  } catch (err) {
    console.error('classify error:', err.message)
    return {
      category: 'Other',
      reason: `Classification failed: ${err.message}`,
      confidence: 0
    }
  }
}