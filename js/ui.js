// Interfaccia utente: pagina principale (Personale) e pagina Presenze (lenzuolo).
// Versione Portogruaro: un solo PC, niente sincronizzazione, niente Sala Operativa.
import { APP_VERSION, CAUSALI, CAUSALI_NEUTRE, SLOT, SLOT_COLOR, GRADI, GRADO_ORDER, AUTISTA, SPEC_FIELDS, MESI, SOGLIA_AUTISTI_MIN, BACKUP_PROMEMORIA_SETTIMANE } from "./config.js";
import * as store from "./store.js";
import * as lock from "./lock.js";
import { turniAnno, attivoIn, rpEffettivo, valoreCella, isoToIt, todayIso, cellKey } from "./engine.js";

const $ = (sel) => document.querySelector(sel);
const anno = () => store.getState().settings.anno;

export function init() {
  $("#versione").textContent = "v" + APP_VERSION;
  const sel = $("#anno");
  const corrente = anno();
  let opzioni = "";
  for (let a = corrente - 3; a <= corrente + 10; a++) opzioni += `<option value="${a}">${a}</option>`;
  sel.innerHTML = opzioni;
  sel.value = String(corrente);
  sel.addEventListener("change", (e) => {
    store.setAnno(Number(e.target.value));
    render();
  });
  $("#btn-presenze").addEventListener("click", () => { location.hash = "#presenze"; });
  $("#btn-home").addEventListener("click", () => { location.hash = "#"; });
  $("#btn-export").addEventListener("click", esporta);
  $("#btn-cancella-persona").onclick = apriCancellaPersona;
  $("#btn-import").addEventListener("click", () => $("#file-import").click());
  $("#file-import").addEventListener("change", importa);
  $("#btn-cambio-rp").onclick = apriCambioRp;
  $("#btn-ripristina").onclick = apriRipristina;
  $("#btn-cambia-pass").onclick = async () => {
    const vecchia = prompt("Password attuale:");
    if (vecchia === null) return;
    const nuova = prompt("Nuova password (minimo 4 caratteri):");
    if (nuova === null) return;
    try {
      await lock.cambiaPassword(vecchia, nuova);
      alert("Password aggiornata.");
    } catch (e) { alert(e.message); }
  };
  $("#btn-rinforzo").addEventListener("click", () => apriRinforzi());
  $("#btn-rinforzo-elimina").addEventListener("click", () => apriRinforziElimina());
  $("#btn-stampa").addEventListener("click", () => apriStampa());
  function apriRipristina() {
    const lista = store.listaSnapshots();
    $("#form-persona").innerHTML = `
      <h3>Copie di sicurezza</h3>
      <p class="aiuto">Ogni volta che l'archivio viene aggiornato o importato, la copia precedente viene messa da parte qui. Scegli quella da ripristinare: l'attuale verra' sostituita.</p>
      <div class="canc-lista">
        ${lista.length ? lista.map((s, i) => `
          <label class="canc-riga">
            <input type="radio" name="snap" value="${i}" ${i === lista.length - 1 ? "checked" : ""}>
            ${new Date(s.t).toLocaleString("it-IT")} — ${s.nPers} persone in archivio
          </label>`).join("")
          : `<p class="aiuto">Nessuna copia archiviata in questo browser.</p>`}
      </div>
      <div class="azioni-form">
        <button id="snap-rip" class="verde">Ripristina la copia selezionata</button>
        <button id="fp-annulla">Chiudi</button>
      </div>`;
    $("#modale").style.display = "flex";
    $("#fp-annulla").onclick = chiudiModale;
    const sel2 = () => {
      const r = $("#form-persona").querySelector('input[name="snap"]:checked');
      return r ? parseInt(r.value, 10) : -1;
    };
    $("#snap-rip").onclick = () => {
      const i = sel2();
      if (i < 0) { alert("Scegli una copia dall'elenco."); return; }
      if (!confirm("Confermi il ripristino? L'archivio attuale verra' sostituito dalla copia scelta.")) return;
      if (store.ripristinaDaSnapshot(i)) {
        chiudiModale();
        alert("Copia di sicurezza ripristinata.");
        render();
      } else {
        alert("Ripristino non riuscito.");
      }
    };
  }
  $("#chiudi-modale").addEventListener("click", chiudiModale);
  $("#modale").addEventListener("click", (e) => {
    if (e.target.id === "modale") chiudiModale();   // clic sul fondo scuro chiude la scheda
  });
  window.addEventListener("hashchange", mostraPagina);
  mostraPagina();   // renderHome() chiama gia' aggiornaPromemoriaBackup() e aggiornaAvvisoMese()
  mostraPopupEsportaMese();
}

// popup di inizio mese: per i primi 7 giorni del mese, all'accesso, ricorda
// di esportare Excel (Presenze) e la copia di sicurezza JSON
function mostraPopupEsportaMese() {
  const oggi = todayIso();
  const giorno = Number(oggi.slice(8, 10));
  if (giorno > 7) return;
  const nomeMese = MESI[Number(oggi.slice(5, 7)) - 1] + " " + oggi.slice(0, 4);
  $("#form-persona").innerHTML = `
    <h3>Inizio mese — esporta i dati</h3>
    <p class="aiuto">Siamo ai primi giorni di <b>${nomeMese}</b> (giorno ${giorno} di 7).
    Da "Esporta / Copia di sicurezza" esporta il foglio <b>Excel</b> (Presenze) e scarica la
    <b>copia di sicurezza JSON</b>, da tenere FUORI dal browser (su disco o cartella di rete):
    i dati dell'app vivono solo in questo browser, quindi senza backup una cache cancellata
    fa ripartire tutto dal seed.</p>
    <div class="azioni-form">
      <button id="popup-mese-ok" class="verde">Ho capito</button>
    </div>`;
  $("#modale").style.display = "flex";
  $("#popup-mese-ok").onclick = chiudiModale;
}

// avviso di inizio mese: alla prima apertura del mese ricorda di esportare
// Excel (Presenze) e copia di sicurezza JSON (un click = file datato su disco)
function aggiornaAvvisoMese() {
  const el = $("#avviso-mese");
  if (!el) return;
  const s = store.getState();
  const mese = todayIso().slice(0, 7);   // "AAAA-MM"
  if (s.settings.avvisoMese === mese) { el.setAttribute("hidden", ""); return; }
  const nomeMese = MESI[Number(mese.slice(5)) - 1] + " " + mese.slice(0, 4);
  el.textContent = `È iniziato ${nomeMese}: esporta il foglio Excel (Presenze) e scarica la copia di sicurezza JSON — tienile fuori dal browser (su disco o cartella di rete), perché i dati dell'app vivono solo in questo browser.`;
  el.removeAttribute("hidden");
  s.settings.avvisoMese = mese;
  store.saveLocal();
}

// promemoria: se l'ultima copia di sicurezza JSON e' vecchia, la home lo segnala
function aggiornaPromemoriaBackup() {
  const el = $("#promemoria-backup");
  if (!el) return;
  const u = store.ultimoBackup();
  if (!u) {
    el.textContent = "Nessuna copia di sicurezza ancora fatta: usa \"Copia di sicurezza JSON\" e tienila al sicuro (anche su una cartella di rete, se esiste).";
    el.removeAttribute("hidden");
    return;
  }
  const settimane = (Date.now() - Date.parse(u)) / (7 * 86400000);
  if (settimane > BACKUP_PROMEMORIA_SETTIMANE) {
    el.textContent = `Promemoria: l'ultima copia di sicurezza risale al ${new Date(u).toLocaleDateString("it-IT")} (oltre ${BACKUP_PROMEMORIA_SETTIMANE} settimane fa): rifanne una con "Copia di sicurezza JSON".`;
    el.removeAttribute("hidden");
  } else {
    el.setAttribute("hidden", "");
  }
}

