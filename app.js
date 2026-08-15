const API = "https://pokeapi.co/api/v2";
const app = document.querySelector("#app");
const modalRoot = document.querySelector("#modal-root");
const TEAM_KEY = "frasers-pokedex-team-v1";
const TYPES = ["all","normal","fire","water","electric","grass","ice","fighting","poison","ground","flying","psychic","bug","rock","ghost","dragon"];
const TYPE_COLOURS = {normal:"#8b887f",fire:"#dc5b35",water:"#3979c9",electric:"#c69213",grass:"#4f8f49",ice:"#4f9fa7",fighting:"#9f3e31",poison:"#8a559f",ground:"#a4783f",flying:"#657fb0",psychic:"#c44475",bug:"#778a2d",rock:"#86734e",ghost:"#66587d",dragon:"#665dc5"};
const memory = new Map();
let dex = [];
let dexFilter = { search:"", type:"all" };

const cap = text => text ? text.replaceAll("-", " ").replace(/\b\w/g, c => c.toUpperCase()) : "";
const pad = id => String(id).padStart(3,"0");
const sprite = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
const typeBadges = types => `<div class="badges">${types.map(type => `<span class="badge" style="--badge:${TYPE_COLOURS[type] || "#777"}">${type}</span>`).join("")}</div>`;
const loading = label => `<div class="loading-page"><span class="spinner"></span><p>${label}</p></div>`;
const fail = (message, retry="location.reload()") => `<div class="empty-state"><div class="error-box"><strong>Something went wrong</strong><p>${message}</p><button class="primary" onclick="${retry}">Try again</button></div></div>`;

async function api(path) {
  const url = path.startsWith("http") ? path : `${API}/${path.replace(/^\//,"")}`;
  if (memory.has(url)) return memory.get(url);
  const request = fetch(url).then(async response => {
    if (!response.ok) throw new Error(`PokéAPI returned ${response.status}`);
    return response.json();
  });
  memory.set(url, request);
  try { return await request; } catch (error) { memory.delete(url); throw error; }
}

function genOneTypes(raw) {
  const historical = raw.past_types?.find(x => x.generation.name === "generation-i") || raw.past_types?.at(-1);
  const types = (historical?.types || raw.types).sort((a,b) => a.slot-b.slot).map(x => x.type.name);
  return types.filter(type => !["steel","dark","fairy"].includes(type));
}

function statValue(raw, name) {
  const old = raw.past_stats?.find(x => x.generation.name === "generation-i")?.stats || [];
  if (name === "special") return old.find(x => x.stat.name === "special")?.base_stat ?? old.find(x => x.stat.name === "special-attack")?.base_stat ?? raw.stats.find(x => x.stat.name === "special-attack")?.base_stat;
  return old.find(x => x.stat.name === name)?.base_stat ?? raw.stats.find(x => x.stat.name === name)?.base_stat;
}

function redMoves(raw) {
  const result = [];
  for (const entry of raw.moves) {
    for (const detail of entry.version_group_details.filter(x => x.version_group.name === "red-blue")) {
      const method = detail.move_learn_method.name;
      if (method !== "level-up" && method !== "machine") continue;
      result.push({name:entry.move.name,url:entry.move.url,method,level:detail.level_learned_at});
    }
  }
  const unique = new Map(result.map(move => [`${move.name}:${move.method}:${move.level}`,move]));
  return [...unique.values()].sort((a,b) => (a.level-b.level) || a.name.localeCompare(b.name));
}

function adaptPokemon(raw) {
  const moves = redMoves(raw);
  return {id:raw.id,name:raw.name,sprite:raw.sprites.other?.["official-artwork"]?.front_default || raw.sprites.front_default || sprite(raw.id),types:genOneTypes(raw),stats:{hp:statValue(raw,"hp"),attack:statValue(raw,"attack"),defence:statValue(raw,"defense"),special:statValue(raw,"special"),speed:statValue(raw,"speed")},levelMoves:moves.filter(x => x.method === "level-up"),machineMoves:moves.filter(x => x.method === "machine")};
}

