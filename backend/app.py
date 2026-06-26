from flask import Flask, request, jsonify
from flask_cors import CORS
import os
import json
from dotenv import load_dotenv
import sentry_sdk
from sentry_sdk import capture_exception
import requests
import uuid
from datetime import datetime

load_dotenv()

# GMI API Configuration
GMI_API_KEY = os.getenv('GMI_API_KEY')
GMI_API_URL = "https://api.gmi-serving.com/v1/chat/completions"
GMI_MODEL = "Qwen/Qwen3.6-Plus"

# Sentry initialization
if os.getenv('SENTRY_DSN'):
    sentry_sdk.init(
        dsn=os.getenv('SENTRY_DSN'),
        traces_sample_rate=1.0,
    )

app = Flask(__name__)
CORS(app)

# In-memory session store (for demo)
sessions = {}

# In-memory Jira tickets store (for demo)
jira_tickets = [
    {
        "key": "CS-95",
        "summary": "Review onboarding documentation for Acme Corp",
        "type": "Task",
        "priority": "High",
        "status": "IN PROGRESS",
        "assignee": "CS Team",
        "engagement": "Acme Corp"
    },
    {
        "key": "CS-96",
        "summary": "Setup API credentials for TechStart",
        "type": "Task",
        "priority": "Medium",
        "status": "TO DO",
        "assignee": "CS Team",
        "engagement": "TechStart"
    },
    {
        "key": "CS-97",
        "summary": "Database migration blocking deployment",
        "type": "Bug",
        "priority": "Highest",
        "status": "TO DO",
        "assignee": "Software Team",
        "engagement": "CloudScale"
    },
    {
        "key": "CS-98",
        "summary": "Update security protocols per client request",
        "type": "Task",
        "priority": "High",
        "status": "DONE",
        "assignee": "Software Team",
        "engagement": "FinServe"
    },
    {
        "key": "CS-99",
        "summary": "Q3 roadmap review for enterprise clients",
        "type": "Task",
        "priority": "Medium",
        "status": "TO DO",
        "assignee": "Management",
        "engagement": "Global"
    },
    {
        "key": "CS-90",
        "summary": "Compliance audit integration for Volta Systems",
        "type": "Task",
        "priority": "High",
        "status": "IN PROGRESS",
        "assignee": "Engineering Team",
        "teams": ["Engineering Team"],
        "estimate_days": 5,
        "engagement": "Volta Systems"
    },
    {
        "key": "CS-91",
        "summary": "Data residency sign-off from legal",
        "type": "Task",
        "priority": "High",
        "status": "TO DO",
        "assignee": "Legal Team",
        "teams": ["Legal Team"],
        "estimate_days": 3,
        "engagement": "Volta Systems"
    },
    {
        "key": "CS-92",
        "summary": "Wire up SSO for Volta production tenant",
        "type": "Task",
        "priority": "Medium",
        "status": "TO DO",
        "assignee": "Engineering Team",
        "teams": ["Engineering Team"],
        "estimate_days": 4,
        "engagement": "Volta Systems"
    }
]
jira_ticket_counter = 100

# In-memory escalations/alerts raised during debriefs
board_alerts = []

# Engagement state schema
class EngagementState:
    def __init__(self, engagement_id):
        self.engagement_id = engagement_id
        self.company_name = ""
        self.fde_name = ""
        self.status = "active"  # active, completed
        self.week_of_engagement = 1
        self.total_weeks = 12
        self.last_update = None
        self.current_focus = ""
        self.next_milestone = ""
        self.open_blockers = []
        self.cs_handoff_weeks_out = None
        self.health = "green"  # green, yellow, red
        self.transcript = []  # Full engagement history (pulse + debrief)
        self.mode = "PULSE"  # PULSE, DEBRIEF, PATTERN
        self.doc_sections = {
            "executive_summary": "",
            "technical_architecture": "",
            "key_decisions": "",
            "open_items": "",
            "handoff_checklist": "",
            "contact_information": "",
            "next_steps": ""
        }

