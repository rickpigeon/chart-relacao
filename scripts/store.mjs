/**
 * Chart de Relação: storage. One world setting `dados` holds the whole chart:
 *   { v, title, houses: [house], npcs: [npc], links: [link], party: { name, members, notes } }
 * Only the GM writes it. A player's note goes to the active GM through a query (CONFIG.queries).
 * An empty setting means "the chart as it comes", so players see it before the GM saves anything.
 * World settings reach every client: someone digging in the browser console could read hidden NPCs.
 * The window never shows them to players.
 */
import {
  DIRS, KIND_KEYS, MODULE_ID, MODULE_TITLE, NEUTRAL_ID, PARTY_ID, QUERY_NOTE, REP_MAX, REP_MIN, SOCKET, STATE_KEYS, clamp, hexColor
} from "./constants.mjs";
import { ADDED_IN_V2, DEFAULT_HOUSES, DEFAULT_LINKS, DEFAULT_NPCS, DEFAULT_TITLE } from "./data.mjs";

/** Version of the stored chart. 2 (module 1.1.0): reputation, imgX and the 11 NPCs added later. */
export const DATA_VERSION = 2;
const REP_LOG_MAX = 40;
import { EMBLEM_KEYS } from "./emblems.mjs";

export function registerSettings() {
  game.settings.register(MODULE_ID, "dados", { scope: "world", config: false, type: Object, default: {} });
  game.settings.register(MODULE_ID, "silhueta", {
    name: "Sombra dos desconhecidos",
    hint: "Como os jogadores veem um NPC desconhecido. \"Retrato escurecido\" usa o próprio retrato apagado (dá para adivinhar o formato). \"Silhueta genérica\" mostra a mesma sombra para todos.",
    scope: "world", config: true, type: String, default: "sombra",
    choices: { sombra: "Retrato escurecido", generica: "Silhueta genérica" }
  });
  game.settings.register(MODULE_ID, "avisar", {
    name: "Avisar quando um contato é revelado",
    hint: "Quando o mestre torna um NPC conhecido, os jogadores recebem um aviso e o retrato acende no chart.",
    scope: "world", config: true, type: Boolean, default: true
  });
  game.settings.register(MODULE_ID, "avisarReputacao", {
    name: "Avisar quando a reputação muda",
    hint: "Quando o mestre sobe ou desce a reputação do grupo com uma casa, os jogadores recebem um aviso e a barra da casa acende no chart.",
    scope: "world", config: true, type: Boolean, default: true
  });
}

export const setting = (key, fallback) => {
  try {
    return game.settings.get(MODULE_ID, key);
  } catch {
    return fallback;
  }
};

/* -------------------------------------------- */
/*  Normalization                               */
/* -------------------------------------------- */

const text = (v, max = 2000) => String(v ?? "").replace(/\r\n?/g, "\n").trim().slice(0, max);
const bool = v => v === true || v === "true" || v === "on" || v === 1;
const id = v => text(v, 64).replace(/[^\w-]/g, "") || foundry.utils.randomID();
const finite = v => Number.isFinite(Number(v)) && v !== null && v !== "" ? Number(v) : null;

export function normalizeNote(raw = {}) {
  return {
    id: id(raw.id),
    uid: text(raw.uid, 64),
    autor: text(raw.autor, 60) || "?",
    cor: hexColor(raw.cor, "#c9b27a"),
    texto: text(raw.texto, 1500),
    t: Number(raw.t) || Date.now(),
    ed: Number(raw.ed) || 0
  };
}

const notes = raw => (Array.isArray(raw) ? raw : []).map(normalizeNote).filter(n => n.texto).slice(-80);

const repValue = v => clamp(Math.round(Number(v)) || 0, REP_MIN, REP_MAX);

export function normalizeRepEntry(raw = {}) {
  return {
    id: id(raw.id),
    t: Number(raw.t) || Date.now(),
    d: clamp(Math.round(Number(raw.d)) || 0, REP_MIN - REP_MAX, REP_MAX - REP_MIN),
    v: repValue(raw.v),
    motivo: text(raw.motivo, 200)
  };
}

