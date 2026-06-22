/* ─────────────────────────────────────────────────────────────────────────────
   Taski — app.js
   Pure vanilla JS with localStorage persistence
───────────────────────────────────────────────────────────────────────────── */

'use strict';

// ─── State ──────────────────────────────────────────────────────────────────
const STORAGE_KEY = 'taski_todos_v1';
let todos = [];
let activeFilter = 'all';
let searchQuery = '';
let sortMode = 'newest';
let editingId = null;

// ─── DOM Refs ────────────────────────────────────────────────────────────────
const taskInput        = document.getElementById('taskInput');
const addBtn           = document.getElementById('addBtn');
const categorySelect   = document.getElementById('categorySelect');
const prioritySelect   = document.getElementById('prioritySelect');
const dueDateInput     = document.getElementById('dueDateInput');

const taskList         = document.getElementById('taskList');
const emptyState       = document.getElementById('emptyState');

const searchInput      = document.getElementById('searchInput');
const sortSelect       = document.getElementById('sortSelect');
const filterPills      = document.querySelectorAll('.pill[data-filter]');

const totalCount       = document.getElementById('totalCount');
const doneCount        = document.getElementById('doneCount');
const pendingCount     = document.getElementById('pendingCount');
const progressFill     = document.getElementById('progressFill');
const progressText     = document.getElementById('progressText');
const progressPercent  = document.getElementById('progressPercent');
const footerInfo       = document.getElementById('footerInfo');
const clearCompletedBtn= document.getElementById('clearCompletedBtn');
const currentDate      = document.getElementById('currentDate');

const modalOverlay     = document.getElementById('modalOverlay');
const editInput        = document.getElementById('editInput');
const editCategory     = document.getElementById('editCategory');
const editPriority     = document.getElementById('editPriority');
const editDueDate      = document.getElementById('editDueDate');
const modalSave        = document.getElementById('modalSave');
const modalCancel      = document.getElementById('modalCancel');

const toast            = document.getElementById('toast');

// ─── Helpers ─────────────────────────────────────────────────────────────────
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function saveToStorage() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
}

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    todos = raw ? JSON.parse(raw) : [];
  } catch {
    todos = [];
  }
}

function formatDate(dateStr) {
  if (!dateStr) return null;
  const [y, m, d] = dateStr.split('-');
  const date = new Date(+y, +m - 1, +d);
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function isOverdue(dateStr) {
  if (!dateStr) return false;
  const [y, m, d] = dateStr.split('-');
  const due = new Date(+y, +m - 1, +d);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return due < today;
}

function categoryLabel(cat) {
  const map = {
    personal: '🏠 Personal',
    work:     '💼 Work',
    shopping: '🛒 Shopping',
    health:   '❤️ Health',
    learning: '📚 Learning',
  };
  return map[cat] || cat;
}

function priorityLabel(p) {
  const map = { low: '🟢 Low', medium: '🟡 Medium', high: '🔴 High' };
  return map[p] || p;
}

function priorityOrder(p) {
  return { high: 0, medium: 1, low: 2 }[p] ?? 3;
}

let toastTimer = null;
function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
}

// ─── Header Date ─────────────────────────────────────────────────────────────
function setHeaderDate() {
  const now = new Date();
  currentDate.textContent = now.toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });
}

// ─── Render ───────────────────────────────────────────────────────────────────
function getFilteredSorted() {
  let list = [...todos];

  // filter
  if (activeFilter === 'pending')   list = list.filter(t => !t.completed);
  if (activeFilter === 'completed') list = list.filter(t => t.completed);
  if (activeFilter === 'high')      list = list.filter(t => t.priority === 'high');

  // search
  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    list = list.filter(t => t.text.toLowerCase().includes(q));
  }

  // sort
  if (sortMode === 'newest')   list.sort((a, b) => b.createdAt - a.createdAt);
  if (sortMode === 'oldest')   list.sort((a, b) => a.createdAt - b.createdAt);
  if (sortMode === 'priority') list.sort((a, b) => priorityOrder(a.priority) - priorityOrder(b.priority));
  if (sortMode === 'alpha')    list.sort((a, b) => a.text.localeCompare(b.text));

  return list;
}

