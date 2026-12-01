import { FIREBASE_CONFIG, MISTER_EMAIL, AVISOS_MAIL_URL } from "./firebase-config.js";

const FB = "https://www.gstatic.com/firebasejs/10.12.2/";
const PLAYERS = [["juan-romero","Juan Romero"],["javier-adorna","Javier Adorna"],["julian-garcia","Julián García"],["jorge-buzon","Jorge Buzón"],["miguel-garcia","Miguel García"],["alejandro-chacon","Alejandro Chacón"],["jorge-del-valle","Jorge Del Valle"],["carlos-la-casa","Carlos La Casa"],["rafael-rueda","Rafael Rueda"],["david-camino","David Camino"],["alvaro-camino","Álvaro Camino"]];
// Posiciones de fútbol 7
const POSF7 = [["POR","Portero"],["DFC","Defensa central (cierre)"],["LD","Lateral derecho"],["LI","Lateral izquierdo"],["MCD","Pivote"],["MC","Mediocentro"],["MD","Banda derecha"],["MI","Banda izquierda"],["MP","Mediapunta"],["DC","Delantero centro"]];
const POS = POSF7.map(p => p[1]);
const posName = c => (POSF7.find(p => p[0] === c) || [, c])[1];
const prefsOf = s => { const r = S.roster[s] || {}; return { fav: typeof r.fav === "string" ? r.fav : "", puede: Array.isArray(r.puede) ? r.puede.filter(x => typeof x === "string") : [] }; };
// Puesto aproximado de una ficha según dónde está en el campo
function zoneOf(i, p){ if (i === 0) return "POR"; const side = p.x < 130 ? "I" : p.x > 270 ? "D" : "C";
  if (p.y >= 400) return side === "I" ? "LI" : side === "D" ? "LD" : "DFC";
  if (p.y >= 250) return side === "I" ? "MI" : side === "D" ? "MD" : (p.y >= 340 ? "MCD" : "MC");
  if (p.y >= 215) return side === "I" ? "MI" : side === "D" ? "MD" : "MP";
  return "DC"; }
const FORMS = ["2-3-1","3-2-1","3-1-2","2-2-2","1-3-2"];
const PRIVATE = ["tacticas","avisos","vestuario","privado"];
const VIEWS = ["inicio","plantilla","tacticas","avisos","vestuario","privado","equipacion","liga","patrocinador"];
const ONLINE_MS = 150000;

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const ini = n => { const w = n.split(" "); return w[0][0] + w[w.length-1][0]; };
const pname = s => s === "mister" ? "Carlos Rojas" : (PLAYERS.find(p => p[0] === s) || [,"Jugador"])[1];
const short = s => { const w = pname(s).split(" "); const dup = PLAYERS.filter(p => p[1].split(" ")[0] === w[0]).length > 1; return dup && w[1] ? w[0] + " " + w[1][0] + "." : w[0]; };
// Palabras que deben aparecer en el correo o en el nombre de la cuenta de Google de cada jugador
const TOKENS = { "juan-romero":["juan","romero"], "javier-adorna":["javier","adorna"], "julian-garcia":["julian","garcia","yuli"], "jorge-buzon":["jorge","buzon"], "miguel-garcia":["miguel","garcia"], "alejandro-chacon":["alejandro","alex","chacon"], "jorge-del-valle":["jorge","valle"], "carlos-la-casa":["carlos","lacasa","la casa"], "rafael-rueda":["rafael","rafa","rueda"], "david-camino":["david","camino"], "alvaro-camino":["alvaro","camino"] };
const norm = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const accountMatches = slug => { const hay = norm(S.user?.email) + " " + norm(S.user?.displayName); return (TOKENS[slug] || []).some(t => hay.includes(t)); };
const dorsalOf = s => { if (s === "mister") return -1; const d = parseInt((S.roster[s] || {}).dorsal, 10); return isNaN(d) ? Infinity : d; };
const byDorsal = (a, b) => dorsalOf(a) - dorsalOf(b) || PLAYERS.findIndex(p => p[0] === a) - PLAYERS.findIndex(p => p[0] === b);
const sortedPlayers = () => [...PLAYERS].sort((a, b) => byDorsal(a[0], b[0]));
const withNum = (s, n) => { const d = (S.roster[s] || {}).dorsal; return d ? d + " · " + n : n; };
const fmt = (t, o) => { try { return new Date(t).toLocaleString("es-ES", o); } catch (e) { return ""; } };
const store = { get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } }, set(k,v){ try { localStorage.setItem(k,v); } catch(e){} }, del(k){ try { localStorage.removeItem(k); } catch(e){} } };

const S = { F:null, A:null, db:null, auth:null, user:null, uid:null, mister:false, configured:false,
  members:{}, claims:{}, roster:{}, avisos:[], rsvp:{}, tactics:[], chat:[], dm:[], dmWith:null, dmUnsub:null, subs:[], avType:"Convocatoria", hb:null };

const mySlug = () => S.mister ? "mister" : (S.members[S.uid]?.player || null);
const isMember = () => !!S.uid && (S.mister || !!S.members[S.uid]);
const uidOf = slug => Object.keys(S.members).find(u => S.members[u].player === slug);
const nameOfUid = u => S.members[u] ? pname(S.members[u].player) : "Alguien";
const isOnline = u => { const m = S.members[u]; return !!m && typeof m.lastSeen === "number" && Date.now() - m.lastSeen < ONLINE_MS; };

/* ---------------- rutas ---------------- */
let currentView = null;
function route(){
  const h = location.hash.slice(1); const v = VIEWS.includes(h) ? h : "inicio";
  const changed = v !== currentView; currentView = v;
  document.querySelectorAll("#nav a").forEach(a => { const k = a.getAttribute("href").slice(1); a.classList.toggle("on", k === v); a.classList.toggle("lockn", PRIVATE.includes(k) && !isMember()); });
  if (!changed) return; // solo se actualizan los candados: no se mueve la página
  document.querySelectorAll(".view").forEach(s => s.classList.toggle("on", s.id === "v-" + v));
  const a = $("#nav a.on"); const nav = $("#nav"); if (a && nav) nav.scrollTo({ left: a.offsetLeft - (nav.clientWidth - a.clientWidth) / 2, behavior: "smooth" });
  window.scrollTo(0,0);
  if (v === "vestuario") scrollEnd("#gMsgs"); if (v === "privado") scrollEnd("#dMsgs");
}
addEventListener("hashchange", route);
const scrollEnd = s => { const e = $(s); e.scrollTop = e.scrollHeight; };
const lockHtml = (t) => `<div class="lockbox"><b>Solo para jugadores</b><p class="mute">${t || "Entra con tu cuenta de Google y elige quién eres para ver esta sección."}</p><button class="btn" type="button" data-login>Entrar con Google</button></div>`;

