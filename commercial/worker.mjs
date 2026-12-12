// Official hosted edition. The GPL application remains independently available.
const DEMO = "https://aggredicus.github.io/Akashic-Music-Generator/";
const SOURCE = "https://github.com/Aggredicus/Akashic-Music-Generator";
const DAY = 86400, SESSION_SECONDS = 30 * DAY;
const enc = new TextEncoder(), dec = new TextDecoder();
const now = () => Math.floor(Date.now()/1000);
const bytes = n => crypto.getRandomValues(new Uint8Array(n));
const hex = b => [...b].map(v=>v.toString(16).padStart(2,"0")).join("");
const digest = async s => hex(new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(s))));
const random = () => hex(bytes(32));
const norm = s => String(s || "").trim().toLowerCase();
const esc = s => String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const b64 = b => btoa(String.fromCharCode(...b));
const un64 = s => Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const aes = async secret => crypto.subtle.importKey("raw",await crypto.subtle.digest("SHA-256",enc.encode(secret)), "AES-GCM",false,["encrypt","decrypt"]);
async function seal(secret, text){
  const iv=bytes(12), key=await aes(secret);
  return b64(iv)+"."+b64(new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},key,enc.encode(text))));
}
async function unseal(secret, text){
  const [iv, data]=text.split(".");
  return dec.decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:un64(iv)},await aes(secret),un64(data)));
}
async function privateHash(secret,value){
  const k=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  return hex(new Uint8Array(await crypto.subtle.sign("HMAC",k,enc.encode(value))));
}
export function checkoutUrl(value){
  try{const u=new URL(value);return u.protocol==="https:" && !u.username && !u.password && (u.hostname==="gumroad.com" || u.hostname.endsWith(".gumroad.com")) ? u.href : null;}catch{return null;}
}
export function validPurchase(data,productId){
  const p=data?.purchase;
  if(data?.success!==true || !p || p.product_id!==productId || !p.email || !(p.sale_id||p.id) ||
    p.refunded!==false || p.chargebacked!==false || p.disputed!==false ||
    p.subscription_ended_at || p.subscription_cancelled_at || p.subscription_failed_at) return null;
  return {id:String(p.sale_id||p.id),email:norm(p.email)};
}
async function verify(env,key){
  const r=await fetch("https://api.gumroad.com/v2/licenses/verify",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({product_id:env.GUMROAD_PRODUCT_ID,license_key:key,increment_uses_count:"false"}),signal:AbortSignal.timeout(8000)});
  if(r.status===404)return null;
  if(!r.ok)throw Error("verification unavailable");
  return validPurchase(await r.json(),env.GUMROAD_PRODUCT_ID);
}
const baseHeaders={"Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY","Permissions-Policy":"camera=(), geolocation=()"};
const style=":root{color-scheme:dark;font-family:system-ui,sans-serif;background:#100d1b;color:#eee7fb}*{box-sizing:border-box}body{margin:0}main{max-width:1000px;margin:auto;padding:clamp(20px,6vw,76px)}nav{display:flex;justify-content:space-between;gap:1rem;align-items:center;font-size:.85rem;letter-spacing:.12em}a{color:#dec8ff}h1{font-size:clamp(2.5rem,7vw,5.8rem);line-height:.98;letter-spacing:-.055em;margin:24px 0}h2{margin-top:0}p{line-height:1.65;color:#c6bed5}small{color:#b9b0c7}section{margin:36px 0;padding:24px;border:1px solid #39304c;border-radius:18px;background:#1a1428}.hero{display:grid;grid-template-columns:1.2fr 1fr;gap:1rem;align-items:center}.art{width:100%;filter:drop-shadow(0 0 18px #9b65ff)}.price{font-size:2rem;color:#fff}.btn,button{display:inline-block;padding:12px 18px;background:#d8bbff;color:#1a102b;border:0;border-radius:8px;font:inherit;font-weight:700;text-decoration:none;cursor:pointer;margin:4px 8px 4px 0}.secondary{background:transparent;border:1px solid #74648f;color:#e5d4ff}input{display:block;width:100%;padding:13px;margin:7px 0 16px;border:1px solid #67577c;border-radius:7px;background:#100d1b;color:#fff;font:inherit}label{font-size:.92rem}form{max-width:520px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:16px}.grid div{border-top:1px solid #4b3b64;padding-top:12px}footer{font-size:.85rem;line-height:1.8}@media(max-width:600px){.hero{grid-template-columns:1fr}.art{max-height:220px}}";
function page(title,content,status=200,extra={}){
  return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+'</title><style>'+style+'</style><main><nav><a href="/">AKASHIC / STUDIO</a><a href="'+SOURCE+'">SOURCE</a></nav>'+content+'<footer><a href="'+DEMO+'">Public edition</a> · <a href="'+SOURCE+'/blob/main/LICENSE">GPLv3 license</a> · <a href="/privacy">Privacy</a></footer></main></html>',{status,headers:{...baseHeaders,"Content-Type":"text/html; charset=utf-8","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",...extra}});
}
function geometry(){
  return '<svg class="art" role="img" aria-label="Interwoven harmonic ellipses" viewBox="0 0 320 320"><defs><linearGradient id="g"><stop stop-color="#6ce6e4"/><stop offset=".55" stop-color="#c487ff"/><stop offset="1" stop-color="#ffd396"/></linearGradient></defs>'+Array.from({length:30},(_,i)=>'<ellipse cx="160" cy="160" rx="'+(96+i)+'" ry="'+(20+i*1.5)+'" transform="rotate('+(i*12)+' 160 160)" fill="none" stroke="url(#g)" opacity=".68" stroke-width=".8"/>').join("")+'<circle cx="160" cy="160" r="5" fill="#fff"/></svg>';
}
function landing(env,owned){
  const checkout=checkoutUrl(env.GUMROAD_CHECKOUT_URL);
  const enabled=ready(env);
  return page("Akashic Music Generator",'<div class="hero"><div><small>MATHEMATICS / MUSIC / MEANING</small><h1>Explore the universe of possible music.</h1><p>Akashic Music Generator is a browser-based experimental instrument for harmonic discovery, performance and composition.</p><div class="price">$10 <small>one-time purchase</small></div><p>No subscription. The official hosted studio is separate from the freely available GPL edition.</p>'+(enabled?'<a class="btn" href="'+esc(checkout)+'" rel="noreferrer">Buy on Gumroad</a><a class="btn secondary" href="/activate">Already purchased?</a>':'<p><strong>Hosted edition not yet available for purchase.</strong></p>')+'<a class="btn secondary" href="'+DEMO+'">Try public edition</a></div>'+geometry()+'</div>'+(owned?'<section><h2>Your hosted studio</h2><a class="btn" href="/studio">Launch studio</a><form method="post" action="/logout"><button class="secondary">Sign out</button></form></section>':'')+'<section><h2>A creative instrument for exploration</h2><div class="grid"><div><strong>Harmonic Atlas</strong><p>Discover and transform sixteen-note melodies.</p></div><div><strong>Live performance</strong><p>Shape harmony and musical expression in real time.</p></div><div><strong>Transcription</strong><p>Explore local audio-to-MIDI note capture.</p></div><div><strong>Musical studies</strong><p>Explore thirty original instrumental studies.</p></div></div><p>These are features of the existing public software, not exclusive paid features. Buying supports the project and provides access to the official hosted service. The GPL source remains available.</p></section>');
}
function activation(message=""){
  return page("Activate studio",'<section><h2>Activate your hosted studio</h2><p>Use the email and unique license key from your Gumroad receipt. A one-time code will be sent to the verified purchase email. Never share your code.</p><p>'+esc(message)+'</p><form method="post" action="/activate"><label>Purchase email<input name="email" type="email" required maxlength="254" autocomplete="email"></label><label>Gumroad license key<input name="key" required maxlength="100" autocomplete="off"></label><button>Send sign-in code</button></form><a href="/confirm">Already have a code?</a></section>');
}
function confirm(message="",status=200){
  return page("Confirm ownership",'<section><h2>Check your email</h2><p>If the purchase matched, we sent a code. Copy it into this form within 15 minutes. New sign-ins keep only the two newest browser sessions active.</p><p>'+esc(message)+'</p><form method="post" action="/confirm"><label>One-time sign-in code<input name="code" required maxlength="64" autocomplete="one-time-code"></label><button>Unlock studio</button></form><a href="/activate">Request another code</a></section>',status);
}
function ready(e){return Boolean(e.DB && e.STUDIO && e.GUMROAD_PRODUCT_ID && checkoutUrl(e.GUMROAD_CHECKOUT_URL) && e.LICENSE_SECRET?.length>=43 && e.RESEND_API_KEY && e.EMAIL_FROM && e.LAUNCH_ENABLED==="true");}
function cookie(req){return /(?:^|;\s*)__Host-akashic=([a-f0-9]{64})(?:;|$)/.exec(req.headers.get("Cookie")||"")?.[1];}
const sessionCookie=(token,age)=>"__Host-akashic="+token+"; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age="+age;
async function session(req,e){
  const token=cookie(req);if(!token)return null;
  return e.DB.prepare("SELECT * FROM sessions WHERE token_hash=? AND expires>?").bind(await digest(token),now()).first();
}
async function rate(e,scope,value,max,window){
  const key=await privateHash(e.LICENSE_SECRET,scope+":"+value), bucket=Math.floor(now()/window)*window;
  const row=await e.DB.prepare("INSERT INTO limits(k,bucket,n) VALUES(?,?,1) ON CONFLICT(k,bucket) DO UPDATE SET n=n+1 RETURNING n").bind(key,bucket).first();
  return row.n<=max;
}
async function fields(req){
  if(req.headers.get("Origin")!==new URL(req.url).origin || !/^application\/x-www-form-urlencoded(?:;|$)/i.test(req.headers.get("Content-Type")||""))return null;
  const reader=req.body?.getReader(); if(!reader)return null;
  let size=0, result=""; const decoder = new TextDecoder();
  try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>4096){await reader.cancel();return null;}result+=decoder.decode(value,{stream:true});}result+=decoder.decode();}finally{reader.releaseLock();}
  return new URLSearchParams(result);
}
async function send(e,email,code){
  const r=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":"Bearer "+e.RESEND_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({from:e.EMAIL_FROM,to:[email],subject:"Your Akashic Studio sign-in code",text:"Copy this one-time code into the Akashic Studio confirmation page:\n\n"+code+"\n\nExpires in 15 minutes. If you did not request it, ignore this email. Do not share this code."}),signal:AbortSignal.timeout(8000)});
  if(!r.ok)throw Error("email unavailable");
}
const redirect=(path,extra={})=>new Response(null,{status:303,headers:{...baseHeaders,Location:path,...extra}});
async function handle(req,e){
  const path=new URL(req.url).pathname, method=req.method;
  if(method==="GET" && path==="/")return landing(e,ready(e)&&await session(req,e));
  if(method==="GET" && path==="/privacy")return page("Privacy",'<section><h2>Privacy</h2><p>The hosted service uses Gumroad to verify purchases and Resend to send sign-in codes. Purchase identifiers, encrypted license keys, expiring sign-in and session token hashes, and pseudonymous request-limit records are stored for access control. The studio processes music locally in the browser. Do not share sign-in codes. The public GPL edition remains available without signing in.</p><p>Before launch, the operator must publish contact details, retention policy and any legally required privacy disclosures.</p></section>');
  if(!ready(e))return page("Not available",'<section><h2>Hosted service is not configured</h2><p>Use the public edition while the hosted service is being prepared.</p><a href="'+DEMO+'">Open public edition</a></section>',503);
  if(method==="GET" && path==="/activate")return activation();
  if(method==="GET" && path==="/confirm")return confirm();
  if(method==="POST"){
    const form=await fields(req);if(!form)return page("Invalid request","<p>Invalid request.</p>",400);
    const ip=req.headers.get("CF-Connecting-IP")||"unknown";
    if(!await rate(e,"ip:"+path,ip,20,900))return page("Try later","<p>Too many attempts. Try again in 15 minutes.</p>",429);
    if(path==="/activate"){
      const email=norm(form.get("email")),key=String(form.get("key")||"").trim();
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||! /^[A-Za-z0-9-]{12,100}$/.test(key))return activation("Enter the email and key from your receipt.");
      if(!await rate(e,"email",email,3,900))return confirm();
      const p=await verify(e,key);
      if(!p||p.email!==email)return confirm();
      const code=random(), hash=await digest(code), ciphertext=await seal(e.LICENSE_SECRET,key);
      await e.DB.prepare("INSERT INTO pending(token_hash,purchase_id,license_cipher,expires) VALUES(?,?,?,?)").bind(hash,p.id,ciphertext,now()+900).run();
      try{await send(e,p.email,code);}catch(err){await e.DB.prepare("DELETE FROM pending WHERE token_hash=?").bind(hash).run();throw err;}
      return confirm();
    }
    if(path==="/confirm"){
      const code=String(form.get("code")||"").trim().toLowerCase();
      if(!/^[a-f0-9]{64}$/.test(code))return confirm("Invalid or expired code.",400);
      const hash=await digest(code);
      // Delete-and-return is atomic: a code cannot be redeemed twice.
      const pending=await e.DB.prepare("DELETE FROM pending WHERE token_hash=? AND expires>? RETURNING purchase_id,license_cipher").bind(hash,now()).first();
      if(!pending)return confirm("Invalid or expired code.",400);
      const key=await unseal(e.LICENSE_SECRET,pending.license_cipher),p=await verify(e,key);
      if(!p||p.id!==pending.purchase_id)return confirm("Purchase is no longer valid.",403);
      const token=random(), tokenHash=await digest(token), t=now(), created=Date.now();
      // D1 batch is transactional. Retain the new session and at most one previous active session.
      await e.DB.batch([
        e.DB.prepare("DELETE FROM sessions WHERE expires<=?").bind(t),
        e.DB.prepare("INSERT INTO sessions(token_hash,purchase_id,license_cipher,created,expires) VALUES(?,?,?,?,?)").bind(tokenHash,p.id,pending.license_cipher,created,t+SESSION_SECONDS),
        e.DB.prepare("DELETE FROM sessions WHERE purchase_id=? AND token_hash NOT IN (SELECT token_hash FROM sessions WHERE purchase_id=? ORDER BY (token_hash=?) DESC,created DESC,token_hash DESC LIMIT 2)").bind(p.id,p.id,tokenHash)
      ]);
      return redirect("/studio",{"Set-Cookie":sessionCookie(token,SESSION_SECONDS)});
    }
    if(path==="/logout"){
      const token=cookie(req);if(token)await e.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await digest(token)).run();
      return redirect("/",{"Set-Cookie":sessionCookie("",0)});
    }
  }
  const assets={"/studio":"index.html","/index.html":"index.html","/reference-lab.html":"reference-lab.html","/reference-lab.mjs":"reference-lab.mjs","/src/studio-deck.js":"src/studio-deck.js"};
  if(method==="GET" && Object.hasOwn(assets,path)){
    const s=await session(req,e);if(!s)return redirect("/activate",{"Set-Cookie":sessionCookie("",0)});
    const p=await verify(e,await unseal(e.LICENSE_SECRET,s.license_cipher));
    if(!p||p.id!==s.purchase_id){
      await e.DB.prepare("DELETE FROM sessions WHERE purchase_id=?").bind(s.purchase_id).run();
      return page("Access revoked","<section><h2>Purchase no longer valid</h2><p>Contact the seller through Gumroad if this is unexpected.</p></section>",403,{"Set-Cookie":sessionCookie("",0)});
    }
    const object=await e.STUDIO.get(assets[path]);
    if(!object)return page("Studio unavailable","<p>The hosted build has not been uploaded.</p>",503);
    // Keep the original single-file app and its hash-based meta CSP intact.
    return new Response(object.body,{headers:{...baseHeaders,"Content-Type":assets[path].endsWith(".html")?"text/html; charset=utf-8":"text/javascript; charset=utf-8","Content-Security-Policy":"frame-ancestors 'none'; base-uri 'none'"}});
  }
  return page("Not found","<p>Page not found.</p>",404);
}
export default {
  async fetch(req,e){try{return await handle(req,e);}catch{return page("Temporarily unavailable","<section><h2>Service temporarily unavailable</h2><p>Please try again. If your sign-in code was consumed, request a new one.</p></section>",503);}},
  async scheduled(_event,e){if(!e.DB)return;const t=now();await e.DB.batch([e.DB.prepare("DELETE FROM pending WHERE expires<=?").bind(t),e.DB.prepare("DELETE FROM sessions WHERE expires<=?").bind(t),e.DB.prepare("DELETE FROM limits WHERE bucket<?").bind(t-DAY)]);}
};
