import { intelligenceHealth } from "../../_lib/intelligence_store.js";

export async function onRequestGet({ env }) {
  return intelligenceHealth(env);
}
