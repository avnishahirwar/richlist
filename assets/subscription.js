(() => {
  const byId = id => document.getElementById(id);
  const button = byId("subscribe-button");
  const message = byId("subscription-message");
  const nameInput = byId("subscriber-name");
  const emailInput = byId("subscriber-email");
  const consentInput = byId("subscription-consent");
  let config = null;
  let checkoutBusy = false;

  function say(value, isError = false) {
    if (!message) return;
    message.textContent = value;
    message.classList.toggle("is-error", Boolean(isError));
  }

  async function api(path, options = {}) {
    const response = await fetch(path, {
      credentials: "same-origin",
      cache: "no-store",
      ...options,
      headers: {
        accept: "application/json",
        ...(options.body ? { "content-type": "application/json" } : {}),
        ...(options.headers || {})
      }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "The request could not be completed.");
    return data;
  }

  function loadRazorpay() {
    if (window.Razorpay) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
      if (existing) {
        existing.addEventListener("load", resolve, { once: true });
        existing.addEventListener("error", () => reject(new Error("Razorpay Checkout could not be loaded.")), { once: true });
        return;
      }
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.onload = resolve;
      script.onerror = () => reject(new Error("Razorpay Checkout could not be loaded."));
      document.head.appendChild(script);
    });
  }

  async function waitForVerifiedPayment(subscriptionId) {
    for (let attempt = 0; attempt < 30; attempt++) {
      try {
        const status = await api("/api/billing/status?subscription_id=" + encodeURIComponent(subscriptionId));
        if (status.paymentVerified && status.accountReady) {
          say("Payment verified. Your Premium Account has been created. Use the same email address to verify your email and sign in.");
          const accountLink = document.createElement("a");
          accountLink.href = "./account.html";
          accountLink.className = "button button-outline full-button";
          accountLink.textContent = "Open Premium Account";
          if (message && message.parentNode && !byId("verified-account-link")) {
            accountLink.id = "verified-account-link";
            message.insertAdjacentElement("afterend", accountLink);
          }
          if (button) button.disabled = true;
          return true;
        }
      } catch {
        // A webhook may still be arriving; never grant account access from this client-side status check.
      }
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
    say("Razorpay returned a checkout response, but RICHLIST has not yet verified the captured ₹28 charge. Your account will be created only after the signed webhook is received. You can return here and check again using the same email.", true);
    if (button) button.disabled = false;
    checkoutBusy = false;
    return false;
  }

  async function startSubscription() {
    if (checkoutBusy || !button) return;
    const fullName = String(nameInput?.value || "").trim();
    const email = String(emailInput?.value || "").trim().toLowerCase();
    if (fullName.length < 2 || fullName.length > 120) {
      say("Enter your full name (2 to 120 characters).", true);
      nameInput?.focus();
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 254) {
      say("Enter a valid email address.", true);
      emailInput?.focus();
      return;
    }
    if (!consentInput?.checked) {
      say("Please confirm that you understand this is a recurring ₹28 monthly subscription.", true);
      consentInput?.focus();
      return;
    }
    if (!config?.subscriptionEnabled || Number(config.pricePaise) !== 2800) {
      say("Secure checkout is not live yet. No payment or account creation is available at this time.", true);
      return;
    }

    checkoutBusy = true;
    button.disabled = true;
    say("Verifying the ₹28 monthly plan and preparing secure checkout…");
    try {
      const created = await api("/api/billing/create-subscription", {
        method: "POST",
        body: JSON.stringify({ fullName, email })
      });
      await loadRazorpay();
      let checkoutResponseReceived = false;
      const checkout = new window.Razorpay({
        key: created.keyId,
        subscription_id: created.subscriptionId,
        name: "RICHLIST",
        description: "RICHLIST Premium — ₹28 per month",
        prefill: { name: fullName, email },
        theme: { color: "#c6a04a" },
        handler: response => {
          checkoutResponseReceived = true;
          if (response.razorpay_subscription_id && response.razorpay_subscription_id !== created.subscriptionId) {
            say("The checkout response did not match this subscription. Contact RICHLIST support before retrying.", true);
            button.disabled = false;
            checkoutBusy = false;
            return;
          }
          say("Checkout response received. Waiting for RICHLIST to verify the captured ₹28 payment…");
          waitForVerifiedPayment(created.subscriptionId);
        },
        modal: {
          ondismiss: () => {
            if (!checkoutResponseReceived) {
              say("Checkout was closed. No RICHLIST account is created until the first ₹28 charge is verified.");
              button.disabled = false;
              checkoutBusy = false;
            }
          }
        }
      });
      checkout.on("payment.failed", event => {
        const reason = event?.error?.description || "The payment did not complete.";
        say(reason + " No RICHLIST account was created.", true);
        button.disabled = false;
        checkoutBusy = false;
      });
      checkout.open();
    } catch (error) {
      say(error.message || "Secure checkout could not be started.", true);
      button.disabled = false;
      checkoutBusy = false;
    }
  }

  async function init() {
    if (button) button.addEventListener("click", startSubscription);
    try {
      config = await api("/api/config");
      if (Number(config.pricePaise) !== 2800) {
        say("The configured price does not match the published ₹28 plan. Checkout remains disabled for safety.", true);
        return;
      }
      if (!config.subscriptionEnabled) {
        say("Pre-launch: secure payment setup and required launch checks are not complete. No payment will be taken and no account will be created.", true);
        return;
      }
      if (button) button.disabled = false;
      say("₹28 per month. Your account is created only after RICHLIST verifies the first captured subscription payment.");
    } catch {
      say("Subscription settings could not be loaded. Checkout remains disabled for safety.", true);
    }
  }

  init();
})();
