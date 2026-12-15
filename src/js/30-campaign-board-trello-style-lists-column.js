/* ---------- campaign board, Trello style: lists (columns) the team names; by default one list per team ---------- */
// Lists live on the campaign (or on the brand for work not in a campaign). A list linked to a team moves a card into that team.
const boardOwner=(bid,cid)=>cid&&cid!==NOCAMP?{c:"camps",id:cid,doc:S.camps[cid]||{}}:{c:"brands",id:bid,doc:S.brands[bid]||{}};
function boardLists(bid,cid,ts){const own=boardOwner(bid,cid);const lists=(own.doc.lists||[]).map(x=>Object.assign({},x));
  for(const d of DEPTS())if(!lists.some(l=>l.team===d)&&ts.some(t=>!lists.some(l=>l.id===t.list)&&depOf(t)===d))lists.push({id:"team:"+d,name:d,team:d});
  return lists}
const listOf=(t,lists)=>lists.find(l=>l.id===t.list)||lists.find(l=>l.team===depOf(t))||lists[0];
function saveLists(bid,cid,lists,label){const own=boardOwner(bid,cid);return save(own.c,own.id,{lists:lists.map(l=>l.team?{id:l.id,name:l.name,team:l.team}:{id:l.id,name:l.name})},label)}
function moveCard(id,listId,bid,cid){const t=S.tasks[id];if(!t)return;const lists=boardLists(bid,cid,withId(S.tasks).filter(x=>x.brand===bid&&x.title&&campOf(x)===(cid||NOCAMP)));const l=lists.find(x=>x.id===listId);if(!l)return;
  if(listOf(Object.assign({_id:id},t),lists)===l)return;
  if(!canChangeTask(t)){toast("Only the owner, the support team or a lead can move this card.");render();return}
  const p={list:l.id};if(l.team&&l.team!==depOf(t))p.department=l.team;save("tasks",id,p,t.title);taskNote(t,id,`Moved to ${l.name}`)}

/* Done column: finished cards leave the board and collect here, newest first */
let doneOpen={},doneQ={},doneWin={};
const DONE_WIN=[["7","7 days"],["30","30 days"],["90","90 days"],["","All"]];
const doneAt=t=>t.done_at||(typeof t.updated_at==="number"?t.updated_at:0)||0;
function doneCard(t,showBrand){const at=doneAt(t);const exact=!!t.done_at;const d=at?new Date(at):null;
  const when=d?d.toLocaleDateString("en-GB",{day:"numeric",month:"short"}):"";
  return`<div class="kc kdc" data-act="open" data-kind="task" data-id="${esc(t._id)}" tabindex="0" role="button" aria-label="${esc(t.title)}, done">
    <span class="kdt"><span class="kdtick" aria-hidden="true">✓</span>${esc(t.title)}</span>
    <span class="kdm">${[showBrand&&t.brand?`<b>${esc(bname(t.brand))}</b>`:"",campOf(t)!==NOCAMP?esc(campName(campOf(t))):"",t.done_by?esc(t.done_by):"",t.approved_at?"Approved":"",at?(exact?"":"about ")+esc(when):"Date not recorded"].filter(Boolean).join(" · ")}</span>
    ${canChangeTask(t)?`<button class="kdre" data-act="done-reopen" data-id="${esc(t._id)}">Reopen</button>`:""}</div>`}
function doneCol(key,ts,showBrand){const all=ts.filter(t=>t.status===DONE).sort((a,b)=>doneAt(b)-doneAt(a));if(!all.length)return"";
  const open=!!doneOpen[key]||kbFilter.st==="Done"&&key.startsWith("b:")||!!(focusItem&&focusItem.sel&&all.some(t=>focusItem.sel.includes('"'+t._id+'"')));const q=(doneQ[key]||"").toLowerCase();const win=doneWin[key]??"";
  let rows=all;if(win){const cut=Date.now()-(+win)*864e5;rows=rows.filter(t=>doneAt(t)>=cut)}if(q)rows=rows.filter(t=>(t.title||"").toLowerCase().includes(q)||(showBrand&&bname(t.brand).toLowerCase().includes(q)));
  const head=`<header><button class="kdhd" data-act="done-tog" data-k="${esc(key)}" aria-expanded="${open}"><b>Done</b><span class="kn">${all.length}</span><span class="kdchev" aria-hidden="true">${open?"▾":"▸"}</span></button></header>`;
  if(!open)return`<section class="kcol kdcol shut" aria-label="Done, ${all.length} cards" style="--tc:var(--ok);--ct:var(--ok)">${head}<div class="kdsh"><span>${all.length} finished card${all.length>1?"s":""}</span><span class="faint">Newest: ${esc(all[0].title)}</span><button class="btn sm" data-act="done-tog" data-k="${esc(key)}">Show done cards</button></div></section>`;
  return`<section class="kcol kdcol" aria-label="Done, ${all.length} cards" style="--tc:var(--ok);--ct:var(--ok)">${head}
   <div class="kdbar"><input type="search" class="kbq" placeholder="Find" value="${esc(doneQ[key]||"")}" data-act="done-q" data-k="${esc(key)}" aria-label="Find a done card"><select data-act="done-win" data-k="${esc(key)}" aria-label="Finished in">${DONE_WIN.map(([v,l])=>`<option value="${v}" ${win===v?"selected":""}>${esc(l)}</option>`).join("")}</select></div>
   <div class="kcards">${rows.map(t=>doneCard(t,showBrand)).join("")||`<span class="kempty">Nothing finished in this window</span>`}</div>
   ${rows.length<all.length?`<div class="kdmore faint">${all.length-rows.length} older card${all.length-rows.length>1?"s":""}. Pick "All" to see them.</div>`:""}</section>`}
