// BranchSync frontend preview.
// Backend integration is intentionally isolated for a later Supabase connection.

// Preview-only identity and sign-out flow. Replace with Supabase Auth during integration.
const previewName = sessionStorage.getItem('branchsync_preview_name');
if (previewName) {
  const nameElement = document.querySelector('#current-user-name');
  if (nameElement) nameElement.textContent = previewName;
  const avatar = document.querySelector('.user-card .avatar');
  if (avatar) avatar.textContent = previewName.split(/\s+/).map(part => part[0]).join('').slice(0, 2).toUpperCase();
}
document.querySelector('#logout-button')?.addEventListener('click', () => {
  sessionStorage.removeItem('branchsync_preview_access');
  sessionStorage.removeItem('branchsync_preview_name');
  window.location.href = 'auth.html';
});

const branches = [
  { id: "BLR-001", name: "Bengaluru", city: "Bengaluru, Karnataka", initials: "BL" },
  { id: "MYS-001", name: "Mysuru", city: "Mysuru, Karnataka", initials: "MY" },
  { id: "TMK-001", name: "Tumakuru", city: "Tumakuru, Karnataka", initials: "TM" }
];

let selectedBranchId = null;
let activeView = "overview";
let messages = {
  "MYS-001": [
    { sender: "Mysuru Branch", content: "Good morning! We have received the updated inventory schedule.", time: "09:42", mine: false },
    { sender: "You · Bengaluru", content: "Thanks. Please share the final figures when they are ready.", time: "09:48", mine: true }
  ],
  "TMK-001": [
    { sender: "Tumakuru Branch", content: "The weekly branch report is ready for review.", time: "Yesterday", mine: false }
  ]
};
let announcements = [
  { title: "Monthly operations review", content: "All branch managers are requested to prepare their monthly operations summary for the upcoming review meeting.", sender: "Head Office", time: "Today · 09:15" },
  { title: "Updated communication guidelines", content: "Please use BranchSync for internal branch coordination and keep messages clear and relevant.", sender: "Head Office", time: "Yesterday · 16:30" }
];

const $ = (selector) => document.querySelector(selector);
const initials = (name) => name.split(/\s+/).map(part => part[0]).join("").slice(0, 2).toUpperCase();
const escapeHTML = (value) => String(value).replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]));

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2800);
}

function navigate(view) {
  activeView = view;
  document.querySelectorAll(".view").forEach(section => section.classList.toggle("active-view", section.id === `view-${view}`));
  document.querySelectorAll(".nav-link").forEach(button => button.classList.toggle("active", button.dataset.view === view));
  $("#breadcrumb-current").textContent = ({ overview:"Overview", messages:"Messages", announcements:"Announcements", branches:"Branch directory" })[view];
  $("#sidebar").classList.remove("open");
  if (view === "messages") renderChatList();
  if (view === "branches") renderBranchCards();
}

function renderBranches() {
  $("#sidebar-branches").innerHTML = branches.map(branch => `<div class="side-branch"><span class="branch-mini">${escapeHTML(branch.initials)}</span><div><strong>${escapeHTML(branch.name)}</strong><small>${escapeHTML(branch.id)}</small></div></div>`).join("");
  $("#overview-branches").innerHTML = branches.map(branch => `<div class="compact-branch"><span class="branch-avatar">${escapeHTML(branch.initials)}</span><div><strong>${escapeHTML(branch.name)}</strong><small>${escapeHTML(branch.id)}</small></div><span class="connection-tag">Not connected</span></div>`).join("");
  $("#stat-branches").textContent = branches.length;
  renderBranchCards();
}

function renderBranchCards(filter = "") {
  const filtered = branches.filter(branch => `${branch.name} ${branch.id} ${branch.city}`.toLowerCase().includes(filter.toLowerCase()));
  $("#branch-result-count").textContent = `${filtered.length} branch${filtered.length === 1 ? "" : "es"}`;
  $("#branch-card-grid").innerHTML = filtered.length ? filtered.map(branch => `<article class="branch-card"><div class="branch-card-top"><span class="branch-avatar">${escapeHTML(branch.initials)}</span><span class="branch-code">${escapeHTML(branch.id)}</span></div><h3>${escapeHTML(branch.name)}</h3><p>${escapeHTML(branch.city)}</p><div class="branch-card-foot"><small>Connection: not available</small><button data-message-branch="${escapeHTML(branch.id)}">Message →</button></div></article>`).join("") : `<div class="panel"><p class="muted">No branches match your search.</p></div>`;
}

function renderRecent() {
  const recent = branches.filter(branch => messages[branch.id]?.length).map(branch => ({ branch, last: messages[branch.id].at(-1) }));
  $("#recent-conversations").innerHTML = recent.map(({branch,last}) => `<div class="conversation-row" data-open-chat="${escapeHTML(branch.id)}"><span class="branch-avatar">${escapeHTML(branch.initials)}</span><div class="conversation-main"><strong>${escapeHTML(branch.name)}</strong><p>${escapeHTML(last.content)}</p></div><span class="conversation-time">${escapeHTML(last.time)}</span></div>`).join("") || `<p class="muted">No conversations yet.</p>`;
}

function renderChatList(filter = "") {
  $("#chat-branch-list").innerHTML = branches.filter(branch => branch.id !== "BLR-001" && `${branch.name} ${branch.id}`.toLowerCase().includes(filter.toLowerCase())).map(branch => {
    const last = messages[branch.id]?.at(-1);
    return `<button class="chat-branch-item ${selectedBranchId === branch.id ? "selected" : ""}" data-select-branch="${escapeHTML(branch.id)}"><span class="branch-avatar">${escapeHTML(branch.initials)}</span><span class="conversation-main"><strong>${escapeHTML(branch.name)}</strong><p>${escapeHTML(last?.content || "Start a conversation")}</p></span></button>`;
  }).join("") || `<p class="muted">No matching branches.</p>`;
}

