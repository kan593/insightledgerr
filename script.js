const authOverlay = document.querySelector("#authOverlay");
const authModal = authOverlay.querySelector(".auth-modal");
const authClose = authOverlay.querySelector(".auth-close");
const authTabs = authOverlay.querySelectorAll(".auth-tab");
const authSubmit = authOverlay.querySelector(".auth-submit");
const authSwitch = authOverlay.querySelector(".auth-switch");
const authMessage = authOverlay.querySelector(".auth-message");
const passwordInput = authOverlay.querySelector('input[name="password"]');
let authMode = "signup";

function pageUrl(path) {
  return new URL(path, window.location.href).href;
}

function showAuthMessage(message, type = "error") {
  authMessage.textContent = message;
  authMessage.dataset.type = type;
}

function setAuthMode(mode) {
  authMode = mode;
  const isSignup = mode === "signup";

  authTabs.forEach((tab) => {
    tab.classList.toggle("is-active", tab.dataset.mode === mode);
  });

  authSubmit.textContent = isSignup ? "Get Started Free" : "Log In";
  authSubmit.disabled = false;
  authSwitch.innerHTML = isSignup
    ? 'Already have an account? <button type="button">Sign in</button>'
    : 'Need an account? <button type="button">Sign up</button>';
  passwordInput.autocomplete = isSignup ? "new-password" : "current-password";
  passwordInput.previousElementSibling.textContent = isSignup ? "Create password" : "Password";
  showAuthMessage("", "neutral");
}

function openAuth() {
  setAuthMode("signup");
  authOverlay.classList.add("is-open");
  authOverlay.setAttribute("aria-hidden", "false");
  document.body.classList.add("auth-open");
  authOverlay.querySelector("input").focus();
}

function closeAuth() {
  authOverlay.classList.remove("is-open");
  authOverlay.setAttribute("aria-hidden", "true");
  document.body.classList.remove("auth-open");

  if (window.location.hash === "#authOverlay") {
    history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
  }
}

document.addEventListener("click", (event) => {
  const trigger = event.target.closest(".js-auth-open");

  if (!trigger) return;

  event.preventDefault();
  openAuth();
});

authTabs.forEach((tab) => {
  tab.addEventListener("click", () => setAuthMode(tab.dataset.mode));
});

authSwitch.addEventListener("click", (event) => {
  if (event.target.tagName !== "BUTTON") return;

  const activeMode = authOverlay.querySelector(".auth-tab.is-active").dataset.mode;
  setAuthMode(activeMode === "signup" ? "login" : "signup");
});

authClose.addEventListener("click", closeAuth);

authOverlay.addEventListener("click", (event) => {
  if (event.target === authOverlay) {
    closeAuth();
  }
});

authModal.addEventListener("submit", (event) => {
  event.preventDefault();

  const email = authOverlay.querySelector('input[name="email"]').value.trim();
  const password = passwordInput.value.trim();

  if (!email || !password) {
    showAuthMessage("Type anything for email and password to continue.");
    return;
  }

  authSubmit.disabled = true;
  authSubmit.textContent = authMode === "signup" ? "Creating account..." : "Opening dashboard...";
  showAuthMessage("Success. Opening your dashboard...", "success");

  localStorage.setItem(
    "insightLedgerUser",
    JSON.stringify({
      email,
      signedInAt: new Date().toISOString(),
    })
  );

  setTimeout(() => {
    window.location.href = pageUrl("dashboard.html");
  }, 350);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && authOverlay.classList.contains("is-open")) {
    closeAuth();
  }
});

if (window.location.hash === "#authOverlay") {
  openAuth();
}