function updateStats() {
  const total   = todos.length;
  const done    = todos.filter(t => t.completed).length;
  const pending = total - done;
  const pct     = total === 0 ? 0 : Math.round((done / total) * 100);

  totalCount.textContent   = total;
  doneCount.textContent    = done;
  pendingCount.textContent = pending;
  progressFill.style.width = pct + '%';
  progressPercent.textContent = pct + '%';

  if (pct === 0)        progressText.textContent = 'Get started — add your first task!';
  else if (pct < 33)    progressText.textContent = 'Just warming up…';
  else if (pct < 66)    progressText.textContent = 'Making great progress!';
  else if (pct < 100)   progressText.textContent = 'Almost there, keep going!';
  else                  progressText.textContent  = '🎉 All tasks complete!';

  const completedTodos = todos.filter(t => t.completed);
  footerInfo.textContent = completedTodos.length
    ? `${completedTodos.length} completed task${completedTodos.length > 1 ? 's' : ''}`
    : '';
}

function createTaskEl(todo) {
  const item = document.createElement('div');
  item.className = `task-item priority-${todo.priority}${todo.completed ? ' completed' : ''}`;
  item.setAttribute('role', 'listitem');
  item.dataset.id = todo.id;

  const overdue = !todo.completed && isOverdue(todo.dueDate);

  item.innerHTML = `
    <div class="task-checkbox${todo.completed ? ' checked' : ''}"
         role="checkbox"
         aria-checked="${todo.completed}"
         aria-label="Mark task as ${todo.completed ? 'incomplete' : 'complete'}"
         tabindex="0"
         data-action="toggle"></div>
    <div class="task-body">
      <div class="task-text">${escapeHTML(todo.text)}</div>
      <div class="task-meta-row">
        <span class="badge badge-category">${categoryLabel(todo.category)}</span>
        <span class="badge badge-priority-${todo.priority}">${priorityLabel(todo.priority)}</span>
        ${todo.dueDate
          ? `<span class="badge badge-due${overdue ? ' overdue' : ''}">
               ${overdue ? '⚠️ ' : '📅 '}${formatDate(todo.dueDate)}
             </span>`
          : ''}
      </div>
    </div>
    <div class="task-actions">
      <button class="action-btn edit-btn" data-action="edit" aria-label="Edit task" title="Edit">✏️</button>
      <button class="action-btn delete-btn" data-action="delete" aria-label="Delete task" title="Delete">🗑️</button>
    </div>
  `;

  return item;
}

