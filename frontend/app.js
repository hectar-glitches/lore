const API_BASE = 'http://localhost:5000';
let currentEngagementId = null;
let currentCompanyName = '';
let currentMode = 'PULSE';
let engagements = [
    {
        id: 'volta-demo',
        company_name: 'Volta Systems',
        fde_name: 'Marcus Chen',
        week: 8,
        total_weeks: 12,
        status: 'BLOCKED',
        health: 'red',
        last_update: '5 days ago',
        current_focus: 'Compliance audit integration',
        blockers: ['Data residency sign-off from legal team - 8 days, no response']
    },
    {
        id: 'acme-demo',
        company_name: 'Acme Corp',
        fde_name: 'Sarah Kim',
        week: 11,
        total_weeks: 12,
        status: 'ON_TRACK',
        health: 'green',
        last_update: '2 hours ago',
        current_focus: 'Handoff preparation',
        blockers: []
    }
];

// View switching
function showView(viewName) {
    // Hide all views
    document.getElementById('view-mission-control').classList.add('hidden');
    document.getElementById('view-debrief').classList.add('hidden');
    document.getElementById('view-pattern-library').classList.add('hidden');
    
    // Remove active state from all nav items
    document.getElementById('nav-mission-control').classList.remove('bg-primary', 'text-on-primary', 'font-bold', 'glow-active');
    document.getElementById('nav-mission-control').classList.add('text-on-surface-variant');
    document.getElementById('nav-debrief').classList.remove('bg-primary', 'text-on-primary', 'font-bold', 'glow-active');
    document.getElementById('nav-debrief').classList.add('text-on-surface-variant');
    document.getElementById('nav-pattern-library').classList.remove('bg-primary', 'text-on-primary', 'font-bold', 'glow-active');
    document.getElementById('nav-pattern-library').classList.add('text-on-surface-variant');
    
    // Show selected view
    document.getElementById(`view-${viewName}`).classList.remove('hidden');
    
    // Add active state to selected nav item
    document.getElementById(`nav-${viewName}`).classList.add('bg-primary', 'text-on-primary', 'font-bold', 'glow-active');
    document.getElementById(`nav-${viewName}`).classList.remove('text-on-surface-variant');
    
    // Update icon fill state
    const icons = document.querySelectorAll('.material-symbols-outlined');
    icons.forEach(icon => icon.style.fontVariationSettings = "'FILL' 0");
    const activeIcon = document.querySelector(`#nav-${viewName} .material-symbols-outlined`);
    if (activeIcon) activeIcon.style.fontVariationSettings = "'FILL' 1";
}

// Modal handling
function openNewEngagementModal() {
    document.getElementById('new-engagement-modal').classList.remove('hidden');
    document.getElementById('new-engagement-modal').classList.add('flex');
}

function closeNewEngagementModal() {
    document.getElementById('new-engagement-modal').classList.add('hidden');
    document.getElementById('new-engagement-modal').classList.remove('flex');
}

