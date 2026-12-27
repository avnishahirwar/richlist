import { json } from "../_lib/auth.js";

const SOCIAL_PROVIDERS = [
  { id: "google", label: "Google" },
  { id: "facebook", label: "Facebook" },
  { id: "azure", label: "Microsoft" },
  { id: "linkedin_oidc", label: "LinkedIn" },
  { id: "twitter", label: "X" },
  { id: "github", label: "GitHub" },
  { id: "discord", label: "Discord" },
  { id: "gitlab", label: "GitLab" },
  { id: "bitbucket", label: "Bitbucket" },
  { id: "slack_oidc", label: "Slack" },
  { id: "spotify", label: "Spotify" },
  { id: "notion", label: "Notion" },
  { id: "zoom", label: "Zoom" },
  { id: "twitch", label: "Twitch" },
  { id: "figma", label: "Figma" },
  { id: "kakao", label: "Kakao" },
  { id: "keycloak", label: "Keycloak" },
  { id: "snapchat", label: "Snapchat" },
  { id: "workos", label: "WorkOS" }
];

export async function onRequestGet({ env }) {
  const premiumReady = env.PREMIUM_FEATURES_LIVE === "true";
  const checkoutConfigured = Boolean(
    env.SUPABASE_URL &&
    env.SUPABASE_PUBLISHABLE_KEY &&
    env.RAZORPAY_KEY_ID &&
    env.RAZORPAY_KEY_SECRET &&
    env.RAZORPAY_PLAN_ID &&
    env.RAZORPAY_WEBHOOK_SECRET
  );

  let authProviders = [];
  let emailEnabled = false;
  let signupEnabled = false;

  if (env.SUPABASE_URL && env.SUPABASE_PUBLISHABLE_KEY) {
    try {
      const response = await fetch(
        env.SUPABASE_URL.replace(/\/$/, "") + "/auth/v1/settings",
        {
          headers: {
            apikey: env.SUPABASE_PUBLISHABLE_KEY,
            accept: "application/json"
          },
          cf: { cacheTtl: 60, cacheEverything: true }
        }
      );

      if (response.ok) {
        const settings = await response.json();
        const external = settings.external || {};
        const override = String(env.SUPABASE_AUTH_PROVIDERS || "")
          .split(",")
          .map(value => value.trim())
          .filter(Boolean);

        authProviders = SOCIAL_PROVIDERS.filter(provider =>
          external[provider.id] === true &&
          (!override.length || override.includes(provider.id))
        );

        emailEnabled = settings.email_enabled !== false &&
          settings.external_email_enabled !== false;
        signupEnabled = settings.disable_signup !== true;
      }
    } catch {
      authProviders = [];
    }
  }

  // Do not assume Supabase's default SMTP is suitable for public sign-ups.
  // Set this flag only after a production sender has been configured and tested.
  const localEmailAuthEnabled = env.LOCAL_EMAIL_AUTH_ENABLED === "true";
  const emailOtpDelivery = env.PUBLIC_EMAIL_AUTH_ENABLED === "true"
    ? "custom_smtp_configured"
    : "not_configured";

  return json({
    supabaseConfigured: Boolean(env.SUPABASE_URL && env.SUPABASE_PUBLISHABLE_KEY),
    supabaseUrl: env.SUPABASE_URL || "",
    supabasePublishableKey: env.SUPABASE_PUBLISHABLE_KEY || "",
    // Public OAuth client identifier only; never expose any provider secret here.
    googleClientId: env.GOOGLE_CLIENT_ID || "",
    authProviders,
    emailEnabled,
    signupEnabled,
    localEmailAuthEnabled,
    emailOtpDelivery,
    subscriptionEnabled: env.MEMBERSHIP_LAUNCH_ENABLED === "true" &&
      premiumReady &&
      checkoutConfigured,
    premiumFeaturesLive: premiumReady,
    pricePaise: 99900,
    currency: "INR",
    interval: "monthly"
  });
}