function mostraPagina() {
  const pagina = location.hash;
  // gestisce l'attributo hidden (non solo lo stile), altrimenti il browser
  // continua a non mostrare la sezione
  $("#pagina-home").toggleAttribute("hidden", pagina !== "");
  $("#pagina-presenze").toggleAttribute("hidden", pagina !== "#presenze");
  if (pagina === "#presenze") renderPresenze();
  else renderHome();
}

function render() {
  if (location.hash === "#presenze") renderPresenze();
  else renderHome();
}

/* ---------------- HOME: gestione personale ---------------- */

function renderHome() {
  $("#anno").value = anno();
  const s = store.getState();
  const oggi = todayIso();
  const persone = ordinaPersone(soloAttiviHome ? s.personale.filter(p => attivoIn(p, oggi)) : s.personale);
  const tb = $("#tabella-personale tbody");
  tb.innerHTML = persone.map((p) => {
    const attivo = attivoIn(p, oggi);
    const storico = (s.rpStorico || []).filter(x => x.p === p.id);
    return `<tr class="${attivo ? "" : "uscito"}">
      <td class="nome">${p.cognome} ${p.nome}${p.eliminato ? " (cancellata)" : ""}</td>
      <td>${p.grado || ""}</td>
      <td class="rp">${rpEffettivo(s, p.id, oggi)}</td>
      <td class="rpbase">(${p.rp})</td>
      <td class="aut">${p.autista || ""}</td>
      <td>${Object.entries(p.spec || {}).filter(([k, v]) => v).map(([k]) => k).join(", ")}</td>
      <td>${p.dal ? isoToIt(p.dal) : ""}</td>
      <td class="${p.al ? "uscito-il" : ""}">${p.al ? isoToIt(p.al) : ""}</td>
      <td class="azioni">
        <button data-edit="${p.id}">Modifica</button>
        ${storico.length ? `<button data-stor="${p.id}">Storico RP (${storico.length})</button>` : ""}
      </td>
    </tr>`;
  }).join("");
  tb.querySelectorAll("[data-edit]").forEach(b => b.addEventListener("click", () => apriPersona(b.dataset.edit)));
  tb.querySelectorAll("[data-stor]").forEach(b => b.addEventListener("click", () => apriStorico(b.dataset.stor)));
  $("#btn-nuova-persona").onclick = () => apriPersona(null);
  aggiornaPromemoriaBackup();
  aggiornaAvvisoMese();
}

// presenza di una riga del lenzuolo (sede o rinforzo esterno): R conta come
// presenza, le altre causali no, cella vuota = presente se non e' il giorno di RP
function presentePersona(s, p, t, cmap, extIds) {
  const c = cmap[cellKey(p.id, t.date)] || "";
  // il personale di rinforzo (esterno) NON rientra nei conteggi,
  // a meno che la cella non abbia la causale RM (Rinforzo Mestre)
  if (extIds.has(p.id)) return c === "RM";
  if (c === "R") return true;
  // le causali neutre (1, 2, A1, A2) non alterano i conteggi: come cella vuota
  if (c !== "" && !CAUSALI_NEUTRE.includes(c)) return false;
  const rp = rpEffettivo(s, p.id, t.date);
  return rp !== t.slot;
}
// presenza in SEDE: come sopra ma chi e' in rinforzo (R) lavora altrove
function presenteSedePersona(s, p, t, cmap, extIds) {
  const c = cmap[cellKey(p.id, t.date)] || "";
  if (extIds.has(p.id)) return c === "RM";
  if (c !== "" && !CAUSALI_NEUTRE.includes(c)) return false;
  const rp = rpEffettivo(s, p.id, t.date);
  return rp !== t.slot;
}

function ordinaPersone(arr) {
  return [...arr].sort((a, b) => {
    const ga = GRADO_ORDER.indexOf(a.grado), gb = GRADO_ORDER.indexOf(b.grado);
    const ia = ga === -1 ? 99 : ga, ib = gb === -1 ? 99 : gb;
    if (ia !== ib) return ia - ib;
    const ca = a.capoTurno === "Si" ? 0 : 1, cb = b.capoTurno === "Si" ? 0 : 1;
    if (ca !== cb) return ca - cb;
    return 0;
  });
}
function apriPersona(id) {
  const s = store.getState();
  const p = id ? s.personale.find(x => x.id === id) : { cognome: "", nome: "", grado: "VF", rp: "A1", capoTurno: "", dal: null, al: null, autista: "", spec: {} };
  const specHtml = SPEC_FIELDS.map(f =>
    `<label><input type="checkbox" name="spec-${f}" ${p.spec?.[f] ? "checked" : ""}>${f}</label>`).join(" ");
  $("#form-persona").innerHTML = `
    <h3>${id ? "Modifica persona" : "Nuova persona"}</h3>
    <div class="griglia-form">
      <label>Cognome<input name="cognome" value="${p.cognome}" required></label>
      <label>Nome<input name="nome" value="${p.nome}" required></label>
      <label>Grado<select name="grado">${GRADI.map(g => `<option ${g === p.grado ? "selected" : ""}>${g}</option>`).join("")}</select></label>
      <label>RP base (salto turno)<select name="rp">${SLOT.map(a => `<option ${a === p.rp ? "selected" : ""}>${a}</option>`).join("")}</select></label>
      <label>Capo turno<select name="capoTurno">
        <option value="No" ${!p.capoTurno || p.capoTurno === "No" ? "selected" : ""}>No</option>
        <option value="Si" ${p.capoTurno === "Si" ? "selected" : ""}>Si</option>
      </select></label>
      <label>Dal (entratə nel turno)<input type="date" name="dal" value="${p.dal || ""}"></label>
      <label>Al (uscitə dal turno — lascia vuoto se in servizio)<input type="date" name="al" value="${p.al || ""}"></label>
    </div>
    <fieldset class="spec"><legend>Specializzazioni</legend>${specHtml}
      <label>Autista
        <select name="spec-Autista">
          <option value="" ${!p.autista ? "selected" : ""}></option>
          ${AUTISTA.map(a => `<option ${a === p.autista ? "selected" : ""}>${a}</option>`).join("")}
        </select>
      </label>
    </fieldset>
    <div class="azioni-form">
      <button id="fp-salva">Salva</button>
      <button id="fp-annulla">Annulla</button>
      ${id ? `<button id="fp-elimina" class="distruttivo">Togli dalla compilazione (recuperabile)</button>` : ""}
    </div>`;
  $("#modale").style.display = "flex";
  $("#fp-annulla").onclick = chiudiModale;
  $("#fp-salva").onclick = () => {
    const f = $("#form-persona");
    let cognome = f.querySelector('[name="cognome"]').value.trim();
    let nome = f.querySelector('[name="nome"]').value.trim();
    if (!cognome || !nome) { alert("Cognome e nome sono obbligatori."); return; }
    // se cognome+nome esiste gia' in archivio: se e' uscita dal turno offre di
    // recuperarla (riattivandola), altrimenti chiede di rinominare la nuova persona
    const esisteGia = (c, n) => store.getState().personale.some(p =>
      p.id !== id && (p.cognome || "").trim().toLowerCase() === c.toLowerCase() &&
      (p.nome || "").trim().toLowerCase() === n.toLowerCase());
    if (esisteGia(cognome, nome)) {
      const doppioni = store.getState().personale.filter(p =>
        p.id !== id && (p.cognome || "").trim().toLowerCase() === cognome.toLowerCase() &&
        (p.nome || "").trim().toLowerCase() === nome.toLowerCase());
      const usciti = doppioni.filter(p => !attivoIn(p, todayIso()));
      const attivi = doppioni.filter(p => attivoIn(p, todayIso()));
      if (usciti.length && !attivi.length) {
        const u = usciti[0];
        const rec = confirm(`Attenzione: in archivio c'è già ${cognome} ${nome}, uscita o cancellata${u.al ? " il " + isoToIt(u.al) : ""}.\nVuoi recuperarla e renderla di nuovo in servizio? (Il suo storico di presenze resta intatto; con "Annulla" puoi invece inserirla con un nome differente.)`);
        if (rec) {
          u.al = null;
          delete u.eliminato;
          store.save();
          chiudiModale();
          renderHome();
          alert(`${cognome} ${nome} è stata recuperata e ora è di nuovo in servizio.`);
          return;
        }
      }
      const vuoi = confirm(`Attenzione: in archivio esiste già una persona che si chiama ${cognome} ${nome}.\nSe intendi inserire comunque questa persona, devi nominarla in modo differente. Vuoi continuare?`);
      if (!vuoi) return;
      let tent = prompt(`Cognome e nome differenti (cognome, spazio, poi nome):`, `${cognome} ${nome} (2)`);
      while (tent !== null) {
        const parti = tent.trim().split(/\s+/);
        if (parti.length < 2) {
          alert("Indica cognome e nome separati da uno spazio.");
          tent = prompt(`Cognome e nome differenti (cognome, spazio, poi nome):`, `${cognome} ${nome} (2)`);
          continue;
        }
        const nc = parti[0], nn = parti.slice(1).join(" ");
        if (esisteGia(nc, nn)) {
          alert(`Anche ${parti.join(" ")} esiste già in archivio: scegli un nominativo diverso.`);
          tent = prompt(`Cognome e nome differenti (cognome, spazio, poi nome):`, tent.trim());
          continue;
        }
        cognome = nc; nome = nn;
        break;
      }
      if (tent === null) return;
    }
    const dati = {
      cognome,
      nome,
      grado: f.querySelector('[name="grado"]').value,
      rp: f.querySelector('[name="rp"]').value,
      capoTurno: f.querySelector('[name="capoTurno"]').value,
      autista: f.querySelector('[name="spec-Autista"]').value,
      dal: f.querySelector('[name="dal"]').value || null,
      al: f.querySelector('[name="al"]').value || null,
      spec: Object.fromEntries(SPEC_FIELDS.map(f2 => [f2, f.querySelector(`[name="spec-${f2}"]`).checked ? "Si" : ""])),
    };
    if (id) { dati.id = id; store.updatePerson(dati); }
    else store.addPerson(dati);
    chiudiModale();
    renderHome();
  };
  if (id) $("#fp-elimina").onclick = () => {
    if (confirm("Togliere questa persona dalla compilazione? Le sue presenze restano in archivio e puoi recuperarla dalla finestra Cancella personale.")) {
      store.deletePerson(id);
      chiudiModale();
      renderHome();
    }
  };
}