// Create engagement
async function createEngagement() {
    const companyName = document.getElementById('new-company-name').value;
    const fdeName = document.getElementById('new-fde-name').value;
    const week = document.getElementById('new-week').value;
    const totalWeeks = document.getElementById('new-total-weeks').value;

    if (!companyName || !fdeName) {
        alert('Please fill in company and FDE name');
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/engagement`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                company_name: companyName,
                fde_name: fdeName,
                week_of_engagement: parseInt(week),
                total_weeks: parseInt(totalWeeks),
                cs_handoff_weeks_out: 6
            })
        });

        const data = await response.json();
        engagements.push({
            id: data.engagement_id,
            company_name: companyName,
            fde_name: fdeName,
            week: parseInt(week),
            total_weeks: parseInt(totalWeeks)
        });
        
        closeNewEngagementModal();
        renderEngagementCards();
        updateTerminalStats();
        
        // Clear form
        document.getElementById('new-company-name').value = '';
        document.getElementById('new-fde-name').value = '';
        document.getElementById('new-week').value = '1';
        document.getElementById('new-total-weeks').value = '12';
        
    } catch (error) {
        console.error('Error creating engagement:', error);
        alert('Failed to create engagement');
    }
}

// Render engagement cards
function renderEngagementCards() {
    const container = document.getElementById('engagement-cards');

    if (engagements.length === 0) {
        container.innerHTML = `
            <div class="col-span-full bg-surface-deep border border-dashed border-border-soft rounded-2xl py-16 text-center shadow-soft">
                <span class="material-symbols-outlined text-5xl text-on-surface-light">rocket_launch</span>
                <p class="font-headline-md text-on-surface mt-3">No active deployments</p>
                <p class="font-body-md text-on-surface-variant mt-1">Create a new deployment to begin</p>
            </div>
        `;
        updateStats();
        return;
    }

    container.innerHTML = engagements.map(eng => {
        const isBlocked = eng.status === 'BLOCKED';
        const health = eng.health || (isBlocked ? 'red' : 'green');
        const healthMap = {
            red: { dot: 'bg-status-error', text: 'text-status-error', ring: 'ring-status-error/30', label: 'Blocked', soft: 'bg-status-error/10' },
            yellow: { dot: 'bg-status-warning', text: 'text-status-warning', ring: 'ring-status-warning/30', label: 'At Risk', soft: 'bg-status-warning/10' },
            green: { dot: 'bg-status-active', text: 'text-status-active', ring: 'ring-status-active/30', label: 'On Track', soft: 'bg-status-active/10' }
        };
        const h = healthMap[health] || healthMap.green;
        const pct = Math.min(100, Math.round((eng.week / eng.total_weeks) * 100));
        const initial = (eng.fde_name || '?').trim().charAt(0).toUpperCase();
        const blockers = eng.blockers || [];

        return `
        <article class="bg-surface-deep border border-border-muted rounded-2xl flex flex-col group relative overflow-hidden shadow-soft hover:shadow-soft-lg hover:-translate-y-0.5 transition-all duration-300">
            <div class="h-1.5 w-full ${h.dot}"></div>
            <div class="p-5 flex flex-col gap-4 flex-1">
                <div class="flex items-start justify-between">
                    <div>
                        <h3 class="font-headline-md text-on-surface">${eng.company_name}</h3>
                        <p class="font-status-tiny text-on-surface-variant mt-1">${eng.current_focus || 'Engagement in progress'}</p>
                    </div>
                    <div class="flex items-center gap-1.5 px-3 py-1.5 rounded-full ${h.soft} ring-1 ${h.ring}">
                        <span class="w-1.5 h-1.5 rounded-full ${h.dot}"></span>
                        <span class="font-status-tiny ${h.text}">${h.label}</span>
                    </div>
                </div>

                <div class="flex items-center gap-3">
                    <div class="w-9 h-9 rounded-full bg-primary-container text-primary-dark flex items-center justify-center font-semibold text-sm">${initial}</div>
                    <div>
                        <p class="font-status-tiny text-on-surface-variant">Lead FDE</p>
                        <p class="font-body-md text-on-surface">${eng.fde_name}</p>
                    </div>
                </div>

                <div>
                    <div class="flex justify-between items-center mb-1.5">
                        <span class="font-status-tiny text-on-surface-variant">Week ${eng.week} of ${eng.total_weeks}</span>
                        <span class="font-status-tiny text-on-surface-variant">${pct}%</span>
                    </div>
                    <div class="h-2 w-full bg-surface-container-low rounded-full overflow-hidden">
                        <div class="h-full ${h.dot} rounded-full transition-all duration-500" style="width: ${pct}%"></div>
                    </div>
                </div>

                ${blockers.length ? `
                <div class="flex items-start gap-2 p-3 rounded-xl bg-status-error/10">
                    <span class="material-symbols-outlined text-status-error text-base">warning</span>
                    <p class="font-status-tiny text-status-error leading-relaxed">${blockers[0]}</p>
                </div>` : ''}

                <div class="mt-auto flex items-center gap-2 text-on-surface-light">
                    <span class="material-symbols-outlined text-sm">schedule</span>
                    <span class="font-status-tiny">Last sync ${eng.last_update}</span>
                </div>
            </div>
            <div class="p-4 border-t border-border-muted bg-surface-main/50 flex gap-3">
                <button onclick="openPulseCheck('${eng.id}')" class="flex-1 bg-surface-deep border border-border-muted text-on-surface px-4 py-2.5 rounded-xl font-label-md hover:bg-surface-container transition-colors">
                    Pulse Check
                </button>
                <button onclick="openDebrief('${eng.id}', '${eng.company_name}')" class="flex-1 bg-primary text-white px-4 py-2.5 rounded-xl font-label-md shadow-soft hover:shadow-glow transition-all duration-300">
                    Debrief
                </button>
            </div>
        </article>
        `;
    }).join('');

    updateStats();
}

// Update the overview stat cards + header count
function updateStats() {
    const total = engagements.length;
    const blocked = engagements.filter(e => e.status === 'BLOCKED' || e.health === 'red').length;
    const atRisk = engagements.filter(e => e.health === 'yellow').length;
    const onTrack = engagements.filter(e => e.health !== 'red' && e.health !== 'yellow' && e.status !== 'BLOCKED').length;

    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    set('stat-active', total);
    set('stat-ontrack', onTrack);
    set('stat-atrisk', atRisk);
    set('stat-blocked', blocked);
    set('active-deployments-count', `Active Deployments: ${total}`);
}

function updateTerminalStats() {
    updateStats();
}

// Open pulse check - routes to the same brain dump flow
function openPulseCheck(engagementId) {
    const eng = engagements.find(e => e.id === engagementId);
    openDebrief(engagementId, eng?.company_name || '-');
}

// Track tasks extracted in the current debrief
let lastExtractedTasks = [];

// Open debrief - clears the brain dump area for a fresh session
function openDebrief(engagementId, companyName) {
    currentEngagementId = engagementId;
    currentCompanyName = companyName;
    showView('debrief');
    document.getElementById('debrief-engagement-name').textContent = `Engagement: ${companyName}`;
    document.getElementById('debrief-input').value = '';
    lastExtractedTasks = [];

    // Reset extracted tasks panel
    document.getElementById('document-content').innerHTML = `
        <div class="text-center text-on-surface-variant">
            <p class="font-code-snippet text-lg">No Tasks Yet</p>
            <p class="font-body-md mt-2">Process a debrief to see inferred tasks</p>
        </div>
    `;
    document.getElementById('btn-push-slack').classList.add('hidden');
}

// Proposed actions awaiting FDE approval
let proposedActions = [];
// Result of the last commit, used to route the team handoff notification
let committedResult = { created: [], updated: [], alerts: [] };

const priorityColor = (p) => {
    const v = (p || '').toLowerCase();
    if (v === 'highest' || v === 'high') return 'text-status-error';
    if (v === 'medium') return 'text-status-warning';
    return 'text-status-active';
};

// Process the brain dump: ask the agent to PROPOSE changes (no writes yet)
async function processBrainDump() {
    const input = document.getElementById('debrief-input');
    const message = input.value.trim();

    if (!message) {
        alert('Write a quick brain dump first.');
        return;
    }

    // Fall back to the demo engagement if none was explicitly opened
    const engagementId = currentEngagementId || 'acme-demo';

    const btn = document.getElementById('btn-process-debrief');
    btn.disabled = true;
    btn.textContent = 'Lore is thinking...';

    const docContent = document.getElementById('document-content');
    docContent.innerHTML = `
        <div class="text-center text-on-surface-variant animate-pulse py-8">
            <p class="font-body-md">Inferring proposed changes...</p>
        </div>
    `;
    document.getElementById('btn-push-slack').classList.add('hidden');

    try {
        const response = await fetch(`${API_BASE}/engagement/${engagementId}/debrief/preview`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message, company_name: currentCompanyName })
        });

        if (!response.ok) {
            throw new Error(`Server responded ${response.status}`);
        }

        const data = await response.json();
        proposedActions = data.proposed || [];
        renderProposedActions(proposedActions);
    } catch (error) {
        console.error('Error processing brain dump:', error);
        docContent.innerHTML = `
            <div class="text-center text-status-error py-8">
                <p class="font-body-md">Failed to process debrief. Try again.</p>
            </div>
        `;
    } finally {
        btn.disabled = false;
        btn.textContent = 'Process Debrief';
    }
}

// Render proposed actions with per-item checkboxes for approval
function renderProposedActions(proposed) {
    const docContent = document.getElementById('document-content');

    if (!proposed || proposed.length === 0) {
        docContent.innerHTML = `
            <div class="text-center text-on-surface-variant py-8">
                <p class="font-body-md">No board changes proposed.</p>
            </div>
        `;
        return;
    }

    const chip = (text) => `<span class="font-status-tiny px-2 py-1 rounded-lg bg-surface-container">${text}</span>`;

    const proposalCard = (a) => {
        const isUpdate = a.action === 'update';
        const isAlert = a.action === 'alert';
        const teams = (a.teams && a.teams.length) ? a.teams.join(', ') : null;
        const addTeams = (a.add_teams && a.add_teams.length) ? a.add_teams.join(', ') : null;

        let body = '';
        if (isAlert) {
            body = `
                <p class="font-label-md text-on-surface mb-1">${a.summary}</p>
                ${a.key ? `<p class="font-status-tiny text-on-surface-variant mb-2">Re ${a.key}${a.target_summary ? ' — ' + a.target_summary : ''}</p>` : ''}
                <div class="flex items-center flex-wrap gap-2">
                    ${chip('Severity: ' + (a.severity || 'High'))}
                    ${chip('Notify: ' + (a.audience || 'CS Team'))}
                </div>
                ${a.reason ? `<p class="font-status-tiny text-status-error mt-2">Why: ${a.reason}</p>` : ''}
            `;
        } else if (isUpdate) {
            const changes = [];
            if (a.priority) changes.push(chip('priority &rarr; ' + a.priority));
            if (a.status) changes.push(chip('status &rarr; ' + a.status));
            if (a.estimate_days != null) changes.push(chip('timeline &rarr; ' + a.estimate_days + 'd'));
            if (addTeams) changes.push(chip('+ ' + addTeams));
            body = `
                <p class="font-label-md text-on-surface mb-1">${a.target_summary || a.key}</p>
                <p class="font-status-tiny text-on-surface-variant mb-2">${a.key}${a.target_exists === false ? ' (will be created)' : ''}</p>
                ${a.append_requirements ? `<p class="font-body-sm text-on-surface-variant mb-2 whitespace-pre-line">+ ${a.append_requirements}</p>` : ''}
                <div class="flex items-center flex-wrap gap-2">${changes.join('') || chip('minor update')}</div>
                ${a.reason ? `<p class="font-status-tiny text-status-warning mt-2">Why: ${a.reason}</p>` : ''}
            `;
        } else {
            body = `
                <div class="flex items-start justify-between gap-2 mb-2">
                    <p class="font-label-md text-on-surface">${a.summary}</p>
                    <span class="font-status-tiny px-2 py-1 rounded-lg bg-surface-container ${priorityColor(a.priority)}">${a.priority || 'Medium'}</span>
                </div>
                ${a.description ? `<p class="font-body-sm text-on-surface-variant mb-2 whitespace-pre-line">${a.description}</p>` : ''}
                <div class="flex items-center flex-wrap gap-2">
                    ${chip(a.type === 'Meeting' ? '&#128197; Meeting' : (a.type || 'Task'))}
                    ${teams ? chip(teams) : ''}
                    ${a.estimate_days != null ? chip(a.estimate_days + 'd') : ''}
                </div>
            `;
        }

        const tag = isAlert
            ? `<span class="font-status-tiny text-status-error uppercase tracking-wide">&#9888; Alert</span>`
            : isUpdate
            ? `<span class="font-status-tiny text-status-warning uppercase tracking-wide">Update</span>`
            : `<span class="font-status-tiny text-status-active uppercase tracking-wide">Create</span>`;

        const borderClass = isAlert ? 'border-status-error' : isUpdate ? 'border-status-warning' : 'border-border-muted';

        return `
        <label class="block bg-surface-deep border ${borderClass} rounded-2xl p-4 shadow-soft cursor-pointer">
            <div class="flex items-start gap-3">
                <input type="checkbox" class="proposal-check mt-1 w-4 h-4 accent-primary" data-id="${a.id}" checked>
                <div class="flex-1">
                    <div class="mb-2">${tag}</div>
                    ${body}
                </div>
            </div>
        </label>
        `;
    };

    let html = `<p class="font-body-sm text-on-surface-variant mb-3">Review proposed changes, uncheck anything you don't want, then approve.</p>`;
    html += proposed.map(proposalCard).join('');
    html += `
        <div class="flex gap-3 mt-4 sticky bottom-0 pt-2 bg-surface-container-low">
            <button onclick="discardProposals()" class="flex-1 bg-surface-container border border-border-muted text-on-surface px-4 py-3 rounded-2xl font-label-md hover:bg-surface-deep transition-colors">
                Discard
            </button>
            <button onclick="approveAndPush()" id="btn-approve" class="flex-1 bg-primary text-white px-4 py-3 rounded-2xl font-label-md shadow-soft hover:shadow-glow transition-all duration-300">
                Approve &amp; Push
            </button>
        </div>
    `;

    docContent.innerHTML = html;
}