/* ---------------- modal ---------------- */
function openModal(h){ $("#modal").innerHTML = h; $("#ov").classList.add("on"); }
function closeModal(){ $("#ov").classList.remove("on"); }
$("#ov").addEventListener("click", e => { if (e.target.id === "ov" || e.target.closest("[data-close]")) closeModal(); });
addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });
document.addEventListener("click", e => { if (e.target.closest("[data-login]")) { closeModal(); login(); } });

/* ---------------- inicio ---------------- */
function renderGlance(){
  const now = Date.now();
  const next = S.avisos.filter(a => a.fecha && new Date(a.fecha).getTime() > now).sort((a,b) => new Date(a.fecha) - new Date(b.fecha))[0];
  const nx = !isMember() ? `<span class="mute">Los jugadores ven aquí el próximo partido o entrenamiento.</span>` : next ? `<b>${esc(next.tipo)}:</b> ${esc(next.titulo)}<br><span class="mute small">${esc(fmt(next.fecha,{weekday:"long",day:"numeric",month:"long",hour:"2-digit",minute:"2-digit"}))}${next.lugar ? " · " + esc(next.lugar) : ""}</span>` : `<span class="mute">Sin eventos programados todavía.</span>`;
  const on = Object.keys(S.members).filter(isOnline).length;
  $("#glance").innerHTML = `
  <a class="card link" href="#avisos"><h3>Próximo evento</h3><p>${nx}</p></a>
  <a class="card link" href="#plantilla"><h3>Plantilla</h3><p><b style="font:700 40px/1 Teko">11</b> jugadores + míster</p><p class="mute small">${isMember() ? on + " conectados ahora" : "Míster: Carlos Rojas"}</p></a>
  <a class="card link" href="#tacticas"><h3>Pizarra táctica</h3><p class="mute">${isMember() && S.tactics.length ? S.tactics.length + " tácticas guardadas por el míster" : "Sistemas de fútbol 7 para preparar cada partido"}</p></a>
  <a class="card link" href="#equipacion"><h3>Equipación</h3><p class="mute">Azul real con diagonales y ribetes dorados.</p></a>
  <a class="card link" href="#liga"><h3>Liga</h3><p class="mute">Pendiente de inscripción. Pronto, clasificación y calendario.</p></a>
  <a class="card link" href="#patrocinador"><h3>Patrocinador</h3><p class="mute">Academia Hilcode, en el pecho de la camiseta.</p></a>`;
}

/* ---------------- plantilla ---------------- */
const photo = r => r && typeof r.foto === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(r.foto) ? r.foto : null;
function renderSquad(){
  const mr = S.roster.mister || {}; const mp = photo(mr); const mu = uidOf("mister");
  $("#misterCard").innerHTML = `<div class="badge">${mp ? `<img src="${mp}" alt="">` : "CR"}</div><div><span class="tag">Míster</span>${mu && isOnline(mu) ? ` <span class="tag" style="background:#22c55e;color:#fff">En línea</span>` : ""}<h3 style="font-size:34px;margin-top:6px">Carlos Rojas</h3><p class="mute">Entrenador del Real Payosports. Prepara las tácticas, convoca y habla en privado con cada jugador.</p>${S.mister ? `<button class="btn sm ghost" data-edit="mister" type="button">Cambiar foto</button>` : ""}</div>`;
  $("#squad").innerHTML = sortedPlayers().map(([s,n]) => { const r = S.roster[s] || {}; const p = photo(r); const u = uidOf(s); const on = u && isOnline(u);
    return `<div class="pl"><div class="ph">${p ? `<img src="${p}" alt="Foto de ${esc(n)}">` : `<span class="ini">${esc(ini(n))}</span>`}${r.dorsal ? `<span class="num">${esc(r.dorsal)}</span>` : ""}</div>${on ? `<span class="on-dot">En línea</span>` : ""}
    <div class="tx"><b>${esc(n)}</b><span class="mute small">${esc(r.pos || "Posición por asignar")}</span>${(() => { const pr = prefsOf(s); return pr.fav || pr.puede.length ? `<div class="small" style="margin-top:6px">${pr.fav ? `<span class="tag">★ ${esc(pr.fav)}</span>` : ""}${pr.puede.filter(c => c !== pr.fav).map(c => `<span class="tag n" title="${esc(posName(c))}">${esc(c)}</span>`).join("")}</div>` : ""; })()}${S.mister ? `<div style="margin-top:8px"><button class="btn sm ghost" data-edit="${s}" type="button">Editar</button></div>` : mySlug() === s ? `<div style="margin-top:8px"><button class="btn sm ghost" data-edit="${s}" type="button">Editar mi ficha</button></div>` : ""}</div></div>`; }).join("");
}
document.addEventListener("click", e => { const b = e.target.closest("[data-edit]"); if (b && (S.mister || b.dataset.edit === mySlug())) editPlayer(b.dataset.edit); });
function resizeImage(file){
  return new Promise((res, rej) => { const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => { const max = 480; const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); res(c.toDataURL("image/jpeg", 0.82)); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("img")); }; img.src = url; });
}
function editPlayer(slug){
  const r = S.roster[slug] || {}; const isM = slug === "mister"; const full = S.mister && !isM; const own = !S.mister && slug === mySlug(); const pr = prefsOf(slug);
  const prefsForm = `<label class="f">Posiciones en las que puedes jugar</label><div class="seg" id="ePu">${POSF7.map(([c,n]) => `<button type="button" data-c="${c}" class="${pr.puede.includes(c) ? "on" : ""}" title="${esc(n)}">${c}</button>`).join("")}</div>
    <p class="mute small">${POSF7.map(([c,n]) => c + " = " + n).join(" · ")}</p>
    <label class="f" for="eFav">Tu posición favorita</label><select id="eFav"><option value="">Sin elegir</option>${POSF7.map(([c,n]) => `<option value="${c}"${pr.fav === c ? " selected" : ""}>${c} · ${esc(n)}</option>`).join("")}</select>`;
  const prefsView = pr.fav || pr.puede.length ? `<p class="small"><b>Lo que ha elegido el jugador:</b> favorita ${pr.fav ? esc(pr.fav + " (" + posName(pr.fav) + ")") : "sin elegir"} · puede jugar de ${pr.puede.length ? esc(pr.puede.join(", ")) : "sin elegir"}</p>` : `<p class="mute small">El jugador aún no ha elegido sus posiciones.</p>`;
  openModal(`<h3>${esc(pname(slug))}</h3>
  ${full ? `${prefsView}<label class="f" for="eD">Dorsal</label><input type="number" id="eD" min="1" max="99" value="${esc(r.dorsal || "")}">
  <label class="f" for="eP">Posición asignada por el míster</label><select id="eP"><option value="">Por asignar</option>${POS.map(p => `<option${r.pos === p ? " selected" : ""}>${p}</option>`).join("")}${r.pos && !POS.includes(r.pos) ? `<option selected>${esc(r.pos)}</option>` : ""}</select>` : ""}
  ${own ? `<p class="mute small">El dorsal y la posición asignada los pone el míster.</p>${prefsForm}` : ""}
  <label class="f" for="eF">Foto</label><input type="file" id="eF" accept="image/*">
  <p class="mute small" id="eMsg"></p>
  ${full && uidOf(slug) ? `<p class="mute small">Cuenta de Google vinculada: ${esc(S.members[uidOf(slug)]?.name || "jugador")}. Solo el propio jugador puede desvincularla.</p>` : ""}
  <div class="row" style="margin-top:14px"><button class="btn blue" id="eSave" type="button">Guardar</button><button class="btn ghost" data-close type="button">Cancelar</button></div>`);
  const pu = $("#ePu"); pu && pu.addEventListener("click", e => { const b = e.target.closest("[data-c]"); if (b) b.classList.toggle("on"); });
  $("#eSave").addEventListener("click", async () => {
    const msg = $("#eMsg"); const f = $("#eF").files[0];
    try {
      if (S.mister) { const nr = { ...r }; if (full) { nr.dorsal = String($("#eD").value || "").slice(0,2); nr.pos = $("#eP").value; }
        if (f) { msg.textContent = "Preparando foto…"; nr.foto = await resizeImage(f); }
        await S.F.setDoc(S.F.doc(S.db, "plantilla", slug), nr); }
      else if (own) { const ch = {};
        const puede = [...document.querySelectorAll("#ePu .on")].map(b => b.dataset.c); const fav = $("#eFav").value;
        if (fav && !puede.includes(fav)) puede.unshift(fav);
        if (JSON.stringify(puede) !== JSON.stringify(pr.puede)) ch.puede = puede; if (fav !== pr.fav) ch.fav = fav;
        if (f) { msg.textContent = "Preparando foto…"; ch.foto = await resizeImage(f); }
        if (!Object.keys(ch).length) { closeModal(); return; }
        const ref = S.F.doc(S.db, "plantilla", slug);
        if (S.roster[slug]) await S.F.updateDoc(ref, ch); else await S.F.setDoc(ref, ch); }
      closeModal(); } catch (err) { msg.textContent = "No se pudo guardar. Inténtalo de nuevo."; } });
}

