/**
 * calendar.js — Calendar + Task Management
 * Handles monthly calendar view and per-day task CRUD
 */

const Calendar = (() => {
  // Valid date range
  const MIN_DATE = new Date(2026, 0, 1);
  const MAX_DATE = new Date(2028, 11, 31);

  const MONTH_NAMES = [
    'January','February','March','April','May','June',
    'July','August','September','October','November','December'
  ];
  const DAY_NAMES = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

  let currentYear  = 2026;
  let currentMonth = 0;
  let selectedDate = null;
  let currentUser  = null;

  /* ── Storage keys ── */
  function tasksKey() {
    return `dp_tasks_${currentUser.id}`;
  }
  function getAllTasks() {
    return JSON.parse(localStorage.getItem(tasksKey()) || '{}');
  }
  function saveTasks(data) {
    localStorage.setItem(tasksKey(), JSON.stringify(data));
  }
  function getTasksForDate(dateStr) {
    return getAllTasks()[dateStr] || [];
  }
  function setTasksForDate(dateStr, tasks) {
    const all = getAllTasks();
    all[dateStr] = tasks;
    saveTasks(all);
  }
  function dateToStr(y, m, d) {
    return `${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
  }
  function today() {
    const t = new Date();
    return dateToStr(t.getFullYear(), t.getMonth(), t.getDate());
  }

  /* ── Init ── */
  function init(user) {
    currentUser = user;
    const now = new Date();
    // Start at Jan 2026 if now is before
    if (now >= MIN_DATE && now <= MAX_DATE) {
      currentYear  = now.getFullYear();
      currentMonth = now.getMonth();
    }
    selectedDate = today();
    if (selectedDate < '2026-01-01') selectedDate = '2026-01-01';
    if (selectedDate > '2028-12-31') selectedDate = '2028-12-31';
    renderCalendar();
    renderTaskPanel();
    renderStats();
    setupEventListeners();
  }

  /* ── Calendar Render ── */
  function renderCalendar() {
    const grid = document.getElementById('calGrid');
    const title = document.getElementById('calTitle');
    const prevBtn = document.getElementById('calPrev');
    const nextBtn = document.getElementById('calNext');
    if (!grid) return;

    title.textContent = `${MONTH_NAMES[currentMonth]} ${currentYear}`;

    // Disable prev/next at boundaries
    prevBtn.disabled = (currentYear === 2026 && currentMonth === 0);
    nextBtn.disabled = (currentYear === 2028 && currentMonth === 11);

    const firstDay = new Date(currentYear, currentMonth, 1).getDay();
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const allTasks = getAllTasks();
    const todayStr = today();

    grid.innerHTML = '';

    // Empty cells
    for (let i = 0; i < firstDay; i++) {
      const empty = document.createElement('div');
      empty.className = 'cal-day empty';
      grid.appendChild(empty);
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = dateToStr(currentYear, currentMonth, d);
      const isToday = (dateStr === todayStr);
      const isSelected = (dateStr === selectedDate);
      const outOfRange = (dateStr < '2026-01-01' || dateStr > '2028-12-31');

      const dayTasks = allTasks[dateStr] || [];
      const hasTasks = dayTasks.length > 0;

      const el = document.createElement('div');
      el.className = 'cal-day' +
        (isToday ? ' today' : '') +
        (isSelected ? ' selected' : '') +
        (outOfRange ? ' out-of-range' : '');
      el.dataset.date = dateStr;

      // Day number
      const numEl = document.createElement('span');
      numEl.className = 'day-num';
      numEl.textContent = d;
      el.appendChild(numEl);

      // Task dots (max 3)
      if (hasTasks) {
        const dots = document.createElement('div');
        dots.className = 'task-dots';
        const shown = Math.min(dayTasks.length, 3);
        for (let k = 0; k < shown; k++) {
          const dot = document.createElement('div');
          dot.className = 'task-dot' + (dayTasks[k].completed ? ' completed' : '');
          dots.appendChild(dot);
        }
        el.appendChild(dots);
      }

      if (!outOfRange) {
        el.addEventListener('click', () => {
          selectedDate = dateStr;
          renderCalendar();
          renderTaskPanel();
        });
      }
      grid.appendChild(el);
    }
  }

  /* ── Task Panel ── */
  function renderTaskPanel() {
    const panel = document.getElementById('taskPanel');
    if (!panel || !selectedDate) return;

    const [y, m, d] = selectedDate.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    const label = dateObj.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

    document.getElementById('taskPanelDate').textContent = label;

    const tasks = getTasksForDate(selectedDate);
    const list = document.getElementById('taskList');
    list.innerHTML = '';

    if (tasks.length === 0) {
      list.innerHTML = `<div class="empty-tasks">
        <div class="icon">📋</div>
        <div>No tasks for this day.<br>Add one below!</div>
      </div>`;
    } else {
      tasks.forEach((task, idx) => {
        list.appendChild(createTaskEl(task, idx));
      });
    }
  }

  function createTaskEl(task, idx) {
    const el = document.createElement('div');
    el.className = 'task-item' + (task.completed ? ' completed' : '');
    el.dataset.idx = idx;

    const timeStr = task.createdAt
      ? new Date(task.createdAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
      : '';

    el.innerHTML = `
      <div class="task-checkbox ${task.completed ? 'checked' : ''}" data-action="toggle"></div>
      <div class="task-body">
        <div class="task-title">${escHtml(task.title)}</div>
        ${task.description ? `<div class="task-desc">${escHtml(task.description)}</div>` : ''}
        ${timeStr ? `<div class="task-time">Added ${timeStr}</div>` : ''}
      </div>
      <div class="task-actions">
        <button class="task-action-btn" data-action="edit" title="Edit">✏️</button>
        <button class="task-action-btn delete" data-action="delete" title="Delete">🗑️</button>
      </div>
    `;

    el.addEventListener('click', (e) => {
      const action = e.target.closest('[data-action]')?.dataset.action;
      if (!action) return;
      if (action === 'toggle') toggleTask(idx);
      if (action === 'edit')   openEditModal(idx);
      if (action === 'delete') deleteTask(idx);
    });

    return el;
  }

  function escHtml(s) {
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  /* ── Task CRUD ── */
  function addTask(title, description) {
    if (!title.trim()) return false;
    const tasks = getTasksForDate(selectedDate);
    tasks.push({ id: Date.now(), title: title.trim(), description: description.trim(), completed: false, createdAt: Date.now() });
    setTasksForDate(selectedDate, tasks);
    renderCalendar();
    renderTaskPanel();
    renderStats();
    showToast('Task added! ✨', 'success');
    return true;
  }

  function toggleTask(idx) {
    const tasks = getTasksForDate(selectedDate);
    if (!tasks[idx]) return;
    tasks[idx].completed = !tasks[idx].completed;
    setTasksForDate(selectedDate, tasks);
    renderCalendar();
    renderTaskPanel();
    renderStats();
  }

  function deleteTask(idx) {
    const tasks = getTasksForDate(selectedDate);
    tasks.splice(idx, 1);
    setTasksForDate(selectedDate, tasks);
    renderCalendar();
    renderTaskPanel();
    renderStats();
    showToast('Task deleted.', '');
  }

  function updateTask(idx, title, description) {
    const tasks = getTasksForDate(selectedDate);
    if (!tasks[idx]) return;
    tasks[idx].title = title.trim();
    tasks[idx].description = description.trim();
    setTasksForDate(selectedDate, tasks);
    renderCalendar();
    renderTaskPanel();
    showToast('Task updated.', 'success');
  }

  /* ── Edit Modal ── */
  let editingIdx = null;
  function openEditModal(idx) {
    const tasks = getTasksForDate(selectedDate);
    const task = tasks[idx];
    if (!task) return;
    editingIdx = idx;
    document.getElementById('editTitle').value = task.title;
    document.getElementById('editDesc').value = task.description || '';
    document.getElementById('editModal').classList.add('open');
  }
  function closeEditModal() {
    document.getElementById('editModal').classList.remove('open');
    editingIdx = null;
  }

  /* ── Stats ── */
  function renderStats() {
    const allTasks = getAllTasks();
    let total = 0, done = 0;
    Object.values(allTasks).forEach(arr => {
      total += arr.length;
      done  += arr.filter(t => t.completed).length;
    });
    const todayTasks = getTasksForDate(today());
    setElText('statTotal', total);
    setElText('statDone', done);
    setElText('statToday', todayTasks.length);
  }
  function setElText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  }

  /* ── Event Listeners ── */
  function setupEventListeners() {
    // Calendar nav
    document.getElementById('calPrev')?.addEventListener('click', () => {
      if (currentMonth === 0) { currentMonth = 11; currentYear--; }
      else currentMonth--;
      renderCalendar();
    });
    document.getElementById('calNext')?.addEventListener('click', () => {
      if (currentMonth === 11) { currentMonth = 0; currentYear++; }
      else currentMonth++;
      renderCalendar();
    });
    document.getElementById('calToday')?.addEventListener('click', () => {
      const now = new Date();
      if (now >= MIN_DATE && now <= MAX_DATE) {
        currentYear = now.getFullYear();
        currentMonth = now.getMonth();
        selectedDate = today();
      } else {
        currentYear = 2026; currentMonth = 0; selectedDate = '2026-01-01';
      }
      renderCalendar();
      renderTaskPanel();
    });

    // Add task
    document.getElementById('addTaskBtn')?.addEventListener('click', () => {
      const title = document.getElementById('newTaskTitle').value;
      const desc  = document.getElementById('newTaskDesc').value;
      if (addTask(title, desc)) {
        document.getElementById('newTaskTitle').value = '';
        document.getElementById('newTaskDesc').value = '';
      } else {
        document.getElementById('newTaskTitle').classList.add('shake');
        setTimeout(() => document.getElementById('newTaskTitle').classList.remove('shake'), 400);
      }
    });
    document.getElementById('newTaskTitle')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') document.getElementById('addTaskBtn').click();
    });

    // Edit modal
    document.getElementById('editSaveBtn')?.addEventListener('click', () => {
      const title = document.getElementById('editTitle').value;
      const desc  = document.getElementById('editDesc').value;
      if (title.trim() && editingIdx !== null) {
        updateTask(editingIdx, title, desc);
        closeEditModal();
      }
    });
    document.getElementById('editCancelBtn')?.addEventListener('click', closeEditModal);
    document.getElementById('editModal')?.addEventListener('click', (e) => {
      if (e.target === document.getElementById('editModal')) closeEditModal();
    });
  }

  /* ── Public API ── */
  function getAllTasksForUser() { return getAllTasks(); }

  return { init, getAllTasksForUser, getTasksForDate };
})();

/* ── Toast ── */
function showToast(msg, type = '') {
  let toast = document.getElementById('mainToast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'mainToast';
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.className = `toast ${type}`;
  toast.innerHTML = (type === 'success' ? '✅ ' : '') + msg;
  toast.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => toast.classList.remove('show'), 3000);
}
