import { json, getSessionUser, getMembership, hasPremiumAccess } from "../../_lib/auth.js";

export async function onRequestGet({ request, env }) {
  const user = await getSessionUser(request, env);
  if (!user) {
    return json({ user: null, membership: { active: false, status: "signed_out" } });
  }

  const subscription = await getMembership(env.RICHDB, user.id);
  return json({
    user: {
      email: user.email,
      name: user.full_name,
      avatar: user.avatar_url,
      provider: user.auth_provider || "unknown"
    },
    membership: {
      active: hasPremiumAccess(subscription),
      status: subscription ? subscription.status : "free",
      currentEnd: subscription ? subscription.current_end : null,
      cancelAtCycleEnd: Boolean(subscription && subscription.cancel_at_cycle_end)
    }
  });
}
