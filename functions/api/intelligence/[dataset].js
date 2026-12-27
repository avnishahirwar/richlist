import { intelligenceList } from "../../_lib/intelligence_store.js";

export async function onRequestGet({ request, env, params }) {
  return intelligenceList(request, env, String(params.dataset || ""));
}