export function normalizeHouse(raw = {}) {
  const houseId = id(raw.id);
  return {
    id: houseId,
    name: text(raw.name, 60) || "Casa sem nome",
    color: hexColor(raw.color),
    emblem: EMBLEM_KEYS.includes(raw.emblem) ? raw.emblem : "estrela",
    tagline: text(raw.tagline, 60),
    desc: text(raw.desc, 3000),
    gmNote: text(raw.gmNote, 3000),
    rep: repValue(raw.rep),
    /* the reputation shows for every house but Independentes, unless the GM says otherwise */
    repOn: raw.repOn === undefined || raw.repOn === null ? houseId !== NEUTRAL_ID : bool(raw.repOn),
    repLog: (Array.isArray(raw.repLog) ? raw.repLog : []).map(normalizeRepEntry).filter(e => e.d).slice(-REP_LOG_MAX)
  };
}

/**
 * Change the party's reputation with a house (GM, inside mutate): by `delta` or to `set`.
 * Quick clicks without a reason, within a minute, join the last entry of the history.
 * Returns how much it really moved.
 */
export function changeRep(house, { delta = 0, set = null, motivo = "" } = {}) {
  const before = house.rep;
  const after = repValue(set === null ? before + Math.round(Number(delta) || 0) : set);
  const d = after - before;
  if ( !d ) return 0;
  house.rep = after;
  const reason = text(motivo, 200);
  const now = Date.now();
  const last = house.repLog.at(-1);
  if ( last && !reason && !last.motivo && now - last.t < 60000 ) {
    last.d += d;
    last.v = after;
    last.t = now;
    if ( !last.d ) house.repLog.pop();
  } else {
    house.repLog.push(normalizeRepEntry({ t: now, d, v: after, motivo: reason }));
  }
  house.repLog = house.repLog.slice(-REP_LOG_MAX);
  return d;
}

export function normalizeRel(raw = {}) {
  const kind = raw?.kind === "none" ? "none" : (KIND_KEYS.includes(raw?.kind) ? raw.kind : "conhecido");
  return { kind, label: text(raw?.label, 40), dir: raw?.dir in DIRS ? raw.dir : "none" };
}

export function normalizeNpc(raw = {}, houseIds = null) {
  const house = text(raw.house, 64);
  const x = finite(raw.pos?.x);
  const y = finite(raw.pos?.y);
  return {
    id: id(raw.id),
    name: text(raw.name, 80) || "Sem nome",
    title: text(raw.title, 80),
    house: !houseIds || houseIds.has(house) ? (house || NEUTRAL_ID) : NEUTRAL_ID,
    img: text(raw.img, 500),
    imgX: clamp(Math.round(Number(raw.imgX ?? 50)) || 0, 0, 100),
    imgY: clamp(Math.round(Number(raw.imgY ?? 22)) || 0, 0, 100),
    imgZoom: clamp(Math.round(Number(raw.imgZoom ?? 100)) || 100, 100, 300),
    actorUuid: text(raw.actorUuid, 200),
    state: STATE_KEYS.includes(raw.state) ? raw.state : "unknown",
    pista: text(raw.pista, 600),
    desc: text(raw.desc, 3000),
    gmNotes: text(raw.gmNotes, 3000),
    rel: normalizeRel(raw.rel),
    pos: x === null || y === null ? null : { x: Math.round(x), y: Math.round(y) },
    order: Number.isFinite(Number(raw.order)) ? Number(raw.order) : 0,
    notes: notes(raw.notes)
  };
}

export function normalizeLink(raw = {}) {
  return {
    id: id(raw.id),
    a: text(raw.a, 64),
    b: text(raw.b, 64),
    kind: KIND_KEYS.includes(raw.kind) ? raw.kind : "conhecido",
    label: text(raw.label, 40),
    dir: raw.dir in DIRS ? raw.dir : "none",
    hidden: bool(raw.hidden)
  };
}

export function normalizeMember(raw = {}) {
  return { id: id(raw.id), uuid: text(raw.uuid, 200), name: text(raw.name, 80) || "?", img: text(raw.img, 500) };
}