function apriStorico(id) {
  const s = store.getState();
  const p = s.personale.find(x => x.id === id);
  const righe = (s.rpStorico || []).filter(x => x.p === id)
    .sort((a, b) => (a.dal || "").localeCompare(b.dal || ""));
  $("#form-persona").innerHTML = `
    <h3>Storico RP — ${p.cognome} ${p.nome}</h3>
    <p class="aiuto">RP base attuale: <b>${p.rp}</b>. Le voci qui sotto valgono solo nel loro periodo.</p>
    <table class="mini"><thead><tr><th>RP</th><th>Dal</th><th>Al</th><th></th></tr></thead><tbody>
    ${righe.map((r, i) => `<tr><td>${r.rp}</td><td>${isoToIt(r.dal)}</td><td>${r.al ? isoToIt(r.al) : "in corso"}</td>
      <td><button data-del="${i}" class="distruttivo">Elimina</button></td></tr>`).join("")}
    </tbody></table>
    <div class="azioni-form">
      <button id="fp-nuovo-rp">Nuovo cambio RP definitivo dal…</button>
      <button id="fp-annulla">Chiudi</button>
    </div>`;
  $("#modale").style.display = "flex";
  $("#fp-annulla").onclick = chiudiModale;
  $("#fp-nuovo-rp").onclick = () => {
    const nuovo = prompt(`Nuovo RP per ${p.cognome} ${p.nome} (A1…A8):`, p.rp);
    if (!SLOT.includes(nuovo)) return;
    const dal = prompt("Decorrenza (AAAA-MM-GG), es. primo giorno del mese:", anno() + "-01-01");
    if (!dal || !/^\d{4}-\d{2}-\d{2}$/.test(dal)) return;
    store.cambioRpDefinitivo(id, nuovo, dal);
    chiudiModale();
    renderHome();
  };
  $("#form-persona").querySelectorAll("[data-del]").forEach((b, i) =>
    b.addEventListener("click", () => {
      const r = righe[i];
      const arr = store.getState().rpStorico;
      const j = arr.indexOf(r);
      if (j >= 0) arr.splice(j, 1);
      store.save();
      chiudiModale();
      renderHome();
    }));
}

function chiudiModale() { $("#modale").style.display = "none"; }

function apriCancellaPersona() {
  const s = store.getState();
  const persone = ordinaPersone(s.personale.filter(p => !p.eliminato));
  const cancellate = ordinaPersone(s.personale.filter(p => p.eliminato));
  $("#form-persona").innerHTML = `
    <h3>Cancella personale</h3>
    <p class="aiuto">Le persone selezionate spariscono dalla compilazione: presenze e RP restano in archivio e si possono recuperare qui sotto, togliendo anche il filtro della Home.
    Se invece qualcuno e' solo uscito dal turno (tornerà un giorno), meglio mettergli una data di uscita dal pulsante Modifica.</p>
    <div class="canc-lista">
      ${persone.map(p => `<label class="canc-riga"><input type="checkbox" value="${p.id}"> ${p.cognome} ${p.nome} (${p.grado})</label>`).join("")}
    </div>
    ${cancellate.length ? `<h3 style="margin-top:10px">Recupera una persona cancellata</h3>
    <div class="canc-lista">
      ${cancellate.map(p => `<label class="canc-riga"><button id="rec-${p.id}" class="aiuto-btn">Recupera</button> ${p.cognome} ${p.nome} (${p.grado || ""})</label>`).join("")}
    </div>` : ""}
    <div class="azioni-form">
      <button id="canc-tutti-sel" class="aiuto-btn">Seleziona tutti</button>
      <button id="canc-ok" class="distruttivo">Cancella definitivamente i selezionati</button>
      <button id="fp-annulla">Annulla</button>
    </div>`;
  $("#modale").style.display = "flex";
  $("#fp-annulla").onclick = chiudiModale;
  $("#canc-tutti-sel").onclick = () => {
    const boxes = [...$("#form-persona").querySelectorAll('.canc-lista input[type="checkbox"]')];
    const tuttiGia = boxes.every(b => b.checked);
    boxes.forEach(b => b.checked = !tuttiGia);
  };
  cancellate.forEach(c => { const b = $(`#rec-${c.id}`); if (b) b.onclick = () => { store.recuperaPersona(c.id); chiudiModale(); renderHome(); alert(`${c.cognome} ${c.nome} è stata recuperata e è di nuovo in compilazione.`); }; });
  $("#canc-ok").onclick = () => {
    const selezionati = [...$("#form-persona").querySelectorAll('.canc-lista input[type="checkbox"]:checked')]
      .map(b => b.value);
    if (!selezionati.length) { alert("Nessuna persona selezionata: metti una spunta accanto ai nominativi da cancellare."); return; }
    const nomi = selezionati.map(id => {
      const p = s.personale.find(x => x.id === id);
      return p ? `${p.cognome} ${p.nome}` : "";
    }).filter(Boolean);
    if (confirm(`Confermi la cancellazione di ${nomi.length === 1 ? "1 persona" : nomi.length + " persone"}: ${nomi.join(", ")}? Le loro presenze restano in archivio: potrai recuperarle da questa finestra.`)) {
      for (const id of selezionati) store.deletePerson(id);
      chiudiModale();
      renderHome();
      alert(`Cancellat${nomi.length === 1 ? "a 1 persona" : "e " + nomi.length + " persone"}.`);
    }
  };
}

