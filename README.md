# Lore — Engagement Operating System for FDE Teams

Lore turns a Field Deployment Engineer's 2-minute brain-dump into an approved, team-routed Jira board — so nothing gets lost at handoff.

After any customer call, the FDE types (or speaks) a free-form debrief. Lore's agent reads it against the live board and proposes precise actions — **create** tickets, **update** existing ones, and raise **alerts/escalations** — each one reviewable. The FDE approves with one click; Lore pushes to Jira (routed by team) and fires Slack escalations for blockers. Mission Control keeps every engagement's health visible.

## The core loop

```
Brain-dump  →  AI proposes (create / update / alert)  →  Human approves  →  Pushed to Jira + Slack
```

Nothing is written to the board until the FDE approves. This is a two-phase, human-in-the-loop flow:

1. **Preview** (`/debrief/preview`) — the agent proposes actions. No writes.
2. **Commit** (`/debrief/commit`) — only the approved actions are applied, and Slack escalations fire for any alerts.

## Features

- **Mission Control** — portfolio dashboard with live engagement health (Active / On Track / At Risk / Blocked), per-engagement cycle progress, and inline blockers.
- **Debrief agent** — infers create / update / alert actions from plain-English brain-dumps, with per-action approval.
- **Team-routed Jira board** — a mock board (`jira/`) with a **Group by Status / Team** toggle. Tickets carry one or more teams (Engineering, CS, Software, Security, Legal, Management).
- **Alerts & escalations** — risks/blockers flag the related ticket **AT RISK** and notify a specific audience (e.g. Management) via Slack.
- **Notify Teams** — posts a handoff summary to the actual teams/stakeholders involved, not just CS.
- **Voice input** — dictate the debrief via the browser's speech recognition.
- **Pitch deck** — a self-contained 3-slide deck in `deck/`.

### Modes

1. **PULSE** (quick weekly): fast update → live card refresh → CS notified if at-risk.
2. **DEBRIEF** (end-of-engagement): brain-dump → proposed board actions → approve → push + handoff.
3. **PATTERN** (coming soon): surfaces recurring patterns across engagements for managers.

## Project structure

```
lore/
├── backend/        Flask API (in-memory store, GMI AI, Sentry, Slack)
│   └── app.py
├── frontend/       Mission Control + Debrief UI (static HTML/JS + Tailwind)
├── jira/           Mock Jira board with Status/Team toggle
├── deck/           Pitch deck (open index.html)
├── requirements.txt
├── Dockerfile      Backend container
└── .env.example
```

## Architecture

- **Backend**: Python Flask, in-memory session + ticket store.
- **Frontend / Jira / Deck**: static HTML + vanilla JS, TailwindCSS via CDN. No build step.
- **AI**: GMI API for the debrief agent (proposing board actions) and document generation.
- **Monitoring**: Sentry error tracking.
- **Notifications**: Slack incoming webhook.

## Setup

1. **Configure env** — copy the template and fill in your keys:
   ```bash
   cp .env.example backend/.env
   ```
2. **Install dependencies**:
   ```bash
   pip install -r requirements.txt
   ```
3. **Run the backend** (port 5000):
   ```bash
   python backend/app.py
   ```
4. **Serve the static apps** (each in its own terminal):
   ```bash
   python3 -m http.server 8080 --directory frontend   # Mission Control → http://localhost:8080
   python3 -m http.server 8081 --directory jira       # Jira board     → http://localhost:8081
   python3 -m http.server 8082 --directory deck       # Pitch deck      → http://localhost:8082
   ```

The frontend and Jira board talk to the backend at `http://localhost:5000` (see `API_BASE` in their `app.js`).

## API endpoints

| Method | Path | Description |
| --- | --- | --- |
| GET | `/health` | Health check |
| POST | `/engagement` | Create a new engagement session |
| POST | `/engagement/{id}/pulse` | Submit a pulse update |
| POST | `/engagement/{id}/debrief/start` | Start a structured debrief |
| POST | `/engagement/{id}/debrief/turn` | Submit one debrief interview turn |
| POST | `/engagement/{id}/debrief/preview` | **Phase 1** — agent proposes actions (no writes) |
| POST | `/engagement/{id}/debrief/commit` | **Phase 2** — apply approved actions + fire alerts |
| POST | `/engagement/{id}/notify` | Post a handoff summary to the teams involved |
| GET | `/engagement/{id}/card` | Live engagement card |
| GET | `/engagement/{id}/document` | Current handoff document |
| GET | `/jira/tickets` | All board tickets |
| POST | `/jira/tickets` | Create tickets from a document |

## Environment variables

| Variable | Description |
| --- | --- |
| `GMI_API_KEY` | GMI API key for AI calls |
| `SENTRY_DSN` | Sentry DSN for error tracking |
| `SLACK_WEBHOOK_URL` | Slack incoming webhook for notifications |
| `FLASK_ENV` | `development` or `production` |
| `FLASK_PORT` | Backend port (default: 5000) |

## Notes

- **Secrets**: `backend/.env` is gitignored — never commit real keys. Use `.env.example` as the template.
- **State is in-memory**: restarting the backend resets engagements and tickets to their seeded demo data.
