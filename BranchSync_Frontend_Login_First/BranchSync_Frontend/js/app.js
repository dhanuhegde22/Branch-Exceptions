import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const $ = (selector) => document.querySelector(selector);
const initials = (name) =>
  String(name || 'B')
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

const escapeHTML = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[char]));

function formatTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function showToast(message) {
  const toast = $('#toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 3000);
}

const state = {
  user: null,
  profile: null,
  branches: [],
  onlineBranchIds: new Set(),
  selectedBranchId: null,
  activeView: 'overview',
  messages: [],
  announcements: [],
  realtimeChannel: null,
  presenceChannel: null,
};

function getBranch(id) {
  return state.branches.find((b) => b.id === id) || null;
}

function setConnectionUI(statusText) {
  const pill = $('.preview-pill');
  const statusVal = $('.status-value');
  const sideNote = $('.preview-note strong');
  const sideSub = $('.preview-note small');
  if (pill) pill.innerHTML = `<i></i> ${escapeHTML(statusText.toUpperCase())}`;
  if (statusVal) statusVal.textContent = statusText;
  if (sideNote) sideNote.textContent = statusText === 'Live' ? 'Supabase Connected' : 'Realtime Status';
  if (sideSub) sideSub.textContent = statusText;
}

function navigate(view) {
  state.activeView = view;
  document.querySelectorAll('.view').forEach((section) =>
    section.classList.toggle('active-view', section.id === `view-${view}`)
  );
  document.querySelectorAll('.nav-link').forEach((button) =>
    button.classList.toggle('active', button.dataset.view === view)
  );
  const bc = $('#breadcrumb-current');
  if (bc) {
    bc.textContent = ({
      overview: 'Overview',
      messages: 'Messages',
      announcements: 'Announcements',
      branches: 'Branch directory',
    })[view];
  }
  $('#sidebar')?.classList.remove('open');
  if (view === 'messages') renderChatList();
  if (view === 'branches') renderBranchCards();
}

function renderBranches() {
  const sidebarEl = $('#sidebar-branches');
  const overviewEl = $('#overview-branches');
  const statEl = $('#stat-branches');

  if (sidebarEl) {
    sidebarEl.innerHTML = state.branches
      .map((branch) => {
        const online = state.onlineBranchIds.has(branch.id);
        return `
          <div class="side-branch" data-open-chat="${escapeHTML(branch.id)}">
            <span class="branch-mini">${escapeHTML(initials(branch.name))}</span>
            <div>
              <strong>${escapeHTML(branch.name)}</strong>
              <small>${escapeHTML(branch.branch_code)} · ${online ? 'Online' : 'Offline'}</small>
            </div>
          </div>`;
      })
      .join('');
  }

  if (overviewEl) {
    overviewEl.innerHTML = state.branches
      .map((branch) => {
        const online = state.onlineBranchIds.has(branch.id);
        return `
          <div class="compact-branch">
            <span class="branch-avatar">${escapeHTML(initials(branch.name))}</span>
            <div>
              <strong>${escapeHTML(branch.name)}</strong>
              <small>${escapeHTML(branch.branch_code)}</small>
            </div>
            <span class="connection-tag">${online ? 'Online' : 'Offline'}</span>
          </div>`;
      })
      .join('');
  }

  if (statEl) statEl.textContent = state.branches.length;
  renderBranchCards($('#branch-search')?.value || '');
}

function renderBranchCards(filter = '') {
  const grid = $('#branch-card-grid');
  const count = $('#branch-result-count');
  if (!grid) return;

  const filtered = state.branches.filter((b) =>
    `${b.name} ${b.branch_code} ${b.location || ''}`.toLowerCase().includes(filter.toLowerCase())
  );
  if (count) count.textContent = `${filtered.length} branch${filtered.length === 1 ? '' : 'es'}`;

  grid.innerHTML = filtered.length
    ? filtered
        .map((branch) => {
          const online = state.onlineBranchIds.has(branch.id);
          return `
            <article class="branch-card">
              <div class="branch-card-top">
                <span class="branch-avatar">${escapeHTML(initials(branch.name))}</span>
                <span class="branch-code">${escapeHTML(branch.branch_code)}</span>
              </div>
              <h3>${escapeHTML(branch.name)}</h3>
              <p>${escapeHTML(branch.location || '')}</p>
              <div class="branch-card-foot">
                <small>Status: ${online ? 'Online (active session)' : 'Offline'}</small>
                <button data-message-branch="${escapeHTML(branch.id)}">Message →</button>
              </div>
            </article>`;
        })
        .join('')
    : `<div class="panel"><p class="muted">No branches match your search.</p></div>`;
}

function renderChatList(filter = '') {
  const listEl = $('#chat-branch-list');
  if (!listEl) return;

  const filtered = state.branches.filter((b) =>
    `${b.name} ${b.branch_code}`.toLowerCase().includes(filter.toLowerCase())
  );

  listEl.innerHTML = filtered
    .map((branch) => {
      const online = state.onlineBranchIds.has(branch.id);
      const isSelected = branch.id === state.selectedBranchId;
      return `
        <button type="button" class="chat-branch-item ${isSelected ? 'active' : ''}" data-open-chat="${escapeHTML(branch.id)}">
          <span class="branch-avatar">${escapeHTML(initials(branch.name))}</span>
          <div>
            <strong>${escapeHTML(branch.name)} (${escapeHTML(branch.branch_code)})</strong>
            <small>${online ? 'Online' : 'Offline'}</small>
          </div>
        </button>`;
    })
    .join('');
}

function renderMessages() {
  const emptyEl = $('#empty-chat');
  const activeEl = $('#chat-active');
  const headerEl = $('#chat-header');
  const messagesEl = $('#chat-messages');

  if (!state.selectedBranchId) {
    emptyEl?.classList.remove('hidden');
    activeEl?.classList.add('hidden');
    return;
  }

  emptyEl?.classList.add('hidden');
  activeEl?.classList.remove('hidden');

  const target = getBranch(state.selectedBranchId);
  if (headerEl && target) {
    const online = state.onlineBranchIds.has(target.id);
    headerEl.innerHTML = `
      <div>
        <strong>${escapeHTML(target.name)} (${escapeHTML(target.branch_code)})</strong>
        <small>${escapeHTML(target.location || '')} · ${online ? 'Online' : 'Offline'}</small>
      </div>`;
  }

  if (!messagesEl) return;
  const myBranchId = state.profile?.branch_id;

  messagesEl.innerHTML = state.messages.length
    ? state.messages
        .map((msg) => {
          const sender = getBranch(msg.sender_branch_id);
          const receiver = getBranch(msg.receiver_branch_id);
          const mine = msg.sender_branch_id === myBranchId;
          return `
            <div class="message-row ${mine ? 'mine' : ''}">
              <div class="message-bubble">
                <div class="message-meta">
                  <strong>${escapeHTML(sender ? sender.branch_code : 'UNK')} → ${escapeHTML(receiver ? receiver.branch_code : 'UNK')}</strong>
                  <span>${escapeHTML(formatTime(msg.created_at))}</span>
                </div>
                <p>${escapeHTML(msg.content)}</p>
              </div>
            </div>`;
        })
        .join('')
    : `<p class="muted" style="padding:16px;">No messages yet with ${escapeHTML(target?.name || 'this branch')}.</p>`;

  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function renderAnnouncements() {
  const listEl = $('#announcement-list');
  const latestEl = $('#latest-announcement');
  const statEl = $('#stat-announcements');

  if (statEl) statEl.textContent = state.announcements.length;

  const renderCard = (ann) => {
    const sender = getBranch(ann.sender_branch_id);
    return `
      <article class="announcement-item">
        <div class="announcement-top">
          <strong>${escapeHTML(ann.title)}</strong>
          <span class="soft-tag">${escapeHTML(ann.priority || 'normal')}</span>
        </div>
        <p>${escapeHTML(ann.body)}</p>
        <small class="muted">From ${escapeHTML(sender ? `${sender.branch_code} — ${sender.name}` : 'HQ')} · ${escapeHTML(formatTime(ann.created_at))}</small>
      </article>`;
  };

  if (listEl) {
    listEl.innerHTML = state.announcements.length
      ? state.announcements.map(renderCard).join('')
      : '<p class="muted">No announcements yet.</p>';
  }

  if (latestEl) {
    latestEl.innerHTML = state.announcements.length
      ? renderCard(state.announcements[0])
      : '<p class="muted">No announcements yet.</p>';
  }
}

async function loadBranches() {
  const { data, error } = await supabaseClient.from('branches').select('*').order('name');
  if (error) {
    showToast('Error loading branches: ' + error.message);
    return;
  }
  state.branches = data || [];
  renderBranches();
  renderChatList($('#chat-search')?.value || '');
}

async function loadMessages() {
  if (!state.selectedBranchId || !state.profile?.branch_id) return;
  const myB = state.profile.branch_id;
  const targetB = state.selectedBranchId;

  const { data, error } = await supabaseClient
    .from('messages')
    .select('*')
    .or(`and(sender_branch_id.eq.${myB},receiver_branch_id.eq.${targetB}),and(sender_branch_id.eq.${targetB},receiver_branch_id.eq.${myB})`)
    .order('created_at', { ascending: true });

  if (error) {
    showToast('Error loading messages: ' + error.message);
    return;
  }
  state.messages = data || [];
  renderMessages();
}

async function loadAnnouncements() {
  const { data, error } = await supabaseClient
    .from('announcements')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    showToast('Error loading announcements: ' + error.message);
    return;
  }
  state.announcements = data || [];
  renderAnnouncements();
}

function setupRealtime() {
  if (state.realtimeChannel) supabaseClient.removeChannel(state.realtimeChannel);
  if (state.presenceChannel) supabaseClient.removeChannel(state.presenceChannel);

  setConnectionUI('Connecting...');

  state.realtimeChannel = supabaseClient
    .channel('branchsync-db')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
      const msg = payload.new;
      const myB = state.profile?.branch_id;
      const targetB = state.selectedBranchId;
      if (
        targetB &&
        ((msg.sender_branch_id === myB && msg.receiver_branch_id === targetB) ||
          (msg.sender_branch_id === targetB && msg.receiver_branch_id === myB))
      ) {
        if (!state.messages.some((m) => m.id === msg.id)) {
          state.messages.push(msg);
          renderMessages();
        }
      }
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'announcements' }, (payload) => {
      if (!state.announcements.some((a) => a.id === payload.new.id)) {
        state.announcements.unshift(payload.new);
        renderAnnouncements();
      }
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'branches' }, () => {
      loadBranches();
    })
    .subscribe((status) => {
      setConnectionUI(status === 'SUBSCRIBED' ? 'Live' : status);
    });

  if (state.profile?.branch_id) {
    state.presenceChannel = supabaseClient.channel('branch-presence', {
      config: { presence: { key: state.user.id } },
    });

    state.presenceChannel
      .on('presence', { event: 'sync' }, () => {
        const ps = state.presenceChannel.presenceState();
        const active = new Set();
        Object.values(ps).forEach((entries) => {
          entries.forEach((e) => e.branch_id && active.add(e.branch_id));
        });
        state.onlineBranchIds = active;
        renderBranches();
        renderChatList($('#chat-search')?.value || '');
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await state.presenceChannel.track({
            user_id: state.user.id,
            branch_id: state.profile.branch_id,
          });
        }
      });
  }
}