function myDone(){if(!me)return[];return withId(S.tasks).filter(t=>t.title&&t.status===DONE&&(isPerson(t.owner,me)||(t.support||[]).some(x=>isPerson(x,me))||["lead","qa","approver"].some(k=>isPerson(t[k],me))))}
function listBoard(bid,cid,ts){
  const lists=boardLists(bid,cid,ts);const f=kbFilter;let rows=ts;
  if(f.q){const q=f.q.toLowerCase();rows=rows.filter(t=>(t.title||"").toLowerCase().includes(q))}
  if(f.st){rows=rows.filter(t=>bucketOf(t)===f.st);if(f.st==="Done")f.done=true}
  if(f.who)rows=rows.filter(t=>isPerson(t.owner,f.who)||(t.support||[]).some(x=>isPerson(x,f.who)));
  if(f.due==="week")rows=rows.filter(t=>{const d=parseD(t.deadline);return d&&t.status!=="Complete"&&(d-today())/DAY<=7});
  if(f.due==="none")rows=rows.filter(t=>!t.deadline&&t.status!=="Complete");
  const doneRows=rows;rows=rows.filter(t=>t.status!=="Complete");
  const ppl=[...new Set(ts.flatMap(t=>[t.owner].concat(t.support||[])).filter(Boolean))].sort();const camp=cid&&cid!==NOCAMP?cid:"";
  let h=`<div class="kbbar"><input class="kbq" id="kb-q" type="search" placeholder="Find a card" value="${esc(f.q||"")}" aria-label="Find a card">${f.st?`<button class="lchip on" data-act="kbst-clear" title="Clear">${esc(f.st)} ×</button>`:""}<label class="tl">Person <select data-act="kbf" data-k="who"><option value="">Everyone</option>${ppl.map(p=>`<option ${f.who===p?"selected":""}>${esc(p)}</option>`).join("")}</select></label>
   <label class="tl">Due <select data-act="kbf" data-k="due"><option value="">Any time</option><option value="week" ${f.due==="week"?"selected":""}>Late or due this week</option><option value="none" ${f.due==="none"?"selected":""}>No due date</option></select></label>
   ${f.who||f.due||f.q||f.st?`<button class="btn sm quiet" data-act="kbf-clear">Clear filters</button>`:""}<span class="grow"></span><span class="faint" style="font-size:12.5px">${canWrite?"Drag cards between lists. Click a list name to rename it. Click a card to open it.":"Click a card to open it."}</span></div><div class="kb" role="list">`;
  for(const l of lists){const col=rows.filter(t=>listOf(t,lists)===l).sort(byUrgency);const open=col.filter(t=>t.status!=="Complete").length;const all=ts.filter(t=>listOf(t,lists)===l).length;
    h+=`<section class="kcol" role="listitem" aria-label="${esc(l.name)}, ${col.length} cards" style="--tc:${l.team?teamColor(l.team):"var(--accent)"}"><header>${canWrite?`<button class="kname" data-act="kl-rename" data-l="${esc(l.id)}" data-id="${esc(bid)}" data-camp="${esc(cid||"")}" title="${esc(l.name)}: click to rename">${esc(l.name)}</button>`:`<b class="kname">${esc(l.name)}</b>`}<span class="kn">${open}</span>
     ${canWrite&&!all?`<button class="btn sm quiet" data-act="kl-del" data-l="${esc(l.id)}" data-id="${esc(bid)}" data-camp="${esc(cid||"")}" aria-label="Delete empty list ${esc(l.name)}">Delete</button>`:""}</header>
     <div class="kcards" data-list="${esc(l.id)}" data-id="${esc(bid)}" data-camp="${esc(cid||"")}">${col.map(t=>kbCard(t,false,l.team===depOf(t))).join("")||`<span class="kempty">No cards</span>`}</div>
     ${canWrite?`<button class="kadd" data-act="kb-add" data-l="${esc(l.id)}" data-id="${esc(bid)}" data-camp="${esc(camp)}" data-dep="${esc(l.team||"")}">+ Add a card</button>`:""}</section>`}
  h+=doneCol("b:"+bid+":"+(cid||""),doneRows,false);
  if(canWrite)h+=`<button class="kcol knew" data-act="kl-add" data-id="${esc(bid)}" data-camp="${esc(cid||"")}">+ Add another list</button>`;
  else if(!lists.length)h+=`<div class="empty">No cards yet.</div>`;
  return h+`</div>`}

