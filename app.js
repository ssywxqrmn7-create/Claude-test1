'use strict';

const STORAGE_KEY = 'delivery_dashboard_items';

// --- Data ---

function loadItems() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || seedData();
  } catch {
    return seedData();
  }
}

function saveItems(items) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function seedData() {
  const today = new Date();
  const d = (offset) => {
    const dt = new Date(today);
    dt.setDate(dt.getDate() + offset);
    return dt.toISOString().slice(0, 10);
  };

  const items = [
    { id: uid(), title: 'API integration for payments', description: 'Connect Stripe webhook and test sandbox transactions.', assignee: 'Alice Chen', priority: 'high', status: 'in-progress', deadline: d(2), createdAt: Date.now() },
    { id: uid(), title: 'Mobile responsive fixes', description: 'Fix layout issues on screens below 480px.', assignee: 'Bob Kim', priority: 'medium', status: 'pending', deadline: d(5), createdAt: Date.now() },
    { id: uid(), title: 'Write unit tests for auth module', description: '', assignee: 'Alice Chen', priority: 'high', status: 'pending', deadline: d(-1), createdAt: Date.now() },
    { id: uid(), title: 'Update deployment documentation', description: 'Document new env variables and deployment steps.', assignee: 'Carlos M', priority: 'low', status: 'pending', deadline: d(10), createdAt: Date.now() },
    { id: uid(), title: 'Security audit review', description: 'Address findings from last quarter audit.', assignee: 'Dana Lee', priority: 'high', status: 'pending', deadline: d(0), createdAt: Date.now() },
    { id: uid(), title: 'Performance profiling report', description: 'Profile slow endpoints and document results.', assignee: 'Bob Kim', priority: 'medium', status: 'completed', deadline: d(-5), createdAt: Date.now() },
    { id: uid(), title: 'User onboarding flow redesign', description: 'Implement new onboarding based on UX feedback.', assignee: 'Dana Lee', priority: 'medium', status: 'in-progress', deadline: d(7), createdAt: Date.now() },
  ];
  saveItems(items);
  return items;
}

function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

// --- Urgency logic ---

function urgencyInfo(item) {
  if (item.status === 'completed') {
    return { label: 'Done', cls: 'urgency-done', icon: '✓' };
  }
  const today = todayDate();
  const deadline = new Date(item.deadline);
  const diff = Math.round((deadline - today) / 86400000); // days

  if (diff < 0)  return { label: `${Math.abs(diff)}d overdue`, cls: 'urgency-overdue',  icon: '!!' };
  if (diff === 0) return { label: 'Due today',                  cls: 'urgency-critical', icon: '!'  };
  if (diff <= 3)  return { label: `${diff}d left`,              cls: 'urgency-critical', icon: '!'  };
  if (diff <= 7)  return { label: `${diff}d left`,              cls: 'urgency-soon',     icon: '~'  };
  return          { label: `${diff}d left`,                     cls: 'urgency-ok',       icon: '✓'  };
}

function deadlineCls(item) {
  if (item.status === 'completed') return '';
  const today = todayDate();
  const deadline = new Date(item.deadline);
  const diff = Math.round((deadline - today) / 86400000);
  if (diff < 0)   return 'deadline-overdue';
  if (diff <= 3)  return 'deadline-critical';
  if (diff <= 7)  return 'deadline-soon';
  return '';
}

function todayDate() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function formatDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// --- State ---
let items = loadItems();
let editingId = null;
let deletingId = null;

// --- DOM refs ---
const itemsBody      = document.getElementById('items-body');
const itemsTable     = document.getElementById('items-table');
const emptyState     = document.getElementById('empty-state');
const statsBar       = document.getElementById('stats-bar');
const searchInput    = document.getElementById('search');
const filterStatus   = document.getElementById('filter-status');
const filterPriority = document.getElementById('filter-priority');
const sortBy         = document.getElementById('sort-by');
const addBtn         = document.getElementById('add-btn');
const modalOverlay   = document.getElementById('modal-overlay');
const modalTitle     = document.getElementById('modal-title');
const modalClose     = document.getElementById('modal-close');
const cancelBtn      = document.getElementById('cancel-btn');
const itemForm       = document.getElementById('item-form');
const confirmOverlay = document.getElementById('confirm-overlay');
const confirmClose   = document.getElementById('confirm-close');
const confirmCancel  = document.getElementById('confirm-cancel');
const confirmDelete  = document.getElementById('confirm-delete');
const confirmName    = document.getElementById('confirm-item-name');

