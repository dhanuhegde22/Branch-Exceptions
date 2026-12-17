import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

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

// Redirect immediately if already signed in
supabaseClient.auth.getSession().then(({ data }) => {
  if (data.session) {
    window.location.replace('index.html');
  }
});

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

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  message.textContent = '';
  submit.disabled = true;

  const email = document.querySelector('#email').value.trim();
  const pwd = password.value;

  try {
    if (mode === 'signup') {
      const fullName = document.querySelector('#full-name').value.trim();
      const { data, error } = await supabaseClient.auth.signUp({
        email,
        password: pwd,
        options: { data: { full_name: fullName } },
      });
      if (error) {
        message.textContent = error.message;
        return;
      }
      if (data.session) {
        window.location.href = 'index.html';
      } else {
        message.textContent = 'Account created! Please check your email to confirm, then log in.';
      }
    } else {
      const { error } = await supabaseClient.auth.signInWithPassword({ email, password: pwd });
      if (error) {
        message.textContent = error.message;
        return;
      }
      window.location.href = 'index.html';
    }
  } finally {
    submit.disabled = false;
  }
});

document.querySelector('#google-button').addEventListener('click', async () => {
  message.textContent = '';
  const { error } = await supabaseClient.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: new URL('index.html', window.location.href).href },
  });
  if (error) {
    message.textContent = error.message;
  }
});

document.querySelector('#forgot-button').addEventListener('click', async () => {
  const email = document.querySelector('#email').value.trim();
  if (!email) {
    message.textContent = 'Enter your email address above first, then click Forgot password.';
    return;
  }
  const { error } = await supabaseClient.auth.resetPasswordForEmail(email);
  message.textContent = error
    ? error.message
    : 'Password reset email sent. Check your inbox.';
});
