(() => {
  const byId = id => document.getElementById(id);
  const message = byId("membership-message");
  const subscribeButton = byId("subscribe-button");
  const googleBox = byId("google-signin");
  const accountDetails = byId("account-details");
  const premiumLink = byId("premium-link");
  const logoutButton = byId("logout-button");
  let config = null;
  let currentUser = null;
  let membership = { active: false };
  let googleRendered = false;

  const say = (text, isError = false) => {
    if (!message) return;
    message.textContent = text;
    message.classList.toggle("is-error", isError);
  };

  async function api(url, options = {}) {
    const response = await fetch(url, {
      credentials: "same-origin",
      cache: "no-store",
      ...options,
      headers: { ...(options.headers || {}), ...(options.body ? { "content-type": "application/json" } : {}) }
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || "Request failed.");
    return body;
  }

  function renderAccount(data) {
    currentUser = data.user;
    membership = data.membership || { active: false };
    if (!googleBox) return;
    if (currentUser) {
      googleBox.classList.add("hidden");
      if (accountDetails) accountDetails.classList.remove("hidden");
      if (logoutButton) logoutButton.classList.remove("hidden");
      if (subscribeButton) subscribeButton.disabled = !config || !config.subscriptionEnabled || membership.active;
      if (premiumLink) premiumLink.classList.toggle("hidden", !membership.active);
      const email = byId("account-email");
      if (email) email.textContent = currentUser.email;
      const status = byId("membership-status");
      if (status) {
        if (membership.active) {
          const expiry = membership.currentEnd ? " · paid through " + new Date(membership.currentEnd * 1000).toLocaleDateString() : "";
          status.textContent = "Premium active" + expiry;
        } else {
          status.textContent = "Free account · no active Premium subscription";
        }
      }
      const actions = byId("account-actions");
      if (actions) {
        actions.replaceChildren();
        if (membership.active) {
          const link = document.createElement("a");
          link.className = "button button-gold";
          link.href = "./premium.html";
          link.textContent = "Open Premium workspace";
          actions.append(link);
        } else {
          const link = document.createElement("a");
          link.className = "button button-outline";
          link.href = "./membership.html";
          link.textContent = "View ₹999/month Premium";
          actions.append(link);
        }
        if (membership.active && !membership.cancelAtCycleEnd) {
          const cancel = document.createElement("button");
          cancel.className = "button button-outline";
          cancel.type = "button";
          cancel.textContent = "Cancel at period end";
          cancel.addEventListener("click", cancelSubscription);
          actions.append(cancel);
        }
      }
    } else {
      if (accountDetails) accountDetails.classList.add("hidden");
      if (logoutButton) logoutButton.classList.add("hidden");
      if (googleBox) googleBox.classList.remove("hidden");
      if (subscribeButton) subscribeButton.disabled = true;
      if (premiumLink) premiumLink.classList.add("hidden");
      say("Sign in with Google to manage or start a membership.");
      renderGoogleButton();
    }
  }

  async function loadStatus() {
    const data = await api("/api/auth/me");
    renderAccount(data);
  }

  function renderGoogleButton() {
    if (!googleBox || !config || !config.googleClientId || googleRendered) return;
    const init = () => {
      if (!window.google || !window.google.accounts || !window.google.accounts.id) return false;
      googleBox.replaceChildren();
      window.google.accounts.id.initialize({
        client_id: config.googleClientId,
        callback: async response => {
          try {
            say("Verifying your Google account…");
            await api("/api/auth/google", { method: "POST", body: JSON.stringify({ credential: response.credential }) });
            googleRendered = false;
            await loadStatus();
            say("You are signed in.");
          } catch (error) {
            say(error.message, true);
          }
        },
        auto_select: false,
        cancel_on_tap_outside: true
      });
      window.google.accounts.id.renderButton(googleBox, {
        theme: "filled_black",
        size: "large",
        shape: "rectangular",
        text: "signin_with",
        width: Math.min(320, window.innerWidth - 56)
      });
      googleRendered = true;
      return true;
    };
    if (init()) return;
    let attempts = 0;
    const timer = setInterval(() => {
      attempts++;
      if (init() || attempts >= 30) clearInterval(timer);
    }, 250);
  }

  async function loadRazorpayCheckout() {
    if (window.Razorpay) return;
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = resolve;
      script.onerror = () => reject(new Error("Razorpay Checkout could not be loaded."));
      document.head.append(script);
    });
  }

  async function subscribe() {
    if (!currentUser) {
      say("Sign in with Google before subscribing.", true);
      return;
    }
    if (!config || !config.subscriptionEnabled) {
      say("Premium checkout is not live yet. No payment has been taken.", true);
      return;
    }
    subscribeButton.disabled = true;
    try {
      say("Creating your Razorpay subscription…");
      const created = await api("/api/billing/create-subscription", { method: "POST", body: "{}" });
      await loadRazorpayCheckout();
      const checkout = new window.Razorpay({
        key: created.keyId,
        subscription_id: created.subscriptionId,
        name: "RICHLIST",
        description: "RICHLIST Premium — ₹999 per month",
        image: "",
        prefill: { email: currentUser.email, name: currentUser.name || "" },
        theme: { color: "#d9b66e" },
        modal: {
          ondismiss: () => {
            say("Checkout closed. If you authorised payment, RICHLIST will update access after Razorpay confirms it.");
            subscribeButton.disabled = false;
          }
        },
        handler: async () => {
          say("Payment authorisation submitted. Waiting for Razorpay's verified subscription confirmation…");
          await refreshAfterPayment();
        }
      });
      checkout.open();
    } catch (error) {
      say(error.message, true);
      subscribeButton.disabled = false;
    }
  }

  async function refreshAfterPayment() {
    for (let attempt = 0; attempt < 8; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 2500));
      try {
        const status = await api("/api/auth/me");
        renderAccount(status);
        if (status.membership && status.membership.active) {
          say("Premium is active. Welcome to RICHLIST.");
          return;
        }
      } catch (_) {}
    }
    say("Razorpay authorisation was received. Premium will unlock after the signed webhook confirms the paid subscription. Refresh this page shortly.");
    if (subscribeButton) subscribeButton.disabled = false;
  }

  async function cancelSubscription() {
    if (!confirm("Cancel automatic renewal at the end of the current paid period? Your paid access remains until that period expires.")) return;
    try {
      const result = await api("/api/billing/cancel", { method: "POST", body: "{}" });
      say(result.message || "Cancellation request submitted.");
      await loadStatus();
    } catch (error) {
      say(error.message, true);
    }
  }

  async function logout() {
    try {
      await api("/api/auth/logout", { method: "POST", body: "{}" });
      googleRendered = false;
      await loadStatus();
    } catch (error) {
      say(error.message, true);
    }
  }

  async function init() {
    if (subscribeButton) subscribeButton.addEventListener("click", subscribe);
    if (logoutButton) logoutButton.addEventListener("click", logout);
    try {
      config = await api("/api/config");
      await loadStatus();
      if (!currentUser) {
        if (!config.googleClientId) say("Google sign-in is not configured yet. Membership purchase is disabled.");
        else say("Sign in with Google to continue.");
      } else if (membership.active) {
        say("Your RICHLIST Premium membership is active.");
      } else if (!config.subscriptionEnabled) {
        say("Account ready. Premium checkout will open after Razorpay and Google setup is complete.");
      } else {
        say("Account ready. Subscribe for ₹999 per month.");
      }
      if (subscribeButton) {
        subscribeButton.disabled = !config.subscriptionEnabled || !currentUser || membership.active;
      }
      renderGoogleButton();
    } catch (error) {
      say(error.message, true);
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();