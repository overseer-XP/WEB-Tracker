/* ---------- Settings ---------- */
let setTab="people";
/* change log: who changed what. Only brand leads, operations and leadership (screen rule; the website build enforces roles in the database) */
const personOf=name=>people().find(p=>p.name===name);
/* escalation follows Reports to, one level at a time: person -> their manager -> ... -> Leadership -> the top person (the one Leadership member with no manager) */
const escTop=()=>{const xs=activePeople().filter(n=>isLeader(n)&&!(personOf(n)||{}).reports_to);return xs.length===1?xs[0]:""};
const mgrOf=n=>{const r=(personOf(n)||{}).reports_to;return r&&r!==n&&activePeople().includes(r)?r:""};
function escNext(h){if(!h)return"";const top=escTop();if(h===top)return"";if(isLeader(h))return"LEAD";const m=mgrOf(h);if(!m)return"";return m===top?"LEAD":m}
const escLbl=x=>x==="LEAD"?"Leadership":x;
function escPath(from){const out=[];let h=from,x;const seen=new Set([from]);while((x=escNext(h))&&!seen.has(x)){out.push(x);seen.add(x);if(x==="LEAD")break;h=x}if(out[out.length-1]==="LEAD"&&escTop())out.push(escTop());return out}
const escPathTxt=from=>[from,...escPath(from)].map(escLbl).join(" → ");
const escLive=()=>withId(S.esc).filter(e=>["Proposed","Final"].includes(e.state)&&S.brands[e.brand]);
const escDoneStates=["Agreed","Sent back","Declined","Resolved"];
function escTrail(e){const tr=(e.trail||[]).map(x=>x.who).filter(Boolean);if(!tr.length&&e.by)tr.push(e.by);const cur=e.state==="Open"?"Leadership":e.lead||"";if(cur&&tr[tr.length-1]!==cur)tr.push(cur);return tr.join(" → ")}
const escStep=(e,act,note)=>(e.trail||[{who:e.by,act:"Raised",at:e.at}]).concat([{who:me||"",act,at:Date.now(),note:note||""}]);
const ESC_PRI=()=>L("esc_priority");const priRank=e=>{const i=ESC_PRI().indexOf(e.priority);return i<0?99:i};
const canSeeLog=()=>canEdit||isLeader(me)||!!(personOf(me)||{}).log||(!!me&&brandList().some(b=>isPerson(b.lead,me)));
let logQ="";
function vChanges(){
  if(!canSeeLog())return`<h1>Change log</h1><div class="tw"><div class="empty">Only brand leads, operations and leadership can see the change log.</div></div>`;
  const all=[];for(const d of Object.values(S.log))for(const e of d.entries||[])all.push(Object.assign({person:d.person},e));all.sort((a,b)=>b.at-a.at);
  const q=logQ.trim().toLowerCase();const rows=q?all.filter(e=>[e.person,e.label,e.what,e.field,e.old,e.new].join(" ").toLowerCase().includes(q)):all;
  const day=t=>new Date(t).toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short"});
  let h=`<h1>Change log</h1><p class="sub">Every change made in the tracker over the last 30 days: who, what, the old value and the new one.</p>
   <div class="toolbar"><label class="tl" for="log-q">Find</label><input id="log-q" type="search" data-act="log-q" placeholder="Brand, person, field or value" value="${esc(logQ)}" style="max-width:340px"><span class="muted">${rows.length} change${rows.length===1?"":"s"}</span></div>`;
  if(!rows.length)return h+`<div class="tw"><div class="empty">${all.length?"No changes match.":"No changes yet. Every edit made in the tracker is listed here."}</div></div>`;
  let last="";h+=`<div class="card">`;
  const plain=v=>{const x=String(v==null?"":v);return x.length<=80&&!/^[\[{]/.test(x.trim())};const pgC=paged("log",rows);
  for(const e of pgC.rows){const d=day(e.at);if(d!==last){h+=`<h2 class="logday">${esc(d)}</h2>`;last=d}
    h+=`<div class="logrow"><span class="faint">${esc(new Date(e.at).toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"}))}</span><span>${esc(e.person||"Someone")}</span><span>${logLine(e,plain)}</span></div>`}
  return h+`</div>`+pgC.html}
/* change log: one plain sentence per change: brand, the thing, the field, old → new (raw data and links never shown) */
const LOG_FIELD={status:"",owner:"owner",due:"due date",deadline:"due date",since:"date",next_step:"next step",gf_link:"GF link",sow_link:"SOW link",stage:"stage",blocker:"blocker",notes:"notes",founder:"founder",founder_country:"founder country",founder_zone:"founder time zone",priority:"priority",ns_log:"next steps log",target_sign:"target sign date",draft_due:"draft due",title:"name",support:"support team",lead:"brand lead",approved_by:"signed off by",approved_at:"signed off on",updated_by:"by"};
function logLine(e,plain){const bn=(S.brands[e.id]||{}).name;let lab=String(e.label||"");
  if(bn&&lab.startsWith(e.id+":"))lab=bn+lab.slice(e.id.length);
  let code=S.steps[e.field]?e.field:"";if(!code&&e.what==="brand_steps"){const m=lab.match(/(\S+)$/);if(m&&S.steps[m[1]])code=m[1]}
  if(code){const st=S.steps[code];const who=bn||lab.replace(/[: ].*$/,"");const f=S.steps[e.field]?"":(e.field in LOG_FIELD?LOG_FIELD[e.field]:e.field);
    return`${esc(who)} · <b>${esc((st.no?st.no+" ":"")+st.name)}</b>${f?" "+esc(f):""}${plain(e.old)&&plain(e.new)?` <span class="logv">${esc(e.old||"(blank)")} → ${esc(e.new||"(blank)")}</span>`:""}`}
  if(/_link$/.test(e.field))return`${esc(lab.replace(/:.*$/,""))} · ${esc(LOG_FIELD[e.field])} ${e.new?"updated":"removed"}`;
  lab=lab.replace(/ \(blank\) → .*$| [^ ]+ → .*$/,"");
  const f=e.field in LOG_FIELD?LOG_FIELD[e.field]:"";const has=f&&lab.toLowerCase().includes(f.toLowerCase());
  return`${esc(lab||e.what)}${f&&!has?" · "+esc(f):""}${plain(e.old)&&plain(e.new)&&(e.old!==""||e.new!=="")?` <span class="logv">${esc(e.old||"(blank)")} → ${esc(e.new||"(blank)")}</span>`:""}`}
function vSettings(only,bare){
  let tabs=[["steps","SOW steps"],["changes","Change log"],["pages","Pages"],["lists","Lists"],["templates","Task templates"],["sheet","Tasks from Excel"],["access","Access setup"],["nobrand","Needs a brand"],["export","Export and backup"]];
  if(!canEdit)tabs=tabs.filter(x=>x[0]==="changes");
  if(!only&&!tabs.some(x=>x[0]===setTab))setTab=tabs[0][0];
  const setTab0=setTab;if(only)setTab=only;
  let h=bare?"":`<h1>Settings</h1><p class="sub">How VALFLO is set up: the onboarding steps, the full change history, the lists in every dropdown, task templates, access rules and backups. Changes here apply to everyone.</p><div class="tabs">${tabs.map(([k,l])=>`<button class="${setTab===k?"on":""}" data-act="settab" data-tab="${k}">${esc(l)}</button>`).join("")}</div>`;
  if(setTab==="steps"){h+=vStepsAdmin().replace('<h1 style="margin:0">SOW steps</h1>','<h2 style="margin:0;font-size:18px">SOW steps</h2>')}
  else if(setTab==="changes"){h+=vChanges().replace(/^<h1>[^<]*<\/h1>/,"")}
  else if(setTab==="pages"){const seg=(grp,k,choices)=>{const r=pageRule(grp,k);return`<div class="pgseg" role="group" aria-label="Who sees it">${choices.map(([v,l])=>`<button class="${r===v?(v==="off"?"on off":"on"):""}" data-act="pgset" data-g="${grp}" data-k="${k}" data-v="${v}" aria-pressed="${r===v}">${l}</button>`).join("")}</div>`};
    const C=[["everyone","Everyone"],["admins","Admins only"],["off","Off"]];
    const row=(name,desc,ctl)=>`<div class="pgrow"><div><b>${esc(name)}</b><small>${esc(desc)}</small></div>${ctl}</div>`;
    h+=`<div class="pgcard"><div class="pgh"><b>Menu pages</b><p>Choose who sees each page in the left menu. A page that is off leaves the menu and its link opens My tasks instead. Nothing is deleted; turn it back on any time. Admins always see every page, marked Off or Admins in the menu.</p></div>
     ${row("My tasks","Each person's own work. It is where everyone lands",`<span class="pglock">Always on for everyone</span>`)}
     ${PAGE_MENU.map(([k,l,d,lead])=>row(l,d,seg("menu",k,lead?[["everyone","Everyone"],["leaders","Leadership tick only"],["admins","Admins only"],["off","Off"]]:C))).join("")}
     ${row("Org structure","Team members and access",`<span class="pglock">Admins only, always</span>`)}${row("Settings","This page",`<span class="pglock">Admins only, always (so nobody locks themselves out)</span>`)}</div>
     <div class="pgcard"><div class="pgh"><b>Brand page sections</b><p>The sections on every brand page. A section that is off is hidden on every brand.</p></div>${PAGE_BRAND.map(([k,l,d])=>row(l,d,seg("brand",k,C))).join("")}</div>`}
  else 
  if(setTab==="people"){const ps=people();
    h+=`<div class="row" style="margin-bottom:10px"><button class="btn pri" data-act="add-person">Add person</button><span class="muted">Unconfirmed names came from the Excel. Mark each as team, external or group. Aliases let one person match other spellings.</span></div>
    <div class="tw"><table class="ppl"><thead><tr><th>Name</th><th>Full name</th><th>Title</th><th>Team</th><th>Location</th><th>Type</th><th>Other spellings</th><th>Active</th><th title="Can open the Leadership page">Leadership</th><th title="Can open the change log. Brand leads always can">Change log</th><th>Open tasks</th></tr></thead><tbody>${ps.map((p,i)=>{const ti=(f,ph)=>`<input data-act="person" data-i="${i}" data-f="${f}" value="${esc(p[f]||"")}" placeholder="${ph}" aria-label="${esc(f.replace("_"," ")+" for "+p.name)}" class="pin">`;const n=Object.values(S.tasks).filter(t=>t.status!=="Complete"&&(isPerson(t.owner,p.name)||(t.support||[]).some(x=>isPerson(x,p.name)))).length;
      return`<tr><td><b>${esc(p.name)}</b></td><td>${ti("full_name","")}</td><td>${ti("title","")}</td><td><select data-act="person" data-i="${i}" data-f="team" aria-label="Team for ${esc(p.name)}">${opts(L("org_team"),p.team||"")}</select></td><td>${ti("location","")}</td><td><select data-act="person" data-i="${i}" data-f="kind" aria-label="Type">${opts(["team","external","group","unconfirmed"],p.kind||"team",false)}</select></td><td><input data-act="person" data-i="${i}" data-f="aliases" value="${esc((p.aliases||[]).join(", "))}" placeholder="e.g. Noops" aria-label="Other spellings" style="border:1px solid var(--line2);border-radius:6px;padding:4px 6px;width:100%;background:var(--panel)"></td><td><input type="checkbox" data-act="person" data-i="${i}" data-f="active" ${p.active!==false?"checked":""} aria-label="Active"></td><td><input type="checkbox" data-act="person" data-i="${i}" data-f="leadership" ${p.leadership?"checked":""} aria-label="Leadership access for ${esc(p.name)}"></td><td><input type="checkbox" data-act="person" data-i="${i}" data-f="log" ${p.log?"checked":""} aria-label="Change log access for ${esc(p.name)}"></td><td class="num">${n}</td></tr>`}).join("")}</tbody></table></div>`}
  else if(setTab==="lists"){const labels={vertical:"Verticals",task_status:"Task status",priority:"Priority",stage:"Brand stage",platform:"Platforms",access_level:"Access level",access_status:"Access status",sow_stage:"SOW stage",checklist:"Step status",bp_section:"BP sections",bp_status:"BP status",department:"Teams (task groups)",org_team:"Org chart teams",esc_priority:"Escalation priority",task_label:"Card labels",campaign_status:"Campaign status",dependency_kind:"Dependency kinds",sow_docs:"SOW documents (one kind per line)",clock_zones:"World clock (label | time zone | short name)"};
    h+=`<div class="notice">Renaming a value does not change rows that already use the old one. Add new values at the end.</div><div class="cols2">${Object.keys(labels).map(k=>`<div class="card"><label for="ls-${k}"><b>${esc(labels[k])}</b></label><textarea id="ls-${k}" data-list="${k}">${esc(L(k).join("\n"))}</textarea></div>`).join("")}</div><div class="row" style="margin-top:12px"><button class="btn pri" data-act="save-lists">Save lists</button></div>`}
  else if(setTab==="nobrand"){const rows=withId(S.tasks).filter(t=>!t.brand);
    h+=rows.length?`<p class="muted">Completed rows from the old sheet have no brand. Pick one for each.</p><div class="tw"><table><thead><tr><th>Task</th><th>Owner</th><th>Deadline</th><th>Notes</th><th>Brand</th></tr></thead><tbody>${rows.map(t=>`<tr><td><b>${esc(t.title)}</b></td><td>${esc(t.owner)}</td><td>${esc(fmtD(t.deadline))}</td><td class="muted">${esc(t.notes)}</td><td><select data-act="setbrand" data-id="${esc(t._id)}" aria-label="Brand"><option value="">Pick a brand</option>${brandList().map(b=>`<option value="${esc(b.id)}">${esc(b.name)}</option>`).join("")}</select></td></tr>`).join("")}</tbody></table></div>`:`<div class="tw"><div class="empty">Every task has a brand.</div></div>`}
  else if(setTab==="access"){const cfg=ACCESS_SETUP();const teams=cfg.teams||[];const help=cfg.help||{};const bm=cfg.bp_map||{};
    h+=`<p class="muted">Who leads each access team, which platforms each team uses, how long before a founder needs a chase, which Best Practices sections wait on which platforms, and the set-up steps that go into the message for founders.</p><form id="aform">
    <div class="card"><h3 style="margin-top:0">Teams</h3><div class="tw"><table><thead><tr><th>Team</th><th>Lead</th><th>Platforms (comma separated)</th></tr></thead><tbody>${teams.map((t,i)=>`<tr><td><input name="tn${i}" value="${esc(t.name)}" aria-label="Team name"></td><td><select name="tl${i}" aria-label="Lead">${opts(activePeople(),t.lead||"")}</select></td><td><input name="tp${i}" value="${esc((t.platforms||[]).join(", "))}" style="width:100%" aria-label="Platforms"></td></tr>`).join("")}<tr><td><input name="tn${teams.length}" placeholder="New team" aria-label="New team name"></td><td><select name="tl${teams.length}" aria-label="Lead">${opts(activePeople(),"")}</select></td><td><input name="tp${teams.length}" style="width:100%" aria-label="Platforms"></td></tr></tbody></table></div>
     <div class="f" style="max-width:260px;margin-top:10px"><label for="a-cd">Working days before a chase is due</label><input id="a-cd" name="chase_days" type="number" min="1" value="${chaseDays()}"></div></div>
    <div class="card"><h3 style="margin-top:0">Best Practices sections that wait on access</h3><div class="tw"><table><tbody>${L("bp_section").map((x,i)=>`<tr><td style="width:220px">${esc(x)}</td><td><input name="bm${i}" value="${esc((bm[x]||[]).join(", "))}" placeholder="No platform needed" style="width:100%" aria-label="Platforms for ${esc(x)}"></td></tr>`).join("")}</tbody></table></div></div>
    <div class="card"><h3 style="margin-top:0">Set-up steps for founders</h3><div class="tw"><table><tbody>${L("platform").map((x,i)=>`<tr><td style="width:220px">${esc(x)}</td><td><textarea name="hp${i}" rows="2" style="width:100%" aria-label="Steps for ${esc(x)}">${esc(help[x]||"")}</textarea></td></tr>`).join("")}</tbody></table></div></div>
    <button class="btn pri" type="submit">Save access setup</button></form>`}
  else if(setTab==="sheet"){h+=vTsh()}
  else if(setTab==="templates"){const ts=TEMPLATES();
    h+=`<p class="muted">A template is a set of tasks you add to a brand in one go, for example a UGC kickoff. One task per line: name | team | days from today until due. Team and days are optional.</p>`;
    h+=ts.length?`<div class="tw"><table><thead><tr><th>Template</th><th>Vertical</th><th>Tasks</th><th></th></tr></thead><tbody>${ts.map((t,i)=>`<tr><td><b>${esc(t.name)}</b></td><td>${esc(t.vertical||"")}</td><td class="muted">${t.tasks.map(x=>esc(x.title)).join(", ")}</td><td><button class="btn sm danger" data-act="tpl-del" data-i="${i}">Delete</button></td></tr>`).join("")}</tbody></table></div>`:`<div class="tw"><div class="empty">No templates yet. Add the first one below.</div></div>`;
    h+=`<form id="tform" class="card" style="margin-top:14px;max-width:640px"><h3 style="margin-top:0">New template</h3><div class="f"><label for="t-name">Name</label><input id="t-name" name="name" required placeholder="UGC kickoff"></div><div class="f"><label for="t-vert">Vertical</label><select id="t-vert" name="vertical">${opts(VERTS(),"")}</select></div><div class="f"><label for="t-lines">Tasks</label><textarea id="t-lines" name="lines" rows="6" required placeholder="Shortlist creators | Creator Partnerships | 5&#10;Send brief to creators | Creator Partnerships | 7"></textarea></div><button class="btn pri" type="submit">Save template</button></form>`}
  else{h+=`<div class="cols2"><div class="card"><h3 style="margin-top:0">Excel export</h3><p class="muted">Same sheets as the COE tracker: Brand Tracker, one tab per brand, Platform Access, SOW Tracker, BP Tracker, Onboarding Steps, Completed Archive and Lists.</p><button class="btn pri" data-act="export-xlsx">Download Excel</button></div>
    <div class="card"><h3 style="margin-top:0">Full backup</h3><p class="muted">Every record as one JSON file. Keep it with the weekly export. Restore from backup comes in a later stage.</p><button class="btn" data-act="export-json">Download backup</button></div></div>`}
  setTab=setTab0;return h}

