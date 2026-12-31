(() => {
  const form = document.getElementById("password-reset-form");
  const message = document.getElementById("password-reset-message");
  const submit = document.getElementById("password-reset-submit");
  const byId = id => document.getElementById(id);
  const token = new URLSearchParams(window.location.search).get("token") || "";

  function say(value, isError = false) {
    if (!message) return;
    message.textContent = value;
    message.classList.toggle("is-error", isError);
  }

  if (!token || !/^[a-f0-9]{64}$/i.test(token)) {
    say("This recovery link is invalid. Request a new link from the account page.", true);
    if (submit) submit.disabled = true;
  }

  if (form) {
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const password = byId("new-password")?.value || "";
      const confirmation = byId("confirm-password")?.value || "";
      if (!token) return say("This recovery link is invalid or has expired.", true);
      if (password.length < 12 || password.length > 128) {
        return say("Use a password between 12 and 128 characters.", true);
      }
      if (password !== confirmation) return say("The two passwords do not match.", true);

      if (submit) submit.disabled = true;
      say("Updating your password securely…");
      try {
        const response = await fetch("/api/auth/password-reset/complete", {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ token, password })
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || "The password could not be updated.");
        say("Your password has been updated. Redirecting to your account…");
        window.setTimeout(() => window.location.replace("/account.html"), 900);
      } catch (error) {
        say(error.message || "The password could not be updated. Request a new link.", true);
        if (submit) submit.disabled = false;
      }
    });
  }
})();