/* ---------------- sesión y jugadores ---------------- */
function renderTop(){
  const w = $("#who");
  if (!S.configured) w.textContent = "Modo vista";
  else if (!S.user) w.textContent = "Entrar";
  else w.textContent = mySlug() ? (S.mister ? (S.requests.length ? "Míster · " + S.requests.length + " solicitud" + (S.requests.length > 1 ? "es" : "") : "Míster") : short(mySlug())) : (S.myRequest ? "Esperando al míster" : "Elegir jugador");
  const o = $("#online"); const on = Object.keys(S.members).filter(isOnline);
  o.hidden = !isMember(); o.innerHTML = `<span class="dot"></span>${on.length}<span class="sr"> conectados</span>`;
  o.setAttribute("aria-label", on.length + " conectados ahora");
}
$("#who").addEventListener("click", () => {
  if (!S.configured) return;
  if (!S.user) return showGate(true);
  if (!mySlug()) return pickPlayer();
  openModal(`<h3>${esc(pname(mySlug()))}${S.mister ? " · Míster" : ""}</h3><p class="mute small">${esc(S.user.email || "")}</p>
  ${!S.mister ? `<p class="small" style="margin-top:12px">¿Te equivocaste de jugador o quieres usar otra cuenta? Desvincula esta cuenta de tu nombre y queda libre.</p><button class="btn sm ghost" id="unlink" type="button">Desvincular mi cuenta de ${esc(pname(mySlug()))}</button><p class="err" id="unMsg"></p>` : ""}
  <div class="row" style="margin-top:14px"><button class="btn ghost" id="out" type="button">Cerrar sesión</button><button class="btn" data-close type="button">Cerrar</button></div>`);
  const un = $("#unlink"); un && un.addEventListener("click", async () => {
    if (un.dataset.sure !== "1") { un.dataset.sure = "1"; un.textContent = "Pulsa otra vez para confirmar"; return; }
    const slug = mySlug(); try { const b = S.F.writeBatch(S.db); b.delete(S.F.doc(S.db, "claims", slug)); b.delete(S.F.doc(S.db, "members", S.uid)); b.delete(S.F.doc(S.db, "emails", S.uid)); await b.commit();
      closeModal(); location.reload(); } catch (e) { $("#unMsg").textContent = "No se pudo desvincular."; } });
  $("#out").addEventListener("click", async () => { await goOffline(); await S.A.signOut(S.auth); closeModal(); });
});
$("#online").addEventListener("click", () => {
  const on = Object.keys(S.members).filter(isOnline).sort((a,b) => byDorsal(S.members[a].player, S.members[b].player));
  openModal(`<h3>Conectados ahora</h3><div class="ppl">${on.length ? on.map(u => `<div><span class="dot"></span>${esc(nameOfUid(u))}${S.members[u].player === "mister" ? " · Míster" : ""}${u === S.uid ? " (tú)" : ""}</div>`).join("") : `<p class="mute">Nadie más conectado ahora mismo.</p>`}</div><button class="btn" data-close type="button" style="margin-top:14px">Cerrar</button>`);
});

function showGate(on){ $("#gate").classList.toggle("on", on); }
$("#gYes").addEventListener("click", () => login());
$("#gNo").addEventListener("click", () => { store.set("rp-visitor", "1"); showGate(false); });

async function login(){
  if (!S.configured) return;
  $("#gErr").textContent = "";
  const p = new S.A.GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" });
  try { await S.A.signInWithPopup(S.auth, p); }
  catch (e) {
    if (["auth/popup-blocked","auth/operation-not-supported-in-this-environment","auth/cancelled-popup-request"].includes(e.code)) { try { try { sessionStorage.setItem("rp-redirect", "1"); } catch (x) {} await S.A.signInWithRedirect(S.auth, p); } catch (e2) { $("#gErr").textContent = "No se pudo abrir Google. Inténtalo de nuevo."; } }
    else if (e.code !== "auth/popup-closed-by-user") { $("#gErr").textContent = "No se pudo iniciar sesión (" + esc(e.code || "error") + ")."; showGate(true); }
  }
}

