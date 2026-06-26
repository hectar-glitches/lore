# Lore - Engagement Operating System for FDE Teams

Lore is an engagement lifecycle management system for Field Deployment Engineers (FDEs). It provides active monitoring, automated stakeholder updates, and structured knowledge transfer at handoff.

## Features

### Three Modes

1. **PULSE Mode** (5-min weekly): Quick updates from FDE → live card update → CS notification if at-risk
2. **DEBRIEF Mode** (30-min end-of-engagement): Structured interview → full handoff doc → system pushes
3. **PATTERN Mode** (passive): Surfaces patterns across engagements (coming soon)

### Demo Capabilities

- Live engagement card with health status
- Pulse check updates with CS Slack notifications
- Structured debrief interview with engagement history
- Real-time document generation
- Slack webhook integration

### Coming Soon

- Confluence page creation
- Jira ticket generation
- Pattern library across engagements

## Architecture

- **Backend**: Python Flask with in-memory session store
- **Frontend**: Simple HTML/JS with TailwindCSS
- **AI**: GMI API calls for interviewer and document generation
- **Monitoring**: Sentry error tracking
- **Deployment**: Dockerized for AgentBox

## Setup

1. Copy `.env.example` to `.env` and fill in your API keys
2. Install dependencies: `pip install -r requirements.txt`
3. Run backend: `python backend/app.py`
4. Open `frontend/index.html` in your browser

## API Endpoints

- `POST /engagement` - Create new engagement
- `POST /engagement/{id}/pulse` - Submit pulse update
- `POST /engagement/{id}/debrief/start` - Start debrief mode
- `POST /engagement/{id}/debrief/turn` - Submit debrief response
- `GET /engagement/{id}/card` - Get live engagement card
- `GET /engagement/{id}/document` - Get handoff document

## AgentBox Deployment

The backend is Dockerized and ready for AgentBox deployment. The main endpoint is:

```
POST /engagement/{id}/debrief/turn
```

This handles the core interview loop with session-based routing per engagement.

## Environment Variables

- `GMI_API_KEY` - GMI API key for AI calls
- `SENTRY_DSN` - Sentry DSN for error tracking
- `SLACK_WEBHOOK_URL` - Slack webhook for CS notifications
- `FLASK_PORT` - Port for Flask server (default: 5000)
