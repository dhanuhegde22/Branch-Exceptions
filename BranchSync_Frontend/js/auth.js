import { supabase } from "./supabase.js";

const loginTab = document.querySelector("#login-tab");
const signupTab = document.querySelector("#signup-tab");
const form = document.querySelector("#auth-form");
const message = document.querySelector("#auth-message");
const nameField = document.querySelector("#name-field");
const loginOptions = document.querySelector("#login-options");
const title = document.querySelector("#form-title");
const subtitle = document.querySelector("#form-subtitle");
const submit = document.querySelector("#submit-button");
const password = document.querySelector("#password");

let mode = "login";

function showMessage(text, isError = false) {
  message.textContent = text;
  message.style.color = isError ? "#dc2626" : "#16a34a";
}

function setMode(nextMode) {
  mode = nextMode;

  const creating = mode === "signup";

  loginTab.classList.toggle("active", !creating);
  signupTab.classList.toggle("active", creating);

  loginTab.setAttribute("aria-selected", String(!creating));
  signupTab.setAttribute("aria-selected", String(creating));

  nameField.classList.toggle("hidden", !creating);
  loginOptions.classList.toggle("hidden", creating);

  document.querySelector("#full-name").required = creating;

  password.autocomplete = creating
    ? "new-password"
    : "current-password";

  title.textContent = creating
    ? "Create your account"
    : "Welcome back";

  subtitle.textContent = creating
    ? "Set up your BranchSync account."
    : "Sign in to continue to your workspace.";

  submit.innerHTML = creating
    ? 'Create account <span>→</span>'
    : 'Log in <span>→</span>';

  message.textContent = "";
}

loginTab.addEventListener("click", () => setMode("login"));
signupTab.addEventListener("click", () => setMode("signup"));

document.querySelector("#toggle-password").addEventListener("click", (event) => {
  const showing = password.type === "text";

  password.type = showing ? "password" : "text";
  event.currentTarget.textContent = showing ? "Show" : "Hide";
});

// REAL SUPABASE SIGNUP AND LOGIN
form.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!form.reportValidity()) return;

  const email = document.querySelector("#email").value.trim();
  const passwordValue = password.value;

  submit.disabled = true;
  showMessage("Please wait...");

  try {
    if (mode === "signup") {
      const fullName = document.querySelector("#full-name").value.trim();

      const { data, error } = await supabase.auth.signUp({
        email: email,
        password: passwordValue,
        options: {
          data: {
            full_name: fullName
          }
        }
      });

      if (error) throw error;

      if (data.session) {
        showMessage("Account created successfully!");

        window.location.href = "index.html";
      } else {
        showMessage(
          "Account created! Please check your email and confirm your account before logging in."
        );
      }

    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email: email,
        password: passwordValue
      });

      if (error) throw error;

      showMessage("Login successful!");

      window.location.href = "index.html";
    }

  } catch (error) {
    showMessage(error.message, true);

  } finally {
    submit.disabled = false;
  }
});

// GOOGLE LOGIN
document.querySelector("#google-button").addEventListener("click", async () => {
  try {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.origin + "/index.html"
      }
    });

    if (error) throw error;

  } catch (error) {
    showMessage(error.message, true);
  }
});

// FORGOT PASSWORD
document.querySelector("#forgot-button").addEventListener("click", () => {
  showMessage(
    "Password recovery needs a separate password-reset page. We will configure it next."
  );
});