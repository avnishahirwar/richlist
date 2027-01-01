(() => {
  const byId = id => document.getElementById(id);
  const message = byId("membership-message");
  const subscribeButton = byId("subscribe-button");
  const authPanel = byId("auth-methods");
  const accountDetails = byId("account-details");
  const premiumLink = byId("premium-link");
  const logoutButton = byId("logout-button");

  const providers = [
    ["facebook", "Facebook", "f"],
    ["azure", "Microsoft", "M"],
    ["linkedin_oidc", "LinkedIn", "in"],
    ["twitter", "X", "𝕏"],
    ["github", "GitHub", "GH"],
    ["discord", "Discord", "D"],
    ["gitlab", "GitLab", "GL"],
    ["bitbucket", "Bitbucket", "B"],
    ["slack_oidc", "Slack", "S"],
    ["spotify", "Spotify", "SP"],
    ["notion", "Notion", "N"],
    ["zoom", "Zoom", "Z"],
    ["twitch", "Twitch", "T"],
    ["figma", "Figma", "F"],
    ["kakao", "Kakao", "K"],
    ["keycloak", "Keycloak", "K"],
    ["snapchat", "Snapchat", "S"],
    ["workos", "WorkOS", "W"]
  ];

  let config = null;
  let currentUser = null;
  let membership = { active: false };
  let authClient = null;
  let lastExchangedToken = "";
  let authBusy = false;
  let exchangePromise = null;
  let googleIdentityReady = false;
  let googleScriptPromise = null;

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
      headers: {
        ...(options.headers || {}),
        ...(options.body ? { "content-type": "application/json" } : {})
      }
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || "Request failed.");
    return body;
  }

  function safeNextUrl() {
    const next = new URLSearchParams(window.location.search).get("next") || "";
    return next.startsWith("/") && !next.startsWith("//") ? next : "";
  }

  function afterLogin() {
    const next = safeNextUrl();
    if (next) window.location.replace(next);
  }

  async function exchangeSupabaseSession(accessToken) {
    if (!accessToken || accessToken === lastExchangedToken) return;
    if (exchangePromise) return exchangePromise;

    exchangePromise = (async () => {
      try {
        await api("/api/auth/supabase", {
          method: "POST",
          body: JSON.stringify({ accessToken })
        });
        lastExchangedToken = accessToken;
        await loadStatus();
        say("You are signed in to RICHLIST.");
        afterLogin();
      } catch (error) {
        say(error.message, true);
      } finally {
        exchangePromise = null;
      }
    })();

    return exchangePromise;
  }

  function setAuthControlsDisabled(disabled) {
    authBusy = disabled;
    const localEmailEnabled = config?.localEmailAuthEnabled === true;
    const emailOtpEnabled = config?.emailOtpEnabled === true;
    const emailInputEnabled = localEmailEnabled || emailOtpEnabled;
    const nameInput = byId("auth-name");
    if (nameInput) nameInput.disabled = disabled || !localEmailEnabled || !emailOtpEnabled;
    const emailInput = byId("auth-email");
    if (emailInput) emailInput.disabled = disabled || !emailInputEnabled;
    const passwordInput = byId("auth-password");
    if (passwordInput) passwordInput.disabled = disabled || !localEmailEnabled;
    const passwordSignIn = byId("email-password-signin");
    if (passwordSignIn) passwordSignIn.disabled = disabled || !localEmailEnabled;
    const signup = byId("email-signup");
    if (signup) signup.disabled = disabled || !emailOtpEnabled || !localEmailEnabled;
    ["email-magic-link", "email-otp-code", "email-otp-verify"].forEach(id => {
      const control = byId(id);
      if (control) control.disabled = disabled || !emailOtpEnabled;
    });
    const forgotPassword = byId("forgot-password");
    if (forgotPassword) forgotPassword.disabled = disabled || config?.passwordResetEnabled !== true;
    renderProviderButtons();
    renderGoogleButton();
  }

  function renderAuthAvailability() {
    const localEmailEnabled = config?.localEmailAuthEnabled === true;
    const emailOtpEnabled = config?.emailOtpEnabled === true;
    const passwordResetEnabled = config?.passwordResetEnabled === true;
    const enabledProviders = (config?.authProviders || []).filter(item =>
      providers.some(provider => provider[0] === item.id)
    );
    const googleEnabled = Boolean(config?.googleClientId);
    const socialEnabled = googleEnabled || enabledProviders.length > 0;
    const emailEnabled = localEmailEnabled || emailOtpEnabled;
    const hasSignInMethod = socialEnabled || emailEnabled;
    const toggle = (id, visible) => {
      const element = byId(id);
      if (element) element.classList.toggle("hidden", !visible);
    };

    toggle("auth-unavailable", !hasSignInMethod);
    toggle("auth-active", hasSignInMethod);
    toggle("membership-message", hasSignInMethod);
    toggle("google-signin-button", googleEnabled);
    toggle("auth-provider-buttons", enabledProviders.length > 0);
    toggle("auth-email-divider", emailEnabled && socialEnabled);
    toggle("auth-email-panel", emailEnabled);
    toggle("auth-name-field", localEmailEnabled && emailOtpEnabled);
    toggle("auth-email-field", emailEnabled);
    toggle("auth-password-field", localEmailEnabled);
    toggle("auth-password-actions", localEmailEnabled);
    toggle("email-password-signin", localEmailEnabled);
    toggle("email-signup", localEmailEnabled && emailOtpEnabled);
    toggle("auth-otp-panel", emailOtpEnabled);
    toggle("forgot-password", localEmailEnabled && passwordResetEnabled);
    toggle("email-delivery-note", emailOtpEnabled);

    const note = byId("email-delivery-note");
    if (note && emailOtpEnabled) {
      note.textContent = "Your 8-digit sign-in code expires in 10 minutes and can only be used once. Never share it with anyone.";
    }
    if (!hasSignInMethod) {
      say("Account access is being prepared. You can continue exploring RICHLIST without an account.");
    }
    return { localEmailEnabled, emailOtpEnabled, passwordResetEnabled, socialEnabled, emailEnabled };
  }

  function renderProviderButtons() {
    const host = byId("auth-provider-buttons");
    if (!host) return;
    host.replaceChildren();

    const enabled = new Set((config?.authProviders || []).map(item => item.id));
    const configured = providers.filter(([id]) => enabled.has(id));
    configured.forEach(([id, label, mark]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "provider-button";
      button.disabled = !authClient || authBusy;
      button.setAttribute("aria-label", "Continue with " + label);

      const icon = document.createElement("span");
      icon.className = "provider-mark";
      icon.textContent = mark;
      const text = document.createElement("span");
      text.textContent = label;

      button.append(icon, text);
      button.addEventListener("click", () => socialSignIn(id));
      host.append(button);
    });
    host.hidden = configured.length === 0;
  }

  function loadGoogleIdentityScript() {
    if (window.google?.accounts?.id) return Promise.resolve();
    if (googleScriptPromise) return googleScriptPromise;

    googleScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = resolve;
      script.onerror = () => reject(new Error("Google sign-in could not be loaded."));
      document.head.append(script);
    });
    return googleScriptPromise;
  }

  function renderGoogleButton() {
    const host = byId("google-signin-button");
    if (!host) return;
    host.replaceChildren();

    if (!config?.googleClientId) {
      host.hidden = true;
      return;
    }
    host.hidden = false;
    if (authBusy) return;
    if (!googleIdentityReady || !window.google?.accounts?.id) {
      const note = document.createElement("p");
      note.className = "auth-footnote";
      note.textContent = "Google sign-in is loading…";
      host.append(note);
      return;
    }

    const target = document.createElement("div");
    host.append(target);
    window.google.accounts.id.renderButton(target, {
      type: "standard",
      theme: "outline",
      size: "large",
      text: "continue_with",
      shape: "rectangular",
      logo_alignment: "left",
      width: Math.min(320, Math.max(220, host.clientWidth || 320))
    });
  }

  async function handleGoogleCredential(response) {
    const credential = typeof response?.credential === "string" ? response.credential : "";
    if (!credential) return say("Google did not return a valid sign-in credential.", true);
    if (authBusy) return;

    setAuthControlsDisabled(true);
    say("Verifying your Google account securely…");
    try {
      await api("/api/auth/google", {
        method: "POST",
        body: JSON.stringify({ credential })
      });
      await loadStatus();
      say("You are signed in to RICHLIST with Google.");
      afterLogin();
    } catch (error) {
      say(error.message || "Google sign-in could not be completed.", true);
    } finally {
      setAuthControlsDisabled(false);
    }
  }

  async function setupGoogleSignIn() {
    if (!byId("google-signin-button")) return;
    if (!config?.googleClientId) {
      renderGoogleButton();
      return;
    }

    try {
      await loadGoogleIdentityScript();
      if (!window.google?.accounts?.id) throw new Error("Google Identity Services did not initialise.");
      window.google.accounts.id.initialize({
        client_id: config.googleClientId,
        callback: handleGoogleCredential,
        auto_select: false,
        cancel_on_tap_outside: true
      });
      googleIdentityReady = true;
      renderGoogleButton();
    } catch (error) {
      const host = byId("google-signin-button");
      if (host) host.textContent = error.message || "Google sign-in is temporarily unavailable.";
    }
  }

  function renderPersonalBillingProfiles() {
    const profiles = document.querySelectorAll("[data-personal-billing-profile]");
    profiles.forEach(profile => {
      const guest = profile.querySelector("[data-personal-billing-guest]");
      const userPanel = profile.querySelector("[data-personal-billing-user]");
      if (guest) guest.classList.toggle("hidden", Boolean(currentUser));
      if (userPanel) userPanel.classList.toggle("hidden", !currentUser);
      if (!currentUser || !userPanel) return;

      const name = String(currentUser.name || "").trim();
      const email = String(currentUser.email || "").trim();
      const displayName = name || "Name not provided";
      const initialsSource = name || email.split("@")[0] || "RL";
      const initials = initialsSource.split(/[\s._-]+/).filter(Boolean).slice(0, 2)
        .map(part => part.charAt(0).toUpperCase()).join("") || "RL";
      const setText = (selector, value) => {
        const node = profile.querySelector(selector);
        if (node) node.textContent = value;
      };

      setText("[data-personal-avatar]", initials);
      setText("[data-personal-name]", displayName);
      setText("[data-personal-email]", email || "Email address not available");
      setText("[data-personal-type]", "Individual member");

      const statusLabels = {
        free: "No active subscription",
        created: "Checkout created",
        authenticated: "Authorisation submitted",
        pending: "Payment pending",
        halted: "Payment halted",
        paused: "Subscription paused",
        cancelled: "Cancelled",
        completed: "Completed"
      };
      const paymentLabels = {
        free: "No active subscription payment",
        created: "Checkout not completed",
        authenticated: "Awaiting verified payment",
        pending: "Awaiting verified payment",
        halted: "Payment needs attention",
        paused: "Subscription paused",
        cancelled: "No active recharge",
        completed: "Billing cycle completed"
      };
      const membershipStatus = membership.active
        ? "Premium active" + (membership.currentEnd
          ? " · paid through " + new Date(membership.currentEnd * 1000).toLocaleDateString()
          : "")
        : (statusLabels[String(membership.status || "free").toLowerCase()] || "No active subscription");
      const paymentStatus = membership.active
        ? "Paid access active"
        : (paymentLabels[String(membership.status || "free").toLowerCase()] || "No payment collected");

      setText("[data-personal-membership]", membershipStatus);
      setText("[data-personal-payment]", paymentStatus);
      setText("[data-personal-plan]", membership.active
        ? "RICHLIST Premium · ₹28/month"
        : "RICHLIST Premium · ₹28/month");
    });
  }

  function renderAccount(data) {
    currentUser = data.user;
    membership = data.membership || { active: false };
    renderPersonalBillingProfiles();

    if (authPanel) authPanel.classList.toggle("hidden", Boolean(currentUser));
    if (accountDetails) accountDetails.classList.toggle("hidden", !currentUser);
    if (logoutButton) logoutButton.classList.toggle("hidden", !currentUser);

    if (subscribeButton) {
      subscribeButton.disabled = !config || !config.subscriptionEnabled || !currentUser || membership.active;
    }
    if (premiumLink) premiumLink.classList.toggle("hidden", !membership.active);

    if (currentUser) {
      const email = byId("account-email");
      if (email) email.textContent = currentUser.email;

      const status = byId("membership-status");
      if (status) {
        if (membership.active) {
          const expiry = membership.currentEnd
            ? " · paid through " + new Date(membership.currentEnd * 1000).toLocaleDateString()
            : "";
          status.textContent = "Premium active" + expiry;
        } else {
          status.textContent = "No active Premium subscription is attached to this account.";
        }
      }

      const providerLabel = byId("account-provider");
      if (providerLabel) providerLabel.textContent = "Sign-in method: " + (currentUser.provider || "unknown");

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
          link.textContent = "View ₹28/month Premium";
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

      loadFollowedProfiles();
    } else {
      renderProviderButtons();
    }
  }

  async function loadStatus() {
    const data = await api("/api/auth/me");
    renderAccount(data);
  }

  function getRedirectUrl() {
    return window.location.origin + "/account.html" +
      (safeNextUrl() ? "?next=" + encodeURIComponent(safeNextUrl()) : "");
  }

  async function socialSignIn(provider) {
    if (!authClient || authBusy) return;
    setAuthControlsDisabled(true);
    say("Connecting securely to " + providers.find(item => item[0] === provider)?.[1] + "…");

    try {
      const { error } = await authClient.auth.signInWithOAuth({
        provider,
        options: { redirectTo: getRedirectUrl() }
      });
      if (error) throw error;
    } catch (error) {
      say(error.message || "Social sign-in could not be started.", true);
      setAuthControlsDisabled(false);
    }
  }

  async function emailSignIn() {
    if (!config?.localEmailAuthEnabled || authBusy) return;
    const email = (byId("auth-email")?.value || "").trim();
    const password = byId("auth-password")?.value || "";
    if (!email || !password) return say("Enter your email login ID and password.", true);
    setAuthControlsDisabled(true);
    say("Signing in securely…");
    try {
      await api("/api/auth/password", { method: "POST", body: JSON.stringify({ email, password }) });
      await loadStatus();
      say("You are signed in to your free RICHLIST account.");
      afterLogin();
    } catch (error) {
      say(error.message || "Email/password sign-in failed.", true);
    } finally {
      setAuthControlsDisabled(false);
    }
  }

  async function requestEmailOtp() {
    if (config?.emailOtpEnabled !== true || authBusy) {
      return say("Email OTP is not enabled yet.", true);
    }
    const email = (byId("auth-email")?.value || "").trim();
    const password = byId("auth-password")?.value || "";
    if (!email) return say("Enter your email address first.", true);
    if (password && password.length < 12) {
      return say("For a new password account, use at least 12 characters. Leave the password blank for OTP-only sign-in.", true);
    }

    setAuthControlsDisabled(true);
    say("Sending your secure email code…");
    try {
      await api("/api/auth/email-otp/request", {
        method: "POST",
        body: JSON.stringify({ email })
      });
      say("An 8-digit code has been sent. Enter it below and select Verify code.");
      byId("email-otp-code")?.focus();
    } catch (error) {
      say(error.message || "The email code could not be sent.", true);
    } finally {
      setAuthControlsDisabled(false);
    }
  }

  async function emailSignUp() {
    const password = byId("auth-password")?.value || "";
    if (!config?.emailOtpEnabled || !config?.localEmailAuthEnabled) return say("Email sign-in is not enabled yet.", true);
    if (!password || password.length < 12) {
      return say("Enter a password with at least 12 characters to secure your paid RICHLIST account, then verify your email code.", true);
    }
    await requestEmailOtp();
  }

  async function emailMagicLink() {
    await requestEmailOtp();
  }

  async function verifyEmailOtp() {
    if (config?.emailOtpEnabled !== true || authBusy) return say("Email OTP is not enabled yet.", true);
    const email = (byId("auth-email")?.value || "").trim();
    const code = (byId("email-otp-code")?.value || "").trim();
    const password = byId("auth-password")?.value || "";
    const fullName = (byId("auth-name")?.value || "").trim();
    if (!email || !/^\\d{8}$/.test(code)) return say("Enter your email address and the 8-digit code.", true);
    if (password && password.length < 12) {
      return say("Use at least 12 characters for a password, or leave it blank for OTP-only sign-in.", true);
    }

    setAuthControlsDisabled(true);
    say("Verifying your email code…");
    try {
      await api("/api/auth/email-otp/verify", {
        method: "POST",
        body: JSON.stringify({ email, code, fullName, ...(password ? { password } : {}) })
      });
      await loadStatus();
      const otpField = byId("email-otp-code");
      if (otpField) otpField.value = "";
      say("Your email is verified and you are signed in to RICHLIST.");
      afterLogin();
    } catch (error) {
      say(error.message || "Email verification failed.", true);
    } finally {
      setAuthControlsDisabled(false);
    }
  }

  async function forgotPassword() {
    if (config?.passwordResetEnabled !== true || authBusy) {
      return say("Password recovery is not enabled yet.", true);
    }
    const email = (byId("auth-email")?.value || "").trim();
    if (!email) return say("Enter your account email address first.", true);

    setAuthControlsDisabled(true);
    say("Requesting a secure password recovery email…");
    try {
      const result = await api("/api/auth/password-reset/request", {
        method: "POST",
        body: JSON.stringify({ email })
      });
      say(result.message || "If an email/password account exists, a recovery link has been sent.");
    } catch (error) {
      say(error.message || "The recovery request could not be processed.", true);
    } finally {
      setAuthControlsDisabled(false);
    }
  }

  async function loadFollowedProfiles() {
    const host = byId("followed-profiles");
    if (!host || !currentUser) return;
    try {
      const [response, recordsResponse] = await Promise.all([
        api("/api/follows"),
        fetch("./data/billionaires.json", { cache: "no-store" })
      ]);
      const records = recordsResponse.ok ? await recordsResponse.json() : [];
      const map = new Map(records.map(item => [item.slug, item]));

      host.replaceChildren();
      const entries = (response.follows || []).map(item => map.get(item.slug)).filter(Boolean);
      if (!entries.length) {
        host.append(document.createTextNode("You are not following any published profiles yet."));
        return;
      }

      entries.forEach(item => {
        const link = document.createElement("a");
        link.className = "followed-profile-link";
        link.href = "./" + encodeURIComponent(item.slug);
        link.textContent = item.name;
        host.append(link);
      });
    } catch {
      host.textContent = "Followed profiles could not be loaded.";
    }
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
    if (!currentUser) return say("Complete the ₹28/month subscription first. Your RICHLIST account is created only after the first payment is verified.", true);
    if (!config?.subscriptionEnabled) {
      return say("Premium checkout is not live yet. No payment has been taken.", true);
    }

    subscribeButton.disabled = true;
    try {
      say("Creating your Razorpay subscription…");
      const created = await api("/api/billing/create-subscription", {
        method: "POST",
        body: "{}"
      });
      await loadRazorpayCheckout();

      const checkout = new window.Razorpay({
        key: created.keyId,
        subscription_id: created.subscriptionId,
        name: "RICHLIST",
        description: "RICHLIST Premium — individual wealth research membership · ₹28 per month",
        prefill: {
          email: currentUser.email,
          name: currentUser.name || ""
        },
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
        if (status.membership?.active) {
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
      if (authClient) await authClient.auth.signOut();
      await api("/api/auth/logout", { method: "POST", body: "{}" });
      lastExchangedToken = "";
      await loadStatus();
      say("You are signed out.");
    } catch (error) {
      say(error.message, true);
    }
  }

  async function init() {
    if (subscribeButton) subscribeButton.addEventListener("click", subscribe);
    if (logoutButton) logoutButton.addEventListener("click", logout);

    const emailSignin = byId("email-password-signin");
    const emailSignup = byId("email-signup");
    const magicLink = byId("email-magic-link");
    const otpVerify = byId("email-otp-verify");
    const resetPassword = byId("forgot-password");

    if (emailSignin) emailSignin.addEventListener("click", emailSignIn);
    if (emailSignup) emailSignup.addEventListener("click", emailSignUp);
    if (magicLink) magicLink.addEventListener("click", emailMagicLink);
    if (otpVerify) otpVerify.addEventListener("click", verifyEmailOtp);
    if (resetPassword) resetPassword.addEventListener("click", forgotPassword);

    try {
      config = await api("/api/config");
      renderAuthAvailability();
      renderProviderButtons();
      await setupGoogleSignIn();

      if (config.supabaseConfigured && window.supabase?.createClient) {
        authClient = window.supabase.createClient(
          config.supabaseUrl,
          config.supabasePublishableKey,
          {
            auth: {
              autoRefreshToken: true,
              persistSession: true,
              detectSessionInUrl: true,
              flowType: "pkce"
            }
          }
        );

        authClient.auth.onAuthStateChange((event, session) => {
          if (session?.access_token) {
            Promise.resolve().then(() => exchangeSupabaseSession(session.access_token));
          } else if (event === "SIGNED_OUT") {
            lastExchangedToken = "";
          }
        });

        const { data, error } = await authClient.auth.getSession();
        if (error) throw error;
        if (data.session?.access_token) {
          await exchangeSupabaseSession(data.session.access_token);
        }
      }

      await loadStatus();

      if (!currentUser) {
        if (config.localEmailAuthEnabled || config.emailOtpEnabled) {
          say("Use Email OTP to verify your address. You can also create a password for future sign-ins.");
        } else if (config.authProviders?.length) {
          say("Use the sign-in method linked to the same email address you used for your paid RICHLIST subscription.");
        } else {
          say("Account access is being prepared. You can continue exploring RICHLIST without an account.");
        }
      } else if (membership.active) {
        say("Your RICHLIST Premium membership is active.");
      } else {
        say("You are signed in, but no active Premium subscription is attached to this account.");
      }

      const localEmailEnabled = config.localEmailAuthEnabled === true;
      const emailOtpEnabled = config.emailOtpEnabled === true;
      const emailInputEnabled = localEmailEnabled || emailOtpEnabled;
      const nameInput = byId("auth-name");
      if (nameInput) nameInput.disabled = !localEmailEnabled || !emailOtpEnabled;
      const emailInput = byId("auth-email");
      if (emailInput) emailInput.disabled = !emailInputEnabled;
      const passwordInput = byId("auth-password");
      if (passwordInput) passwordInput.disabled = !localEmailEnabled;
      const passwordSignin = byId("email-password-signin");
      if (passwordSignin) passwordSignin.disabled = !localEmailEnabled;
      const signup = byId("email-signup");
      if (signup) signup.disabled = !emailOtpEnabled || !localEmailEnabled;
      ["email-magic-link", "email-otp-code", "email-otp-verify"].forEach(id => {
        const control = byId(id);
        if (control) control.disabled = !emailOtpEnabled;
      });
      const resetPassword = byId("forgot-password");
      if (resetPassword) resetPassword.disabled = config.passwordResetEnabled !== true;
      renderAuthAvailability();

      if (subscribeButton) {
        subscribeButton.disabled = !config.subscriptionEnabled || !currentUser || membership.active;
      }
      renderProviderButtons();
    } catch (error) {
      say(error.message || "Account setup could not be loaded.", true);
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();