def call_gmi_interviewer(transcript, mode, missing_sections=None):
    """GMI Call 1: Interviewer - generates next question based on context"""
    try:
        prompt = f"""
        Mode: {mode}
        Transcript so far: {transcript}
        Missing sections: {missing_sections or 'None'}
        
        Generate the next interview question for a field debrief. Be concise and specific.
        """
        
        headers = {
            "Authorization": f"Bearer {GMI_API_KEY}",
            "Content-Type": "application/json"
        }
        
        payload = {
            "model": GMI_MODEL,
            "messages": [
                {"role": "system", "content": "You are an expert interviewer conducting a field debrief. Ask specific, probing questions to gather technical details for handoff documentation."},
                {"role": "user", "content": prompt}
            ],
            "max_tokens": 150,
            "temperature": 0.7
        }
        
        response = requests.post(
            GMI_API_URL,
            headers=headers,
            json=payload,
            timeout=30
        )
        
        response.raise_for_status()
        data = response.json()
        
        return {
            "question": data["choices"][0]["message"]["content"],
            "section_to_fill": "general"
        }
    except Exception as e:
        capture_exception(e)
        # Fallback to mock response if API fails
        return {
            "question": "What was the primary technical challenge you faced this week?",
            "section_to_fill": "technical_architecture"
        }

def call_gmi_doc_generator(transcript):
    """GMI Call 2: Doc Generator - generates full handoff document"""
    try:
        prompt = f"""
        Full engagement transcript: {transcript}
        
        Generate a structured handoff document with these 7 sections:
        1. executive_summary
        2. technical_architecture
        3. key_decisions
        4. open_items
        5. handoff_checklist
        6. contact_information
        7. next_steps
        
        Return as JSON with these exact keys.
        """
        
        headers = {
            "Authorization": f"Bearer {GMI_API_KEY}",
            "Content-Type": "application/json"
        }
        
        payload = {
            "model": GMI_MODEL,
            "messages": [
                {"role": "system", "content": "You are an expert technical writer. Generate comprehensive handoff documentation from interview transcripts. Return valid JSON only."},
                {"role": "user", "content": prompt}
            ],
            "max_tokens": 2000,
            "temperature": 0.5,
            "response_format": {"type": "json_object"}
        }
        
        response = requests.post(
            GMI_API_URL,
            headers=headers,
            json=payload,
            timeout=60
        )
        
        response.raise_for_status()
        data = response.json()
        
        # Parse the JSON response
        import json
        doc_content = json.loads(data["choices"][0]["message"]["content"])
        
        return {
            "executive_summary": doc_content.get("executive_summary", ""),
            "technical_architecture": doc_content.get("technical_architecture", ""),
            "key_decisions": doc_content.get("key_decisions", ""),
            "open_items": doc_content.get("open_items", ""),
            "handoff_checklist": doc_content.get("handoff_checklist", ""),
            "contact_information": doc_content.get("contact_information", ""),
            "next_steps": doc_content.get("next_steps", "")
        }
    except Exception as e:
        capture_exception(e)
        # Fallback to mock response if API fails
        return {
            "executive_summary": "Summary of engagement...",
            "technical_architecture": "Architecture details...",
            "key_decisions": "Key decisions made...",
            "open_items": "Open items list...",
            "handoff_checklist": "Handoff checklist...",
            "contact_information": "Contact details...",
            "next_steps": "Next steps..."
        }