// Event Listeners
document.querySelectorAll('.nav-link').forEach((btn) =>
  btn.addEventListener('click', () => navigate(btn.dataset.view))
);

document.querySelectorAll('[data-open-view]').forEach((btn) =>
  btn.addEventListener('click', () => navigate(btn.dataset.openView))
);

$('#menu-toggle')?.addEventListener('click', () => $('#sidebar')?.classList.toggle('open'));
$('#logout-button')?.addEventListener('click', async () => {
  await supabaseClient.auth.signOut();
  window.location.href = 'auth.html';
});

document.addEventListener('click', (e) => {
  const chatBtn = e.target.closest('[data-open-chat], [data-message-branch]');
  if (chatBtn) {
    state.selectedBranchId = chatBtn.dataset.openChat || chatBtn.dataset.messageBranch;
    navigate('messages');
    renderChatList($('#chat-search')?.value || '');
    loadMessages();
  }
  if (e.target.closest('.close-modal')) {
    e.target.closest('dialog')?.close();
  }
});

$('#chat-search')?.addEventListener('input', (e) => renderChatList(e.target.value));
$('#branch-search')?.addEventListener('input', (e) => renderBranchCards(e.target.value));

$('#open-add-branch')?.addEventListener('click', () => $('#branch-modal')?.showModal());
$('#add-branch-shortcut')?.addEventListener('click', () => $('#branch-modal')?.showModal());
$('#compose-announcement')?.addEventListener('click', () => $('#announcement-modal')?.showModal());

