import { supabase } from "./supabase.js";

let currentUser = null;
let currentProfile = null;

async function initializeDashboard() {
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) {
    window.location.href = "auth.html";
    return;
  }

  currentUser = user;

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (profileError) {
    console.error("Profile loading failed:", profileError);
    showToast("Could not load your profile.");
    return;
  }

  currentProfile = profile;

  const name = profile.full_name;

  $("#current-user-name").textContent = name;
  $(".user-card .avatar").textContent = initials(name);
  await loadBranches();
}

document.querySelector("#logout-button")?.addEventListener("click", async () => {
  await supabase.auth.signOut();
  window.location.href = "auth.html";
});

let branches = [];

let selectedBranchId = null;
let activeView = "overview";
let messages = {};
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

async function loadBranches() {
  const { data, error } = await supabase
    .from("branches")
    .select("*")
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Branch loading failed:", error);
    showToast("Could not load branches.");
    return;
  }

  branches = data.map(branch => ({
    id: branch.branch_code,
    name: branch.name,
    city: branch.location,
    initials: initials(branch.name),
    databaseId: branch.id
  }));

  renderBranches();
  renderChatList();
  renderRecent();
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
  loadMessages(id);
renderChatList($("#chat-search").value);
}

async function loadMessages(branchId) {
  const branch = branches.find(item => item.id === branchId);

  if (!branch || !currentProfile?.branch_id) return;

  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .or(
      `and(sender_branch_id.eq.${currentProfile.branch_id},receiver_branch_id.eq.${branch.databaseId}),and(sender_branch_id.eq.${branch.databaseId},receiver_branch_id.eq.${currentProfile.branch_id})`
    )
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Message loading failed:", error);
    showToast("Could not load messages.");
    return;
  }

  // Get unique sender IDs
  const senderIds = [...new Set(data.map(message => message.sender_user_id))];

  // Fetch actual sender names
  let senderProfiles = {};

  if (senderIds.length > 0) {
    const { data: profiles, error: profileError } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", senderIds);

    if (profileError) {
      console.error("Sender profile loading failed:", profileError);
    } else {
      profiles.forEach(profile => {
        senderProfiles[profile.id] = profile.full_name;
      });
    }
  }

  // Display messages with actual sender names
  messages[branchId] = data.map(message => ({
    sender: senderProfiles[message.sender_user_id] || "Unknown User",
    content: message.content,
    time: new Date(message.created_at).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit"
    }),
    mine: message.sender_user_id === currentUser.id
  }));

  if (selectedBranchId === branchId) {
    renderMessages();
  }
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

$("#branch-form").addEventListener("submit", async event => {
  event.preventDefault();

  const name = $("#branch-name").value.trim();
  const code = $("#branch-code").value.trim().toUpperCase();

  if (!name || !code) {
    return showToast("Please fill in all fields.");
  }

  if (branches.some(branch => branch.id.toLowerCase() === code.toLowerCase())) {
    return showToast("That branch code already exists.");
  }

  if (branches.some(branch => branch.name.toLowerCase() === name.toLowerCase())) {
    return showToast("That branch name already exists.");
  }

  const { data, error } = await supabase
    .from("branches")
    .insert({
      branch_code: code,
      name: name,
      location: name
    })
    .select()
    .single();

  if (error) {
    console.error("Branch insertion failed:", error);
    return showToast(error.message);
  }

  branches.push({
    id: data.branch_code,
    name: data.name,
    city: data.location,
    initials: initials(data.name),
    databaseId: data.id
  });

  renderBranches();

  closeModal($("#branch-modal"));
  event.target.reset();

  showToast("Branch successfully saved to Supabase!");
});

$("#announcement-form").addEventListener("submit", event => {
  event.preventDefault();
  announcements.unshift({ title: $("#announcement-title").value.trim(), content: $("#announcement-content").value.trim(), sender: "You · Branch Manager", time: new Date().toLocaleString([], { dateStyle:"medium", timeStyle:"short" }) });
  renderAnnouncements();
  closeModal($("#announcement-modal"));
  event.target.reset();
  showToast("Announcement added to the local preview. Not delivered to other branches.");
});

$("#message-form").addEventListener("submit", async event => {
  event.preventDefault();

  const content = $("#message-input").value.trim();

  if (!content || !selectedBranchId) return;

  const branch = branches.find(item => item.id === selectedBranchId);

  if (!branch || !currentProfile?.branch_id) {
    return showToast("Your account is not assigned to a branch.");
  }

  const { data, error } = await supabase
    .from("messages")
    .insert({
      sender_branch_id: currentProfile.branch_id,
      receiver_branch_id: branch.databaseId,
      sender_user_id: currentUser.id,
      content: content
    })
    .select()
    .single();

  if (error) {
    console.error("Message sending failed:", error);
    return showToast(error.message);
  }

  $("#message-input").value = "";

  await loadMessages(selectedBranchId);

  renderChatList($("#chat-search").value);
  renderRecent();

  showToast("Message saved successfully!");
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

initializeDashboard();

renderBranches();
renderAnnouncements();
renderChatList();
renderRecent();