async function pokemon(id) { return adaptPokemon(await api(`pokemon/${id}`)); }
function getTeam() { try { return JSON.parse(localStorage.getItem(TEAM_KEY)) || []; } catch { return []; } }
function saveTeam(team) { localStorage.setItem(TEAM_KEY,JSON.stringify(team.map((x,i) => ({pokemonId:x.pokemonId,level:Math.max(1,Math.min(100,x.level)),teamPosition:i+1})))); }
function teamMember(id) { return getTeam().find(x => x.pokemonId === Number(id)); }

async function ensureDex() {
  if (dex.length) return dex;
  const stored = localStorage.getItem("frasers-dex-index-v1");
  if (stored) { try { dex = JSON.parse(stored); if (dex.length === 151) return dex; } catch {} }
  const list = await api("pokemon?limit=151&offset=0");
  const queue = list.results.map((item,index) => ({id:index+1,name:item.name}));
  let cursor = 0;
  const workers = Array.from({length:12}, async () => { while (cursor < queue.length) { const item=queue[cursor++]; const p=await pokemon(item.id); item.types=p.types; } });
  await Promise.all(workers);
  dex = queue;
  try { localStorage.setItem("frasers-dex-index-v1",JSON.stringify(dex)); } catch {}
  return dex;
}

function setNav(section) { document.querySelectorAll("[data-nav]").forEach(a => a.classList.toggle("active",a.dataset.nav === section)); }
function setTitle(title) { document.title = `${title} · Fraser's Pokédex`; }

async function evolutionData(id) {
  const species = await api(`pokemon-species/${id}`);
  const chain = await api(species.evolution_chain.url);
  const stages=[];
  const walk = node => {
    const stageId=Number(node.species.url.match(/\/(\d+)\/?$/)?.[1]);
    if (stageId <= 151) stages.push({id:stageId,name:node.species.name,detail:node.evolution_details?.[0] || null});
    const next=node.evolves_to.find(x => Number(x.species.url.match(/\/(\d+)\/?$/)?.[1]) <= 151);
    if (next) walk(next);
  };
  walk(chain.chain);
  return stages;
}

function triggerText(detail) {
  if (!detail) return "";
  if (detail.trigger?.name === "trade") return "Trade";
  if (detail.item) return `Use ${cap(detail.item.name)}`;
  if (detail.min_level) return `Lv. ${detail.min_level}`;
  return cap(detail.trigger?.name || "Evolves");
}

function nextEvolution(stages,id,level) {
  const index=stages.findIndex(x => x.id===id), next=stages[index+1];
  if (!next) return {label:"Final evolution",name:""};
  const d=next.detail;
  if (d?.min_level && level >= d.min_level) return {label:"Can evolve now",name:`→ ${cap(next.name)}`};
  return {label:triggerText(d),name:`→ ${cap(next.name)}`};
}