$('#branch-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = $('#branch-name').value.trim();
  const branch_code = $('#branch-code').value.trim().toUpperCase();
  const { data: newBranch, error } = await supabaseClient
    .from('branches')
    .insert({ name, branch_code, location: name })
    .select()
    .single();
  if (error) {
    console.error('Branch insert error:', error);
    showToast('Failed to add branch: ' + error.message);
    return;
  }

  // If user has no branch assigned yet, assign this branch to their profile
  if (state.profile && !state.profile.branch_id && newBranch) {
    const { data: updatedProfile, error: profErr } = await supabaseClient
      .from('profiles')
      .update({ branch_id: newBranch.id })
      .eq('id', state.user.id)
      .select()
      .single();
    if (!profErr && updatedProfile) {
      state.profile = updatedProfile;
      setupRealtime();
    }
  }

  $('#branch-modal')?.close();
  $('#branch-form').reset();
  showToast('Branch registered!');
  await loadBranches();
});

$('#message-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!state.selectedBranchId || !state.profile?.branch_id) {
    showToast('Select a branch and ensure your profile has a branch assigned.');
    return;
  }
  const input = $('#message-input');
  const content = input.value.trim();
  if (!content) return;
  input.value = '';

  const { error } = await supabaseClient.from('messages').insert({
    sender_branch_id: state.profile.branch_id,
    receiver_branch_id: state.selectedBranchId,
    sender_user_id: state.user.id,
    content,
  });
  if (error) showToast('Failed to send: ' + error.message);
});