def call_gmi_board_agent(brain_dump, company_name="", existing_tickets=None):
    """GMI Call: Act as a PM agent that creates AND updates Jira tickets.

    Returns a list of actions: {"action": "create"|"update", ...fields}.
    The agent can create new tickets (including meeting/setup tasks), and
    adjust existing tickets (priority, status, add teams, extend timeline,
    append functional requirements).
    """
    existing_tickets = existing_tickets or []
    # Compact board context so the agent can reference real ticket keys
    board_context = json.dumps([
        {
            "key": t.get("key"),
            "summary": t.get("summary"),
            "type": t.get("type"),
            "priority": t.get("priority"),
            "status": t.get("status"),
            "teams": t.get("teams", [t.get("assignee")] if t.get("assignee") else []),
            "estimate_days": t.get("estimate_days"),
        }
        for t in existing_tickets
    ], indent=2)

    try:
        prompt = f"""
        You are an experienced engagement/project manager. An FDE just did a
        free-form brain dump about the engagement with {company_name or 'the customer'}.
        Decide what changes the Jira board needs and return them as actions.

        Current board tickets for this engagement (you may UPDATE these by key):
        {board_context if existing_tickets else '[] (no existing tickets yet)'}

        Brain dump:
        \"\"\"{brain_dump}\"\"\"

        Return a JSON object with a single key "actions" whose value is an array.
        Each action is one of three shapes.

        CREATE a new ticket:
        {{
          "action": "create",
          "summary": "short imperative title (max ~12 words)",
          "type": "Task" | "Bug" | "Story" | "Meeting",
          "priority": "Highest" | "High" | "Medium" | "Low",
          "teams": ["CS Team", "Engineering Team", ...],   // one or more teams
          "description": "functional requirements / acceptance criteria, can be multi-line",
          "estimate_days": <integer days till completion>
        }}

        UPDATE an existing ticket (reference its real key from the board above):
        {{
          "action": "update",
          "key": "CS-XX",
          "priority": "...",                  // optional
          "status": "TO DO"|"IN PROGRESS"|"DONE",  // optional
          "add_teams": ["..."],               // optional, extra teams to pull in
          "append_requirements": "extra functional requirements to add",  // optional
          "estimate_days": <new integer>,     // optional, e.g. extend timeline
          "reason": "short why"               // optional
        }}

        ALERT - flag a risk/blocker and escalate it (optionally tied to a ticket):
        {{
          "action": "alert",
          "summary": "what the risk/blocker is (1 sentence)",
          "severity": "Critical" | "High" | "Medium",
          "audience": "Management" | "CS Team" | "Engineering Team" | "Legal Team",
          "key": "CS-XX",   // optional - the existing ticket this risk relates to
          "reason": "short why this needs escalation"
        }}

        Guidance:
        - PREFER UPDATING an existing ticket over creating a near-duplicate. If the
          brain dump clearly refers to work already on the board above, UPDATE that
          ticket (by its key) instead of creating a new one.
        - If the FDE mentions a meeting/sync needed (e.g. with management or legal),
          create a "Meeting" type task (e.g. "Set up meeting with management about X").
        - If work is bigger than first thought, UPDATE the relevant ticket to
          increase estimate_days and/or raise priority.
        - If a task needs another team, UPDATE it with add_teams.
        - If the FDE describes a blocker, risk, slipping deadline, or something
          stuck/at-risk, raise an ALERT (and tie it to the related ticket key if any).
        - Add concrete functional requirements in "description"/"append_requirements".
        - Only act on what the brain dump implies. Return JSON only.
        """

        headers = {
            "Authorization": f"Bearer {GMI_API_KEY}",
            "Content-Type": "application/json"
        }

        payload = {
            "model": GMI_MODEL,
            "messages": [
                {"role": "system", "content": "You are a PM agent that manages a Jira board. You create tickets, update existing tickets, and raise alerts/escalations. You return strict JSON actions only."},
                {"role": "user", "content": prompt}
            ],
            "max_tokens": 2000,
            "temperature": 0.3,
            "response_format": {"type": "json_object"}
        }

        response = requests.post(
            GMI_API_URL,
            headers=headers,
            json=payload,
            timeout=90
        )

        response.raise_for_status()
        data = response.json()

        parsed = json.loads(data["choices"][0]["message"]["content"])
        return parsed.get("actions", [])
    except Exception as e:
        capture_exception(e)
        # Fallback: a single generic create action
        return [{
            "action": "create",
            "summary": f"Review debrief notes for {company_name or 'engagement'}",
            "type": "Task",
            "priority": "Medium",
            "teams": ["CS Team"],
            "description": brain_dump[:280],
            "estimate_days": 3
        }]