export function normalizeState(raw = {}) {
  let houses = (Array.isArray(raw.houses) ? raw.houses : []).map(normalizeHouse);
  const seen = new Set();
  houses = houses.filter(h => !seen.has(h.id) && seen.add(h.id));
  if ( !houses.some(h => h.id === NEUTRAL_ID) ) houses.push(normalizeHouse(DEFAULT_HOUSES.find(h => h.id === NEUTRAL_ID)));
  const houseIds = new Set(houses.map(h => h.id));
  const npcIds = new Set();
  const npcs = (Array.isArray(raw.npcs) ? raw.npcs : []).map(n => normalizeNpc(n, houseIds))
    .filter(n => !npcIds.has(n.id) && n.id !== PARTY_ID && npcIds.add(n.id));
  const links = (Array.isArray(raw.links) ? raw.links : []).map(normalizeLink)
    .filter(l => l.a !== l.b && npcIds.has(l.a) && npcIds.has(l.b));
  const party = raw.party ?? {};
  return {
    v: DATA_VERSION,
    title: text(raw.title, 60) || DEFAULT_TITLE,
    houses,
    npcs,
    links,
    party: {
      name: text(party.name, 60) || "O Grupo",
      members: (Array.isArray(party.members) ? party.members : []).map(normalizeMember).slice(0, 12),
      notes: notes(party.notes)
    }
  };
}

export function defaultState() {
  return normalizeState({
    title: DEFAULT_TITLE,
    houses: DEFAULT_HOUSES,
    npcs: DEFAULT_NPCS.map((n, i) => ({ ...n, state: "unknown", order: i })),
    links: DEFAULT_LINKS,
    party: { name: "O Grupo", members: [], notes: [] }
  });
}

/* -------------------------------------------- */
/*  Read and write                              */
/* -------------------------------------------- */

/**
 * A chart saved by 1.0.0 gets the NPCs (and their links) added in 1.1.0, as Ocultos so the players
 * do not see eleven new shadows at once. Houses get the reputation in normalizeHouse.
 */
function migrate(raw) {
  if ( (Number(raw.v) || 0) >= DATA_VERSION ) return raw;
  const data = foundry.utils.deepClone(raw);
  data.npcs = Array.isArray(data.npcs) ? data.npcs : [];
  const houses = new Set((Array.isArray(data.houses) ? data.houses : []).map(h => h?.id));
  const ids = new Set(data.npcs.map(n => n?.id));
  let order = data.npcs.reduce((m, n) => Math.max(m, Number(n?.order) || 0), -1) + 1;
  for ( const npc of DEFAULT_NPCS ) {
    if ( !ADDED_IN_V2.includes(npc.id) || ids.has(npc.id) ) continue;
    data.npcs.push({ ...npc, house: houses.has(npc.house) ? npc.house : NEUTRAL_ID, state: "hidden", order: order++ });
    ids.add(npc.id);
  }
  data.links = Array.isArray(data.links) ? data.links : [];
  const linkIds = new Set(data.links.map(l => l?.id));
  for ( const l of DEFAULT_LINKS ) {
    const fresh = ADDED_IN_V2.includes(l.a) || ADDED_IN_V2.includes(l.b);
    if ( fresh && !linkIds.has(l.id) && ids.has(l.a) && ids.has(l.b) ) data.links.push({ ...l });
  }
  data.v = DATA_VERSION;
  return data;
}

/** True when the stored chart comes from an older version (the GM saves it again on ready). */
export function needsMigration() {
  const raw = setting("dados", {});
  return !!raw && typeof raw === "object" && !!raw.v && Number(raw.v) < DATA_VERSION;
}

export function getState() {
  const raw = setting("dados", {});
  if ( !raw || typeof raw !== "object" || !raw.v ) return defaultState();
  return normalizeState(migrate(raw));
}

export async function saveState(state) {
  if ( !game.user.isGM ) throw new Error("Só o mestre muda o chart.");
  const clean = normalizeState(state);
  await game.settings.set(MODULE_ID, "dados", clean);
  return clean;
}

/** Changes wait for the one before, so two quick clicks (or two notes) never read the same old chart. */
let queue = Promise.resolve();