function pickPlayer(){
  const taken = Object.keys(S.claims);
  if (S.myRequest) { openModal(`<h3>Solicitud enviada</h3><p>Has pedido entrar como <b>${esc(pname(S.myRequest.player))}</b>. En cuanto el míster la apruebe entrarás automáticamente.</p><div class="row" style="margin-top:14px"><button class="btn ghost" id="rqCancel" type="button">Cancelar solicitud</button><button class="btn" data-close type="button">Cerrar</button></div>`);
    $("#rqCancel").addEventListener("click", async () => { try { await S.F.deleteDoc(S.F.doc(S.db, "requests", S.uid)); } catch (e) {} closeModal(); }); return; }
  openModal(`<h3>¿Qué jugador eres?</h3><p class="mute">Elige tu nombre. Solo se hace una vez y queda unido a tu cuenta de Google.</p>
  <div class="picks">${sortedPlayers().map(([s,n]) => `<button type="button" data-pick="${s}" ${taken.includes(s) ? "disabled title='Ya elegido'" : ""}>${esc(withNum(s,n))}</button>`).join("")}</div>
  <p class="mute small" id="pkMsg" style="margin-top:12px">Si tu nombre sale ya elegido por error, avisa al míster para que lo libere.</p>
  <button class="btn ghost sm" type="button" data-close style="margin-top:6px">Ahora no</button>`);
  document.querySelectorAll("[data-pick]").forEach(b => b.addEventListener("click", async () => {
    const slug = b.dataset.pick;
    if (!accountMatches(slug)) {
      openModal(`<h3>¿Seguro que eres ${esc(pname(slug))}?</h3><p>Tu cuenta de Google (<b>${esc(S.user.email || "")}</b>) no se parece a ese nombre. Para evitar suplantaciones, el míster tiene que aprobarlo.</p>
      <p class="mute small" id="rqMsg"></p><div class="row" style="margin-top:14px"><button class="btn" id="rqSend" type="button">Pedir aprobación al míster</button><button class="btn ghost" id="rqBack" type="button">Elegir otro</button></div>`);
      $("#rqBack").addEventListener("click", pickPlayer);
      $("#rqSend").addEventListener("click", async () => { try { await S.F.setDoc(S.F.doc(S.db, "requests", S.uid), { player: slug, email: S.user.email || "", name: S.user.displayName || "", ts: Date.now() });
        S.myRequest = { player: slug }; renderTop(); pickPlayer(); } catch (e) { $("#rqMsg").textContent = "No se pudo enviar la solicitud."; } });
      return; }
    $("#pkMsg").textContent = "Guardando…";
    try { const bt = S.F.writeBatch(S.db);
      bt.set(S.F.doc(S.db, "claims", slug), { uid: S.uid });
      bt.set(S.F.doc(S.db, "members", S.uid), { player: slug, name: S.user.displayName || "", lastSeen: Date.now() });
      await bt.commit(); closeModal(); }
    catch (e) { $("#pkMsg").textContent = "No se pudo: ese jugador ya está elegido o tu cuenta no coincide. Avisa al míster."; }
  }));
}

/* ---------------- solicitudes (míster) ---------------- */
function renderRequests(){
  const box = $("#reqBox"); if (!box) return;
  const L = S.mister ? S.requests : [];
  box.hidden = !L.length;
  box.innerHTML = L.length ? `<h3>Solicitudes pendientes</h3><p class="mute small">Cuentas cuyo correo no coincide con el nombre del jugador que han elegido. Apruébalas solo si sabes que es él.</p>
  <div class="saved">${L.map(r => `<div class="it"><div style="flex:1"><b>${esc(r.name || "Sin nombre")}</b> · <span class="mute small">${esc(r.email)}</span><br><span class="small">Dice ser <b>${esc(pname(r.player))}</b>${S.claims[r.player] ? " · ya está vinculado a otra cuenta: solo él puede liberarlo" : ""}</span></div>
  ${S.claims[r.player] ? "" : `<button class="btn sm" type="button" data-ok="${esc(r.id)}">Aprobar</button>`}<button class="btn sm ghost" type="button" data-ko="${esc(r.id)}">Rechazar</button></div>`).join("")}</div>` : "";
}
document.addEventListener("click", async e => {
  const ok = e.target.closest("[data-ok]"), ko = e.target.closest("[data-ko]");
  if (!S.mister || (!ok && !ko)) return;
  const id = (ok || ko).dataset[ok ? "ok" : "ko"]; const r = S.requests.find(x => x.id === id); if (!r) return;
  try { const b = S.F.writeBatch(S.db);
    if (ok) { if (S.claims[r.player] && S.claims[r.player] !== id) return;
      b.set(S.F.doc(S.db, "claims", r.player), { uid: id }); b.set(S.F.doc(S.db, "members", id), { player: r.player, name: r.name || "", lastSeen: 0 }); }
    b.delete(S.F.doc(S.db, "requests", id)); await b.commit(); } catch (err) {}
});

/* ---------------- presencia ---------------- */
async function beat(){ if (!isMember() || !S.members[S.uid]) return; try { await S.F.updateDoc(S.F.doc(S.db, "members", S.uid), { lastSeen: Date.now() }); } catch (e) {} }
async function goOffline(){ if (S.members[S.uid]) { try { await S.F.updateDoc(S.F.doc(S.db, "members", S.uid), { lastSeen: 0 }); } catch (e) {} } }
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") beat(); else goOffline(); });
setInterval(() => { if (document.visibilityState === "visible") beat(); }, 60000);
setInterval(() => { renderTop(); renderSquad(); }, 30000);

/* ---------------- pizarra ---------------- */
let form = "2-3-1", pos = [], asg = Array(7).fill("");
function layout(f){ const rows = f.split("-").map(Number); const ys = [450,320,185]; const p = [{x:200,y:548}];
  rows.forEach((n,i) => { for (let k = 0; k < n; k++) p.push({ x: Math.round(400*(k+1)/(n+1)), y: ys[i] }); }); return p; }
