import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
const ROOT=process.cwd();
const ORIGIN="https://richlist.pages.dev";
const excluded=new Set([".git","node_modules","assets","functions","data","scripts",".github"]);
function walk(dir,files=[]){
 for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
  if(excluded.has(entry.name))continue;
  const full=path.join(dir,entry.name);
  if(entry.isDirectory())walk(full,files);
  else if(entry.isFile()&&entry.name.toLowerCase().endsWith(".html"))files.push(full);
 }
 return files;
}
const files=walk(ROOT).sort();
assert.ok(files.length>=100,"The SEO audit must cover published English pages.");
assert.ok(!fs.existsSync(path.join(ROOT,"hi")),"Hindi page directory must be removed.");
const sitemap=fs.readFileSync(path.join(ROOT,"sitemap.xml"),"utf8");
assert.doesNotMatch(sitemap,/\/hi\//,"Sitemap must list English canonical URLs only.");
const locs=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match=>match[1]);
assert.equal(new Set(locs).size,locs.length,"Sitemap canonical URLs must be unique.");
for(const file of files){
 const html=fs.readFileSync(file,"utf8");
 const relative=path.relative(ROOT,file).split(path.sep).join("/");
 for(const anchor of html.matchAll(/<a\b[^>]*>/gi)){
  const href=anchor[0].match(/\bhref\s*=\s*(["'])([\s\S]*?)\1/i)?.[2];
  if(!href)continue;
  let target;
  try{
   target=new URL(href,new URL(relative,ORIGIN+"/"));
  }catch{continue;}
  assert.ok(!(target.origin===ORIGIN&&(target.pathname==="/hi"||target.pathname.startsWith("/hi/"))),
   relative+" must not link to a retired Hindi route.");
 }
 if(relative==="404.html")continue;
 assert.match(html,/<html\b[^>]*lang=["']en(?:-IN)?["']/i,relative+" must declare English page language.");
 assert.doesNotMatch(html,/<link\b[^>]*hreflang=["']hi-IN["']/i,relative+" must not advertise Hindi alternate content.");
 
 assert.doesNotMatch(html, /<a\b[^>]*href=["'][^"']*\/hi(?:\/|["'?#])[^"']*["'][^>]*>/i, relative + " must not link to retired Hindi routes.");
 const title=html.match(/<title>([^<]+)<\/title>/i);
 assert.ok(title&&title[1].trim().length>10,relative+" needs a descriptive title.");
 const descriptionTag=html.match(/<meta\b[^>]*name=(["'])description\1[^>]*>/i);
 const description=descriptionTag?.[0].match(/\bcontent=(["'])([\s\S]*?)\1/i)?.[2];
 assert.ok(description&&description.trim().length>=50,relative+" needs a useful meta description.");
 assert.ok(description&&description.trim().length>=50,relative+" needs a useful meta description.");
 if(/<meta\b[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html))continue;
 const canonical=html.match(/<link\b[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["']/i);
 assert.ok(canonical&&canonical[1].startsWith(ORIGIN+"/"),relative+" needs a canonical RICHLIST URL.");
 assert.ok(locs.includes(canonical[1]),relative+" canonical URL must appear in sitemap.");
 for(const schemaMatch of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){
  const schema=JSON.parse(schemaMatch[1]);
  const nodes=Array.isArray(schema)?schema:[schema];
  for(const node of nodes){
   if(node&&typeof node==="object"&&node.inLanguage)assert.equal(node.inLanguage,"en",relative+" structured data must declare English only.");
  }
 }
}
console.log("RICHLIST English-only SEO checks passed across "+files.length+" HTML pages.");