// Discard the proposed changes without touching the board
function discardProposals() {
    proposedActions = [];
    document.getElementById('document-content').innerHTML = `
        <div class="text-center text-on-surface-variant py-8">
            <p class="font-code-snippet text-lg">No Tasks Yet</p>
            <p class="font-body-md mt-2">Process a debrief to see inferred tasks</p>
        </div>
    `;
}

// Commit only the approved (checked) actions to the board
async function approveAndPush() {
    const engagementId = currentEngagementId || 'acme-demo';
    const checkedIds = Array.from(document.querySelectorAll('.proposal-check:checked')).map(c => c.dataset.id);
    const approved = proposedActions.filter(a => checkedIds.includes(a.id));

    if (approved.length === 0) {
        alert('Select at least one change to push, or click Discard.');
        return;
    }

    const btn = document.getElementById('btn-approve');
    if (btn) { btn.disabled = true; btn.textContent = 'Pushing...'; }

    try {
        const response = await fetch(`${API_BASE}/engagement/${engagementId}/debrief/commit`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ actions: approved, company_name: currentCompanyName })
        });

        if (!response.ok) {
            throw new Error(`Server responded ${response.status}`);
        }

        const data = await response.json();
        const created = data.created || [];
        const updated = data.updated || [];
        const alerts = data.alerts || [];
        lastExtractedTasks = created.concat(updated);
        committedResult = { created, updated, alerts };
        showCommitResult(created, updated, alerts);
        document.getElementById('btn-push-slack').classList.remove('hidden');
    } catch (error) {
        console.error('Error committing changes:', error);
        if (btn) { btn.disabled = false; btn.textContent = 'Approve & Push'; }
        alert('Failed to push changes. Try again.');
    }
}