/** Change the chart with `fn(state)` (GM) and save. Returns what `fn` returned. */
export function mutate(fn) {
  const run = queue.then(async () => {
    const state = getState();
    const result = await fn(state);
    await saveState(state);
    return result;
  });
  queue = run.catch(() => null);
  return run;
}

export const nextOrder = state => state.npcs.reduce((m, n) => Math.max(m, n.order), -1) + 1;

/** A document from its uuid, without waiting (null when it is not loaded). */
export function docSync(uuid) {
  if ( !uuid ) return null;
  try {
    return foundry.utils.fromUuidSync(uuid, { strict: false });
  } catch {
    return null;
  }
}

/** The party members to show: the ones the GM chose or, with none chosen, the players' characters. */
export function partyMembers(state) {
  if ( state.party.members.length ) {
    return state.party.members.map(m => {
      const doc = docSync(m.uuid);
      return { ...m, name: doc?.name ?? m.name, img: m.img || doc?.img || "", auto: false };
    });
  }
  return game.users.filter(u => !u.isGM && u.character).map(u => ({
    id: u.character.id, uuid: u.character.uuid, name: u.character.name, img: u.character.img, auto: true, user: u.name
  }));
}

/* -------------------------------------------- */
/*  Notes (everybody, written by the GM)        */
/* -------------------------------------------- */

/** Runs on a GM client: add, edit or delete a note of a node (an NPC or the party). */
export async function applyNote({ op, node, noteId, text: value, userId } = {}) {
  if ( !game.user.isGM ) throw new Error("Só o mestre grava anotações.");
  const user = game.users.get(userId);
  if ( !user ) throw new Error("Usuário desconhecido.");
  return mutate(state => {
    const target = node === PARTY_ID ? state.party : state.npcs.find(n => n.id === node);
    if ( !target ) throw new Error("Esse contato não existe mais.");
    if ( state.npcs.includes(target) && target.state === "hidden" && !user.isGM ) throw new Error("Esse contato não existe mais.");
    const body = text(value, 1500);
    if ( op === "add" ) {
      if ( !body ) throw new Error("Anotação vazia.");
      target.notes.push(normalizeNote({ uid: user.id, autor: user.name, cor: user.color?.css ?? String(user.color ?? ""), texto: body, t: Date.now() }));
      return true;
    }
    const note = target.notes.find(n => n.id === noteId);
    if ( !note ) throw new Error("Essa anotação não existe mais.");
    if ( note.uid !== user.id && !user.isGM ) throw new Error("Só quem escreveu muda a anotação.");
    if ( op === "edit" ) {
      if ( !body ) throw new Error("Anotação vazia.");
      note.texto = body;
      note.ed = Date.now();
    } else if ( op === "del" ) {
      target.notes.splice(target.notes.indexOf(note), 1);
    } else {
      throw new Error(`Operação desconhecida: ${op}`);
    }
    return true;
  });
}

/** Query handler (registered on every client, obeyed only on a GM). */
export async function noteQuery(data) {
  try {
    await applyNote(data);
    return { ok: true };
  } catch ( err ) {
    return { error: String(err?.message ?? err) };
  }
}

/** Ask for a note change. Players go through the active GM. Returns true when it was saved. */
export async function requestNote(data) {
  const payload = { ...data, userId: game.user.id };
  if ( game.user.isGM ) {
    await applyNote(payload);
    return true;
  }
  const gm = game.users.activeGM;
  if ( !gm ) {
    ui.notifications.warn(`${MODULE_TITLE}: nenhum mestre conectado. A anotação só é gravada com o mestre online.`);
    return false;
  }
  /* queries need v13 (User#query); without them the note goes by socket, with no answer */
  if ( typeof gm.query !== "function" || !CONFIG.queries?.[QUERY_NOTE] ) {
    game.socket.emit(SOCKET, { type: "note", payload, from: game.user.id });
    return true;
  }
  const result = await gm.query(QUERY_NOTE, payload, { timeout: 10000 });
  if ( result?.error ) throw new Error(result.error);
  return true;
}