$('#announcement-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = $('#announcement-title').value.trim();
  const body = $('#announcement-content').value.trim();
  if (!title || !body) return;

  const { error } = await supabaseClient.from('announcements').insert({
    sender_branch_id: state.profile?.branch_id || null,
    created_by: state.user.id,
    title,
    body,
    priority: 'normal',
  });
  if (error) {
    showToast('Failed to publish: ' + error.message);
    return;
  }
  $('#announcement-modal')?.close();
  $('#announcement-form').reset();
  showToast('Announcement published!');
});

// Initialize
async function init() {
  const { data } = await supabaseClient.auth.getSession();
  if (!data.session?.user) {
    window.location.replace('auth.html');
    return;
  }
  state.user = data.session.user;

  let { data: profile } = await supabaseClient
    .from('profiles')
    .select('*')
    .eq('id', state.user.id)
    .maybeSingle();

  if (!profile) {
    const fallbackName = state.user.user_metadata?.full_name || state.user.email.split('@')[0] || 'Branch Manager';
    const { data: createdProfile, error: createErr } = await supabaseClient
      .from('profiles')
      .insert({
        id: state.user.id,
        full_name: fallbackName,
        email: state.user.email,
        role: 'manager',
      })
      .select()
      .maybeSingle();
    if (createErr) {
      console.error('Profile auto-create error:', createErr);
      showToast('Profile setup issue: ' + createErr.message);
    } else {
      profile = createdProfile;
    }
  }

  state.profile = profile;
  const displayName = profile?.full_name || state.user.user_metadata?.full_name || state.user.email;
  if ($('#current-user-name')) $('#current-user-name').textContent = displayName;
  document.querySelectorAll('.user-card .avatar, .topbar-right .avatar').forEach((av) => {
    av.textContent = initials(displayName);
  });

  await loadBranches();
  await loadAnnouncements();
  setupRealtime();
}

init();