// Show what was committed to the board
function showCommitResult(created, updated, alerts) {
    const docContent = document.getElementById('document-content');
    alerts = alerts || [];
    const teamsLabel = (t) => (t.teams && t.teams.length ? t.teams.join(', ') : (t.assignee || '-'));

    const card = (t, isUpdate) => `
        <div class="bg-surface-deep border ${isUpdate ? 'border-status-warning' : 'border-border-muted'} rounded-2xl p-4 shadow-soft">
            <div class="flex items-start justify-between gap-2 mb-2">
                <p class="font-label-md text-on-surface">${t.summary}</p>
                <span class="font-status-tiny px-2 py-1 rounded-lg bg-surface-container ${priorityColor(t.priority)}">${t.priority}</span>
            </div>
            ${t.description ? `<p class="font-body-sm text-on-surface-variant mb-2 whitespace-pre-line">${t.description}</p>` : ''}
            <div class="flex items-center flex-wrap gap-2 text-on-surface-variant">
                <span class="font-status-tiny px-2 py-1 rounded-lg bg-surface-container">${t.type}</span>
                <span class="font-status-tiny px-2 py-1 rounded-lg bg-surface-container">${teamsLabel(t)}</span>
                ${t.estimate_days != null ? `<span class="font-status-tiny px-2 py-1 rounded-lg bg-surface-container">${t.estimate_days}d</span>` : ''}
                <span class="font-status-tiny text-primary ml-auto">${t.key}</span>
            </div>
        </div>
    `;

    const alertCard = (al) => `
        <div class="bg-surface-deep border border-status-error rounded-2xl p-4 shadow-soft">
            <div class="flex items-start justify-between gap-2 mb-2">
                <p class="font-label-md text-on-surface">&#9888; ${al.summary}</p>
                <span class="font-status-tiny px-2 py-1 rounded-lg bg-surface-container text-status-error">${al.severity}</span>
            </div>
            <div class="flex items-center flex-wrap gap-2 text-on-surface-variant">
                <span class="font-status-tiny px-2 py-1 rounded-lg bg-surface-container">Notified ${al.audience}</span>
                ${al.key ? `<span class="font-status-tiny text-primary ml-auto">${al.key}</span>` : ''}
            </div>
        </div>
    `;

    let html = `<p class="font-body-sm text-status-active mb-2">&#10003; Pushed: ${created.length} created, ${updated.length} updated, ${alerts.length} alert(s)</p>`;
    if (created.length) html += created.map(t => card(t, false)).join('');
    if (updated.length) html += updated.map(t => card(t, true)).join('');
    if (alerts.length) html += alerts.map(alertCard).join('');
    docContent.innerHTML = html;
}

