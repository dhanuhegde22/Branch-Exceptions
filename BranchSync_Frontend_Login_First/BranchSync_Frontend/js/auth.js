const loginTab = document.querySelector('#login-tab');
const signupTab = document.querySelector('#signup-tab');
const form = document.querySelector('#auth-form');
const message = document.querySelector('#auth-message');
const nameField = document.querySelector('#name-field');
const loginOptions = document.querySelector('#login-options');
const title = document.querySelector('#form-title');
const subtitle = document.querySelector('#form-subtitle');
const submit = document.querySelector('#submit-button');
const password = document.querySelector('#password');
let mode = 'login';

function setMode(nextMode) {
  mode = nextMode;
  const creating = mode === 'signup';
  loginTab.classList.toggle('active', !creating);
  signupTab.classList.toggle('active', creating);
  loginTab.setAttribute('aria-selected', String(!creating));
  signupTab.setAttribute('aria-selected', String(creating));
  nameField.classList.toggle('hidden', !creating);
  loginOptions.classList.toggle('hidden', creating);
  document.querySelector('#full-name').required = creating;
  password.autocomplete = creating ? 'new-password' : 'current-password';
  title.textContent = creating ? 'Create your account' : 'Welcome back';
  subtitle.textContent = creating ? 'Set up your BranchSync account.' : 'Sign in to continue to your workspace.';
  submit.innerHTML = creating ? 'Create account <span>→</span>' : 'Log in <span>→</span>';
  message.textContent = '';
}
loginTab.addEventListener('click', () => setMode('login'));
signupTab.addEventListener('click', () => setMode('signup'));

document.querySelector('#toggle-password').addEventListener('click', (event) => {
  const showing = password.type === 'text';
  password.type = showing ? 'password' : 'text';
  event.currentTarget.textContent = showing ? 'Show' : 'Hide';
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  // Preview-only flow: this lets you demonstrate the page transition before Supabase is connected.
  // It does NOT create a real account or verify credentials.
  const displayName = mode === 'signup'
    ? document.querySelector('#full-name').value.trim()
    : (document.querySelector('#email').value.trim().split('@')[0] || 'Branch Manager');
  sessionStorage.setItem('branchsync_preview_access', 'true');
  sessionStorage.setItem('branchsync_preview_name', displayName);
  window.location.href = 'index.html';
});

document.querySelector('#google-button').addEventListener('click', () => {
  message.textContent = 'Google sign-in will work after Google OAuth is configured in Supabase Authentication. It is not active in this frontend preview.';
});
document.querySelector('#forgot-button').addEventListener('click', () => {
  message.textContent = 'Password recovery will be enabled when Supabase Authentication is connected.';
});