function escapeHTML(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function render() {
  const filtered = getFilteredSorted();

  // Diff rendering — only rebuild changed items for perf
  taskList.innerHTML = '';

  if (filtered.length === 0) {
    emptyState.classList.add('visible');
  } else {
    emptyState.classList.remove('visible');
    filtered.forEach(todo => taskList.appendChild(createTaskEl(todo)));
  }

  updateStats();
}

// ─── Add Task ─────────────────────────────────────────────────────────────────
function addTask() {
  const text = taskInput.value.trim();
  if (!text) {
    taskInput.focus();
    taskInput.style.borderColor = 'var(--danger)';
    setTimeout(() => taskInput.style.borderColor = '', 800);
    return;
  }

  const todo = {
    id:        generateId(),
    text,
    category:  categorySelect.value,
    priority:  prioritySelect.value,
    dueDate:   dueDateInput.value || null,
    completed: false,
    createdAt: Date.now(),
  };

  todos.unshift(todo);
  saveToStorage();
  render();

  // reset form
  taskInput.value   = '';
  dueDateInput.value = '';
  taskInput.focus();

  showToast('✨ Task added!');
}

// ─── Toggle ───────────────────────────────────────────────────────────────────
function toggleTask(id) {
  const todo = todos.find(t => t.id === id);
  if (!todo) return;
  todo.completed = !todo.completed;
  saveToStorage();
  render();
  showToast(todo.completed ? '✅ Task completed!' : '↩️ Marked as pending');
}

// ─── Delete ───────────────────────────────────────────────────────────────────
function deleteTask(id) {
  const el = taskList.querySelector(`[data-id="${id}"]`);
  if (el) {
    el.classList.add('removing');
    el.addEventListener('animationend', () => {
      todos = todos.filter(t => t.id !== id);
      saveToStorage();
      render();
    }, { once: true });
    // Fallback
    setTimeout(() => {
      todos = todos.filter(t => t.id !== id);
      saveToStorage();
      render();
    }, 350);
  } else {
    todos = todos.filter(t => t.id !== id);
    saveToStorage();
    render();
  }
  showToast('🗑️ Task deleted');
}

// ─── Edit / Modal ─────────────────────────────────────────────────────────────
function openEdit(id) {
  const todo = todos.find(t => t.id === id);
  if (!todo) return;
  editingId = id;

  editInput.value       = todo.text;
  editCategory.value    = todo.category;
  editPriority.value    = todo.priority;
  editDueDate.value     = todo.dueDate || '';

  modalOverlay.classList.add('open');
  requestAnimationFrame(() => editInput.focus());
}

function closeModal() {
  modalOverlay.classList.remove('open');
  editingId = null;
}

function saveEdit() {
  if (!editingId) return;
  const text = editInput.value.trim();
  if (!text) {
    editInput.style.borderColor = 'var(--danger)';
    setTimeout(() => editInput.style.borderColor = '', 800);
    return;
  }

  const todo = todos.find(t => t.id === editingId);
  if (todo) {
    todo.text     = text;
    todo.category = editCategory.value;
    todo.priority = editPriority.value;
    todo.dueDate  = editDueDate.value || null;
    saveToStorage();
    render();
    showToast('✏️ Task updated!');
  }
  closeModal();
}

// ─── Clear Completed ──────────────────────────────────────────────────────────
function clearCompleted() {
  const count = todos.filter(t => t.completed).length;
  if (!count) { showToast('No completed tasks to clear'); return; }
  todos = todos.filter(t => !t.completed);
  saveToStorage();
  render();
  showToast(`🧹 Cleared ${count} completed task${count > 1 ? 's' : ''}`);
}

// ─── Event Delegation on task list ───────────────────────────────────────────
taskList.addEventListener('click', e => {
  const actionEl = e.target.closest('[data-action]');
  if (!actionEl) return;
  const id     = actionEl.closest('.task-item')?.dataset.id;
  const action = actionEl.dataset.action;
  if (!id) return;
  if (action === 'toggle') toggleTask(id);
  if (action === 'edit')   openEdit(id);
  if (action === 'delete') deleteTask(id);
});

// Keyboard accessibility for checkboxes
taskList.addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') {
    const checkbox = e.target.closest('[data-action="toggle"]');
    if (checkbox) {
      e.preventDefault();
      const id = checkbox.closest('.task-item')?.dataset.id;
      if (id) toggleTask(id);
    }
  }
});

// ─── Filter Pills ─────────────────────────────────────────────────────────────
filterPills.forEach(pill => {
  pill.addEventListener('click', () => {
    filterPills.forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    activeFilter = pill.dataset.filter;
    render();
  });
});

// ─── Search ───────────────────────────────────────────────────────────────────
searchInput.addEventListener('input', () => {
  searchQuery = searchInput.value.trim();
  render();
});

// ─── Sort ─────────────────────────────────────────────────────────────────────
sortSelect.addEventListener('change', () => {
  sortMode = sortSelect.value;
  render();
});

// ─── Add button & Enter key ───────────────────────────────────────────────────
addBtn.addEventListener('click', addTask);
taskInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') addTask();
});

// ─── Modal controls ───────────────────────────────────────────────────────────
modalSave.addEventListener('click', saveEdit);
modalCancel.addEventListener('click', closeModal);
modalOverlay.addEventListener('click', e => {
  if (e.target === modalOverlay) closeModal();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeModal();
});
editInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') saveEdit();
});

// ─── Clear Completed ──────────────────────────────────────────────────────────
clearCompletedBtn.addEventListener('click', clearCompleted);

// ─── Init ─────────────────────────────────────────────────────────────────────
function init() {
  setHeaderDate();
  loadFromStorage();
  render();
}

init();