// Recipients for the handoff = teams on pushed tickets + audiences of any alerts
function handoffRecipients() {
    const recipients = new Set();
    committedResult.created.concat(committedResult.updated).forEach(t => {
        const teams = (t.teams && t.teams.length) ? t.teams
            : (t.assignee ? t.assignee.split(',').map(s => s.trim()) : []);
        teams.forEach(team => team && recipients.add(team));
    });
    committedResult.alerts.forEach(a => a.audience && recipients.add(a.audience));
    return Array.from(recipients);
}

// Notify the actual teams/stakeholders involved (not just CS)
async function pushToSlack() {
    const engagementId = currentEngagementId || 'acme-demo';
    const recipients = handoffRecipients();
    const display = recipients.length ? recipients : ['CS Team'];
    const summary = `${committedResult.created.length} created, ${committedResult.updated.length} updated, ${committedResult.alerts.length} alert(s)`;

    try {
        await fetch(`${API_BASE}/engagement/${engagementId}/notify`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ recipients: display, company_name: currentCompanyName, summary })
        });
    } catch (e) {
        console.error('Notify failed:', e);
    }

    const toast = document.createElement('div');
    toast.className = 'fixed bottom-4 right-4 bg-primary text-white px-6 py-3 rounded-2xl font-label-md shadow-soft-lg z-50 max-w-sm';
    toast.textContent = `Handoff routed to: ${display.join(', ')}`;
    document.body.appendChild(toast);

    setTimeout(() => {
        toast.remove();
    }, 3500);
}

