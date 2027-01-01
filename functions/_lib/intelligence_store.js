import { getEffectiveRecords, addLiveOverrideMarker } from "./live_overrides.js";

const DATASET_TYPES = {
  people: "person",
  companies: "company",
  countries: "country",
  areas: "additional_area",
  dossiers: "dossier",
  today: "today_snapshot",
  "sec-issuers": "sec_issuer",
  "sec-filings": "sec_filings_snapshot"
};

function response(data, status = 200, cache = true) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "x-content-type-options": "nosniff",
      "cache-control": cache ? "public, max-age=60, s-maxage=300, stale-while-revalidate=600" : "no-store"
    }
  });
}
function parse(value, fallback = {}) {
  try { return JSON.parse(value); } catch { return fallback; }
}
function rows(result) { return Array.isArray(result?.results) ? result.results : []; }

async function currentRelease(db) {
  return db.prepare(
    "SELECT r.release_id,r.imported_at,r.manifest_json FROM intel_active_release a " +
    "JOIN intel_releases r ON r.release_id=a.release_id " +
    "WHERE a.singleton_id=1 AND r.status='active' LIMIT 1"
  ).first();
}

function recordMatches(record, params) {
  for (const [key, field] of [["country","country"],["industry","industry"],["gender","gender"],["status","status"]]) {
    const value = (params.get(key) || "").trim().slice(0, 120);
    if (value && String(record[field] || "").toLowerCase() !== value.toLowerCase()) return false;
  }
  const scope = (params.get("scope") || "").trim().toLowerCase();
  if (scope && String(record.rank_scope || "").toLowerCase() !== scope) return false;
  const q = (params.get("q") || "").trim().slice(0, 120).toLowerCase();
  if (q) {
    const haystack = [record.name,record.country,record.industry,record.slug,record.iso3,record.code]
      .filter(Boolean).join(" ").toLowerCase();
    if (!haystack.includes(q)) return false;
  }
  return true;
}

function sortRecords(records, dataset) {
  if (dataset === "people") {
    return records.sort((a,b) => {
      const rankA = Number(a.rank_global_personal_2026 ?? a.rank_global_2026 ?? a.rank_india_personal_2026 ?? a.rank_india_2026);
      const rankB = Number(b.rank_global_personal_2026 ?? b.rank_global_2026 ?? b.rank_india_personal_2026 ?? b.rank_india_2026);
      const hasA = Number.isFinite(rankA) && rankA > 0;
      const hasB = Number.isFinite(rankB) && rankB > 0;
      if (hasA !== hasB) return hasA ? -1 : 1;
      if (hasA && rankA !== rankB) return rankA - rankB;
      return String(a.name || "").localeCompare(String(b.name || ""));
    });
  }
  return records.sort((a,b) => String(a.name || "").localeCompare(String(b.name || "")));
}

export async function intelligenceHealth(env) {
  if (!env.INTELDB) return response({ ok:false, service:"RICHLIST intelligence", state:"not_configured" },503,false);
  try {
    const release = await currentRelease(env.INTELDB);
    if (!release) return response({ ok:true, service:"RICHLIST intelligence", state:"ready_empty" },200,false);
    const result = await env.INTELDB.prepare(
      "SELECT record_type,COUNT(*) AS records FROM intel_records WHERE release_id=? GROUP BY record_type ORDER BY record_type"
    ).bind(release.release_id).all();
    return response({
      ok:true, service:"RICHLIST first-party intelligence database", state:"active",
      release_id:release.release_id, imported_at:release.imported_at,
      manifest:parse(release.manifest_json,{}), counts:rows(result)
    },200,false);
  } catch {
    return response({ ok:false, service:"RICHLIST intelligence", state:"unavailable" },503,false);
  }
}