def send_slack_notification(message):
    """Send notification to Slack channel (mocked for demo)"""
    try:
        # Mock: Just log to console instead of sending to real webhook
        print(f"[MOCK SLACK] Notification sent: {message}")
        return {"status": "success", "message": "Slack notification sent (mocked)"}
    except Exception as e:
        capture_exception(e)
        print(f"Slack notification failed: {e}")
        return {"status": "error", "error": str(e)}

@app.route('/health', methods=['GET'])
def health():
    return jsonify({"status": "healthy"})

@app.route('/engagement', methods=['POST'])
def create_engagement():
    """Create a new engagement session"""
    engagement_id = str(uuid.uuid4())
    data = request.json
    
    session = EngagementState(engagement_id)
    session.company_name = data.get('company_name', '')
    session.fde_name = data.get('fde_name', '')
    session.week_of_engagement = data.get('week_of_engagement', 1)
    session.total_weeks = data.get('total_weeks', 12)
    session.cs_handoff_weeks_out = data.get('cs_handoff_weeks_out', 6)
    session.last_update = datetime.now().isoformat()
    
    sessions[engagement_id] = session
    
    return jsonify({
        "engagement_id": engagement_id,
        "status": "created",
        "mode": session.mode
    })

@app.route('/engagement/<engagement_id>/pulse', methods=['POST'])
def pulse_update(engagement_id):
    """PULSE mode: Quick 5-minute update from FDE"""
    if engagement_id not in sessions:
        return jsonify({"error": "Engagement not found"}), 404
    
    session = sessions[engagement_id]
    session.mode = "PULSE"
    
    data = request.json
    message = data.get('message', '')
    
    # Add to transcript
    session.transcript.append({
        "role": "fde",
        "content": message,
        "timestamp": datetime.now().isoformat(),
        "mode": "PULSE"
    })
    
    # Parse pulse update (simple keyword extraction for demo)
    # In production, this would use GMI to extract structured data
    current_focus = data.get('current_focus', session.current_focus)
    next_milestone = data.get('next_milestone', session.next_milestone)
    blockers = data.get('blockers', [])
    
    session.current_focus = current_focus
    session.next_milestone = next_milestone
    session.open_blockers = blockers
    session.last_update = datetime.now().isoformat()
    
    # Update health based on blockers
    if len(blockers) > 2 or any(b.get('days_open', 0) > 7 for b in blockers):
        session.health = "red"
    elif len(blockers) > 0:
        session.health = "yellow"
    else:
        session.health = "green"
    
    # Notify CS if health is red
    if session.health == "red":
        send_slack_notification(
            f"🚨 Engagement Alert: {session.company_name} is at risk.\n"
            f"FDE: {session.fde_name}\n"
            f"Blockers: {len(blockers)}\n"
            f"Last update: {session.last_update}"
        )
    
    return jsonify({
        "engagement_id": engagement_id,
        "mode": "PULSE",
        "health": session.health,
        "last_update": session.last_update,
        "current_focus": session.current_focus,
        "next_milestone": session.next_milestone,
        "open_blockers": session.open_blockers
    })

@app.route('/engagement/<engagement_id>/debrief/start', methods=['POST'])
def start_debrief(engagement_id):
    """Start DEBRIEF mode"""
    if engagement_id not in sessions:
        return jsonify({"error": "Engagement not found"}), 404
    
    session = sessions[engagement_id]
    session.mode = "DEBRIEF"
    
    # Generate first question based on full engagement history
    response = call_gmi_interviewer(session.transcript, "DEBRIEF")
    
    return jsonify({
        "engagement_id": engagement_id,
        "mode": "DEBRIEF",
        "next_question": response["question"],
        "section_to_fill": response["section_to_fill"]
    })