function selectBranch(id) {
  selectedBranchId = id;
  const branch = branches.find(item => item.id === id);
  if (!branch) return;
  $("#empty-chat").classList.add("hidden");
  $("#chat-active").classList.remove("hidden");
  $("#chat-header").innerHTML = `<span class="branch-avatar">${escapeHTML(branch.initials)}</span><div><strong>${escapeHTML(branch.name)}</strong><small>${escapeHTML(branch.id)} · Connection status unavailable in preview</small></div>`;
  renderMessages();
  renderChatList($("#chat-search").value);
}

function renderMessages() {
  const list = messages[selectedBranchId] || [];
  $("#chat-messages").innerHTML = `<div class="message-date">Conversation preview</div>` + (list.length ? list.map(message => `<article class="message-bubble ${message.mine ? "mine" : ""}"><div class="message-sender">${escapeHTML(message.sender)}</div><div class="bubble-content">${escapeHTML(message.content)}</div><div class="message-meta">${escapeHTML(message.time)} · Preview</div></article>`).join("") : `<p class="muted" style="text-align:center;font-size:11px">No messages yet. Start the conversation.</p>`);
  $("#chat-messages").scrollTop = $("#chat-messages").scrollHeight;
}

function renderAnnouncements() {
  $("#stat-announcements").textContent = announcements.length;
  $("#announcement-list").innerHTML = announcements.map(item => `<article class="announcement-item"><h3>${escapeHTML(item.title)}</h3><p>${escapeHTML(item.content)}</p><small>${escapeHTML(item.sender)} · ${escapeHTML(item.time)} · Preview</small></article>`).join("");
  const latest = announcements[0];
  $("#latest-announcement").innerHTML = latest ? `<div class="latest-announcement"><strong>${escapeHTML(latest.title)}</strong><p>${escapeHTML(latest.content)}</p><small>${escapeHTML(latest.sender)} · ${escapeHTML(latest.time)} · Preview only</small></div>` : `<p class="muted">No announcements yet.</p>`;
}

function openModal(dialog) { dialog.showModal(); }
function closeModal(dialog) { dialog.close(); }

document.querySelectorAll(".nav-link").forEach(button => button.addEventListener("click", () => navigate(button.dataset.view)));
document.querySelectorAll("[data-open-view]").forEach(button => button.addEventListener("click", () => navigate(button.dataset.openView)));
$("#menu-toggle").addEventListener("click", () => $("#sidebar").classList.toggle("open"));
$("#add-branch-shortcut").addEventListener("click", () => { navigate("branches"); openModal($("#branch-modal")); });
$("#open-add-branch").addEventListener("click", () => openModal($("#branch-modal")));
$("#compose-announcement").addEventListener("click", () => openModal($("#announcement-modal")));
$("#new-conversation").addEventListener("click", () => showToast("Choose a branch from the conversation list."));
document.querySelectorAll(".banner-close").forEach(button => button.addEventListener("click", () => button.closest(".preview-banner").remove()));
document.querySelectorAll(".close-modal").forEach(button => button.addEventListener("click", () => button.closest("dialog").close()));

$("#branch-form").addEventListener("submit", event => {
  event.preventDefault();
  const name = $("#branch-name").value.trim();
  const code = $("#branch-code").value.trim().toUpperCase();
  if (branches.some(branch => branch.id.toLowerCase() === code.toLowerCase())) return showToast("That branch code already exists.");
  if (branches.some(branch => branch.name.toLowerCase() === name.toLowerCase())) return showToast("That branch name already exists.");
  branches.push({ id: code, name, city: name, initials: initials(name) });
  renderBranches();
  closeModal($("#branch-modal"));
  event.target.reset();
  showToast("Branch added to this preview session.");
});

$("#announcement-form").addEventListener("submit", event => {
  event.preventDefault();
  announcements.unshift({ title: $("#announcement-title").value.trim(), content: $("#announcement-content").value.trim(), sender: "You · Branch Manager", time: new Date().toLocaleString([], { dateStyle:"medium", timeStyle:"short" }) });
  renderAnnouncements();
  closeModal($("#announcement-modal"));
  event.target.reset();
  showToast("Announcement added to the local preview. Not delivered to other branches.");
});

$("#message-form").addEventListener("submit", event => {
  event.preventDefault();
  const content = $("#message-input").value.trim();
  if (!content || !selectedBranchId) return;
  const now = new Date().toLocaleTimeString([], { hour:"2-digit", minute:"2-digit" });
  messages[selectedBranchId] ||= [];
  messages[selectedBranchId].push({ sender:"You · Bengaluru", content, time:now, mine:true });
  $("#message-input").value = "";
  renderMessages();
  renderChatList($("#chat-search").value);
  renderRecent();
  showToast("Added to this browser's preview only. Not sent over the internet.");
});

$("#chat-search").addEventListener("input", event => renderChatList(event.target.value));
$("#branch-search").addEventListener("input", event => renderBranchCards(event.target.value));

document.addEventListener("click", event => {
  const chatButton = event.target.closest("[data-select-branch]");
  if (chatButton) selectBranch(chatButton.dataset.selectBranch);
  const recent = event.target.closest("[data-open-chat]");
  if (recent) { navigate("messages"); selectBranch(recent.dataset.openChat); }
  const messageBranch = event.target.closest("[data-message-branch]");
  if (messageBranch) { navigate("messages"); selectBranch(messageBranch.dataset.messageBranch); }
});

renderBranches();
renderAnnouncements();
renderChatList();
renderRecent();
