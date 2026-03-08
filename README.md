# Gmail AI Agent

This project is a React-based web app that reads unread Gmail, classifies emails using a local AI model, and lets you triage your inbox seamlessly. Custom built as a learning project to understand AI agents, it ensures human-in-the-loop validation: no email is moved or labelled without your explicit confirmation.

## Features

- **OAuth Authentication**: Connects safely via Google OAuth 2.0 (Implicit Flow). The access token is kept in memory only and never saved to disk.
- **Privacy-First Classification**: Reads only the email metadata (Sender, Subject, and Snippet).
- **Local AI Processing**: Uses Ollama with the `gemma2` model running locally to classify emails. No data is sent to external AI servers.
- **Human Approval Gate**: Emails are grouped by category on a dashboard. You can review, override the AI's classification, and confirm actions before labels are applied or emails are moved to the Trash.

## Tech Stack

- **Frontend Framework**: React + Vite
- **Styling**: Tailwind CSS
- **Authentication**: Google OAuth 2.0 (Google Identity Services)
- **Email API**: Gmail REST API
- **AI Brain**: Ollama running locally with the `gemma2` model

## Folder Structure

```text
gmail-agent/
├── src/
│   ├── components/
│   │   ├── ActionPanel.jsx      # Bottom bar for bulk actions and stats
│   │   ├── EmailDashboard.jsx   # Main view for categorized emails
│   │   └── LoginButton.jsx      # Google OAuth sign-in component
│   ├── utils/
│   │   ├── classify.js          # Ollama classification logic and prompt
│   │   └── gmail.js             # Gmail REST API wrappers
│   ├── App.css
│   ├── App.jsx                  # Main application shell and state manager
│   ├── index.css
│   └── main.jsx                 # React entry point
├── .env                         # Environment variables (OAuth Client ID)
├── .env.example                 # Example environment variables
├── .gitignore                   # Ignored files including secrets
├── index.html                   # HTML template
├── package.json                 # Project dependencies
├── postcss.config.js            # PostCSS configuration for Tailwind
├── tailwind.config.js           # Tailwind CSS configuration
└── vite.config.js               # Vite bundler configuration
```

## Email Categories & Classification Rules

The agent prompts `gemma2` to classify emails into one of 5 distinct categories, configured with a highly specific Indian context.

1. 🔴 **Important**: Action required.
   - **Indian Context Rules**: UPI transactions, IMPS/NEFT/RTGS, ₹ amounts, Bank/Credit card alerts, OTPs, 2FA, actual purchasing receipts (e.g. Swiggy order placed, Epic Games receipts), flight/travel bookings, direct job application updates, and emails addressing you by custom personal details.
2. 🔵 **Promotions**: Marketing and newsletters.
   - **Indian Context Rules**: Swiggy/Zomato/Blinkit discounts, Spotify Premium upgrades, LinkedIn nudges (who viewed your profile/jobs), Naukri/Internshala mass blasts, Amazon/Flipkart/Meesho sale announcements.
3. 🟠 **Spam**: Unsolicited/junk.
   - Rules: "Winner", "prize", bulk unsolicited, untargeted emails.
4. 🟡 **FYI**: Notifications worth reading, no action needed.
   - Rules: GitHub notifications, Google account security summaries, delivery tracking updates, subscribed newsletters.
5. ⚪ **Other**: Everything else.

## Prerequisites

- **Node.js**: v20 or higher.
- **Ollama**: Installed and running locally.
- **Google Cloud Project**: With the Gmail API enabled.

## Setup Instructions

1. **Clone the repository:**
   ```bash
   git clone <your-repo-url>
   cd gmail-agent
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure Environment Variables:**
   Create a `.env` file based on the example.
   ```bash
   cp .env.example .env
   ```
   Add your Google OAuth Client ID to the `.env` file.

4. **Install Ollama and Pull the Model:**
   Make sure you have Ollama installed. Then pull the model used for classification:
   ```bash
   ollama pull gemma2
   ```

5. **Google Cloud OAuth Setup:**
   - Go to the [Google Cloud Console](https://console.cloud.google.com).
   - Create a new project and enable the **Gmail API**.
   - Configure the **OAuth Consent Screen** (set up as External, add your email as a test user).
   - Create **OAuth Client ID** credentials for a "Web application".
   - Add `http://localhost:5173` to the **Authorized JavaScript origins**.
   - Copy the generated `Client ID` into your `.env` file.

## How to Run

You will need two terminal tabs to run the application fully.

**Tab 1: Start Ollama**
```bash
ollama serve
```

**Tab 2: Start the Web App**
```bash
npm run dev
```

Open your browser and navigate to `http://localhost:5173`.

## Known Limitations

- **Email Snippets Only**: To save time and context length, the agent only reads the email snippet and metadata (Sender/Subject), not the full email body.
- **Pagination Limit**: Operates on a maximum of 25 unread emails per load (optimized for fast local classification during development).
- **In-Memory Token**: The OAuth access token is not preserved on page reloads, necessitating a sign-in on fresh loads.
- **Soft Deletes**: "Trashing" an email simply moves it to your Gmail Trash (recoverable for 30 days). No emails are permanently deleted by the agent.

## License

MIT License.