// gestione del personale di rinforzo esterno (pagina Presenze)
function apriRinforzi() {
  const esterni = store.rinforziAttivi();
  $("#form-persona").innerHTML = `
    <h3>Aggiungi personale di rinforzo</h3>
    <p class="aiuto">Queste persone non fanno parte della sede: la loro riga viene aggiunta in fondo al lenzuolo,
    sotto il personale di base (con una divisione spessa). Non compaiono nell'anagrafica della pagina principale.</p>
    <div class="canc-lista">
      ${esterni.length ? esterni.map(p =>
        `<label class="canc-riga">▸ ${p.cognome} ${p.nome} (RP ${p.rp || "-"})</label>`).join("")
        : `<p class="aiuto">Nessun rinforzo inserito.</p>`}
    </div>
    <div class="griglia-form">
      <label>Cognome<input name="ext-cognome"></label>
      <label>Nome<input name="ext-nome"></label>
      <label>RP (salto turno)<select name="ext-rp">${SLOT.map(a => `<option ${a === "A1" ? "selected" : ""}>${a}</option>`).join("")}</select></label>
    </div>
    <div class="azioni-form">
      <button id="ext-add" class="verde">Aggiungi</button>
      <button id="fp-annulla">Chiudi</button>
    </div>`;
  $("#modale").style.display = "flex";
  $("#fp-annulla").onclick = chiudiModale;
  $("#ext-add").onclick = () => {
    const f = $("#form-persona");
    const cognome = f.querySelector('[name="ext-cognome"]').value.trim();
    const nome = f.querySelector('[name="ext-nome"]').value.trim();
    if (!cognome || !nome) { alert("Cognome e nome sono obbligatori."); return; }
    store.addRinforzo({ cognome, nome, rp: f.querySelector('[name="ext-rp"]').value });
    chiudiModale();
    renderPresenze();
    alert(`Aggiunto ${cognome} ${nome} ai rinforzi.`);
  };
}

function apriRinforziElimina() {
  const esterni = store.rinforziAttivi();
  $("#form-persona").innerHTML = `
    <h3>Elimina personale di rinforzo</h3>
    <p class="aiuto">Rimuove i rinforzi selezionati dal lenzuolo (le loro causali restano in archivio).</p>
    <div class="canc-lista">
      ${esterni.length ? esterni.map(p =>
        `<label class="canc-riga"><input type="checkbox" value="${p.id}"> ▸ ${p.cognome} ${p.nome} (RP ${p.rp || "-"})</label>`).join("")
        : `<p class="aiuto">Nessun rinforzo inserito.</p>`}
    </div>
    <div class="azioni-form">
      <button id="ext-del" class="distruttivo">Elimina i selezionati</button>
      <button id="fp-annulla">Chiudi</button>
    </div>`;
  $("#modale").style.display = "flex";
  $("#fp-annulla").onclick = chiudiModale;
  if (esterni.length) $("#ext-del").onclick = () => {
    const sel = [...$("#form-persona").querySelectorAll(".canc-lista input:checked")].map(b => b.value);
    if (!sel.length) { alert("Nessun rinforzo selezionato: metti una spunta accanto al nominativo da eliminare."); return; }
    const nomi = sel.map(id => { const p = esterni.find(x => x.id === id); return p ? `${p.cognome} ${p.nome}` : ""; }).filter(Boolean);
    if (confirm(`Confermi l'eliminazione di ${nomi.join(", ")}?`)) {
      for (const id of sel) store.deleteRinforzo(id);
      chiudiModale();
      renderPresenze();
      alert(`Eliminat${sel.length === 1 ? "o 1 rinforzo" : "i " + sel.length + " rinforzi"}.`);
    }
  };
}

/* ---------------- STAMPA: un foglio A4 per ogni mese selezionato ---------------- */

function apriStampa() {
  const a = anno();
  $("#form-persona").innerHTML = `
    <h3>Stampa lenzuolo mensile (A4)</h3>
    <p class="aiuto">Spunta i mesi da stampare (anno ${a}): ogni mese viene impaginato su un proprio foglio A4,
    con intestazione, nominativi a sinistra, colonne solo di quel mese e a destra il riepilogo L / L estive / R.</p>
    <div class="canc-lista">
      ${MESI.map((m, i) => `<label class="canc-riga"><input type="checkbox" class="stampa-mese" value="${String(i + 1).padStart(2, "0")}"> ${m} ${a}</label>`).join("")}
    </div>
    <div class="azioni-form">
      <button id="stampa-ok" class="verde">Stampa i mesi selezionati</button>
      <button id="fp-annulla">Annulla</button>
    </div>`;
  $("#modale").style.display = "flex";
  $("#fp-annulla").onclick = chiudiModale;
  $("#stampa-ok").onclick = () => {
    const sel = [...$("#form-persona").querySelectorAll(".stampa-mese:checked")].map(b => b.value);
    if (!sel.length) { alert("Seleziona almeno un mese."); return; }
    chiudiModale();
    stampaMesi(sel);
  };
}