function pitchBase(){ return `<defs><pattern id="st" width="60" height="60" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="60" height="60" fill="#0d2a8a"/><rect width="30" height="60" fill="#103399"/><rect x="29" width="1.2" height="60" fill="rgba(245,197,24,.25)"/></pattern></defs>
  <rect width="400" height="600" rx="16" fill="url(#st)"/><g fill="none" stroke="rgba(255,255,255,.75)" stroke-width="2.5">
  <rect x="16" y="16" width="368" height="568" rx="4"/><line x1="16" y1="300" x2="384" y2="300"/><circle cx="200" cy="300" r="48"/>
  <rect x="90" y="16" width="220" height="80"/><rect x="90" y="504" width="220" height="80"/><rect x="160" y="4" width="80" height="12"/><rect x="160" y="584" width="80" height="12"/></g>
  <circle cx="200" cy="300" r="3.5" fill="#fff"/><circle cx="200" cy="72" r="3" fill="#fff"/><circle cx="200" cy="528" r="3" fill="#fff"/>
  <text x="200" y="44" text-anchor="middle" fill="rgba(255,255,255,.4)" font-size="13" font-family="Barlow" font-weight="700">ATAQUE ↑</text>`; }
function drawPitch(){
  $("#pitch").innerHTML = pitchBase() + pos.map((p,i) => { const s = asg[i]; const r = S.roster[s] || {}; const lab = s ? (r.dorsal || ini(pname(s))) : (i === 0 ? "PO" : String(i+1)); const nm = s ? short(s) : (i === 0 ? "Portero" : "");
    return `<g class="tok" data-i="${i}" transform="translate(${p.x},${p.y})"><circle r="23" fill="${i === 0 ? "#fff" : "#f5c518"}" stroke="#050c3a" stroke-width="3"/><text y="7" text-anchor="middle" font-family="Teko" font-weight="700" font-size="24" fill="#050c3a">${esc(lab)}</text>${nm ? `<rect x="-38" y="27" width="76" height="18" rx="9" fill="rgba(5,12,58,.85)"/><text y="40" text-anchor="middle" font-family="Barlow" font-weight="700" font-size="12" fill="#fff">${esc(nm)}</text>` : ""}</g>`; }).join("");
}
function renderForms(){ $("#forms").innerHTML = FORMS.map(f => `<button type="button" class="${f === form ? "on" : ""}" data-f="${f}">1-${f}</button>`).join(""); }
$("#forms").addEventListener("click", e => { const b = e.target.closest("[data-f]"); if (!b) return; form = b.dataset.f; pos = layout(form); renderForms(); drawPitch(); });
function renderAsg(){ $("#asg").innerHTML = pos.map((p,i) => { const z = zoneOf(i, p);
  const opts = sortedPlayers().map(([s,n]) => { const pr = prefsOf(s); const mark = pr.fav === z ? "★ " : pr.puede.includes(z) ? "✓ " : ""; return { s, n, mark, rank: mark === "★ " ? 0 : mark ? 1 : 2, fav: pr.fav }; }).sort((a,b) => a.rank - b.rank);
  return `<div><label for="a${i}">${i === 0 ? "Portero" : "Ficha " + (i+1)} · <b title="${esc(posName(z))}">${z}</b></label><select id="a${i}" data-a="${i}"><option value="">—</option>${opts.map(o => `<option value="${o.s}"${asg[i] === o.s ? " selected" : ""}>${o.mark}${esc(withNum(o.s,o.n))}${o.fav ? " (fav. " + esc(o.fav) + ")" : ""}</option>`).join("")}</select></div>`; }).join("") + prefsTable(); }
function prefsTable(){
  const rows = sortedPlayers().map(([s,n]) => { const pr = prefsOf(s); return `<tr><td>${esc(withNum(s,n))}</td><td>${pr.fav ? `<b>${esc(pr.fav)}</b>` : "—"}</td><td>${pr.puede.length ? esc(pr.puede.join(", ")) : "—"}</td></tr>`; }).join("");
  return `<details style="grid-column:1/-1;margin-top:6px"><summary style="cursor:pointer;font-weight:700;min-height:40px;display:flex;align-items:center">Posiciones que ha elegido cada jugador</summary><div class="scroll"><table class="pt"><thead><tr><th>Jugador</th><th>Favorita</th><th>Puede jugar</th></tr></thead><tbody>${rows}</tbody></table></div><p class="mute small">★ = es su posición favorita · ✓ = puede jugar ahí. Las fichas cambian de puesto según dónde las coloques.</p></details>`; }
$("#asg").addEventListener("change", e => { const i = +e.target.dataset.a; const v = e.target.value; asg = asg.map((x,j) => j !== i && x === v && v ? "" : x); asg[i] = v; const open = $("#asg details")?.open; renderAsg(); if (open) $("#asg details").open = true; drawPitch(); });
$("#tReset").addEventListener("click", () => { pos = layout(form); drawPitch(); });
let drag = null; const svg = $("#pitch");
svg.addEventListener("pointerdown", e => { const g = e.target.closest(".tok"); if (!g) return; drag = +g.dataset.i; svg.setPointerCapture(e.pointerId); });
svg.addEventListener("pointermove", e => { if (drag === null) return; const m = svg.getScreenCTM(); if (!m) return; const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
  pos[drag] = { x: Math.max(24, Math.min(376, Math.round(pt.x))), y: Math.max(24, Math.min(576, Math.round(pt.y))) };
  const g = svg.querySelector(`.tok[data-i="${drag}"]`); g && g.setAttribute("transform", `translate(${pos[drag].x},${pos[drag].y})`); });
const endDrag = () => { if (drag !== null) { drag = null; const open = $("#asg details")?.open; renderAsg(); if (open) $("#asg details").open = true; } }; svg.addEventListener("pointerup", endDrag); svg.addEventListener("pointercancel", endDrag);
$("#tSave").addEventListener("click", async () => { const n = $("#tName").value.trim(); if (!n) { $("#tName").focus(); return; }
  try { await S.F.addDoc(S.F.collection(S.db, "tactics"), { nombre: n.slice(0,60), form, pos, asg, notas: $("#tNotes").value.slice(0,2000), ts: Date.now() }); $("#tName").value = ""; $("#tNotes").value = ""; } catch (e) { $("#tName").placeholder = "No se pudo guardar"; } });
