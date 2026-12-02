// Configurazione dell'applicazione.
// Le due costanti APP_VERSION e la CACHE in sw.js vanno aggiornate insieme
// a ogni modifica importante (il collaudo statico verifica la coppia).
export const APP_VERSION = "1.8.0";

// Anno di default al primo avvio (cambiabile in alta pagina e memorizzato).
// PROVVISORIO: da confermare col committente (a Mestre e' 2027).
export const ANNO_DEFAULT = 2027;

// Ancora del calendario perenne. PROVVISORIA, da confermare col committente
// contro il lenzuolo Excel di Portogruaro (a Mestre, verificata: 2026-09-01 = D A3).
export const ANCHOR_DATE = "2026-09-01";
export const ANCHOR_SLOT = 3;      // A3
export const ANCHOR_PHASE = "D";

// Causali disponibili nelle celle del lenzuolo.
// "RP" non viene digitata: la app la calcola dal salto turno.
// Elenco Portogruaro deciso col committente: L, Mis, M, R, 1, 2, A1, A2, RP.
// Nessuna causale SO: la Sala Operativa non esiste in questa versione.
export const CAUSALI = {
  "1": { label: "Vigile prima",   colore: "#f8bbd0" },
  "2": { label: "Vigile botte",   colore: "#e1bee7" },
  A1:  { label: "Autista prima",  colore: "#ffe082" },
  A2:  { label: "Autista botte",  colore: "#ffcc80" },
  L:   { label: "Licenza",              colore: "#2e7d32" },
  Mis: { label: "Missione",             colore: "#1565c0" },
  M:   { label: "Malattia",             colore: "#c62828" },
  R:   { label: "Rinforzo",             colore: "#00838f" },
  RM:  { label: "Rinforzo Mestre",      colore: "#283593" },
  RP:  { label: "Riposo (salto turno)", colore: "#694100" },
};

// Causali "neutre": marcano un servizio (prima/botte) ma NON alterano alcun
// conteggio: la persona resta contata come se la cella fosse vuota.
export const CAUSALI_NEUTRE = ["1", "2", "A1", "A2"];

// Soglia di allarme della riga "AUTISTI 3°/4° IN SEDE" a fondo lenzuolo:
// sotto il valore la cella diventa rossa e scatta il banner delle criticita'.
// Deciso col committente: allarme quando gli autisti presenti sono minori di 2.
export const SOGLIA_AUTISTI_MIN = 2;

// Promemoria copia di sicurezza: se l'ultimo backup JSON e' piu' vecchio di
// queste settimane, la pagina principale lo segnala. N da confermare col committente.
export const BACKUP_PROMEMORIA_SETTIMANE = 4;

// Colori dei salti turno — ripresi dal foglio Excel "Presenze" (Mestre).
export const SLOT = ["A1","A2","A3","A4","A5","A6","A7","A8"];
export const SLOT_COLOR = {
  A1: "#aecf00",
  A2: "#fec715",
  A3: "#83caff",
  A4: "#ff9999",
  A5: "#ffd37a",
  A6: "#c9b3ff",
  A7: "#7ad3c0",
  A8: "#bfbfbf",
};

export const GRADI = ["VF","VE","VC","CS","CSE","CR","CRE"];
// Ordine di visualizzazione dei nominativi (prima i gradi apicali, poi CS, VC, VE, VF).
// Dentro lo stesso grado resta l'ordine di inserimento.
export const GRADO_ORDER = ["CSE","CR","CRE","CS","VC","VE","VF"];
export const AUTISTA = ["1°","2°","3°","4°"];   // la riga AUTISTI del lenzuolo conta solo 3° e 4°
// SO115 rimossa: niente Sala Operativa in Portogruaro.
export const SPEC_FIELDS = ["AS","AG","PN","NBCR","SFA","SA","USAR","TAS1","TAS2","SAF"];

export const MESI = ["Gennaio","Febbraio","Marzo","Aprile","Maggio","Giugno",
                     "Luglio","Agosto","Settembre","Ottobre","Novembre","Dicembre"];