// Voice input functionality
let recognition = null;
let isRecording = false;

function initVoiceRecognition() {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.lang = 'en-US';

        recognition.onresult = function(event) {
            let interimTranscript = '';
            let finalTranscript = '';

            for (let i = event.resultIndex; i < event.results.length; i++) {
                const transcript = event.results[i][0].transcript;
                if (event.results[i].isFinal) {
                    finalTranscript += transcript;
                } else {
                    interimTranscript += transcript;
                }
            }

            const textarea = document.getElementById('debrief-input');
            if (finalTranscript) {
                textarea.value += finalTranscript + ' ';
            }
        };

        recognition.onerror = function(event) {
            console.error('Speech recognition error:', event.error);
            stopRecording();
        };

        recognition.onend = function() {
            stopRecording();
        };
    } else {
        console.log('Web Speech API not supported');
    }
}

function toggleVoiceInput() {
    if (!recognition) {
        initVoiceRecognition();
    }

    if (!recognition) {
        alert('Voice recognition not supported in this browser');
        return;
    }

    if (isRecording) {
        stopRecording();
    } else {
        startRecording();
    }
}

function startRecording() {
    isRecording = true;
    recognition.start();
    
    const voiceButton = document.getElementById('voice-button');
    voiceButton.classList.add('bg-red-600', 'border-red-600', 'text-white');
    voiceButton.classList.remove('bg-surface-variant', 'border-outline-variant', 'text-on-surface');
}

function stopRecording() {
    isRecording = false;
    if (recognition) {
        recognition.stop();
    }
    
    const voiceButton = document.getElementById('voice-button');
    voiceButton.classList.remove('bg-red-600', 'border-red-600', 'text-white');
    voiceButton.classList.add('bg-surface-variant', 'border-outline-variant', 'text-on-surface');
}

// Cmd/Ctrl+Enter submits the brain dump (plain Enter makes new lines)
document.addEventListener('DOMContentLoaded', function() {
    const debriefInput = document.getElementById('debrief-input');
    if (debriefInput) {
        debriefInput.addEventListener('keydown', function(e) {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                processBrainDump();
            }
        });
    }
    
    // Initialize the view
    renderEngagementCards();
});
