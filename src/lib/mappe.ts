export type MappeSnapshot = {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  city?: string | null;
  shortBio?: string | null;
  careers: Array<{
    employer: string;
    position: string;
    description?: string | null;
  }>;
  hasVideo: boolean;
};

function esc(s: string) {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function renderMappeHtml(
  snapshot: MappeSnapshot,
  publicationToken: string,
  appUrl: string,
): string {
  const careers = snapshot.careers
    .map(
      (c) =>
        `<article class="job"><h3>${esc(c.position)} · ${esc(c.employer)}</h3><p>${esc(c.description ?? "")}</p></article>`,
    )
    .join("");
  const video = snapshot.hasVideo
    ? `<section><h2>Video-Bewerbung</h2><video controls src="/m/${publicationToken}/video" style="max-width:100%"></video></section>`
    : "";

  return `<!DOCTYPE html>
<html lang="de"><head>
<meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${esc(snapshot.firstName)} ${esc(snapshot.lastName)} – Bewerbungsmappe</title>
<style>
:root{--bg:#0f1419;--fg:#e8eef4;--accent:#2dd4bf;--muted:#94a3b8}
body{margin:0;font-family:Georgia,"Times New Roman",serif;background:radial-gradient(1200px 600px at 10% -10%,#1e293b,var(--bg));color:var(--fg)}
main{max-width:720px;margin:0 auto;padding:3rem 1.25rem 4rem}
h1{font-size:2.4rem;margin:0 0 .35rem;letter-spacing:-.02em}
.meta{color:var(--muted);font-family:ui-sans-serif,system-ui,sans-serif;font-size:.9rem;margin-bottom:1.5rem}
.bio{line-height:1.6;margin-bottom:2rem;font-size:1.05rem}
h2{font-family:ui-sans-serif,system-ui,sans-serif;font-size:.75rem;letter-spacing:.12em;text-transform:uppercase;color:var(--accent)}
.job{border-left:3px solid var(--accent);padding:.2rem 0 .2rem 1rem;margin:1rem 0}
</style></head><body>
<main>
<h1>${esc(snapshot.firstName)} ${esc(snapshot.lastName)}</h1>
<p class="meta">${esc(snapshot.email)}${snapshot.phone ? ` · ${esc(snapshot.phone)}` : ""}${snapshot.city ? ` · ${esc(snapshot.city)}` : ""}</p>
<p class="bio">${esc(snapshot.shortBio ?? "")}</p>
<section><h2>Berufserfahrung</h2>${careers || "<p class='meta'>Keine Einträge</p>"}</section>
${video}
</main>
<script>
(function(){
  const token=${JSON.stringify(publicationToken)};
  const api=${JSON.stringify(appUrl)};
  let visitor=sessionStorage.getItem('bp_v');
  if(!visitor){visitor=crypto.randomUUID().replace(/-/g,'');sessionStorage.setItem('bp_v',visitor);}
  const qr=new URLSearchParams(location.search).get('qr')||'';
  let last=Date.now(), visible=document.visibilityState==='visible';
  async function beacon(delta,ended){
    try{await fetch(api+'/api/dwell',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({publicationToken:token,visitorSession:visitor,activeMsDelta:Math.max(0,delta|0),qrToken:qr||null,ended:!!ended}),keepalive:true});}catch(_){}
  }
  setInterval(()=>{if(!visible)return;const n=Date.now();beacon(n-last,false);last=n;},5000);
  document.addEventListener('visibilitychange',()=>{const n=Date.now();if(document.visibilityState==='hidden'){visible=false;beacon(n-last,false);last=n;}else{visible=true;last=Date.now();}});
  window.addEventListener('pagehide',()=>beacon(Date.now()-last,true));
})();
</script>
</body></html>`;
}

export function extractTextFromTiptap(json: unknown): string {
  const parts: string[] = [];
  const walk = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    const n = node as { text?: string; content?: unknown[] };
    if (typeof n.text === "string") parts.push(n.text);
    if (Array.isArray(n.content)) n.content.forEach(walk);
  };
  walk(json);
  return parts.join(" ").trim();
}