async function renderTeam() {
  setNav("team"); setTitle("My Team"); app.innerHTML=loading("Getting your team ready…");
  try {
    const team=getTeam();
    const loaded=await Promise.all(team.map(async member => { const [p,evo]=await Promise.all([pokemon(member.pokemonId),evolutionData(member.pokemonId)]); return {member,p,evo}; }));
    const cards=loaded.map(({member,p,evo},index) => {
      const nextLevel=p.levelMoves.find(x => x.level > member.level)?.level;
      const next=p.levelMoves.filter(x => x.level===nextLevel);
      const evolution=nextEvolution(evo,p.id,member.level);
      return `<article class="team-card" style="--type:${TYPE_COLOURS[p.types[0]]}"><span class="number">SLOT ${index+1} · #${pad(p.id)}</span><a href="#/pokemon/${p.id}"><img src="${p.sprite}" alt="${cap(p.name)}"></a><h2>${p.name}</h2>${typeBadges(p.types)}<div class="level-row"><button aria-label="Decrease ${p.name}'s level" data-level="${p.id}" data-delta="-1">−</button><button class="level-value" aria-label="Set ${p.name}'s level" data-set-level="${p.id}">Lv. ${member.level}</button><button aria-label="Increase ${p.name}'s level" data-level="${p.id}" data-delta="1">+</button></div><div class="next-info"><span>Next move</span><strong>${next.length ? next.map(x=>cap(x.name)).join(" + ")+` · Lv. ${nextLevel}` : "No more level-up moves"}</strong></div><div class="next-info"><span>Evolution</span><strong>${evolution.label} ${evolution.name}</strong></div><div class="card-actions"><button class="small-button" data-move="${p.id}" data-dir="-1" aria-label="Move ${p.name} earlier">←</button><button class="small-button danger" data-remove="${p.id}" aria-label="Remove ${p.name}">×</button><button class="small-button" data-move="${p.id}" data-dir="1" aria-label="Move ${p.name} later">→</button></div></article>`;
    }).join("");
    const empty=Array.from({length:6-team.length},(_,i)=>`<a class="team-card empty-slot" href="#/pokedex"><div><span>+</span><strong>Add Pokémon</strong><small>Slot ${team.length+i+1}</small></div></a>`).join("");
    app.innerHTML=`<div class="page-head"><div><p class="eyebrow">Pokémon Red</p><h1>My Team</h1></div><p class="muted">${team.length} / 6 ready</p></div>${!navigator.onLine?'<p class="offline-note">You’re offline. Previously opened Pokémon are still available.</p>':''}<section class="team-grid">${cards}${empty}</section>`;
    bindTeamControls();
  } catch(error) { app.innerHTML=fail("The team data could not be loaded. Check your connection and try again.","location.hash='#/';location.reload()"); }
}

function bindTeamControls() {
  app.querySelectorAll("[data-level]").forEach(button=>button.onclick=()=>{const team=getTeam(),m=team.find(x=>x.pokemonId===Number(button.dataset.level));m.level=Math.max(1,Math.min(100,m.level+Number(button.dataset.delta)));saveTeam(team);renderTeam();});
  app.querySelectorAll("[data-set-level]").forEach(button=>button.onclick=()=>showLevelModal(Number(button.dataset.setLevel)));
  app.querySelectorAll("[data-remove]").forEach(button=>button.onclick=()=>{saveTeam(getTeam().filter(x=>x.pokemonId!==Number(button.dataset.remove)));renderTeam();});
  app.querySelectorAll("[data-move]").forEach(button=>button.onclick=()=>{const team=getTeam(),i=team.findIndex(x=>x.pokemonId===Number(button.dataset.move)),j=i+Number(button.dataset.dir);if(j<0||j>=team.length)return;[team[i],team[j]]=[team[j],team[i]];saveTeam(team);renderTeam();});
}

function showLevelModal(id) {
  const member=teamMember(id); if(!member)return;
  showModal(`<div class="modal-head"><h2>Set level</h2><button class="modal-close" data-close>×</button></div><p>Choose a level from 1 to 100.</p><form id="level-form"><input class="search-box" name="level" type="number" min="1" max="100" inputmode="numeric" value="${member.level}" required autofocus><p><button class="primary" type="submit">Save level</button></p></form>`);
  document.querySelector("#level-form").onsubmit=e=>{e.preventDefault();const team=getTeam(),m=team.find(x=>x.pokemonId===id);m.level=Number(new FormData(e.target).get("level"));saveTeam(team);closeModal();route();};
}

async function renderDex() {
  setNav("pokedex"); setTitle("Pokédex"); app.innerHTML=loading("Loading all 151 Pokémon…");
  try { await ensureDex(); drawDex(); } catch(error) { app.innerHTML=fail("The Pokédex needs an internet connection the first time it opens.","location.hash='#/pokedex';location.reload()"); }
}