export async function intelligenceList(request, env, dataset) {
  const type = DATASET_TYPES[dataset];
  if (!type && !["sources","ownerships","valuations"].includes(dataset)) {
    return response({ error:"Unknown intelligence dataset." },404,false);
  }
  if (!env.INTELDB) return response({ error:"First-party intelligence database is not configured." },503,false);
  try {
    const release = await currentRelease(env.INTELDB);
    if (!release) return response({ error:"No complete first-party data release is active." },503,false);
    const params = new URL(request.url).searchParams;

    if (dataset === "today" || dataset === "sec-filings") {
      const row = await env.INTELDB.prepare(
        "SELECT payload_json FROM intel_records WHERE release_id=? AND record_type=? ORDER BY record_key DESC LIMIT 1"
      ).bind(release.release_id,type).first();
      if (!row) return response({ error:"Dataset not found." },404,false);
      return response({ release_id:release.release_id, imported_at:release.imported_at, data:parse(row.payload_json,{}) },200,false);
    }

    if (dataset === "sources") {
      const publisher=(params.get("publisher")||"").trim().slice(0,120);
      const limit=Math.max(1,Math.min(500,Number(params.get("limit"))||100));
      const offset=Math.max(0,Number(params.get("offset"))||0);
      const result=await env.INTELDB.prepare(
        "SELECT source_id,url,title,publisher,source_type,published_at,accessed_at,license,rights_note " +
        "FROM intel_sources WHERE release_id=?"+(publisher?" AND publisher=?":"")+
        " ORDER BY publisher COLLATE NOCASE,title COLLATE NOCASE LIMIT ? OFFSET ?"
      ).bind(release.release_id,...(publisher?[publisher]:[]),limit,offset).all();
      return response({release_id:release.release_id,imported_at:release.imported_at,data:rows(result)},200,false);
    }

    if (dataset === "ownerships") {
      const limit=Math.max(1,Math.min(500,Number(params.get("limit"))||100));
      const offset=Math.max(0,Number(params.get("offset"))||0);
      const effective = await getEffectiveRecords(env.INTELDB,release.release_id,"ownership");
      let records = effective.records.map(item => ({
        relationship_id: item.recordKey,
        ...item.payload,
        payload: item.payload,
        __richlist_live_override: item.isLiveOverride === true
      }));
      const person=(params.get("person")||"").trim().slice(0,100).toLowerCase();
      const company=(params.get("company")||"").trim().slice(0,100).toLowerCase();
      records = records.filter(item =>
        (!person || String(item.person_slug||"").toLowerCase()===person) &&
        (!company || String(item.company_slug||"").toLowerCase()===company)
      ).sort((a,b)=>String(b.as_of_date||"").localeCompare(String(a.as_of_date||"")));
      return response({
        release_id:release.release_id,imported_at:release.imported_at,
        total:records.length,data:records.slice(offset,offset+limit)
      },200,false);
    }

    if (dataset === "valuations") {
      const limit=Math.max(1,Math.min(500,Number(params.get("limit"))||100));
      const offset=Math.max(0,Number(params.get("offset"))||0);
      const subject=(params.get("subject")||"").trim().slice(0,120);
      const result=await env.INTELDB.prepare(
        "SELECT valuation_id,subject_type,subject_key,subject_name,amount,unit,currency,as_of_date,source_id,scope_note,payload_json " +
        "FROM intel_valuations WHERE release_id=?"+(subject?" AND subject_key=?":"")+
        " ORDER BY as_of_date DESC LIMIT ? OFFSET ?"
      ).bind(release.release_id,...(subject?[subject]:[]),limit,offset).all();
      return response({
        release_id:release.release_id,imported_at:release.imported_at,
        data:rows(result).map(row=>({...row,payload:parse(row.payload_json,{})}))
      },200,false);
    }

    if (["people","companies","countries"].includes(dataset)) {
      const effective = await getEffectiveRecords(env.INTELDB,release.release_id,type);
      let records = effective.records.map(item => addLiveOverrideMarker(item.payload,item.isLiveOverride));
      records = records.filter(record => recordMatches(record,params));
      sortRecords(records,dataset);
      const limit=Math.max(1,Math.min(500,Number(params.get("limit"))||(dataset==="countries"?500:100)));
      const page=Math.max(1,Math.min(10000,Number(params.get("page"))||1));
      const offset=(page-1)*limit;
      if(dataset==="countries"){
        const extras=await env.INTELDB.prepare(
          "SELECT payload_json FROM intel_records WHERE release_id=? AND record_type='additional_area' ORDER BY name COLLATE NOCASE"
        ).bind(release.release_id).all();
        const meta=parse(release.manifest_json,{}).country_directory||{};
        return response({
          release_id:release.release_id,imported_at:release.imported_at,...meta,
          countries:records,
          additional_areas:rows(extras).map(row=>parse(row.payload_json,{})),
          total:records.length,
          deleted_record_keys:effective.deletedKeys
        },200,false);
      }
      return response({
        release_id:release.release_id,imported_at:release.imported_at,page,limit,
        total:records.length,data:records.slice(offset,offset+limit),
        deleted_record_keys:effective.deletedKeys
      },200,false);
    }

    const filter = ["release_id=?","record_type=?"];
    const binds = [release.release_id,type];
    const q = (params.get("q")||"").trim().slice(0,120);
    if(q){filter.push("instr(lower(name || ' ' || record_key),lower(?))>0");binds.push(q);}
    const limit=Math.max(1,Math.min(500,Number(params.get("limit"))||100));
    const offset=Math.max(0,Number(params.get("offset"))||0);
    const result=await env.INTELDB.prepare(
      "SELECT record_key,payload_json FROM intel_records WHERE "+filter.join(" AND ")+" ORDER BY record_key LIMIT ? OFFSET ?"
    ).bind(...binds,limit,offset).all();
    return response({release_id:release.release_id,imported_at:release.imported_at,
      data:rows(result).map(row=>parse(row.payload_json,{}))},200,false);
  } catch {
    return response({ error:"First-party intelligence query failed." },503,false);
  }
}

export async function intelligenceRecord(request,env,dataset,key) {
  const type=DATASET_TYPES[dataset];
  if(!type||!env.INTELDB) return response({error:"Record not found."},404,false);
  try{
    const release=await currentRelease(env.INTELDB);
    if(!release) return response({error:"No active first-party data release."},503,false);
    try {
      const override = await env.INTELDB.prepare(
        "SELECT status,payload_json FROM intel_live_record_overrides WHERE record_type=? AND record_key=? LIMIT 1"
      ).bind(type,key).first();
      if(override?.status==="deleted") return response({error:"Record not found."},404,false);
      if(override?.status==="published") {
        return response({release_id:release.release_id,imported_at:release.imported_at,
          data:addLiveOverrideMarker(parse(override.payload_json,{}),true)},200,false);
      }
    } catch {
      // Existing immutable release remains readable until migration 0012 is available.
    }
    const row=await env.INTELDB.prepare(
      "SELECT payload_json FROM intel_records WHERE release_id=? AND record_type=? AND record_key=? LIMIT 1"
    ).bind(release.release_id,type,key).first();
    if(!row) return response({error:"Record not found."},404,false);
    return response({release_id:release.release_id,imported_at:release.imported_at,data:parse(row.payload_json,{})},200,false);
  }catch{return response({error:"First-party record lookup failed."},503,false);}
}
