/**
 * auth.js — User Authentication (LocalStorage-based)
 * Handles registration, login, session management
 */

const Auth = (() => {
  const USERS_KEY  = 'dp_users';
  const SESSION_KEY = 'dp_session';

  /* ── Simple hash (for demo; use bcrypt on real backend) ── */
  function hashPassword(pwd) {
    let hash = 0;
    for (let i = 0; i < pwd.length; i++) {
      const c = pwd.charCodeAt(i);
      hash = ((hash << 5) - hash) + c;
      hash |= 0;
    }
    // Mix with a salt string
    const salted = `dp_${pwd}_${pwd.length}_${hash}`;
    let h2 = 5381;
    for (let i = 0; i < salted.length; i++) {
      h2 = ((h2 << 5) + h2) ^ salted.charCodeAt(i);
    }
    return `${Math.abs(hash).toString(16)}_${Math.abs(h2).toString(36)}`;
  }

  function getUsers() {
    return JSON.parse(localStorage.getItem(USERS_KEY) || '{}');
  }
  function saveUsers(u) {
    localStorage.setItem(USERS_KEY, JSON.stringify(u));
  }

  function getCurrentUser() {
    const s = localStorage.getItem(SESSION_KEY);
    return s ? JSON.parse(s) : null;
  }
  function setSession(user) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  }
  function clearSession() {
    localStorage.removeItem(SESSION_KEY);
  }

  function register({ username, email, password }) {
    const users = getUsers();
    const emailKey = email.toLowerCase();
    if (users[emailKey]) return { ok: false, error: 'Email already registered.' };

    const id = 'u_' + Date.now();
    users[emailKey] = {
      id, username, email: emailKey,
      passwordHash: hashPassword(password),
      createdAt: Date.now()
    };
    saveUsers(users);
    return { ok: true, user: { id, username, email: emailKey } };
  }

  function login({ email, password }) {
    const users = getUsers();
    const emailKey = email.toLowerCase();
    const user = users[emailKey];
    if (!user) return { ok: false, error: 'No account found with that email.' };
    if (user.passwordHash !== hashPassword(password)) {
      return { ok: false, error: 'Incorrect password.' };
    }
    const sessionUser = { id: user.id, username: user.username, email: user.email };
    setSession(sessionUser);
    return { ok: true, user: sessionUser };
  }

  function logout() {
    clearSession();
    window.location.href = 'login.html';
  }

  function requireAuth() {
    const user = getCurrentUser();
    if (!user) {
      window.location.href = 'login.html';
      return null;
    }
    return user;
  }

  function redirectIfAuthed() {
    const user = getCurrentUser();
    if (user) window.location.href = 'index.html';
  }

  return { register, login, logout, getCurrentUser, requireAuth, redirectIfAuthed };
})();

/* ── Form Helpers ───────────────────────────────────────── */
function showError(id, msg) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
}
function clearError(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = '';
  el.classList.remove('show');
}
function clearAllErrors() {
  document.querySelectorAll('.form-error').forEach(e => e.classList.remove('show'));
  document.querySelectorAll('.global-error').forEach(e => e.classList.remove('show'));
}

/* ── Register Page ──────────────────────────────────────── */
function initRegisterPage() {
  Auth.redirectIfAuthed();
  const form = document.getElementById('registerForm');
  if (!form) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    clearAllErrors();

    const username = document.getElementById('username').value.trim();
    const email    = document.getElementById('email').value.trim();
    const pwd      = document.getElementById('password').value;
    const cpwd     = document.getElementById('confirmPassword').value;

    let valid = true;

    if (username.length < 2) {
      showError('usernameError', 'Username must be at least 2 characters.'); valid = false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showError('emailError', 'Please enter a valid email address.'); valid = false;
    }
    if (pwd.length < 6) {
      showError('passwordError', 'Password must be at least 6 characters.'); valid = false;
    }
    if (pwd !== cpwd) {
      showError('confirmPasswordError', 'Passwords do not match.'); valid = false;
    }
    if (!valid) return;

    const result = Auth.register({ username, email, password: pwd });
    if (!result.ok) {
      const ge = document.getElementById('globalError');
      ge.textContent = result.error; ge.classList.add('show');
      return;
    }
    // Auto-login
    Auth.login({ email, password: pwd });
    window.location.href = 'index.html';
  });
}

/* ── Login Page ─────────────────────────────────────────── */
function initLoginPage() {
  Auth.redirectIfAuthed();
  const form = document.getElementById('loginForm');
  if (!form) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    clearAllErrors();

    const email = document.getElementById('email').value.trim();
    const pwd   = document.getElementById('password').value;

    let valid = true;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showError('emailError', 'Please enter a valid email.'); valid = false;
    }
    if (!pwd) {
      showError('passwordError', 'Please enter your password.'); valid = false;
    }
    if (!valid) return;

    const result = Auth.login({ email, password: pwd });
    if (!result.ok) {
      const ge = document.getElementById('globalError');
      ge.textContent = result.error; ge.classList.add('show');
      form.classList.add('shake');
      setTimeout(() => form.classList.remove('shake'), 400);
      return;
    }
    window.location.href = 'index.html';
  });
}