function drawDex() {
  const teamIds=new Set(getTeam().map(x=>x.pokemonId));
  const query=dexFilter.search.trim().toLowerCase().replace(/^#/,"");
  const list=dex.filter(p=>(dexFilter.type==="all"||p.types.includes(dexFilter.type))&&(!query||p.name.includes(query)||String(p.id)===String(Number(query))));
  app.innerHTML=`<div class="page-head"><div><p class="eyebrow">Kanto · 001—151</p><h1>Pokédex</h1></div><p class="muted">${list.length} Pokémon</p></div><div class="search-tools"><input id="dex-search" class="search-box" type="search" placeholder="Search name or number…" aria-label="Search Pokémon" value="${dexFilter.search}"><div class="filters" aria-label="Filter by type">${TYPES.map(t=>`<button class="filter ${dexFilter.type===t?"active":""}" data-type="${t}">${cap(t)}</button>`).join("")}</div></div><section class="pokemon-grid">${list.map(p=>`<a class="pokemon-card" href="#/pokemon/${p.id}">${teamIds.has(p.id)?'<span class="team-mark">★ TEAM</span>':''}<span class="number">#${pad(p.id)}</span><img src="${sprite(p.id)}" alt="" loading="lazy"><h3>${p.name}</h3>${typeBadges(p.types)}</a>`).join("")}</section>${list.length?"":'<div class="empty-state"><h2>No Pokémon found</h2><p>Try another name, number, or type.</p></div>'}`;
  const search=app.querySelector("#dex-search"); search.focus({preventScroll:true}); search.setSelectionRange(search.value.length,search.value.length);
  search.oninput=e=>{dexFilter.search=e.target.value;drawDex();};
  app.querySelectorAll("[data-type]").forEach(b=>b.onclick=()=>{dexFilter.type=b.dataset.type;drawDex();});
}

async function renderPokemon(id) {
  setNav("pokedex"); app.innerHTML=loading("Looking up Pokémon Red data…");
  try {
    if(id<1||id>151) throw new Error("Only Kanto Pokémon are available");
    const [p,stages]=await Promise.all([pokemon(id),evolutionData(id)]); setTitle(cap(p.name));
    const member=teamMember(id), nextLevel=member&&p.levelMoves.find(x=>x.level>member.level)?.level;
    app.innerHTML=`<a class="small-button" href="#/pokedex" style="display:inline-flex;align-items:center;text-decoration:none;margin-bottom:15px">← Pokédex</a><section class="detail-hero" style="--type:${TYPE_COLOURS[p.types[0]]}"><div class="detail-art"><img src="${p.sprite}" alt="${cap(p.name)}"></div><div class="detail-copy"><p class="eyebrow">#${pad(p.id)} · Pokémon Red</p><h1>${p.name}</h1>${typeBadges(p.types)}<div class="detail-team">${member?`<strong>In Team · Lv. ${member.level}</strong><button class="secondary" data-edit-level>Edit level</button><button class="secondary" data-detail-remove>Remove</button>`:`<button class="primary" data-add>Add to Team</button>`}</div></div></section><div class="content-grid"><section class="panel"><h2>Base stats</h2>${Object.entries(p.stats).map(([name,value])=>`<div class="stat-row"><span>${cap(name)}</span><div class="stat-track"><div class="stat-fill" style="width:${Math.min(100,value/1.6)}%"></div></div><strong>${value}</strong></div>`).join("")}</section><section class="panel"><h2>${member?"Coming up":"At a glance"}</h2>${member?upcomingHtml(p,member,nextLevel):'<p class="muted">Add this Pokémon to your team to track upcoming moves and its current level.</p>'}</section><section class="panel full"><h2>Evolution</h2>${evolutionHtml(stages,id)}</section><section class="panel full"><h2>Moves</h2><div class="move-tabs">${member?'<button class="active" data-move-tab="upcoming">Upcoming</button>':''}<button class="${member?'':'active'}" data-move-tab="all">All moves</button></div><div id="moves-content">${member?moveRows(p.levelMoves.filter(x=>x.level>member.level).slice(0,8),"level-up",true):allMovesHtml(p)}</div></section></div>`;
    app.querySelector("[data-add]")?.addEventListener("click",()=>addToTeam(p));
    app.querySelector("[data-edit-level]")?.addEventListener("click",()=>showLevelModal(p.id));
    app.querySelector("[data-detail-remove]")?.addEventListener("click",()=>{saveTeam(getTeam().filter(x=>x.pokemonId!==p.id));renderPokemon(p.id);});
    app.querySelectorAll("[data-move-tab]").forEach(b=>b.onclick=()=>{app.querySelectorAll("[data-move-tab]").forEach(x=>x.classList.toggle("active",x===b));app.querySelector("#moves-content").innerHTML=b.dataset.moveTab==="upcoming"?moveRows(p.levelMoves.filter(x=>x.level>member.level),"level-up",true):allMovesHtml(p);bindMoveRows();}); bindMoveRows();
  } catch(error) { app.innerHTML=fail(error.message || "This Pokémon could not be loaded.","location.hash='#/pokedex'"); }
}

function upcomingHtml(p,member,nextLevel) { const moves=p.levelMoves.filter(x=>x.level===nextLevel);return `<p class="eyebrow">Next move</p><h3>${moves.length?moves.map(x=>cap(x.name)).join(" + "):"No more level-up moves"}</h3>${nextLevel?`<p>At level ${nextLevel}</p>`:""}<p class="muted">Current level: ${member.level}</p>`; }
function evolutionHtml(stages,current) { return `<div class="evolution-flow">${stages.map((s,i)=>`${i?`<div class="evo-arrow"><b>→</b>${triggerText(s.detail)}</div>`:""}<div class="evo-pokemon ${s.id===current?"current":""}"><a href="#/pokemon/${s.id}"><img src="${sprite(s.id)}" alt="${cap(s.name)}"></a><strong>${s.name}</strong></div>`).join("")}</div>`; }
function moveRows(moves,method,showAll=false) { if(!moves.length)return `<p class="muted">${method==="machine"?"No Red/Blue machine moves found.":"No upcoming level-up moves."}</p>`;return moves.map(m=>`<button class="move-row" data-move-url="${m.url}" data-method="${method}"><span>${method==="level-up"?`Lv. ${m.level}`:"TM / HM"}</span><strong>${m.name}</strong><span>Details →</span></button>`).join(""); }
function allMovesHtml(p) { return `<div class="move-group"><h3>Level Up</h3>${moveRows(p.levelMoves,"level-up",true)}</div><div class="move-group"><h3>TM / HM</h3>${moveRows(p.machineMoves,"machine",true)}</div>`; }
function bindMoveRows() { app.querySelectorAll("[data-move-url]").forEach(row=>row.onclick=()=>showMove(row.dataset.moveUrl,row.dataset.method)); }

async function addToTeam(p) {
  const team=getTeam(); if(team.some(x=>x.pokemonId===p.id))return;
  if(team.length<6){team.push({pokemonId:p.id,level:5});saveTeam(team);renderPokemon(p.id);return;}
  const members=await Promise.all(team.map(x=>pokemon(x.pokemonId)));
  showModal(`<div class="modal-head"><h2>Replace which Pokémon?</h2><button class="modal-close" data-close>×</button></div><p>Your team already has six Pokémon.</p><div class="replace-list">${members.map(x=>`<button class="replace-button" data-replace="${x.id}"><img src="${x.sprite}" alt=""><span>${x.name} · Lv. ${team.find(t=>t.pokemonId===x.id).level}</span></button>`).join("")}</div>`);
  document.querySelectorAll("[data-replace]").forEach(b=>b.onclick=()=>{const i=team.findIndex(x=>x.pokemonId===Number(b.dataset.replace));team[i]={pokemonId:p.id,level:5};saveTeam(team);closeModal();renderPokemon(p.id);});
}

async function showMove(url,method) {
  showModal(`<div class="loading-page" style="min-height:280px"><span class="spinner"></span><p>Loading move…</p></div>`);
  try {
    const move=await api(url), past=move.past_values?.find(x=>x.version_group?.name==="red-blue") || {};
    let machine="";
    if(method==="machine") { const link=move.machines?.find(x=>x.version_group.name==="red-blue"); if(link){const data=await api(link.machine.url);machine=cap(data.item.name).toUpperCase();} }
    const flavour=move.flavor_text_entries?.find(x=>x.version_group?.name==="red-blue"&&x.language.name==="en")?.flavor_text || move.effect_entries?.find(x=>x.language.name==="en")?.short_effect || "No description available.";
    const type=past.type?.name || move.type.name, power=past.power ?? move.power, accuracy=past.accuracy ?? move.accuracy, pp=past.pp ?? move.pp;
    showModal(`<div class="modal-head"><div><p class="eyebrow">${machine||"Pokémon Red move"}</p><h2>${cap(move.name)}</h2></div><button class="modal-close" data-close>×</button></div>${typeBadges([type])}<div class="stat-row"><span>Power</span><div></div><strong>${power??"—"}</strong></div><div class="stat-row"><span>Accuracy</span><div></div><strong>${accuracy??"—"}${accuracy?"%":""}</strong></div><div class="stat-row"><span>PP</span><div></div><strong>${pp??"—"}</strong></div><p>${flavour.replace(/[\n\f]/g," ")}</p>`);
  } catch { showModal(`<div class="modal-head"><h2>Move unavailable</h2><button class="modal-close" data-close>×</button></div><p>Connect to the internet and try again.</p>`); }
}

function showModal(html) { modalRoot.innerHTML=`<div class="modal-backdrop" role="presentation"><section class="modal" role="dialog" aria-modal="true">${html}</section></div>`;modalRoot.querySelector("[data-close]")?.addEventListener("click",closeModal);modalRoot.querySelector(".modal-backdrop").addEventListener("click",e=>{if(e.target===e.currentTarget)closeModal();});document.addEventListener("keydown",escapeModal); }
function closeModal(){modalRoot.innerHTML="";document.removeEventListener("keydown",escapeModal);}
function escapeModal(e){if(e.key==="Escape")closeModal();}

function renderSettings() {
  setNav("");setTitle("Settings");app.innerHTML=`<div class="page-head"><div><p class="eyebrow">Settings & About</p><h1>Fraser's Pokédex</h1></div></div><section class="panel"><h2>Made for Pokémon Red</h2><p>This Pokédex only shows the original 151 Pokémon and filters learnsets to the Red and Blue version group. Team information stays privately on this device.</p><ul class="about-list"><li>Team levels are saved automatically</li><li>The application shell and opened data work offline</li><li>No account or backend is used</li><li>Pokémon data comes from PokéAPI</li></ul><div class="settings-actions"><button class="secondary" id="refresh-data">Refresh Pokédex data</button><button class="secondary" id="clear-team">Clear team</button></div></section>`;
  app.querySelector("#refresh-data").onclick=()=>{localStorage.removeItem("frasers-dex-index-v1");dex=[];location.hash="#/pokedex";};
  app.querySelector("#clear-team").onclick=()=>{
    showModal(`<div class="modal-head"><h2>Clear the whole team?</h2><button class="modal-close" data-close>×</button></div><p>This removes all six team slots and their saved levels.</p><button class="primary" id="confirm-clear">Clear team</button>`);
    modalRoot.querySelector("#confirm-clear").onclick=()=>{saveTeam([]);closeModal();location.hash="#/";};
  };
}

async function route() {
  closeModal(); window.scrollTo(0,0); const path=location.hash.slice(1)||"/";
  document.body.classList.toggle("team-view", path === "/" || path === "");
  if(path==="/"||path==="") return renderTeam();
  if(path==="/pokedex") return renderDex();
  if(path==="/settings") return renderSettings();
  const match=path.match(/^\/pokemon\/(\d+)$/); if(match)return renderPokemon(Number(match[1]));
  location.hash="#/";
}

window.addEventListener("hashchange",route);
if("serviceWorker" in navigator) window.addEventListener("load",()=>navigator.serviceWorker.register("./service-worker.js").catch(()=>{}));
route();