function renderTactics(){
  $("#saveBox").hidden = !S.mister;
  const L = S.tactics;
  $("#saved").innerHTML = !isMember() ? `<p class="mute small">Las tácticas del míster solo las ven los jugadores. <button class="btn sm" type="button" data-login>Entrar</button></p>` : L.length ? L.map(t => `<div class="it"><button type="button" class="l" data-load="${esc(t.id)}"><b>${esc(t.nombre)}</b><br><span class="mute small">1-${esc(t.form)} · ${esc(fmt(t.ts,{day:"numeric",month:"short"}))}${t.notas ? " · con indicaciones" : ""}</span></button>${S.mister ? `<button class="x" type="button" data-del="${esc(t.id)}" aria-label="Borrar táctica">✕</button>` : ""}</div>`).join("") : `<p class="mute small">${S.mister ? "Aún no has guardado ninguna táctica." : "El míster aún no ha publicado tácticas."}</p>`;
}
$("#saved").addEventListener("click", async e => { const l = e.target.closest("[data-load]"), d = e.target.closest("[data-del]");
  if (l) { const t = S.tactics.find(x => x.id === l.dataset.load); if (!t) return; form = FORMS.includes(t.form) ? t.form : "2-3-1";
    pos = Array.isArray(t.pos) && t.pos.length === 7 ? t.pos.map(p => ({ x: +p.x || 200, y: +p.y || 300 })) : layout(form);
    asg = Array.isArray(t.asg) ? t.asg.map(String).slice(0,7) : Array(7).fill("");
    renderForms(); renderAsg(); drawPitch(); if (S.mister) { $("#tName").value = t.nombre || ""; $("#tNotes").value = t.notas || ""; }
    if (t.notas) openModal(`<h3>${esc(t.nombre)}</h3><p class="mute small">Sistema 1-${esc(t.form)}</p><p style="white-space:pre-wrap">${esc(t.notas)}</p><button class="btn" data-close type="button">Ver en la pizarra</button>`); }
  if (d) { try { await S.F.deleteDoc(S.F.doc(S.db, "tactics", d.dataset.del)); } catch (err) {} } });

/* ---------------- avisos ---------------- */
$("#avType").addEventListener("click", e => { const b = e.target.closest("[data-t]"); if (!b) return; S.avType = b.dataset.t; document.querySelectorAll("#avType button").forEach(x => x.classList.toggle("on", x === b)); });
$("#avSend").addEventListener("click", async () => { const t = $("#avTitle").value.trim(); if (!t) { $("#avTitle").focus(); return; }
  const st = $("#avStatus"); const mail = $("#avMail").checked; st.textContent = "Publicando…";
  let ref; try { ref = await S.F.addDoc(S.F.collection(S.db, "avisos"), { tipo: S.avType, titulo: t.slice(0,80), fecha: $("#avDate").value || "", lugar: $("#avPlace").value.slice(0,80), texto: $("#avText").value.slice(0,2000), ts: Date.now() });
    ["#avTitle","#avDate","#avPlace","#avText"].forEach(s => $(s).value = ""); } catch (e) { st.textContent = "No se pudo publicar el aviso."; return; }
  if (!mail) { st.textContent = "Aviso publicado."; return; }
  st.textContent = "Aviso publicado. Enviando correos…"; st.textContent = await sendAvisoMail(ref.id); });
async function sendAvisoMail(id){
  if (!AVISOS_MAIL_URL) return "Aviso publicado (el envío de correos no está configurado).";
  try { const r = await fetch(AVISOS_MAIL_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ id }) });
    const j = await r.json(); if (j.ok) return `Aviso publicado y enviado por correo a ${j.sent} jugador${j.sent === 1 ? "" : "es"}.`; return "Aviso publicado, pero el correo no salió: " + (j.error || "error"); }
  catch (e) { return "Aviso publicado, pero no se pudo contactar con el envío de correos."; }
}
function renderAvisos(){
  $("#avForm").hidden = !S.mister;
  if (!isMember()) { $("#avList").innerHTML = `<div class="card">${lockHtml("Las convocatorias y avisos del míster solo los ven los jugadores.")}</div>`; return; }
  const L = [...S.avisos].sort((a,b) => (b.fecha || "").localeCompare(a.fecha || "") || b.ts - a.ts);
  if (!L.length) { $("#avList").innerHTML = `<div class="card mute">${S.mister ? "Publica la primera convocatoria arriba." : "El míster aún no ha publicado avisos."}</div>`; return; }
  const mine = S.rsvp[S.uid] || {};
  $("#avList").innerHTML = L.map(a => { const d = a.fecha ? new Date(a.fecha) : null; const ok = d && !isNaN(d);
    const yes = [], no = []; for (const [u, ans] of Object.entries(S.rsvp).sort((x,y) => byDorsal(S.members[x[0]]?.player, S.members[y[0]]?.player))) { if (ans[a.id] === "si") yes.push(nameOfUid(u)); if (ans[a.id] === "no") no.push(nameOfUid(u)); }
    const ask = a.tipo !== "Aviso";
    return `<article class="ev"><div class="d">${ok ? `<b>${d.getDate()}</b><span>${esc(fmt(d,{month:"short"}))} · ${esc(fmt(d,{hour:"2-digit",minute:"2-digit"}))}</span>` : `<b>!</b><span>Aviso</span>`}</div>
    <div><span class="tag ${a.tipo === "Entrenamiento" ? "b" : a.tipo === "Aviso" ? "n" : ""}">${esc(a.tipo)}</span>${a.lugar ? `<span class="mute small">${esc(a.lugar)}</span>` : ""}
    <h3 style="margin-top:6px">${esc(a.titulo)}</h3>${ok ? `<p class="mute small" style="text-transform:capitalize">${esc(fmt(d,{weekday:"long",day:"numeric",month:"long"}))}</p>` : ""}${a.texto ? `<p style="white-space:pre-wrap">${esc(a.texto)}</p>` : ""}
    ${ask ? `<div class="rs">${!S.mister ? `<button class="btn sm ghost si ${mine[a.id] === "si" ? "on" : ""}" data-r="si" data-id="${esc(a.id)}" type="button">Voy</button><button class="btn sm ghost no ${mine[a.id] === "no" ? "on" : ""}" data-r="no" data-id="${esc(a.id)}" type="button">No puedo</button>` : ""}
      <span class="small"><b>${yes.length}</b> van${yes.length ? ": " + esc(yes.join(", ")) : ""}${no.length ? ` · <b>${no.length}</b> no: ${esc(no.join(", "))}` : ""}</span></div>` : ""}
    ${S.mister ? `<div class="row" style="margin-top:8px"><button class="btn sm ghost" data-avdel="${esc(a.id)}" type="button">Borrar</button>${a.emailed ? `<span class="small mute">Enviado por correo${typeof a.emailedTo === "number" ? " a " + a.emailedTo : ""}</span>` : `<button class="btn sm ghost" data-avmail="${esc(a.id)}" type="button">Enviar por correo</button>`}</div>` : ""}</div></article>`; }).join("");
}
$("#avList").addEventListener("click", async e => { const r = e.target.closest("[data-r]"), d = e.target.closest("[data-avdel]");
  if (r && isMember()) { const cur = { ...(S.rsvp[S.uid] || {}) }; cur[r.dataset.id] = r.dataset.r; try { await S.F.setDoc(S.F.doc(S.db, "rsvp", S.uid), { answers: cur }); } catch (err) {} }
  if (d) { try { await S.F.deleteDoc(S.F.doc(S.db, "avisos", d.dataset.avdel)); } catch (err) {} }
  const m = e.target.closest("[data-avmail]"); if (m && S.mister) { m.disabled = true; m.textContent = "Enviando…"; const msg = await sendAvisoMail(m.dataset.avmail); m.replaceWith(Object.assign(document.createElement("span"), { className: "small mute", textContent: msg })); } });