function stampaMesi(mesiSel) {
  const s = store.getState();
  const a = anno();
  const turni = turniAnno(a);
  const cmap = store.mappaCausali(a);
  const inizioAnno = `${a}-01-01`, fineAnno = `${a}-12-31`;
  const persone = ordinaPersone(s.personale.filter(p => (!p.dal || p.dal <= fineAnno) && (!p.al || p.al >= inizioAnno)));
  const esterni = store.rinforziAttivi();
  const extIds = new Set(esterni.map(e => e.id));
  const mesiEstivi = [`${a}-06`, `${a}-07`, `${a}-08`, `${a}-09`];
  let area = document.getElementById("area-stampa");
  if (!area) { area = document.createElement("div"); area.id = "area-stampa"; document.body.appendChild(area); }
  let html = "";
  for (const mm of mesiSel) {
    const mese = `${a}-${mm}`;
    const turniMese = turni.filter(t => t.month === mese);
    let h = `<div class="foglio-stampa"><h2>Turnario TA — Portogruaro — Presenze ${MESI[Number(mm) - 1]} ${a}</h2>
      <table><thead><tr><th>Persona</th><th>Grado</th><th>Aut</th><th>RP</th>
      ${turniMese.map(t => `<th>${Number(t.date.slice(8))} ${t.phase} ${t.slot}</th>`).join("")}
      <th>L</th><th>L estive</th><th>R</th></tr></thead><tbody>`;
    for (const p of [...persone, ...esterni]) {
      const isExt = extIds.has(p.id);
      let totL = 0, totR = 0, totLE = 0;
      h += `<tr><td class="nome">${isExt ? "▸ " : ""}${p.cognome} ${p.nome}</td><td>${p.grado || ""}</td><td>${p.autista || ""}</td><td>${isExt ? (p.rp || "") : rpEffettivo(s, p.id, mese + "-01")}</td>`;
      for (const t of turniMese) {
        let v = isExt ? (cmap[cellKey(p.id, t.date)] || "") : valoreCella(s, p, t, cmap);
        if (isExt && !v && p.rp && t.slot === p.rp) v = "RP";
        if (!isExt) {
          const c = cmap[cellKey(p.id, t.date)] || "";
          if (c === "L") { totL++; if (mesiEstivi.includes(mese)) totLE++; }
          if (c === "R") totR++;
        }
        h += `<td class="v-${v}">${v === "RP" ? "RP" : v}</td>`;
      }
      h += `<td>${totL}</td><td>${totLE}</td><td>${totR}</td></tr>`;
    }
    // righe di conteggio come nel lenzuolo: PERSONALE IN TURNO e AUTISTI 3°/4° in sede
    const tutti = [...persone, ...esterni];
    const righeConteggio = [
      { etichetta: "PERSONALE IN TURNO", fn: (p, t) => presentePersona(s, p, t, cmap, extIds), critico: null },
      { etichetta: "AUTISTI 3°/4° IN SEDE",
        fn: (p, t) => (p.autista === "3°" || p.autista === "4°") && presenteSedePersona(s, p, t, cmap, extIds),
        critico: (n, tot) => SOGLIA_AUTISTI_MIN != null && tot > 0 && n < SOGLIA_AUTISTI_MIN },
    ];
    for (const rc of righeConteggio) {
      let h2 = `<tr class="conteggio"><td colspan="4">${rc.etichetta}</td>`;
      for (const t of turniMese) {
        let n = 0, tot = 0;
        for (const p of tutti) { if (attivoIn(p, t.date)) { tot++; if (rc.fn(p, t)) n++; } }
        const crit = rc.critico ? rc.critico(n, tot) : false;
        h2 += `<td class="${crit ? "critico" : ""}">${n}</td>`;
      }
      h2 += `<td colspan="3"></td></tr>`;
      h += h2;
    }
    h += "</tbody></table></div>";
    html += h;
  }
  area.innerHTML = html;
  window.print();
}

function apriCambioRp() {
  const s = store.getState();
  const persone = ordinaPersone(s.personale.filter(p => !p.eliminato));
  $("#form-persona").innerHTML = `
    <h3>Cambio RP (salto turno)</h3>
    <p class="aiuto">Cambio definitivo con decorrenza: da quella data la persona segue il nuovo salto turno.
    Per un cambio che vale solo per un mese, apri la pagina Presenze e clicca la colonna RP del mese.</p>
    <label class="campo">Persona
      <select id="rp-pers">${persone.map(p => `<option value="${p.id}">${p.cognome} ${p.nome} — RP attuale ${p.rp}</option>`).join("")}</select>
    </label>
    <label class="campo">Nuovo RP
      <select id="rp-nuovo">${SLOT.map(a => `<option>${a}</option>`).join("")}</select>
    </label>
    <label class="campo">Decorrenza (primo giorno col nuovo RP)
      <input type="date" id="rp-dal" value="${anno()}-01-01">
    </label>
    <label class="campo solo-lettura">RP attuale della persona selezionata: <b id="rp-attuale"></b></label>
    <div class="azioni-form">
      <button id="rp-ok">Applica cambio RP</button>
      <button id="fp-annulla">Annulla</button>
    </div>
    <details><summary>Storia dei cambi</summary><div id="rp-storia"></div></details>`;
  $("#modale").style.display = "flex";
  $("#fp-annulla").onclick = chiudiModale;
  const mostra = () => {
    const id = $("#rp-pers").value;
    const p = s.personale.find(x => x.id === id);
    $("#rp-attuale").textContent = p ? rpEffettivo(s, id, todayIso()) + " (base " + p.rp + ")" : "";
    $("#rp-storia").innerHTML = (s.rpStorico || []).filter(x => x.p === id)
      .map(x => `<p class="aiuto">${x.rp} — dal ${isoToIt(x.dal)} al ${x.al ? isoToIt(x.al) : "in corso"}</p>`)
      .join("") || "<p class=\"aiuto\">Nessun cambio registrato per questa persona.</p>";
  };
  $("#rp-pers").addEventListener("change", mostra);
  mostra();
  $("#rp-ok").onclick = () => {
    const id = $("#rp-pers").value;
    const nuovo = $("#rp-nuovo").value;
    const dal = $("#rp-dal").value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dal)) { alert("Decorrenza non valida."); return; }
    store.cambioRpDefinitivo(id, nuovo, dal);
    chiudiModale();
    renderHome();
    alert("RP aggiornato.");
  };
}

