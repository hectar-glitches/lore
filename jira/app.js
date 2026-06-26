const API_BASE = 'http://localhost:5000';
let tickets = [];
let groupBy = 'status'; // 'status' | 'team'

async function refreshTickets() {
    try {
        const response = await fetch(`${API_BASE}/jira/tickets`);
        const data = await response.json();
        tickets = data.tickets || [];
        renderTickets();
    } catch (error) {
        console.error('Error fetching tickets:', error);
    }
}

function setGroupBy(mode) {
    groupBy = mode;
    updateToggleStyles();
    renderTickets();
}

function updateToggleStyles() {
    const active = 'px-3 py-1.5 rounded-md text-sm font-medium transition-colors bg-blue-600 text-white';
    const inactive = 'px-3 py-1.5 rounded-md text-sm font-medium transition-colors text-gray-400 hover:text-white';
    const statusBtn = document.getElementById('toggle-status');
    const teamBtn = document.getElementById('toggle-team');
    if (statusBtn) statusBtn.className = groupBy === 'status' ? active : inactive;
    if (teamBtn) teamBtn.className = groupBy === 'team' ? active : inactive;
}

// Teams a ticket belongs to (supports multiple), falling back to assignee
function ticketTeams(ticket) {
    if (ticket.teams && ticket.teams.length) return ticket.teams;
    if (ticket.assignee) {
        return ticket.assignee.split(',').map(s => s.trim()).filter(Boolean);
    }
    return ['Unassigned'];
}

function buildColumn(title, dotColor, count) {
    const col = document.createElement('div');
    col.className = 'bg-gray-800 rounded-lg p-4 shrink-0 w-80';
    col.innerHTML = `
        <div class="flex items-center gap-2 mb-4">
            <div class="w-3 h-3 ${dotColor} rounded-full"></div>
            <h2 class="font-semibold">${title}</h2>
            <span class="bg-gray-700 px-2 py-0.5 rounded text-xs">${count}</span>
        </div>
        <div class="space-y-3 column-body"></div>
    `;
    return col;
}

function renderTickets() {
    const board = document.getElementById('board');
    if (!board) return;
    board.innerHTML = '';

    if (groupBy === 'status') {
        const statuses = [
            { key: 'TO DO', dot: 'bg-gray-500' },
            { key: 'IN PROGRESS', dot: 'bg-blue-500' },
            { key: 'DONE', dot: 'bg-green-500' }
        ];
        statuses.forEach(s => {
            const items = tickets.filter(t => t.status === s.key);
            const col = buildColumn(s.key, s.dot, items.length);
            const body = col.querySelector('.column-body');
            items.forEach(t => body.appendChild(createTicketCard(t)));
            board.appendChild(col);
        });
    } else {
        // Group by team. A ticket can appear under multiple teams.
        const teamDot = {
            'CS Team': 'bg-blue-400',
            'Engineering Team': 'bg-purple-400',
            'Software Team': 'bg-pink-400',
            'Security Team': 'bg-red-400',
            'Legal Team': 'bg-yellow-400',
            'Management': 'bg-green-400'
        };
        const byTeam = {};
        tickets.forEach(t => {
            ticketTeams(t).forEach(team => {
                (byTeam[team] = byTeam[team] || []).push(t);
            });
        });
        const teams = Object.keys(byTeam).sort();
        if (teams.length === 0) {
            board.innerHTML = '<p class="text-gray-500">No tickets.</p>';
            return;
        }
        teams.forEach(team => {
            const items = byTeam[team];
            const col = buildColumn(team, teamDot[team] || 'bg-gray-500', items.length);
            const body = col.querySelector('.column-body');
            items.forEach(t => body.appendChild(createTicketCard(t)));
            board.appendChild(col);
        });
    }
}

function createTicketCard(ticket) {
    const card = document.createElement('div');

    const typeBorder = {
        'Bug': 'border-red-500',
        'Story': 'border-purple-500',
        'Meeting': 'border-cyan-500',
        'Task': 'border-blue-500'
    };
    card.className = `bg-gray-700 rounded-lg p-4 border-l-4 ${typeBorder[ticket.type] || 'border-blue-500'} hover:bg-gray-600 transition-colors cursor-pointer`;

    const priorityColors = {
        'Highest': 'text-red-500',
        'High': 'text-orange-500',
        'Medium': 'text-yellow-500',
        'Low': 'text-green-500'
    };

    // Teams: support multiple teams, fall back to single assignee
    const teams = (ticket.teams && ticket.teams.length) ? ticket.teams : (ticket.assignee ? [ticket.assignee] : []);
    const teamBadges = teams.map(t =>
        `<span class="bg-gray-600 px-2 py-0.5 rounded">${t}</span>`
    ).join('');

    const typeBadge = ticket.type === 'Meeting'
        ? `<span class="bg-cyan-900 text-cyan-300 px-2 py-0.5 rounded">📅 Meeting</span>`
        : `<span class="bg-gray-600 px-2 py-0.5 rounded">${ticket.type}</span>`;

    const estimate = (ticket.estimate_days != null)
        ? `<span class="bg-gray-600 px-2 py-0.5 rounded">⏱ ${ticket.estimate_days}d</span>`
        : '';

    const description = ticket.description
        ? `<p class="text-xs text-gray-300 mb-2 whitespace-pre-line">${ticket.description}</p>`
        : '';

    const changed = ticket.last_change
        ? `<div class="mt-2 text-xs text-yellow-400">Updated: ${ticket.last_change}</div>`
        : '';

    const flag = ticket.flag
        ? `<div class="mb-2 inline-flex items-center gap-1 bg-red-900 text-red-300 text-xs font-semibold px-2 py-0.5 rounded">⚠ ${ticket.flag}${ticket.flag_reason ? ' — ' + ticket.flag_reason : ''}</div>`
        : '';

    if (ticket.flag) {
        card.className = card.className.replace(/border-\w+-500/, 'border-red-500') + ' ring-1 ring-red-500/40';
    }

    card.innerHTML = `
        <div class="flex items-start justify-between mb-2">
            <span class="text-blue-400 text-sm font-mono">${ticket.key}</span>
            <span class="${priorityColors[ticket.priority] || 'text-gray-400'} text-xs font-semibold">${ticket.priority}</span>
        </div>
        ${flag}
        <h3 class="font-medium text-white mb-2">${ticket.summary}</h3>
        ${description}
        <div class="flex items-center flex-wrap gap-2 text-xs text-gray-400">
            ${typeBadge}
            ${teamBadges}
            ${estimate}
        </div>
        ${changed}
        <div class="mt-3 pt-3 border-t border-gray-600 text-xs text-gray-500">
            <span>From: ${ticket.engagement}</span>
        </div>
    `;

    return card;
}

// Auto-refresh every 5 seconds
setInterval(refreshTickets, 5000);

// Initial load
updateToggleStyles();
refreshTickets();