// --- Render ---

function render() {
  const query    = searchInput.value.trim().toLowerCase();
  const status   = filterStatus.value;
  const priority = filterPriority.value;
  const sort     = sortBy.value;

  let filtered = items.filter(item => {
    if (status !== 'all' && item.status !== status) return false;
    if (priority !== 'all' && item.priority !== priority) return false;
    if (query && !item.title.toLowerCase().includes(query) &&
        !item.description.toLowerCase().includes(query) &&
        !item.assignee.toLowerCase().includes(query)) return false;
    return true;
  });

  const priorityOrder = { high: 0, medium: 1, low: 2 };
  const statusOrder   = { 'in-progress': 0, pending: 1, completed: 2 };

  filtered.sort((a, b) => {
    if (sort === 'deadline') {
      if (a.status === 'completed' && b.status !== 'completed') return 1;
      if (b.status === 'completed' && a.status !== 'completed') return -1;
      return a.deadline.localeCompare(b.deadline);
    }
    if (sort === 'priority') return priorityOrder[a.priority] - priorityOrder[b.priority];
    if (sort === 'status')   return statusOrder[a.status] - statusOrder[b.status];
    if (sort === 'title')    return a.title.localeCompare(b.title);
    return 0;
  });

  renderStats();
  renderRows(filtered);
}

function renderStats() {
  const today = todayDate();
  let overdue = 0, critical = 0, inProgress = 0, completed = 0;
  items.forEach(item => {
    if (item.status === 'completed') { completed++; return; }
    const deadline = new Date(item.deadline);
    const diff = Math.round((deadline - today) / 86400000);
    if (diff < 0) overdue++;
    else if (diff <= 3) critical++;
    if (item.status === 'in-progress') inProgress++;
  });
  const pending = items.filter(i => i.status === 'pending').length;

  statsBar.innerHTML = `
    <div class="stat-card stat-overdue">
      <div class="stat-value">${overdue}</div>
      <div class="stat-label">Overdue</div>
    </div>
    <div class="stat-card stat-critical">
      <div class="stat-value">${critical}</div>
      <div class="stat-label">Due &le; 3 Days</div>
    </div>
    <div class="stat-card stat-pending">
      <div class="stat-value">${inProgress}</div>
      <div class="stat-label">In Progress</div>
    </div>
    <div class="stat-card stat-pending">
      <div class="stat-value">${pending}</div>
      <div class="stat-label">Pending</div>
    </div>
    <div class="stat-card stat-completed">
      <div class="stat-value">${completed}</div>
      <div class="stat-label">Completed</div>
    </div>
    <div class="stat-card stat-total">
      <div class="stat-value">${items.length}</div>
      <div class="stat-label">Total</div>
    </div>
  `;
}

function renderRows(filtered) {
  if (filtered.length === 0) {
    itemsTable.style.display = 'none';
    emptyState.style.display = '';
    return;
  }
  itemsTable.style.display = '';
  emptyState.style.display = 'none';

  itemsBody.innerHTML = filtered.map(item => {
    const urg = urgencyInfo(item);
    const dlCls = deadlineCls(item);
    const desc = item.description
      ? `<div class="item-desc">${escHtml(item.description)}</div>` : '';
    const completedCls = item.status === 'completed' ? 'completed-row' : '';
    const completeLabel = item.status === 'completed' ? 'Reopen' : 'Complete';

    return `
      <tr class="${completedCls}" data-id="${item.id}">
        <td>
          <div class="item-title">${escHtml(item.title)}</div>
          ${desc}
        </td>
        <td><span class="assignee">${escHtml(item.assignee || '—')}</span></td>
        <td><span class="badge badge-priority-${item.priority}">${item.priority}</span></td>
        <td><span class="badge badge-status-${item.status}">${item.status.replace('-', ' ')}</span></td>
        <td>
          <span class="${dlCls}">${formatDate(item.deadline)}</span>
        </td>
        <td>
          <span class="urgency-pill ${urg.cls}">${urg.icon} ${urg.label}</span>
        </td>
        <td>
          <div class="actions">
            <button class="btn-icon complete-btn" data-id="${item.id}" title="${completeLabel}">${completeLabel}</button>
            <button class="btn-icon edit-btn" data-id="${item.id}" title="Edit">Edit</button>
            <button class="btn-icon delete-btn" data-id="${item.id}" title="Delete">Del</button>
          </div>
        </td>
      </tr>`;
  }).join('');
}

function escHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// --- Modals ---

function openAddModal() {
  editingId = null;
  modalTitle.textContent = 'Add Item';
  itemForm.reset();
  document.getElementById('item-deadline').value = new Date().toISOString().slice(0, 10);
  modalOverlay.classList.add('active');
  document.getElementById('item-title').focus();
}

function openEditModal(id) {
  const item = items.find(i => i.id === id);
  if (!item) return;
  editingId = id;
  modalTitle.textContent = 'Edit Item';
  document.getElementById('item-id').value         = item.id;
  document.getElementById('item-title').value      = item.title;
  document.getElementById('item-description').value = item.description;
  document.getElementById('item-assignee').value   = item.assignee;
  document.getElementById('item-priority').value   = item.priority;
  document.getElementById('item-deadline').value   = item.deadline;
  document.getElementById('item-status').value     = item.status;
  modalOverlay.classList.add('active');
  document.getElementById('item-title').focus();
}

function closeModal() {
  modalOverlay.classList.remove('active');
  editingId = null;
}

function openConfirm(id) {
  const item = items.find(i => i.id === id);
  if (!item) return;
  deletingId = id;
  confirmName.textContent = item.title;
  confirmOverlay.classList.add('active');
}

function closeConfirm() {
  confirmOverlay.classList.remove('active');
  deletingId = null;
}

// --- Actions ---

function handleSave(e) {
  e.preventDefault();
  const title    = document.getElementById('item-title').value.trim();
  const deadline = document.getElementById('item-deadline').value;
  if (!title || !deadline) return;

  const data = {
    title,
    description: document.getElementById('item-description').value.trim(),
    assignee:    document.getElementById('item-assignee').value.trim(),
    priority:    document.getElementById('item-priority').value,
    status:      document.getElementById('item-status').value,
    deadline,
  };

  if (editingId) {
    items = items.map(i => i.id === editingId ? { ...i, ...data } : i);
  } else {
    items.push({ id: uid(), createdAt: Date.now(), ...data });
  }

  saveItems(items);
  closeModal();
  render();
}

function toggleComplete(id) {
  items = items.map(i => {
    if (i.id !== id) return i;
    return { ...i, status: i.status === 'completed' ? 'pending' : 'completed' };
  });
  saveItems(items);
  render();
}

function deleteItem(id) {
  items = items.filter(i => i.id !== id);
  saveItems(items);
  closeConfirm();
  render();
}

// --- Event listeners ---

addBtn.addEventListener('click', openAddModal);
modalClose.addEventListener('click', closeModal);
cancelBtn.addEventListener('click', closeModal);
itemForm.addEventListener('submit', handleSave);

confirmClose.addEventListener('click', closeConfirm);
confirmCancel.addEventListener('click', closeConfirm);
confirmDelete.addEventListener('click', () => deleteItem(deletingId));

modalOverlay.addEventListener('click', e => { if (e.target === modalOverlay) closeModal(); });
confirmOverlay.addEventListener('click', e => { if (e.target === confirmOverlay) closeConfirm(); });

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeModal(); closeConfirm(); }
});

itemsBody.addEventListener('click', e => {
  const btn = e.target.closest('button[data-id]');
  if (!btn) return;
  const id = btn.dataset.id;
  if (btn.classList.contains('complete-btn')) toggleComplete(id);
  else if (btn.classList.contains('edit-btn'))   openEditModal(id);
  else if (btn.classList.contains('delete-btn')) openConfirm(id);
});

searchInput.addEventListener('input', render);
filterStatus.addEventListener('change', render);
filterPriority.addEventListener('change', render);
sortBy.addEventListener('change', render);

// --- Init ---

document.getElementById('today-date').textContent =
  new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

render();