@app.route('/engagement/<engagement_id>/debrief/turn', methods=['POST'])
def debrief_turn(engagement_id):
    """DEBRIEF mode: Process one turn of the interview"""
    if engagement_id not in sessions:
        return jsonify({"error": "Engagement not found"}), 404
    
    session = sessions[engagement_id]
    if session.mode != "DEBRIEF":
        return jsonify({"error": "Not in debrief mode"}), 400
    
    data = request.json
    message = data.get('message', '')
    
    # Add FDE response to transcript
    session.transcript.append({
        "role": "fde",
        "content": message,
        "timestamp": datetime.now().isoformat(),
        "mode": "DEBRIEF"
    })
    
    # Check which sections are still missing
    missing_sections = [k for k, v in session.doc_sections.items() if not v]
    
    if not missing_sections:
        # All sections filled, generate full doc
        doc = call_gmi_doc_generator(session.transcript)
        session.doc_sections = doc
        
        # Send Slack notification
        send_slack_notification(
            f"✅ Handoff Complete: {session.company_name}\n"
            f"FDE: {session.fde_name}\n"
            f"Document generated and ready for review."
        )
        
        return jsonify({
            "engagement_id": engagement_id,
            "mode": "DEBRIEF",
            "status": "complete",
            "document": session.doc_sections
        })
    
    # Get next question
    response = call_gmi_interviewer(session.transcript, "DEBRIEF", missing_sections)
    
    # Update the section being filled (simplified for demo)
    section = response.get("section_to_fill")
    if section and section in session.doc_sections:
        session.doc_sections[section] = message  # In production, GMI would structure this
    
    return jsonify({
        "engagement_id": engagement_id,
        "mode": "DEBRIEF",
        "next_question": response["question"],
        "section_to_fill": response["section_to_fill"],
        "doc_update": {
            "section": section,
            "content": message
        }
    })

@app.route('/engagement/<engagement_id>/card', methods=['GET'])
def get_engagement_card(engagement_id):
    """Get live engagement card data"""
    if engagement_id not in sessions:
        return jsonify({"error": "Engagement not found"}), 404
    
    session = sessions[engagement_id]
    
    return jsonify({
        "engagement_id": engagement_id,
        "company_name": session.company_name,
        "fde_name": session.fde_name,
        "status": session.status,
        "week_of_engagement": session.week_of_engagement,
        "total_weeks": session.total_weeks,
        "last_update": session.last_update,
        "current_focus": session.current_focus,
        "next_milestone": session.next_milestone,
        "open_blockers": session.open_blockers,
        "cs_handoff_weeks_out": session.cs_handoff_weeks_out,
        "health": session.health
    })

@app.route('/engagement/<engagement_id>/document', methods=['GET'])
def get_document(engagement_id):
    """Get current handoff document"""
    if engagement_id not in sessions:
        return jsonify({"error": "Engagement not found"}), 404
    
    session = sessions[engagement_id]
    
    return jsonify({
        "engagement_id": engagement_id,
        "document": session.doc_sections,
        "mode": session.mode
    })

def _norm_teams(value, fallback=None):
    """Normalize a teams value into a clean list of strings."""
    if isinstance(value, list):
        return [str(v) for v in value if v]
    if isinstance(value, str) and value.strip():
        return [value.strip()]
    return fallback or []


def _enrich_actions_for_preview(actions):
    """Annotate agent actions with ids + context so the FDE can review them.

    Does NOT mutate the board. For update actions we attach the target
    ticket's current summary so the reviewer knows what they're changing.
    """
    enriched = []
    for i, action in enumerate(actions):
        item = dict(action)
        item["id"] = f"a{i}"
        kind = (item.get("action") or "create").lower()
        item["action"] = kind
        if kind in ("update", "alert") and item.get("key"):
            ticket = next((t for t in jira_tickets if t.get("key") == item.get("key")), None)
            item["target_summary"] = ticket.get("summary") if ticket else None
            item["target_exists"] = ticket is not None
        enriched.append(item)
    return enriched


