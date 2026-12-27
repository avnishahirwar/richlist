import { intelligenceRecord } from "../../../_lib/intelligence_store.js";

export async function onRequestGet({ request, env, params }) {
  const dataset=String(params.dataset || "");
  const slug=String(params.slug || "");
  if (!/^[a-z0-9][a-z0-9:_-]{0,159}$/i.test(slug)) {
    return new Response(JSON.stringify({error:"Invalid record key."}), {
      status:400, headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}
    });
  }
  return intelligenceRecord(request,env,dataset,slug);
}
