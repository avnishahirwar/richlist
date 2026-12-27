const DATASET_TYPES = {
  people: ["person"],
  companies: ["company"],
  countries: ["country"],
  areas: ["additional_area"],
  dossiers: ["dossier"],
  today: ["today_snapshot"],
  "sec-issuers": ["sec_issuer"],
  "sec-filings": ["sec_filings_snapshot"]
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

function filters(params, types, releaseId) {
  const clauses = ["release_id=?"];
  const bindings = [releaseId];
  clauses.push("record_type IN (" + types.map(() => "?").join(",") + ")");
  bindings.push(...types);
  for (const [key, column, max] of [
    ["country","country",100],["industry","industry",120],["gender","gender",40],
    ["status","status",40],["scope","rank_scope",40]
  ]) {
    const value = (params.get(key) || "").trim().slice(0,max);
    if (value) { clauses.push(column + "=?"); bindings.push(value); }
  }
  const q = (params.get("q") || "").trim().slice(0,120);
  if (q) {
    clauses.push("instr(lower(name || ' ' || country || ' ' || industry || ' ' || record_key),lower(?))>0");
    bindings.push(q);
  }
  return { where: clauses.join(" AND "), bindings };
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
  const types = DATASET_TYPES[dataset];
  if (!types && !["sources","ownerships","valuations"].includes(dataset)) {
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
      ).bind(release.release_id,types[0]).first();
      if (!row) return response({ error:"Dataset not found." },404);
      return response({ release_id:release.release_id, imported_at:release.imported_at, data:parse(row.payload_json,{}) });
    }

    if (dataset === "sources") {
      const publisher=(params.get("publisher")||"").trim().slice(0,120);
      const limit=Math.max(1,Math.min(500,Number(params.get("limit"))||(dataset==="countries"?500:100)));
      const offset=Math.max(0,Number(params.get("offset"))||0);
      const result=await env.INTELDB.prepare(
        "SELECT source_id,url,title,publisher,source_type,published_at,accessed_at,license,rights_note " +
        "FROM intel_sources WHERE release_id=?"+(publisher?" AND publisher=?":"")+
        " ORDER BY publisher COLLATE NOCASE,title COLLATE NOCASE LIMIT ? OFFSET ?"
      ).bind(release.release_id,...(publisher?[publisher]:[]),limit,offset).all();
      return response({release_id:release.release_id,imported_at:release.imported_at,data:rows(result)});
    }

    if (dataset === "ownerships" || dataset === "valuations") {
      const limit=Math.max(1,Math.min(500,Number(params.get("limit"))||100));
      const offset=Math.max(0,Number(params.get("offset"))||0);
      let sql, bindings;
      if(dataset==="ownerships"){
        const person=(params.get("person")||"").trim().slice(0,100);
        const company=(params.get("company")||"").trim().slice(0,100);
        sql="SELECT relationship_id,person_slug,person_name,company_slug,relationship,reported_position,ownership_percent,as_of_date,basis,interpretation,source_id,payload_json FROM intel_ownership_relationships WHERE release_id=?"+
          (person?" AND person_slug=?":"")+(company?" AND company_slug=?":"")+" ORDER BY as_of_date DESC LIMIT ? OFFSET ?";
        bindings=[release.release_id,...(person?[person]:[]),...(company?[company]:[]),limit,offset];
      }else{
        const subject=(params.get("subject")||"").trim().slice(0,120);
        sql="SELECT valuation_id,subject_type,subject_key,subject_name,amount,unit,currency,as_of_date,source_id,scope_note,payload_json FROM intel_valuations WHERE release_id=?"+
          (subject?" AND subject_key=?":"")+" ORDER BY as_of_date DESC LIMIT ? OFFSET ?";
        bindings=[release.release_id,...(subject?[subject]:[]),limit,offset];
      }
      const result=await env.INTELDB.prepare(sql).bind(...bindings).all();
      return response({release_id:release.release_id,imported_at:release.imported_at,data:rows(result).map(row=>({...row,payload:parse(row.payload_json,{})}))});
    }

    const filter=filters(params,types,release.release_id);
    const limit=Math.max(1,Math.min(500,Number(params.get("limit"))||(dataset==="countries"?500:100)));
    const page=Math.max(1,Math.min(10000,Number(params.get("page"))||1));
    const offset=(page-1)*limit;
    const order=dataset==="people"
      ?"CASE WHEN rank_value IS NULL THEN 1 ELSE 0 END,rank_value ASC,name COLLATE NOCASE"
      :"name COLLATE NOCASE";
    const [count,data]=await Promise.all([
      env.INTELDB.prepare("SELECT COUNT(*) AS total FROM intel_records WHERE "+filter.where).bind(...filter.bindings).first(),
      env.INTELDB.prepare("SELECT payload_json FROM intel_records WHERE "+filter.where+" ORDER BY "+order+" LIMIT ? OFFSET ?")
        .bind(...filter.bindings,limit,offset).all()
    ]);
    const payloads=rows(data).map(row=>parse(row.payload_json,{}));
    if(dataset==="countries"){
      const extras=await env.INTELDB.prepare(
        "SELECT payload_json FROM intel_records WHERE release_id=? AND record_type='additional_area' ORDER BY name COLLATE NOCASE"
      ).bind(release.release_id).all();
      const meta=parse(release.manifest_json,{}).country_directory||{};
      return response({
        release_id:release.release_id,imported_at:release.imported_at,...meta,
        countries:payloads,
        additional_areas:rows(extras).map(row=>parse(row.payload_json,{})),
        total:Number(count?.total||0)
      });
    }
    return response({
      release_id:release.release_id,imported_at:release.imported_at,page,limit,
      total:Number(count?.total||0),data:payloads
    });
  } catch {
    return response({ error:"First-party intelligence query failed." },503,false);
  }
}

export async function intelligenceRecord(request,env,dataset,key) {
  const types=DATASET_TYPES[dataset];
  if(!types||!env.INTELDB) return response({error:"Record not found."},404,false);
  try{
    const release=await currentRelease(env.INTELDB);
    if(!release) return response({error:"No active first-party data release."},503,false);
    const row=await env.INTELDB.prepare(
      "SELECT payload_json FROM intel_records WHERE release_id=? AND record_type IN ("+
      types.map(()=>"?").join(",")+") AND record_key=? LIMIT 1"
    ).bind(release.release_id,...types,key).first();
    if(!row) return response({error:"Record not found."},404);
    return response({release_id:release.release_id,imported_at:release.imported_at,data:parse(row.payload_json,{})});
  }catch{return response({error:"First-party record lookup failed."},503,false);}
}