def apply_board_actions(actions, company_name):
    """Apply approved create/update/alert actions to the in-memory board."""
    global jira_ticket_counter
    created = []
    updated = []
    alerts = []

    for action in actions:
        kind = (action.get("action") or "create").lower()

        if kind == "alert":
            severity = action.get("severity", "High")
            audience = action.get("audience", "CS Team")
            summary = action.get("summary", "Risk flagged during debrief")
            key = action.get("key")
            # Flag the related ticket as at-risk if one was referenced
            ticket = next((t for t in jira_tickets if t.get("key") == key), None) if key else None
            if ticket:
                ticket["flag"] = "AT RISK"
                ticket["flag_reason"] = action.get("reason") or summary
            alert_record = {
                "summary": summary,
                "severity": severity,
                "audience": audience,
                "key": key,
                "reason": action.get("reason", ""),
                "engagement": company_name or "Unknown",
                "timestamp": datetime.now().isoformat()
            }
            board_alerts.append(alert_record)
            alerts.append(alert_record)
            send_slack_notification(
                f"🚨 [{severity}] Escalation to {audience}: {summary}"
                + (f" (re {key})" if key else "")
            )
            continue

        if kind == "update":
            key = action.get("key")
            ticket = next((t for t in jira_tickets if t.get("key") == key), None)
            if not ticket:
                # Unknown key -> treat as a create so nothing is lost
                kind = "create"
            else:
                changes = []
                if action.get("priority"):
                    ticket["priority"] = action["priority"]
                    changes.append("priority")
                if action.get("status"):
                    ticket["status"] = action["status"]
                    changes.append("status")
                if action.get("estimate_days") is not None:
                    ticket["estimate_days"] = action["estimate_days"]
                    changes.append("timeline")
                add_teams = _norm_teams(action.get("add_teams"))
                if add_teams:
                    current = ticket.get("teams") or ([ticket["assignee"]] if ticket.get("assignee") else [])
                    merged = current[:]
                    for tm in add_teams:
                        if tm not in merged:
                            merged.append(tm)
                    ticket["teams"] = merged
                    ticket["assignee"] = ", ".join(merged)
                    changes.append("teams")
                if action.get("append_requirements"):
                    existing_desc = ticket.get("description", "")
                    sep = "\n" if existing_desc else ""
                    ticket["description"] = f"{existing_desc}{sep}{action['append_requirements']}"
                    changes.append("requirements")
                ticket["last_change"] = action.get("reason") or ", ".join(changes) or "updated"
                updated.append(ticket)
                continue

        # CREATE
        teams = _norm_teams(action.get("teams"), fallback=["CS Team"])
        ticket = {
            "key": f"CS-{jira_ticket_counter}",
            "summary": action.get("summary", "Untitled task"),
            "type": action.get("type", "Task"),
            "priority": action.get("priority", "Medium"),
            "status": "TO DO",
            "teams": teams,
            "assignee": ", ".join(teams),
            "description": action.get("description", ""),
            "estimate_days": action.get("estimate_days"),
            "engagement": company_name or "Unknown"
        }
        jira_tickets.append(ticket)
        created.append(ticket)
        jira_ticket_counter += 1

    return created, updated, alerts


@app.route('/engagement/<engagement_id>/debrief/preview', methods=['POST'])
def debrief_preview(engagement_id):
    """Phase 1: agent proposes actions. Nothing is written to the board."""
    data = request.json or {}
    brain_dump = data.get('message', '').strip()
    company_name = data.get('company_name', '')

    session = sessions.get(engagement_id)
    if session and not company_name:
        company_name = session.company_name

    if not brain_dump:
        return jsonify({"error": "Empty brain dump"}), 400

    # Record into transcript if we have a session
    if session:
        session.mode = "DEBRIEF"
        session.transcript.append({
            "role": "fde",
            "content": brain_dump,
            "timestamp": datetime.now().isoformat(),
            "mode": "DEBRIEF"
        })
        session.last_update = datetime.now().isoformat()

    existing = [t for t in jira_tickets if t.get("engagement") == company_name] if company_name else []
    actions = call_gmi_board_agent(brain_dump, company_name, existing)
    proposed = _enrich_actions_for_preview(actions)

    return jsonify({
        "engagement_id": engagement_id,
        "company_name": company_name,
        "proposed": proposed
    })