function esporta() {
  $("#form-persona").innerHTML = `
    <h3>Esporta</h3>
    <p class="aiuto"><b>Esporta Excel</b>: il foglio Presenze dell'anno selezionato in alto
    (file .xml apribile da Excel con il lenzuolo, le causali e le righe di conteggio).
    <b>Copia di sicurezza JSON</b>: il backup completo di tutto l'archivio, da usare con Importa
    e da tenere al sicuro (anche su una cartella di rete, se esiste).</p>
    <h4>Mesi da includere nell'Excel (anno ${anno()})</h4>
    <div class="canc-lista">
      ${MESI.map((m, i) => `<label class="canc-riga"><input type="checkbox" class="exp-mese" value="${String(i + 1).padStart(2, "0")}" checked> ${m} ${anno()}</label>`).join("")}
    </div>
    <p class="aiuto">La copia di sicurezza JSON resta sempre completa (tutti i mesi).</p>
    <div class="azioni-form">
      <button id="exp-ok" class="verde">Esporta Excel</button>
      <button id="exp-json">Copia di sicurezza JSON</button>
      <button id="fp-annulla">Chiudi</button>
    </div>`;
  $("#modale").style.display = "flex";
  $("#fp-annulla").onclick = chiudiModale;
  $("#exp-ok").onclick = () => {
    const sel = [...$("#form-persona").querySelectorAll(".exp-mese:checked")].map(b => b.value);
    if (!sel.length) { alert("Seleziona almeno un mese per l'export Excel."); return; }
    const xml = esportaExcel(sel);
    const blob = new Blob([xml], { type: "application/xml" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `turnario-pg-${anno()}-presenze.xml`;
    a.click();
    chiudiModale();
  };
  $("#exp-json").onclick = () => {
    const blob = new Blob([store.exportJson()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `turnario-pg-backup-${todayIso()}.json`;
    a.click();
    store.segnaBackupFatto();
    aggiornaPromemoriaBackup();
    chiudiModale();
  };
}

/* ---- esportazione Excel (XML nativo di Excel, nessuna libreria) ---- */

function xmlEsc(t) {
  return String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function grpcell(v) {
  const isNum = typeof v === "number";
  return `<Cell><Data ss:Type="${isNum ? "Number" : "String"}">${xmlEsc(v)}</Data></Cell>`;
}

function esportaExcel(mesiSel) {
  const s = store.getState();
  const a = anno();
  const turniAll = turniAnno(a);
  // solo i mesi selezionati (default: tutto l'anno)
  const turni = (mesiSel && mesiSel.length) ? turniAll.filter(t => mesiSel.includes(t.month.slice(5))) : turniAll;
  const cmap = store.mappaCausali(a);
  const oggi = todayIso();
  const mesi = [];
  for (const t of turni) {
    let g = mesi.find(m => m.mese === t.month);
    if (!g) { g = { mese: t.month, turni: [] }; mesi.push(g); }
    g.turni.push(t);
  }

  const righe = [];
  // testata: mesi
  righe.push(["Persona", "Grado", "Aut", ...mesi.flatMap(g => [g.mese, ...g.turni.map(() => "")]), "L", "L estive", "R"]);
  righe.push(["", "", "", ...mesi.flatMap(g => ["RP"].concat(g.turni.map(t => Number(t.date.slice(8))))), "", "", ""]);
  righe.push(["", "", "", ...mesi.flatMap(g => [""].concat(g.turni.map(t => t.phase))), "", "", ""]);
  righe.push(["", "", "", ...mesi.flatMap(g => [""].concat(g.turni.map(t => t.slot))), "", "", ""]);
  const inizioAnno = `${a}-01-01`, fineAnno = `${a}-12-31`;
  let personeVisibili = ordinaPersone(s.personale.filter(p => (!p.dal || p.dal <= fineAnno) && (!p.al || p.al >= inizioAnno)));
  if (soloAttivi) personeVisibili = personeVisibili.filter(p => attivoIn(p, oggi));
  for (const p of personeVisibili) {
    const riga = [`${p.cognome} ${p.nome}`, p.grado || "", p.autista || ""];
    let totL = 0, totR = 0, totLE = 0;
    const mesiEstivi = [`${a}-06`, `${a}-07`, `${a}-08`, `${a}-09`];
    for (const g of mesi) {
      riga.push(rpEffettivo(s, p.id, g.mese + "-01"));
      for (const t of g.turni) {
        const v = valoreCella(s, p, t, cmap);
        riga.push(v === "RP" ? "RP" : v);
        if (!attivoIn(p, t.date)) continue;
        const c = cmap[cellKey(p.id, t.date)] || "";
        if (c === "L") { totL++; if (mesiEstivi.includes(g.mese)) totLE++; }
        if (c === "R") totR++;
      }
    }
    riga.push(totL, totLE, totR);
    righe.push(riga);
  }
  // personale di rinforzo esterno, in coda con riga divisoria
  const esterni = store.rinforziAttivi();
  const extIds = new Set(esterni.map(e => e.id));
  const tutti = [...personeVisibili, ...esterni];
  if (esterni.length) righe.push(["--- Personale di rinforzo ---"]);
  for (const p of esterni) {
    const riga = [`${p.cognome} ${p.nome}`, "", ""];
    for (const g of mesi) {
      riga.push(p.rp || "");
      for (const t of g.turni) {
        let v = cmap[cellKey(p.id, t.date)] || "";
        if (!v && p.rp && t.slot === p.rp) v = "RP";
        riga.push(v === "RP" ? "RP" : v);
      }
    }
    riga.push("", "", "");
    righe.push(riga);
  }
  // righe di conteggio: solo le due previste per Portogruaro
  const ctr = [
    ["PERSONALE IN TURNO", (p, t) => presentePersona(s, p, t, cmap, extIds)],
    ["AUTISTI 3°/4° IN SEDE", (p, t) => (p.autista === "3°" || p.autista === "4°") && presenteSedePersona(s, p, t, cmap, extIds)],
  ];
  for (const [lbl, fn] of ctr) {
    const riga = [lbl, "", ""];
    for (const g of mesi) {
      riga.push("");
      for (const t of g.turni) {
        let n = 0;
        for (const p of tutti) if (attivoIn(p, t.date) && fn(p, t)) n++;
        riga.push(n);
      }
    }
    riga.push("", "", "");
    righe.push(riga);
  }

  const righeXml = righe.map(r => `<Row>${r.map(v => grpcell(v)).join("")}</Row>`).join("");
  return `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="rp"><Font ss:Bold="1"/></Style>
 </Styles>
<Worksheet ss:Name="Presenze"><Table>${righeXml}</Table></Worksheet>
</Workbook>`;
}

function importa(e) {
  const file = e.target.files[0];
  if (!file) return;
  file.text().then(t => {
    try {
      store.importJson(t);
      alert("Dati importati correttamente.");
      render();
    } catch (err) {
      alert("Import fallito: " + err.message);
    }
  });
  e.target.value = "";
}

/* ---------------- PRESENZE: il lenzuolo ---------------- */

let soloAttivi = true;
let soloAttiviHome = true;
const evidenziati = new Set();   // righe evidenziate nel lenzuolo (per sessione)

function renderPresenze() {
  const s = store.getState();
  const a = anno();
  const turni = turniAnno(a);
  const cmap = store.mappaCausali(a);
  $("#presenze-anno").textContent = a;

  // persone da mostrare: tutte quelle che hanno avuto a che fare con l'anno,
  // oppure "solo attivi" (default) per la compilazione corrente
  const inizioAnno = `${a}-01-01`, fineAnno = `${a}-12-31`;
  let persone = ordinaPersone(s.personale.filter(p => {
    const maiAttivo = (!p.dal || p.dal <= fineAnno) && (!p.al || p.al >= inizioAnno);
    const attivoOra = attivoIn(p, todayIso());
    return soloAttivi ? (maiAttivo && attivoOra) : maiAttivo;
  }));
  // personale di rinforzo esterno: righe sotto il personale di sede
  const esterni = store.rinforziAttivi();
  const extIds = new Set(esterni.map(e => e.id));
  const tutti = [...persone, ...esterni];

  // gruppi mensili
  const mesi = [];
  for (const t of turni) {
    let g = mesi.find(m => m.mese === t.month);
    if (!g) { g = { mese: t.month, turni: [] }; mesi.push(g); }
    g.turni.push(t);
  }

  // intestazione: 4 righe di testa (mese | RP+giorni | fase | slot)
  const tb = $("#lenzuolo");
  let html = "<thead>";
  html += `<tr><th class="stick1" rowspan="4">Persona</th><th class="stick2" rowspan="4">Grado</th><th class="stick3" rowspan="4">Aut</th>`;
  for (const g of mesi) html += `<th class="mese" colspan="${g.turni.length + 1}" data-mese="${g.mese}">${MESI[Number(g.mese.slice(5)) - 1].toUpperCase()}</th>`;
  html += `<th class="tot" colspan="3">TOT.</th></tr>`;

  html += "<tr>" + mesi.map(g => `<th class="hcell rpm">RP</th>` + g.turni.map(t => `<th class="hcell">${Number(t.date.slice(8))}</th>`).join("")).join("") + totHead(["L", "L estive", "R"]) + "</tr>";

  html += "<tr>" + mesi.map(g => `<th class="hcell rpm"></th>` + g.turni.map(t => `<th class="hcell fase" style="background:${SLOT_COLOR[t.slot]}">${t.phase}</th>`).join("")).join("") + `<th class="hcell tot" colspan="3"></th></tr>`;

  html += "<tr>" + mesi.map(g => `<th class="hcell rpm"></th>` + g.turni.map(t => `<th class="hcell slot" style="background:${SLOT_COLOR[t.slot]}">${t.slot}</th>`).join("")).join("") + `<th class="hcell tot" colspan="3"></th></tr>`;
  html += "</thead>";

  // corpo
  html += "<tbody>";
  for (const p of persone) {
    html += `<tr class="${attivoIn(p, todayIso()) ? "" : "gray"}${evidenziati.has(p.id) ? " evidenziata" : ""}">`;
    html += `<td class="stick1 nome" data-nome="${p.id}" title="Clicca per assegnare una causale su un periodo">${p.cognome} ${p.nome}<button class="evid-riga" data-evid="${p.id}" title="Evidenzia tutta la riga">${evidenziati.has(p.id) ? "▾" : "▸"}</button></td>`;
    html += `<td class="stick2">${p.grado || ""}</td>`;
    html += `<td class="stick3">${p.autista || ""}</td>`;
    for (const g of mesi) {
      const rpMese = rpEffettivo(s, p.id, g.mese + "-01");
      const ex = (s.exceptions || []).find(e => e.p === p.id && e.mese === g.mese);
      html += `<td class="rpmese ${ex ? "eccezione" : ""}" data-eccez="${p.id}|${g.mese}" title="RP del mese — clicca per cambiarlo solo per questo mese">${rpMese}</td>`;
      for (const t of g.turni) {
        const v = valoreCella(s, p, t, cmap);
        html += `<td class="cella v-${v} col${t.slot} ${attivoIn(p, t.date) ? "" : "gray"}" data-cella="${p.id}|${t.date}" data-info="${t.date} ${t.phase} ${t.slot}">${v === "RP" ? "RP" : v}</td>`;
      }
    }
    const tot = {};
    for (const c of ["L", "R"]) {
      tot[c] = (s.causali?.[a] || []).filter(x => x.p === p.id && x.c === c).length;
    }
    const mesiEstivi = [`${a}-06`, `${a}-07`, `${a}-08`, `${a}-09`];
    tot["L estive"] = (s.causali?.[a] || []).filter(x => x.p === p.id && x.c === "L" && mesiEstivi.includes((x.d || "").slice(0, 7))).length;
    html += ["L", "L estive", "R"].map(k => {
      const cls = k === "L estive" ? (tot[k] > 8 ? " tot estive critico" : " tot estive") : " tot";
      return `<td class="${cls.trim()}">${tot[k]}</td>`;
    }).join("");
    html += "</tr>";
  }
  // righe dei rinforzi esterni, sotto il personale di sede (divisione spessa)
  esterni.forEach((p, i) => {
    html += `<tr class="${i === 0 && persone.length ? "rinforzo-sep" : ""}">`;
    html += `<td class="stick1 nome">▸ ${p.cognome} ${p.nome}</td>`;
    html += `<td class="stick2"></td><td class="stick3"></td>`;
    for (const g of mesi) {
      html += `<td class="rpmese" title="RP del rinforzo">${p.rp || ""}</td>`;
      for (const t of g.turni) {
        let v = cmap[cellKey(p.id, t.date)] || "";
        if (!v && p.rp && t.slot === p.rp) v = "RP";
        html += `<td class="cella v-${v} col${t.slot}" data-cella="${p.id}|${t.date}" data-info="${t.date} ${t.phase} ${t.slot}">${v === "RP" ? "RP" : v}</td>`;
      }
    }
    html += `<td class="tot" colspan="3"></td></tr>`;
  });
  // righe di conteggio in basso: solo PERSONALE IN TURNO e AUTISTI 3°/4° in sede
  html += `<tr class="effettivi"><td class="stick1" colspan="3">PERSONALE IN TURNO</td>`;
  for (const g of mesi) {
    html += `<td class="rpmese"></td>`;
    for (const t of g.turni) {
      let n = 0;
      for (const p of tutti) if (attivoIn(p, t.date) && presentePersona(s, p, t, cmap, extIds)) n++;
      html += `<td class="num">${n}</td>`;
    }
  }
  html += `<td class="tot" colspan="3"></td></tr>`;
  const righeConteggio = [
    { etichetta: "AUTISTI 3°/4° IN SEDE",
      filtro: (p, t) => (p.autista === "3°" || p.autista === "4°") && presenteSedePersona(s, p, t, cmap, extIds),
      // soglia decisa col committente (minori di 2 -> rosso + banner)
      critico: (n) => SOGLIA_AUTISTI_MIN != null && n < SOGLIA_AUTISTI_MIN,
      motivo: `autisti 3°/4° in sede sotto ${SOGLIA_AUTISTI_MIN}` },
  ];
  const criticita = {};   // data -> [motivi]
  for (const riga of righeConteggio) {
    html += `<tr class="effettivi ${riga.classe || ""}"><td class="stick1" colspan="3">${riga.etichetta}</td>`;
    for (const g of mesi) {
      html += `<td class="rpmese"></td>`;
      for (const t of g.turni) {
        let n = 0, personeTurno = 0;
        for (const p of tutti) {
          if (!attivoIn(p, t.date)) continue;
          personeTurno++;
          if (riga.filtro(p, t)) n++;
        }
        let crit = false;
        if (riga.critico && personeTurno > 0) crit = riga.critico(n, personeTurno);
        if (crit) (criticita[t.date] = criticita[t.date] || []).push(riga.motivo);
        html += `<td class="num ${crit ? "critico" : ""}">${n}</td>`;
      }
    }
    html += `<td class="tot" colspan="3"></td></tr>`;
  }
  html += "</tbody>";
  // avviso delle criticita' future (dopo oggi), chiudibile con la x
  criticitaStato = criticita;
  aggiornaAvvisoCriticita(a);
  tb.innerHTML = html;

  // interazione celle
  tb.querySelectorAll("[data-cella]").forEach(td => td.addEventListener("click", () => {
    const [pid, date] = td.dataset.cella.split("|");
    menuCausale(td, pid, date);
  }));
  // nota al passaggio del mouse (dopo una pausa): riepilogo delle azioni sulla cella
  tb.querySelectorAll("[data-cella]").forEach(td => {
    let timer = null;
    td.addEventListener("mouseenter", () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => { timer = null; mostraNotaCella(td); }, 500);
    });
    td.addEventListener("mouseleave", () => {
      if (timer) { clearTimeout(timer); timer = null; }
      nascondiNotaCella();
    });
  });
  tb.querySelectorAll("[data-eccez]").forEach(td => td.addEventListener("click", () => {
    const [pid, mese] = td.dataset.eccez.split("|");
    menuEccezioneRp(td, pid, mese);
  }));
  tb.querySelectorAll("[data-evid]").forEach(b => b.addEventListener("click", (e) => {
    e.stopPropagation();
    const id = b.dataset.evid;
    if (evidenziati.has(id)) evidenziati.delete(id); else evidenziati.add(id);
    renderPresenze();
  }));
  tb.querySelectorAll("[data-nome]").forEach(td => td.addEventListener("click", () => {
    menuNomeCausale(td, td.dataset.nome);
  }));
  tb.querySelectorAll("th[data-mese]").forEach(th => th.addEventListener("click", () => {
    th.scrollIntoView({ behavior: "smooth", inline: "start", block: "start" });
  }));
}

let avvisoChiuso = false;          // chiuso con la x dall'utente
let avvisoDaCausale = false;       // il banner appare solo dopo l'inserimento di una causale
let criticitaStato = {};           // data -> [motivi], ricalcolato a ogni render del lenzuolo

function aggiornaAvvisoCriticita(annoSel) {
  const box = $("#avviso-criticita");
  if (!box) return;
  const nascondi = () => { box.setAttribute("hidden", ""); box.style.display = "none"; };
  if (avvisoChiuso || !avvisoDaCausale) { nascondi(); return; }
  const oggi = todayIso();
  const future = Object.keys(criticitaStato).filter(d => d > oggi).sort();
  if (!future.length) { nascondi(); return; }
  const lista = future.map(d => {
    const [aaa, mm, gg] = d.split("-");
    return `<li><b>${gg}/${mm}/${aaa}</b> — ${criticitaStato[d].join("; ")}</li>`;
  }).join("");
  box.innerHTML = `<div class="avviso-testo">
      <b>Attenzione — criticità future (${annoSel}):</b>
      <ul>${lista}</ul>
    </div>
    <button id="avviso-chiudi" title="Chiudi">×</button>`;
  box.removeAttribute("hidden");
  box.style.display = "flex";
  $("#avviso-chiudi").onclick = () => {
    avvisoChiuso = true;
    nascondi();
  };
}

function totHead(labels) {
  return labels.map(l => `<th class="hcell ${l === "L estive" ? "estive" : ""}">${l}</th>`).join("");
}

function menuCausale(anchor, pid, date) {
  chiudiMenu();
  const menu = document.createElement("div");
  menu.className = "menu-causale";
  menu.style.left = Math.min(anchor.getBoundingClientRect().left, window.innerWidth - 180) + "px";
  menu.style.top = anchor.getBoundingClientRect().bottom + window.scrollY + 2 + "px";
  const opzioni = ["", ...Object.keys(CAUSALI).filter(c => c !== "RP")];
  menu.innerHTML = opzioni.map(c =>
    `<button data-c="${c}">${c === "" ? "▪ vuoto (in turno)" : c + " — " + CAUSALI[c].label}</button>`).join("");
  document.body.appendChild(menu);
  menu.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    store.setCausale(anno(), pid, date, b.dataset.c);
    chiudiMenu();
    avvisoDaCausale = true; avvisoChiuso = false;
    renderPresenze();
  });
}

function menuEccezioneRp(anchor, pid, mese) {
  chiudiMenu();
  const menu = document.createElement("div");
  menu.className = "menu-causale";
  const r = anchor.getBoundingClientRect();
  menu.style.left = Math.min(r.left, window.innerWidth - 200) + "px";
  menu.style.top = (r.bottom + window.scrollY + 2) + "px";
  menu.innerHTML = `<p class="menu-titolo">RP di ${MESI[Number(mese.slice(5)) - 1]} — solo per questo mese</p>` +
    SLOT.map(a => `<button data-rp="${a}">${a}</button>`).join("") +
    `<button data-rp="" class="ripristina">Rimuovi eccezione (torna all'RP definitivo)</button>`;
  document.body.appendChild(menu);
  menu.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-rp]");
    if (!b) return;
    store.setEccezioneMese(pid, mese, b.dataset.rp || null);
    chiudiMenu();
    renderPresenze();
  });
}