/* ---------------- chats ---------------- */
function bubbles(list, el, emptyTxt, showBy){
  const box = $(el); const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  if (!list.length) { box.innerHTML = `<div class="empty">${emptyTxt}</div>`; return; }
  box.innerHTML = list.map(m => { const me = m.from === S.uid; const mi = S.members[m.from]?.player === "mister";
    return `<div class="m${me ? " me" : ""}${mi ? " mi" : ""}">${showBy && !me ? `<span class="by">${esc(nameOfUid(m.from))}${mi ? " · Míster" : ""}</span>` : ""}${esc(m.text)}<span class="t">${esc(fmt(m.ts,{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}))}</span></div>`; }).join("");
  if (atEnd || list[list.length-1].from === S.uid) box.scrollTop = box.scrollHeight;
}
function setSend(form, on){ form.querySelectorAll("input,button").forEach(x => x.disabled = !on); }
function renderGroup(){
  setSend($("#gForm"), isMember());
  if (!isMember()) { $("#gMsgs").innerHTML = lockHtml("El chat del vestuario es solo para los jugadores y el míster."); return; }
  bubbles(S.chat, "#gMsgs", "Aún no hay mensajes. ¡Rompe el hielo!", true);
}
$("#gForm").addEventListener("submit", async e => { e.preventDefault(); const v = $("#gIn").value.trim(); if (!v || !isMember()) return; $("#gIn").value = "";
  try { await S.F.addDoc(S.F.collection(S.db, "chat"), { from: S.uid, text: v.slice(0,1000), ts: Date.now() }); } catch (err) { $("#gIn").value = v; } });
function renderDmList(){
  const L = $("#dmList"); const wrap = $("#dmWrap");
  if (!S.mister) { wrap.style.gridTemplateColumns = "1fr"; L.innerHTML = ""; L.hidden = true; $("#dmSub").textContent = "Tu conversación privada con el míster, Carlos Rojas. Nadie más la ve."; return; }
  L.hidden = false; wrap.style.gridTemplateColumns = "";
  $("#dmSub").textContent = "Conversación privada con cada jugador. Nadie más la ve.";
  L.innerHTML = sortedPlayers().map(([s,n]) => { const u = uidOf(s); return `<button type="button" data-dm="${u ? esc(u) : ""}" ${u ? "" : "disabled title='Aún no ha entrado en la web'"} class="${u && u === S.dmWith ? "on" : ""}">${u && isOnline(u) ? `<span class="dot" style="display:inline-block;margin-right:6px"></span>` : ""}${esc(withNum(s,n))}${u ? "" : "<br><span class='small'>sin conectar</span>"}</button>`; }).join("");
}
$("#dmList").addEventListener("click", e => { const b = e.target.closest("[data-dm]"); if (b && b.dataset.dm) openDm(b.dataset.dm); });
function openDm(u){
  if (S.dmWith === u && S.dmUnsub) return; S.dmWith = u; S.dm = []; S.dmUnsub && S.dmUnsub(); renderDmList(); renderDm();
  const q = S.F.query(S.F.collection(S.db, "dm", u, "msgs"), S.F.orderBy("ts","desc"), S.F.limit(200));
  S.dmUnsub = S.F.onSnapshot(q, sn => { S.dm = sn.docs.map(d => ({ id: d.id, ...d.data() })).reverse(); renderDm(); }, () => {});
}
function renderDm(){
  const on = isMember() && (!S.mister || !!S.dmWith); setSend($("#dForm"), on);
  if (!isMember()) { $("#dMsgs").innerHTML = lockHtml("Los mensajes privados con el míster son solo para jugadores."); return; }
  if (S.mister && !S.dmWith) { bubbles([], "#dMsgs", "Elige un jugador de la lista para hablar con él en privado."); return; }
  bubbles(S.dm, "#dMsgs", S.mister ? "Sin mensajes con " + esc(nameOfUid(S.dmWith)) + " todavía." : "Escribe al míster. Solo él lo verá.", false);
}
$("#dForm").addEventListener("submit", async e => { e.preventDefault(); const v = $("#dIn").value.trim(); if (!v || !isMember()) return; const to = S.mister ? S.dmWith : S.uid; if (!to) return; $("#dIn").value = "";
  try { await S.F.addDoc(S.F.collection(S.db, "dm", to, "msgs"), { from: S.uid, text: v.slice(0,1000), ts: Date.now() }); } catch (err) { $("#dIn").value = v; } });

function renderAll(){ renderTop(); renderRequests(); renderGlance(); renderSquad(); renderTactics(); renderAvisos(); renderGroup(); renderDmList(); renderDm(); route(); }

/* ---------------- instalar app ---------------- */
let deferred = null;
const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; });
addEventListener("appinstalled", () => { deferred = null; syncInstall(); });
function syncInstall(){ const h = standalone(); $("#install").hidden = h; $("#install2").hidden = h; }
async function install(){
  if (deferred) { deferred.prompt(); try { await deferred.userChoice; } catch (e) {} deferred = null; return; }
  if (isIOS()) openModal(`<h3>Instalar en iPhone</h3><ol class="det" style="padding-left:1.2em"><li>Abre esta web en <b>Safari</b>.</li><li>Toca el botón <b>Compartir</b> (el cuadrado con la flecha hacia arriba).</li><li>Elige <b>Añadir a pantalla de inicio</b> y pulsa <b>Añadir</b>.</li></ol><p class="mute small">Aparecerá el escudo del Payosports como una app más.</p><button class="btn" data-close type="button">Entendido</button>`);
  else openModal(`<h3>Instalar en el móvil</h3><ol class="det" style="padding-left:1.2em"><li>Abre esta web en <b>Chrome</b>.</li><li>Toca el menú <b>⋮</b> (arriba a la derecha).</li><li>Elige <b>Instalar aplicación</b> o <b>Añadir a pantalla de inicio</b>.</li></ol><p class="mute small">Aparecerá el escudo del Payosports como una app más.</p><button class="btn" data-close type="button">Entendido</button>`);
}
$("#install").addEventListener("click", install); $("#install2").addEventListener("click", install);
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});