@app.route('/engagement/<engagement_id>/debrief/commit', methods=['POST'])
def debrief_commit(engagement_id):
    """Phase 2: apply only the actions the FDE approved."""
    data = request.json or {}
    company_name = data.get('company_name', '')
    approved = data.get('actions', [])

    session = sessions.get(engagement_id)
    if session and not company_name:
        company_name = session.company_name

    if not approved:
        return jsonify({"error": "No approved actions"}), 400

    created, updated, alerts = apply_board_actions(approved, company_name)

    send_slack_notification(
        f"📝 Debrief approved for {company_name or engagement_id}: "
        f"{len(created)} created, {len(updated)} updated, {len(alerts)} alert(s)."
    )

    return jsonify({
        "engagement_id": engagement_id,
        "created_count": len(created),
        "updated_count": len(updated),
        "alert_count": len(alerts),
        "created": created,
        "updated": updated,
        "alerts": alerts
    })

@app.route('/engagement/<engagement_id>/notify', methods=['POST'])
def notify_teams(engagement_id):
    """Post a handoff summary to the specific teams/stakeholders involved."""
    data = request.json or {}
    company_name = data.get('company_name', '')
    recipients = [r for r in (data.get('recipients') or []) if r]
    summary = data.get('summary', '')

    session = sessions.get(engagement_id)
    if session and not company_name:
        company_name = session.company_name

    if not recipients:
        recipients = ["CS Team"]

    send_slack_notification(
        f"📣 Handoff for {company_name or engagement_id} routed to "
        f"{', '.join(recipients)}: {summary}"
    )

    return jsonify({"ok": True, "recipients": recipients})

@app.route('/jira/tickets', methods=['GET'])
def get_jira_tickets():
    """Get all Jira tickets"""
    return jsonify({"tickets": jira_tickets})

@app.route('/jira/tickets', methods=['POST'])
def create_jira_tickets():
    """Create Jira tickets from engagement document"""
    data = request.json
    engagement_id = data.get('engagement_id')
    document = data.get('document')
    company_name = data.get('company_name', 'Unknown')
    
    if engagement_id not in sessions:
        return jsonify({"error": "Engagement not found"}), 404
    
    session = sessions[engagement_id]
    
    # Parse open_items from document to create tickets
    open_items_text = document.get('open_items', '')
    
    # Create sample tickets based on open items (in production, this would use GMI to parse)
    global jira_ticket_counter
    
    # Create tickets for common handoff items
    tickets_to_create = [
        {
            "key": f"CS-{jira_ticket_counter}",
            "summary": f"Review handoff documentation for {company_name}",
            "type": "Task",
            "priority": "High",
            "status": "TO DO",
            "assignee": "CS Team",
            "engagement": company_name
        }
    ]
    jira_ticket_counter += 1
    
    # Add ticket for each blocker
    for blocker in session.open_blockers:
        tickets_to_create.append({
            "key": f"CS-{jira_ticket_counter}",
            "summary": f"Resolve blocker: {blocker.get('description', blocker) if isinstance(blocker, dict) else blocker}",
            "type": "Bug",
            "priority": "Highest",
            "status": "TO DO",
            "assignee": "Engineering Team",
            "engagement": company_name
        })
        jira_ticket_counter += 1
    
    # Add ticket for next steps
    if document.get('next_steps'):
        tickets_to_create.append({
            "key": f"CS-{jira_ticket_counter}",
            "summary": f"Execute next steps for {company_name}",
            "type": "Task",
            "priority": "Medium",
            "status": "TO DO",
            "assignee": "CS Team",
            "engagement": company_name
        })
        jira_ticket_counter += 1
    
    # Add tickets to store
    jira_tickets.extend(tickets_to_create)
    
    return jsonify({
        "tickets_created": len(tickets_to_create),
        "tickets": tickets_to_create
    })

if __name__ == '__main__':
    port = int(os.getenv('FLASK_PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=True)