// assegna una causale su un periodo, dal menu sulla cella del nome
function menuNomeCausale(anchor, pid) {
  chiudiMenu();
  const menu = document.createElement("div");
  menu.className = "menu-causale";
  const r = anchor.getBoundingClientRect();
  menu.style.left = Math.min(r.left, window.innerWidth - 320) + "px";
  menu.style.top = (r.bottom + window.scrollY + 2) + "px";
  menu.innerHTML = `<p class="menu-titolo">Causale per un periodo — ${anchor.textContent.trim()}</p>
    <label class="menu-campo">Causale
      <select id="nome-causale">
        ${Object.keys(CAUSALI).filter(c => c !== "RP").map(c =>
          `<option value="${c}">${c} — ${CAUSALI[c].label}</option>`).join("")}
        <option value="">▪ vuota (cancella le causali del periodo)</option>
      </select></label>
    <label class="menu-campo">Data di inizio (calendario)
      <input type="date" id="nome-causale-da" value="${todayIso().startsWith(anno()) ? todayIso() : anno() + "-01-01"}"></label>
    <label class="menu-campo">Turni consecutivi
      <input type="number" id="nome-causale-qta" min="1" step="1" value="1"></label>
    <button id="nome-causale-ok">Applica</button><button id="nome-causale-annulla" class="ripristina">Annulla</button>`;
  document.body.appendChild(menu);
  $("#nome-causale-annulla").onclick = chiudiMenu;
  $("#nome-causale-ok").onclick = () => {
    const codice = $("#nome-causale").value;
    const a = anno();
    const turni = turniAnno(a);
    const da = $("#nome-causale-da").value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(da)) { alert("Data non valida."); return; }
    const nTurni = parseInt($("#nome-causale-qta").value, 10);
    if (!Number.isFinite(nTurni) || nTurni < 1) { alert("Il numero di turni deve essere almeno 1."); return; }
    // primo turno che cade alla data indicata o dopo
    let i0 = turni.findIndex(t => t.date >= da);
    if (i0 < 0) { chiudiMenu(); alert("Nessun turno a partire da quella data (fine anno)."); return; }
    if (i0 + nTurni > turni.length) { chiudiMenu(); alert(`Da quella data restano solo ${turni.length - i0} turni: riprova con un numero piu' basso.`); return; }
    for (let i = i0; i < i0 + nTurni; i++) store.setCausale(a, pid, turni[i].date, codice);
    chiudiMenu();
    const fino = turni[i0 + nTurni - 1];
    avvisoDaCausale = true; avvisoChiuso = false;
    alert(`Causale "${codice || "rimossa"}" su ${nTurni} turn${nTurni === 1 ? "o" : "i"}: da ${turni[i0].date} a ${fino.date}.`);
    renderPresenze();
  };
}