/* ---------------- Firebase ---------------- */
function stopSubs(){ S.subs.forEach(u => { try { u(); } catch (e) {} }); S.subs = []; S.dmUnsub && S.dmUnsub(); S.dmUnsub = null; S.dmWith = null; }
async function start(){
  S.configured = !!FIREBASE_CONFIG && !/^PON_/.test(FIREBASE_CONFIG.apiKey || "PON_");
  if (!S.configured) { const b = $("#banner"); b.hidden = false; b.textContent = "Falta conectar Firebase (firebase-config.js). La web funciona en modo vista: sin inicio de sesión ni chat."; renderAll(); return; }
  const [app, A, F] = await Promise.all([import(FB + "firebase-app.js"), import(FB + "firebase-auth.js"), import(FB + "firebase-firestore.js")]);
  S.A = A; S.F = F;
  const fa = app.initializeApp(FIREBASE_CONFIG); S.auth = A.getAuth(fa); S.db = F.getFirestore(fa);
  A.getRedirectResult(S.auth).catch(() => {});
  S.subs0 = F.onSnapshot(F.collection(S.db, "plantilla"), sn => { const r = {}; sn.docs.forEach(d => r[d.id] = d.data()); S.roster = r; renderSquad(); renderAsg(); drawPitch(); if (isMember()) { renderDmList(); renderAvisos(); } }, () => {});
  A.onAuthStateChanged(S.auth, async user => {
    stopSubs(); S.user = user; S.uid = user?.uid || null; S.members = {}; S.claims = {}; S.requests = []; S.myRequest = null; S.avisos = []; S.rsvp = {}; S.tactics = []; S.chat = []; S.dm = [];
    S.mister = !!user && !!user.email && user.email.toLowerCase() === String(MISTER_EMAIL).toLowerCase();
    let fromRedirect = false; try { fromRedirect = sessionStorage.getItem("rp-redirect") === "1"; sessionStorage.removeItem("rp-redirect"); } catch (x) {}
    if (!user) { showGate(store.get("rp-visitor") !== "1" || fromRedirect); if (fromRedirect) $("#gErr").textContent = "No se pudo completar el inicio de sesión en este navegador. Ábrela en Chrome o Safari y vuelve a intentarlo."; renderAll(); return; }
    showGate(false); store.set("rp-visitor", "1");
    // ¿Ya está vinculado?
    let me = null; try { const d = await F.getDoc(F.doc(S.db, "members", S.uid)); if (d.exists()) me = d.data(); } catch (e) {}
    if (me) S.members[S.uid] = me;
    S.subs.push(F.onSnapshot(F.collection(S.db, "claims"), sn => { const c = {}; sn.docs.forEach(d => c[d.id] = d.data().uid); S.claims = c; renderRequests(); }, () => {}));
    if (S.mister && !me) {
      try { const b = F.writeBatch(S.db); b.set(F.doc(S.db, "claims", "mister"), { uid: S.uid }); b.set(F.doc(S.db, "members", S.uid), { player: "mister", name: user.displayName || "", lastSeen: Date.now() }); await b.commit(); me = { player: "mister" }; S.members[S.uid] = me; } catch (e) {}
    }
    renderAll();
    if (!me && !S.mister) {
      S.subs.push(F.onSnapshot(F.doc(S.db, "requests", S.uid), d => { S.myRequest = d.exists() ? d.data() : null; renderTop(); }, () => {}));
      setTimeout(pickPlayer, 600); waitForMember(); return; }
    if (S.mister) S.subs.push(F.onSnapshot(F.collection(S.db, "requests"), sn => { S.requests = sn.docs.map(d => ({ id: d.id, ...d.data() })); renderRequests(); renderTop(); }, () => {}));
    subscribeTeam();
  });
}
function waitForMember(){
  const u = S.F.onSnapshot(S.F.doc(S.db, "members", S.uid), d => { if (d.exists()) { S.members[S.uid] = d.data(); S.myRequest = null; closeModal(); u(); S.subs = S.subs.filter(x => x !== u); subscribeTeam(); } }, () => {});
  S.subs.push(u);
}
async function saveEmail(){
  const slug = mySlug(); if (!slug || slug === "mister" || !S.user?.email) return;
  const want = { email: S.user.email, player: slug, name: S.user.displayName || "" };
  try { const ref = S.F.doc(S.db, "emails", S.uid); const cur = await S.F.getDoc(ref);
    if (!cur.exists() || JSON.stringify(cur.data()) !== JSON.stringify(want)) await S.F.setDoc(ref, want); } catch (e) {}
}
function subscribeTeam(){
  const F = S.F, db = S.db; const docs = sn => sn.docs.map(d => ({ id: d.id, ...d.data() }));
  const on = (q, fn) => S.subs.push(F.onSnapshot(q, fn, () => {}));
  on(F.collection(db, "members"), sn => { const m = {}; sn.docs.forEach(d => { const x = d.data(); if (typeof x.player === "string") m[d.id] = x; }); S.members = m; renderTop(); renderSquad(); renderGlance(); renderDmList(); renderGroup(); renderAvisos(); route(); });
  on(F.query(F.collection(db, "avisos"), F.orderBy("ts","desc"), F.limit(100)), sn => { S.avisos = docs(sn); renderAvisos(); renderGlance(); });
  on(F.collection(db, "rsvp"), sn => { const r = {}; sn.docs.forEach(d => { const a = d.data().answers; if (a && typeof a === "object") r[d.id] = a; }); S.rsvp = r; renderAvisos(); });
  on(F.query(F.collection(db, "tactics"), F.orderBy("ts","desc"), F.limit(100)), sn => { S.tactics = docs(sn); renderTactics(); renderGlance(); });
  on(F.query(F.collection(db, "chat"), F.orderBy("ts","desc"), F.limit(150)), sn => { S.chat = docs(sn).reverse(); renderGroup(); });
  if (!S.mister) openDm(S.uid);
  saveEmail(); beat(); renderAll();
}

pos = layout(form); renderForms(); renderAsg(); drawPitch(); syncInstall(); renderAll();
start().catch(err => { const b = $("#banner"); b.hidden = false; b.textContent = "No se pudo conectar con Firebase. Revisa firebase-config.js."; console.error(err); });