function chiudiMenu() {
  document.querySelectorAll(".menu-causale").forEach(m => m.remove());
}

// "finestra note" della cella: info giorno + storico azioni con data/ora
function mostraNotaCella(td) {
  nascondiNotaCella();
  const [pid, date] = td.dataset.cella.split("|");
  const log = store.storicoCella(anno(), pid, date);
  const nota = document.createElement("div");
  nota.className = "nota-cella";
  const r = td.getBoundingClientRect();
  nota.style.left = Math.min(r.left + window.scrollX, window.innerWidth - 340) + "px";
  nota.style.top = (r.bottom + window.scrollY + 4) + "px";
  const righe = log.length
    ? log.slice().reverse().map(a => {
        const quando = new Date(a.t).toLocaleString("it-IT", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
        const cosa = a.c === "" ? "tolto (cella vuota)" : `messa ${a.c}${CAUSALI[a.c] ? " — " + CAUSALI[a.c].label : ""}`;
        return `<div class="nota-riga"><b>${quando}</b> — ${cosa}</div>`;
      }).join("")
    : `<div class="nota-riga">nessuna azione registrata</div>`;
  nota.innerHTML = `<div class="menu-titolo">${isoToIt(date)} — ${td.dataset.info || ""}</div>${righe}`;
  document.body.appendChild(nota);
}

function nascondiNotaCella() {
  document.querySelectorAll(".nota-cella").forEach(n => n.remove());
}

document.addEventListener("click", (e) => {
  if (!e.target.closest(".menu-causale") && !e.target.closest("[data-cella]") &&
      !e.target.closest("[data-eccez]") && !e.target.closest("[data-nome]")) chiudiMenu();
  if (!e.target.closest(".nota-cella") && !e.target.closest("[data-cella]")) nascondiNotaCella();
});

// toggle "solo attivi"
export function bindPresenze() {
  document.addEventListener("change", (e) => {
    if (e.target.id === "solo-attivi") {
      soloAttivi = e.target.checked;
      renderPresenze();
    }
    if (e.target.id === "solo-attivi-home") {
      soloAttiviHome = e.target.checked;
      renderHome();
    }
  });
}
