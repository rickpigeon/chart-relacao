/**
 * Chart de Relação: the chart window (everybody).
 * The party sits in the centre; each house is a coloured slice of the circle; NPCs sit in the slice
 * of their house. Players see known NPCs (name, portrait, line to the party), unknown ones as a
 * shadow with ???, and never the hidden ones. Anyone can write notes. The GM edits everything.
 *
 * The HTML is built here (no templates). Pan and zoom live in `this.view` and survive re-renders.
 */
import {
  KINDS, MODULE_ID, MODULE_TITLE, NEUTRAL_ID, PARTY_ID, REP_MAX, REP_MIN, REP_TIERS, STATES, STATE_KEYS, clamp, escapeHTML, fold,
  imageAlternatives, initials, multiline, repTier, signed
} from "./constants.mjs";
import { emblemSVG } from "./emblems.mjs";
import {
  NODE_R, R_PARTY, R_SECTOR_IN, R_SECTOR_OUT, WORLD, computeLayout, labelWidth, linkGeometry, sectorAt, spokePath, wedgePath
} from "./layout.mjs";
import {
  changeRep, defaultState, docSync, getState, mutate, nextOrder, normalizeMember, normalizeNpc, partyMembers, requestNote, saveState,
  setting
} from "./store.mjs";
import {
  docImage, droppedDocument, openHousesEditor, openLinkEditor, openNoteEditor, openNpcEditor, openPartyEditor, openTokensDialog
} from "./forms.mjs";
import { guardActions, reportError } from "./errors.mjs";
import { showToAll } from "./broadcast.mjs";

const { ApplicationV2, DialogV2 } = foundry.applications.api;
const APP_ID = `${MODULE_ID}-chart`;
const PANEL_W = 380;
const TOP = 64;
const BOTTOM = 50;
const FLASH_MS = 4200;

/** original image path -> the path that loaded (or null when none did) */
const imageMemo = new Map();
/** ids known the last time the data changed on this client */
let lastKnown = null;
/** house id -> reputation, the last time the data changed on this client (houses with it shown) */
let lastRep = null;

const SILHOUETTE = `<svg viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" d="M50 16c11.5 0 19 9.2 19 21.5S61.5 61 50 61 31 49.8 31 37.5 38.5 16 50 16Zm-33 84c0-21 14.5-35 33-35s33 14 33 35Z"/></svg>`;

const fmtTime = t => new Date(t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export class ChartApp extends ApplicationV2 {
  constructor(options = {}) {
    super(options);
    this.ui = {
      selected: options.focus ?? PARTY_ID,
      playerView: false,
      panel: true,
      q: "",
      linkFrom: null,
      drafts: {},
      flash: new Map(),
      banner: null,
      repFlash: new Map(),
      repToast: null,
      restore: null
    };
    this.view = { x: 0, y: 0, s: 0.55, fitted: false };
    this.pendingFocus = options.focus ?? null;
    this.geo = { pos: new Map(), links: [] };
  }

  static DEFAULT_OPTIONS = {
    id: APP_ID,
    classes: ["chart-relacao"],
    window: { title: MODULE_TITLE, icon: "fa-solid fa-diagram-project", resizable: true },
    position: { width: 1280, height: 820 },
    actions: guardActions({
      select: ChartApp.#onSelect,
      zoomIn: ChartApp.#onZoomIn,
      zoomOut: ChartApp.#onZoomOut,
      fit: ChartApp.#onFit,
      togglePanel: ChartApp.#onTogglePanel,
      maximize: ChartApp.#onMaximize,
      setState: ChartApp.#onSetState,
      editNpc: ChartApp.#onEditNpc,
      newNpc: ChartApp.#onNewNpc,
      addTokens: ChartApp.#onAddTokens,
      editHouses: ChartApp.#onEditHouses,
      editParty: ChartApp.#onEditParty,
      relayout: ChartApp.#onRelayout,
      unpin: ChartApp.#onUnpin,
      playerView: ChartApp.#onPlayerView,
      showAll: ChartApp.#onShowAll,
      reset: ChartApp.#onReset,
      linkStart: ChartApp.#onLinkStart,
      cancelLink: ChartApp.#onCancelLink,
      removeNpc: ChartApp.#onRemoveNpc,
      openActor: ChartApp.#onOpenActor,
      editLink: ChartApp.#onEditLink,
      toggleLink: ChartApp.#onToggleLink,
      removeLink: ChartApp.#onRemoveLink,
      removeMember: ChartApp.#onRemoveMember,
      repChange: ChartApp.#onRepChange,
      repToggle: ChartApp.#onRepToggle,
      delRepLog: ChartApp.#onDelRepLog,
      addNote: ChartApp.#onAddNote,
      editNote: ChartApp.#onEditNote,
      delNote: ChartApp.#onDelNote
    })
  };

  /* -------------------------------------------- */
  /*  Opening and refreshing                      */
  /* -------------------------------------------- */

  static get instance() {
    return foundry.applications.instances.get(APP_ID) ?? null;
  }

  static open({ focus = null } = {}) {
    const existing = ChartApp.instance;
    if ( existing ) {
      if ( focus ) {
        existing.ui.selected = focus;
        existing.pendingFocus = focus;
      }
      existing.render({ force: true });
      existing.bringToFront?.();
      return existing;
    }
    const app = new ChartApp({ focus });
    app.render({ force: true });
    return app;
  }

  static refresh() {
    const app = ChartApp.instance;
    if ( app?.rendered ) app.render();
  }

  /** The stored chart changed (every client): notice reveals and reputation changes, then redraw. */
  static onDataChanged() {
    const state = getState();
    const known = new Map(state.npcs.filter(n => n.state === "known").map(n => [n.id, n.name]));
    const fresh = lastKnown ? [...known.keys()].filter(id => !lastKnown.has(id)) : [];
    lastKnown = new Set(known.keys());
    const app = ChartApp.instance;
    ChartApp.#noticeReputation(state, app);
    if ( fresh.length ) {
      const names = fresh.map(id => known.get(id));
      if ( !game.user.isGM && setting("avisar", true) ) {
        const list = names.length > 3 ? `${names.slice(0, 3).join(", ")} e mais ${names.length - 3}` : names.join(", ");
        ui.notifications.info(`${state.title}: ${names.length > 1 ? "novos contatos" : "novo contato"} — ${list}.`);
      }
      if ( app ) {
        const now = Date.now();
        for ( const id of fresh ) app.ui.flash.set(id, now);
        app.ui.banner = { t: now, names };
      }
    }
    if ( app?.rendered ) app.render();
  }

  static rememberKnown() {
    const state = getState();
    lastKnown = new Set(state.npcs.filter(n => n.state === "known").map(n => n.id));
    lastRep = new Map(state.houses.filter(h => h.repOn).map(h => [h.id, h.rep]));
  }

  /** Tell the players when the GM moves a reputation, and light the bar of that house. */
  static #noticeReputation(state, app) {
    const changes = [];
    for ( const h of state.houses ) {
      if ( !h.repOn || !lastRep?.has(h.id) ) continue;
      const from = lastRep.get(h.id);
      if ( from !== h.rep ) changes.push({ h, from, to: h.rep });
    }
    lastRep = new Map(state.houses.filter(h => h.repOn).map(h => [h.id, h.rep]));
    if ( !changes.length ) return;
    const now = Date.now();
    const items = changes.map(({ h, from, to }) => {
      const last = h.repLog.at(-1);
      return { id: h.id, name: h.name, color: h.color, emblem: h.emblem, from, to, motivo: last?.v === to ? last.motivo : "" };
    });
    if ( !game.user.isGM && setting("avisarReputacao", true) ) {
      for ( const c of items ) {
        const t = repTier(c.to);
        const moved = repTier(c.from) !== t ? `agora ${t.label}` : t.label;
        ui.notifications.info(`${c.name}: reputação ${c.to > c.from ? "subiu" : "caiu"} ${signed(c.to - c.from)} (${signed(c.to)}, ${moved}).${c.motivo ? ` ${c.motivo}` : ""}`);
      }
    }
    if ( !app ) return;
    for ( const c of items ) app.ui.repFlash.set(c.id, { from: c.from, to: c.to, t: now });
    if ( !game.user.isGM || app.ui.playerView ) app.ui.repToast = { t: now, items };
  }

  get title() {
    return getState().title;
  }

  get asPlayer() {
    return !game.user.isGM || this.ui.playerView;
  }

  /* -------------------------------------------- */
  /*  Data for drawing                            */
  /* -------------------------------------------- */

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const state = getState();
    const asPlayer = this.asPlayer;
    const layout = computeLayout(state);
    const housesById = new Map(state.houses.map(h => [h.id, h]));
    const npcs = state.npcs.filter(n => !asPlayer || n.state !== "hidden");
    const byId = new Map(npcs.map(n => [n.id, n]));
    const partyLinks = npcs.filter(n => n.state === "known" && n.rel.kind !== "none");
    const npcLinks = state.links.filter(l => byId.has(l.a) && byId.has(l.b) && (!asPlayer || !l.hidden));
    const sel = this.ui.selected;
    const selectedOk = sel === PARTY_ID
      || byId.has(sel)
      || (sel?.startsWith("house:") && housesById.has(sel.slice(6)))
      || (sel?.startsWith("link:") && npcLinks.some(l => l.id === sel.slice(5)));
    if ( !selectedOk ) this.ui.selected = PARTY_ID;
    if ( this.ui.linkFrom && !byId.has(this.ui.linkFrom) ) this.ui.linkFrom = null;
    Object.assign(context, {
      state,
      asPlayer,
      gm: game.user.isGM,
      layout,
      housesById,
      npcs,
      byId,
      partyLinks,
      npcLinks,
      members: partyMembers(state),
      generic: setting("silhueta", "sombra") === "generica"
    });
    return context;
  }

  /* -------------------------------------------- */
  /*  HTML                                        */
  /* -------------------------------------------- */

  async _renderHTML(ctx) {
    this.geo = { pos: new Map(ctx.layout.pos), links: [] };
    const now = Date.now();
    for ( const [id, t] of this.ui.flash ) if ( now - t > FLASH_MS ) this.ui.flash.delete(id);
    for ( const [id, f] of this.ui.repFlash ) if ( now - f.t > FLASH_MS ) this.ui.repFlash.delete(id);
    const related = this.#related(ctx);
    const classes = [
      "cr-root",
      ctx.gm ? "is-gm" : "",
      ctx.asPlayer ? "as-player" : "",
      this.ui.panel ? "has-panel" : "",
      related ? "has-focus" : "",
      this.ui.linkFrom ? "is-linking" : ""
    ].filter(Boolean).join(" ");
    return `<div class="${classes}">
  <div class="cr-stage">
    <div class="cr-world">
      ${this.#svg(ctx, related)}
      ${this.#houseTitles(ctx)}
      ${this.#badges(ctx, related)}
      ${this.#party(ctx)}
      ${ctx.npcs.map(n => this.#node(n, ctx, related)).join("")}
    </div>
  </div>
  ${this.#topBar(ctx)}
  ${ctx.gm ? this.#gmBar(ctx) : ""}
  ${this.#legend(ctx)}
  ${this.ui.panel ? `<aside class="cr-panel"><button type="button" class="cr-panel-close" data-action="togglePanel" data-tooltip="Fechar painel"><i class="fa-solid fa-xmark"></i></button><div class="cr-panel-body">${this.#panel(ctx)}</div></aside>` : ""}
  ${this.#linkBanner(ctx)}
  ${this.#revealBanner()}
  ${this.#repToast()}
</div>`;
  }

  _replaceHTML(result, content) {
    /* keep the panel scroll, the focused field and its caret across redraws */
    const body = content.querySelector(".cr-panel-body");
    const scroll = body?.scrollTop ?? 0;
    const active = content.contains(document.activeElement) ? document.activeElement : null;
    const focusKey = active?.classList.contains("cr-note-input") ? `note:${active.dataset.node}`
      : active?.classList.contains("cr-rep-reason") ? `rep:${active.dataset.house}`
        : active?.classList.contains("cr-search") ? "search" : null;
    const caret = focusKey ? [active.selectionStart, active.selectionEnd] : null;
    content.innerHTML = result;
    const nextBody = content.querySelector(".cr-panel-body");
    if ( nextBody ) nextBody.scrollTop = scroll;
    if ( focusKey ) {
      const el = focusKey === "search" ? content.querySelector(".cr-search")
        : focusKey.startsWith("rep:") ? content.querySelector(`.cr-rep-reason[data-house="${CSS.escape(focusKey.slice(4))}"]`)
          : content.querySelector(`.cr-note-input[data-node="${CSS.escape(focusKey.slice(5))}"]`);
      if ( el ) {
        el.focus({ preventScroll: true });
        try {
          el.setSelectionRange(caret[0], caret[1]);
        } catch {
          /* not a text field */
        }
      }
    }
  }

  /** The selected NPC and everything linked to it (to dim the rest). */
  #related(ctx) {
    const sel = this.ui.selected;
    if ( !ctx.byId.has(sel) ) return null;
    const ids = new Set([sel]);
    const links = new Set();
    for ( const l of ctx.npcLinks ) {
      if ( l.a === sel || l.b === sel ) {
        ids.add(l.a);
        ids.add(l.b);
        links.add(l.id);
      }
    }
    if ( ctx.partyLinks.some(n => n.id === sel) ) {
      ids.add(PARTY_ID);
      links.add(`rel:${sel}`);
    }
    return { ids, links };
  }

  #svg(ctx, related) {
    const half = WORLD / 2;
    const { sectors } = ctx.layout;
    const defs = [];
    const wedges = [];
    sectors.forEach((s, i) => {
      const c = s.house.color;
      defs.push(`<radialGradient id="cr-g-${i}" cx="0" cy="0" r="${R_SECTOR_OUT}" gradientUnits="userSpaceOnUse">
<stop offset="0.14" stop-color="${c}" stop-opacity=".62"/><stop offset=".42" stop-color="${c}" stop-opacity=".3"/><stop offset=".8" stop-color="${c}" stop-opacity=".1"/><stop offset="1" stop-color="${c}" stop-opacity=".04"/></radialGradient>`);
      wedges.push(`<path class="cr-wedge" data-house="${s.house.id}" d="${wedgePath(s.a0, s.a1, R_SECTOR_IN, R_SECTOR_OUT)}" fill="url(#cr-g-${i})"/>`);
    });
    for ( const [key, k] of Object.entries(KINDS) ) {
      defs.push(`<marker id="cr-ar-${key}" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="3.6" markerHeight="3.6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 Z" fill="${k.color}"/></marker>`);
    }
    const rings = [];
    for ( let r = R_SECTOR_IN + 60; r < R_SECTOR_OUT; r += 115 ) rings.push(`<circle r="${r}"/>`);
    const spokes = [];
    for ( let a = 0; a < 360; a += 7.5 ) spokes.push(`<path d="${spokePath(a, R_SECTOR_IN, R_SECTOR_OUT)}"/>`);
    const borders = sectors.length > 1 ? sectors.map(s => `<path d="${spokePath(s.a0, R_SECTOR_IN, R_SECTOR_OUT)}"/>`).join("") : "";

    const lines = [];
    const add = (key, a, b, kind, dir, hidden, party) => {
      const pa = this.geo.pos.get(a);
      const pb = party ? { x: 0, y: 0 } : this.geo.pos.get(b);
      if ( !pa || !pb ) return;
      const labelW = party ? labelWidth(ctx.byId.get(a)?.name) : 0;
      const g = linkGeometry(pa, pb, { party, labelW });
      this.geo.links.push({ key, a, b: party ? PARTY_ID : b, party, labelW, x: g.x, y: g.y });
      const m = `url(#cr-ar-${kind})`;
      const markers = `${dir === "ab" || dir === "both" ? ` marker-end="${m}"` : ""}${dir === "ba" || dir === "both" ? ` marker-start="${m}"` : ""}`;
      const dim = related && !related.links.has(key) ? " is-dim" : "";
      const active = related?.links.has(key) ? " is-active" : "";
      lines.push(`<path class="cr-line-under${dim}" data-link="${key}" d="${g.d}"/>`);
      lines.push(`<path class="cr-line${hidden ? " is-hidden" : ""}${dim}${active}" data-link="${key}" d="${g.d}" stroke="${KINDS[kind]?.color ?? "#ccc"}"${markers}/>`);
    };
    for ( const n of ctx.partyLinks ) add(`rel:${n.id}`, n.id, PARTY_ID, n.rel.kind, n.rel.dir, false, true);
    for ( const l of ctx.npcLinks ) add(l.id, l.a, l.b, l.kind, l.dir, l.hidden, false);

    return `<svg class="cr-svg" viewBox="${-half} ${-half} ${WORLD} ${WORLD}" width="${WORLD}" height="${WORLD}" style="left:${-half}px;top:${-half}px" aria-hidden="true">
<defs>${defs.join("")}
<radialGradient id="cr-core" cx="0" cy="0" r="${R_PARTY + 170}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#b0457f" stop-opacity=".55"/><stop offset=".55" stop-color="#6c2a5c" stop-opacity=".28"/><stop offset="1" stop-color="#2a1430" stop-opacity="0"/></radialGradient>
<radialGradient id="cr-base" cx="0" cy="0" r="${R_SECTOR_OUT}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#2a2140"/><stop offset="1" stop-color="#120f1d"/></radialGradient>
</defs>
<circle r="${R_SECTOR_OUT}" fill="url(#cr-base)"/>
${wedges.join("")}
<g class="cr-grid">${rings.join("")}${spokes.join("")}</g>
<g class="cr-borders">${borders}</g>
<circle r="${R_PARTY + 170}" fill="url(#cr-core)"/>
<circle class="cr-frame" r="${R_SECTOR_OUT}"/>
<circle class="cr-frame-thin" r="${R_SECTOR_OUT + 22}"/>
<circle class="cr-frame-thin" r="${R_SECTOR_IN}"/>
<g class="cr-links">${lines.join("")}</g>
</svg>`;
  }

  #houseTitles(ctx) {
    return ctx.layout.sectors.map(s => {
      const t = ctx.layout.titles.get(s.house.id);
      const sel = this.ui.selected === `house:${s.house.id}` ? " is-selected" : "";
      return `<div class="cr-house-title${sel}" data-house="${s.house.id}" style="left:${t.x}px;top:${t.y}px;--house:${s.house.color}">
  <div class="cr-house-mark">${emblemSVG(s.house.emblem)}</div>
  <div class="cr-house-name">${escapeHTML(s.house.name)}</div>
  ${s.house.tagline ? `<div class="cr-house-tag">${escapeHTML(s.house.tagline)}</div>` : ""}
  ${s.house.repOn ? this.#repBlock(s.house, "l") : ""}
</div>`;
    }).join("");
  }

  /* ---------------- reputation ---------------- */

  /** Is a pip lit for this value? Pips go from the middle outwards, one per point. */
  static #lit(i, value) {
    return (i > 0 && value >= i) || (i < 0 && value <= i);
  }

  /** The pips from −10 to +10. Pips won or lost in the last change animate in order. */
  #repMeter(h, size = "m") {
    const f = this.ui.repFlash.get(h.id);
    const pips = [];
    for ( let i = REP_MIN; i <= REP_MAX; i++ ) {
      if ( i === 0 ) {
        pips.push('<span class="cr-pip-mid"></span>');
        continue;
      }
      const on = ChartApp.#lit(i, h.rep);
      let cls = on ? " is-on" : "";
      let step = "";
      if ( f ) {
        const was = ChartApp.#lit(i, f.from);
        if ( on !== was ) {
          cls += on ? " is-gain" : " is-loss";
          /* gains light up from the old value outwards, losses go out from the old value inwards */
          const k = on ? Math.abs(i) - Math.abs(f.from > 0 === i > 0 ? f.from : 0) - 1 : Math.abs(f.from) - Math.abs(i);
          step = ` style="--s:${Math.max(0, k) * 90}ms"`;
        }
      }
      pips.push(`<span class="cr-pip${i < 0 ? " is-neg" : ""}${cls}"${step}></span>`);
    }
    const flash = f ? ` ${f.to > f.from ? "is-up" : "is-down"}` : "";
    const delay = f ? `;--rep-delay:${-(Date.now() - f.t)}ms` : "";
    return `<div class="cr-meter cr-meter-${size}${flash}" style="--tier:${repTier(h.rep).color}${delay}">${pips.join("")}</div>`;
  }

  /** Tier, value and pips (house titles and panels). */
  #repBlock(h, size = "m") {
    const t = repTier(h.rep);
    const f = this.ui.repFlash.get(h.id);
    const delta = f ? `<em class="cr-rep-delta ${f.to > f.from ? "is-up" : "is-down"}" style="animation-delay:${-(Date.now() - f.t)}ms">${signed(f.to - f.from)}</em>` : "";
    return `<div class="cr-rep cr-rep-${size}${f ? " is-flash" : ""}" style="--tier:${t.color}${f ? `;--rep-delay:${-(Date.now() - f.t)}ms` : ""}" data-tooltip="${escapeHTML(t.hint)}">
  <div class="cr-rep-line"><i class="${t.icon}"></i><span>${t.label}</span><b>${signed(h.rep)}</b>${delta}</div>
  ${this.#repMeter(h, size)}
</div>`;
  }

  #repToast() {
    const b = this.ui.repToast;
    if ( !b ) return "";
    const elapsed = Date.now() - b.t;
    if ( elapsed > FLASH_MS ) {
      this.ui.repToast = null;
      return "";
    }
    const rows = b.items.slice(0, 3).map(c => {
      const t = repTier(c.to);
      const up = c.to > c.from;
      return `<div class="cr-reptoast-row" style="--house:${c.color};--tier:${t.color}">
  <span class="cr-chip-ico">${emblemSVG(c.emblem)}</span><span class="cr-reptoast-name">${escapeHTML(c.name)}</span>
  <b class="${up ? "is-up" : "is-down"}"><i class="fa-solid fa-caret-${up ? "up" : "down"}"></i> ${signed(c.to - c.from)}</b>
  <span class="cr-reptoast-tier"><i class="${t.icon}"></i> ${t.label}</span>
</div>${c.motivo ? `<div class="cr-reptoast-why">${escapeHTML(c.motivo)}</div>` : ""}`;
    }).join("");
    return `<div class="cr-reptoast${this.ui.banner ? " is-low" : ""}" style="animation-delay:${-elapsed}ms"><span class="cr-reptoast-head">Reputação</span>${rows}</div>`;
  }

  /** The GM's buttons for one house: − and + (Shift: 5 points). */
  #repButtons(h, withReason = false) {
    const input = withReason
      ? `<input type="text" class="cr-rep-reason" data-house="${h.id}" maxlength="200" placeholder="Motivo (opcional, os jogadores veem)" value="${escapeHTML(this.ui.drafts[`rep:${h.id}`] ?? "")}">`
      : "";
    return `<span class="cr-rep-ctrl${withReason ? " is-wide" : ""}">
  <button type="button" class="cr-mini cr-rep-btn" data-action="repChange" data-house="${h.id}" data-delta="-1" data-tooltip="Descer 1 (Shift: 5)" aria-label="Descer"${h.rep <= REP_MIN ? " disabled" : ""}><i class="fa-solid fa-minus"></i></button>
  ${input}
  <button type="button" class="cr-mini cr-rep-btn" data-action="repChange" data-house="${h.id}" data-delta="1" data-tooltip="Subir 1 (Shift: 5)" aria-label="Subir"${h.rep >= REP_MAX ? " disabled" : ""}><i class="fa-solid fa-plus"></i></button>
</span>`;
  }

  #repSection(ctx, h) {
    const gmView = ctx.gm && !ctx.asPlayer;
    if ( !h.repOn && !gmView ) return "";
    if ( !h.repOn ) {
      return `<section class="cr-sec cr-rep-sec is-off"><h3><i class="fa-solid fa-scale-balanced"></i> Reputação do grupo</h3>
  <p class="cr-empty">Escondida dos jogadores.</p>
  <button type="button" class="cr-btn" data-action="repToggle" data-house="${h.id}"><i class="fa-solid fa-eye"></i> Mostrar aos jogadores</button>
</section>`;
    }
    const t = repTier(h.rep);
    const log = [...h.repLog].reverse();
    const shown = log.slice(0, 8).map(e => {
      const et = repTier(e.v);
      return `<li style="--tier:${et.color}">
  <b class="${e.d > 0 ? "is-up" : "is-down"}"><i class="fa-solid fa-caret-${e.d > 0 ? "up" : "down"}"></i>${signed(e.d)}</b>
  <span>${e.motivo ? escapeHTML(e.motivo) : `<i class="cr-muted">${e.d > 0 ? "Subiu" : "Caiu"}</i>`}<small>${et.label} (${signed(e.v)}) · ${fmtTime(e.t)}</small></span>
  ${gmView ? `<button type="button" class="cr-mini" data-action="delRepLog" data-house="${h.id}" data-entry="${e.id}" data-tooltip="Apagar do histórico (o valor fica)"><i class="fa-solid fa-trash"></i></button>` : ""}
</li>`;
    }).join("");
    const history = log.length
      ? `<h4>Histórico</h4><ol class="cr-rep-log">${shown}</ol>${log.length > 8 ? `<p class="cr-hint-s">e mais ${log.length - 8} mudanças anteriores.</p>` : ""}`
      : "";
    const ladder = REP_TIERS.map(x => `<span class="${x === t ? "is-on" : ""}" style="--tier:${x.color}" data-tooltip="${escapeHTML(`${x.label} (${x.min === x.max ? signed(x.min) : `${signed(x.min)} a ${signed(x.max)}`}): ${x.hint}`)}"><i class="${x.icon}"></i></span>`).join("");
    return `<section class="cr-sec cr-rep-sec" style="--tier:${t.color}">
  <h3><i class="fa-solid fa-scale-balanced"></i> Reputação do grupo
    ${gmView ? `<button type="button" class="cr-mini cr-h3-tool" data-action="repToggle" data-house="${h.id}" data-tooltip="Esconder dos jogadores"><i class="fa-solid fa-eye-slash"></i></button>` : ""}</h3>
  ${this.#repBlock(h, "m")}
  <div class="cr-ladder">${ladder}</div>
  <p class="cr-rep-hint">${escapeHTML(t.hint)}</p>
  ${gmView ? this.#repButtons(h, true) : ""}
  ${history}
</section>`;
  }

  #repSummary(ctx) {
    const gmView = ctx.gm && !ctx.asPlayer;
    const houses = ctx.state.houses.filter(h => h.repOn && (h.id !== NEUTRAL_ID || ctx.layout.sectors.some(s => s.house.id === h.id)));
    if ( !houses.length ) return "";
    const rows = houses.map(h => {
      const t = repTier(h.rep);
      return `<li style="--house:${h.color};--tier:${t.color}">
  <span class="cr-chip-ico">${emblemSVG(h.emblem)}</span>
  <span class="cr-click cr-rep-name" data-action="select" data-id="house:${h.id}">${escapeHTML(h.name)}<small><i class="${t.icon}"></i> ${t.label}</small></span>
  ${this.#repMeter(h, "s")}
  <b class="cr-rep-val">${signed(h.rep)}</b>
  ${gmView ? this.#repButtons(h) : ""}
</li>`;
    }).join("");
    return `<section class="cr-sec"><h3><i class="fa-solid fa-scale-balanced"></i> Reputação com as casas</h3><ul class="cr-rep-rows">${rows}</ul>
${gmView ? '<p class="cr-hint-s">Shift + clique: 5 pontos. O motivo se escreve no painel da casa.</p>' : ""}</section>`;
  }

  #badges(ctx, related) {
    const out = [];
    for ( const g of this.geo.links ) {
      let kind;
      let label;
      let hidden = false;
      if ( g.party ) {
        const n = ctx.byId.get(g.a);
        kind = n.rel.kind;
        label = n.rel.label;
      } else {
        const l = ctx.npcLinks.find(x => x.id === g.key);
        kind = l.kind;
        label = l.label;
        hidden = l.hidden;
      }
      const k = KINDS[kind] ?? KINDS.conhecido;
      const dim = related && !related.links.has(g.key) ? " is-dim" : "";
      const sel = this.ui.selected === `link:${g.key}` ? " is-selected" : "";
      out.push(`<div class="cr-badge${hidden ? " is-hidden" : ""}${dim}${sel}" data-link="${g.key}" style="left:${g.x.toFixed(1)}px;top:${g.y.toFixed(1)}px;--k:${k.color}">
  <span class="cr-badge-ico"><i class="${k.icon}"></i>${hidden ? '<i class="fa-solid fa-eye-slash cr-badge-hid"></i>' : ""}</span>
  <span class="cr-badge-label">${escapeHTML(label || k.label)}</span>
</div>`);
    }
    return out.join("");
  }

  #portrait(n, { shadow = false, generic = false } = {}) {
    if ( shadow && generic ) return `<span class="cr-sil">${SILHOUETTE}</span><span class="cr-q">?</span>`;
    const src = n.img || docSync(n.actorUuid)?.img || "";
    const memo = imageMemo.get(src);
    const real = memo === undefined ? src : memo;
    const style = `--fx:${n.imgX ?? 50}%;--fy:${n.imgY ?? 22}%;--fz:${(n.imgZoom ?? 100) / 100}`;
    const img = real
      ? `<img src="${escapeHTML(real)}" data-orig="${escapeHTML(src)}" data-alts="${memo === undefined ? escapeHTML(imageAlternatives(src).join("|")) : ""}" alt="" draggable="false" style="${style}">`
      : "";
    const ini = shadow ? "" : escapeHTML(initials(n.name));
    return `<span class="cr-ini">${ini}</span>${img}${shadow ? '<span class="cr-q">?</span>' : ""}`;
  }

  #node(n, ctx, related) {
    const p = this.geo.pos.get(n.id) ?? { x: 0, y: 0 };
    const house = ctx.housesById.get(n.house);
    const shadow = ctx.asPlayer && n.state === "unknown";
    const cls = [
      "cr-node",
      `is-${n.state}`,
      shadow ? "is-shadow" : "",
      this.ui.selected === n.id ? "is-selected" : "",
      related && !related.ids.has(n.id) ? "is-dim" : "",
      this.ui.flash.has(n.id) ? "is-flash" : "",
      this.ui.linkFrom === n.id ? "is-link-from" : "",
      n.pos ? "is-pinned" : ""
    ].filter(Boolean).join(" ");
    const flashDelay = this.ui.flash.has(n.id) ? `;--flash-delay:${-(Date.now() - this.ui.flash.get(n.id))}ms` : "";
    const name = shadow ? "???" : n.name;
    const stateMark = !ctx.asPlayer && n.state !== "known"
      ? `<span class="cr-state-mark" data-tooltip="${STATES[n.state].label}"><i class="${STATES[n.state].icon}"></i></span>` : "";
    const notes = n.notes.length ? `<span class="cr-note-count" data-tooltip="Anotações do grupo"><i class="fa-solid fa-feather"></i>${n.notes.length}</span>` : "";
    return `<div class="${cls}" data-node="${n.id}" style="left:${p.x}px;top:${p.y}px;--house:${house?.color ?? "#888"}${flashDelay}" data-search="${escapeHTML(fold(name))}">
  <div class="cr-por">${this.#portrait(n, { shadow, generic: ctx.generic })}</div>
  <div class="cr-diamond"><span>${emblemSVG(house?.emblem)}</span></div>
  ${stateMark}${notes}
  <div class="cr-label">${escapeHTML(name)}</div>
</div>`;
  }

  #party(ctx) {
    const members = ctx.members;
    const count = members.length;
    let inner;
    if ( !count ) {
      inner = `<div class="cr-party-empty"><i class="fa-solid fa-users"></i><span>${ctx.gm ? "Arraste atores para cá" : ""}</span></div>`;
    } else {
      const rr = count === 1 ? 0 : count <= 3 ? 64 : count <= 5 ? 80 : 94;
      const d = count === 1 ? 170 : Math.min(116, 2 * rr * Math.sin(Math.PI / count) * 0.93);
      inner = members.map((m, i) => {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / count;
        const x = rr * Math.cos(a);
        const y = rr * Math.sin(a);
        const img = m.img ? `<img src="${escapeHTML(m.img)}" alt="" draggable="false">` : `<span>${escapeHTML(initials(m.name))}</span>`;
        return `<div class="cr-member" style="left:${(x - d / 2).toFixed(1)}px;top:${(y - d / 2).toFixed(1)}px;width:${d.toFixed(1)}px;height:${d.toFixed(1)}px" data-tooltip="${escapeHTML(m.name)}">${img}</div>`;
      }).join("");
    }
    const sel = this.ui.selected === PARTY_ID ? " is-selected" : "";
    const notes = ctx.state.party.notes.length ? `<span class="cr-note-count"><i class="fa-solid fa-feather"></i>${ctx.state.party.notes.length}</span>` : "";
    return `<div class="cr-party${sel}" data-node="${PARTY_ID}">
  <div class="cr-disc"><div class="cr-members">${inner}</div></div>
  ${notes}
  <div class="cr-label cr-party-label">${escapeHTML(ctx.state.party.name)}</div>
</div>`;
  }

  #topBar(ctx) {
    return `<header class="cr-top">
  <div class="cr-top-left">
    <label class="cr-search-box"><i class="fa-solid fa-magnifying-glass"></i><input type="search" class="cr-search" placeholder="Procurar nome…" value="${escapeHTML(this.ui.q)}"></label>
  </div>
  <h1 class="cr-title">${escapeHTML(ctx.state.title)}</h1>
  <div class="cr-top-right">
    <button type="button" class="cr-ico" data-action="zoomOut" data-tooltip="Afastar"><i class="fa-solid fa-magnifying-glass-minus"></i></button>
    <button type="button" class="cr-ico" data-action="zoomIn" data-tooltip="Aproximar"><i class="fa-solid fa-magnifying-glass-plus"></i></button>
    <button type="button" class="cr-ico" data-action="fit" data-tooltip="Ver tudo (duplo clique no fundo)"><i class="fa-solid fa-expand"></i></button>
    <button type="button" class="cr-ico${this.ui.panel ? " is-on" : ""}" data-action="togglePanel" data-tooltip="Painel de detalhes"><i class="fa-solid fa-table-columns"></i></button>
    <button type="button" class="cr-ico" data-action="maximize" data-tooltip="Tela cheia / voltar"><i class="fa-solid fa-up-right-and-down-left-from-center"></i></button>
  </div>
</header>`;
  }

  #gmBar(ctx) {
    const b = (action, icon, label, extra = "") => `<button type="button" class="cr-gm-btn${extra}" data-action="${action}" data-tooltip="${label}" data-tooltip-direction="RIGHT" aria-label="${label}"><i class="${icon}"></i></button>`;
    return `<nav class="cr-gmbar">
  ${b("newNpc", "fa-solid fa-user-plus", "Novo NPC")}
  ${b("addTokens", "fa-solid fa-chess-pawn", "Tokens selecionados")}
  ${b("editHouses", "fa-solid fa-chess-rook", "Casas")}
  ${b("editParty", "fa-solid fa-users", "Grupo e título")}
  ${b("relayout", "fa-solid fa-wand-magic-sparkles", "Reorganizar")}
  ${b("playerView", this.ui.playerView ? "fa-solid fa-eye" : "fa-regular fa-eye", "Ver como jogador", this.ui.playerView ? " is-on" : "")}
  ${b("showAll", "fa-solid fa-tower-broadcast", "Mostrar a todos")}
  ${b("reset", "fa-solid fa-rotate-left", "Restaurar padrão")}
</nav>`;
  }

  #legend(ctx) {
    const chips = ctx.layout.sectors.map(s => {
      const inHouse = ctx.npcs.filter(n => n.house === s.house.id);
      const known = inHouse.filter(n => n.state === "known").length;
      const t = repTier(s.house.rep);
      const rep = s.house.repOn ? `<span class="cr-chip-rep" style="--tier:${t.color}"><i class="${t.icon}"></i>${signed(s.house.rep)}</span>` : "";
      return `<button type="button" class="cr-chip" data-action="select" data-id="house:${s.house.id}" style="--house:${s.house.color}"${s.house.repOn ? ` data-tooltip="Reputação: ${t.label}"` : ""}>
  <span class="cr-chip-ico">${emblemSVG(s.house.emblem)}</span>${escapeHTML(s.house.name)}<small>${known}/${inHouse.length}</small>${rep}</button>`;
    }).join("");
    const hint = ctx.gm && !ctx.asPlayer
      ? "Roda: zoom · Arrastar: mover · Duplo clique: centralizar · Botão direito no NPC: menu · Arraste atores para o chart"
      : "Roda: zoom · Arrastar: mover · Duplo clique: centralizar · Clique num retrato para ver e anotar";
    return `<footer class="cr-legend"><div class="cr-chips">${chips}</div><div class="cr-hint">${hint}</div></footer>`;
  }

  #linkBanner(ctx) {
    if ( !this.ui.linkFrom ) return "";
    const from = ctx.byId.get(this.ui.linkFrom);
    return `<div class="cr-linkbar"><i class="fa-solid fa-link"></i> Clique no NPC que vai se ligar a <b>${escapeHTML(from?.name ?? "?")}</b>
  <button type="button" class="cr-btn" data-action="cancelLink">Cancelar (Esc)</button></div>`;
  }

  #revealBanner() {
    const b = this.ui.banner;
    if ( !b ) return "";
    const elapsed = Date.now() - b.t;
    if ( elapsed > FLASH_MS ) {
      this.ui.banner = null;
      return "";
    }
    const names = b.names.length > 2 ? `${b.names.slice(0, 2).join(" · ")} e mais ${b.names.length - 2}` : b.names.join(" · ");
    return `<div class="cr-reveal" style="animation-delay:${-elapsed}ms"><span>${b.names.length > 1 ? "Novos contatos" : "Novo contato"}</span><b>${escapeHTML(names)}</b></div>`;
  }

  /* ---------------- side panel ---------------- */

  #panel(ctx) {
    const sel = this.ui.selected;
    if ( sel === PARTY_ID ) return this.#partyPanel(ctx);
    if ( sel?.startsWith("house:") ) return this.#housePanel(ctx, ctx.housesById.get(sel.slice(6)));
    if ( sel?.startsWith("link:") ) return this.#linkPanel(ctx, ctx.npcLinks.find(l => l.id === sel.slice(5)));
    const n = ctx.byId.get(sel);
    return n ? this.#npcPanel(ctx, n) : this.#partyPanel(ctx);
  }

  #notes(nodeId, notes, ctx) {
    const me = game.user.id;
    const list = notes.length
      ? `<ol class="cr-note-list">${notes.map(note => {
        const can = note.uid === me || game.user.isGM;
        const tools = can ? `<span class="cr-note-tools">
          <button type="button" class="cr-mini" data-action="editNote" data-node="${nodeId}" data-note="${note.id}" data-tooltip="Editar"><i class="fa-solid fa-pen"></i></button>
          <button type="button" class="cr-mini" data-action="delNote" data-node="${nodeId}" data-note="${note.id}" data-tooltip="Apagar"><i class="fa-solid fa-trash"></i></button></span>` : "";
        return `<li style="--c:${note.cor}"><div class="cr-note-head"><b>${escapeHTML(note.autor)}</b><time>${fmtTime(note.t)}${note.ed ? " · editada" : ""}</time>${tools}</div><p>${multiline(note.texto)}</p></li>`;
      }).join("")}</ol>`
      : `<p class="cr-empty">Nenhuma anotação ainda.</p>`;
    const draft = this.ui.drafts[nodeId] ?? "";
    return `<section class="cr-sec cr-notes">
  <h3><i class="fa-solid fa-feather"></i> Anotações do grupo</h3>
  ${list}
  <textarea class="cr-note-input" data-node="${nodeId}" rows="3" maxlength="1500" placeholder="Escreva o que o grupo descobriu…">${escapeHTML(draft)}</textarea>
  <div class="cr-row-end"><button type="button" class="cr-btn cr-btn-gold" data-action="addNote" data-node="${nodeId}"><i class="fa-solid fa-plus"></i> Anotar</button></div>
</section>`;
  }

  #partyPanel(ctx) {
    const members = ctx.members;
    const known = ctx.npcs.filter(n => n.state === "known").length;
    const unknown = ctx.npcs.filter(n => n.state === "unknown").length;
    const hidden = ctx.asPlayer ? 0 : ctx.state.npcs.filter(n => n.state === "hidden").length;
    const memberList = members.length
      ? `<ul class="cr-member-rows">${members.map(m => `<li>
          <span class="cr-mini-por">${m.img ? `<img src="${escapeHTML(m.img)}" alt="">` : escapeHTML(initials(m.name))}</span>
          <span>${escapeHTML(m.name)}${m.user ? ` <small>(${escapeHTML(m.user)})</small>` : ""}</span>
          ${ctx.gm && !ctx.asPlayer && !m.auto ? `<button type="button" class="cr-mini" data-action="removeMember" data-member="${m.id}" data-tooltip="Tirar do centro"><i class="fa-solid fa-xmark"></i></button>` : ""}
        </li>`).join("")}</ul>`
      : `<p class="cr-empty">Ninguém no centro ainda.${ctx.gm ? " Ligue personagens aos jogadores ou arraste atores para o centro." : ""}</p>`;
    return `<div class="cr-p-head cr-p-party">
  <div class="cr-p-icon"><i class="fa-solid fa-users"></i></div>
  <div><h2>${escapeHTML(ctx.state.party.name)}</h2><div class="cr-p-sub">Centro do chart</div></div>
</div>
${ctx.gm && !ctx.asPlayer ? `<div class="cr-actions"><button type="button" class="cr-btn" data-action="editParty"><i class="fa-solid fa-pen"></i> Grupo e título</button></div>` : ""}
<section class="cr-sec"><h3>Membros</h3>${memberList}${members.some(m => m.auto) ? `<p class="cr-hint-s">Personagens ligados aos jogadores.</p>` : ""}</section>
<section class="cr-sec cr-stats">
  <div><b>${known}</b><span>conhecidos</span></div>
  <div><b>${unknown}</b><span>desconhecidos</span></div>
  ${ctx.asPlayer ? "" : `<div><b>${hidden}</b><span>ocultos</span></div>`}
</section>
${this.#repSummary(ctx)}
${this.#notes(PARTY_ID, ctx.state.party.notes, ctx)}`;
  }

  #housePanel(ctx, h) {
    if ( !h ) return this.#partyPanel(ctx);
    const members = ctx.npcs.filter(n => n.house === h.id).sort((a, b) => a.order - b.order);
    const rows = members.map(n => {
      const shadow = ctx.asPlayer && n.state === "unknown";
      return `<li data-action="select" data-id="${n.id}" class="cr-click is-${n.state}${shadow ? " is-shadow" : ""}">
  <span class="cr-mini-por" style="--house:${h.color}">${this.#portrait(n, { shadow, generic: ctx.generic })}</span>
  <span>${escapeHTML(shadow ? "???" : n.name)}${!shadow && n.title ? `<small>${escapeHTML(n.title)}</small>` : ""}</span>
  ${!ctx.asPlayer && n.state !== "known" ? `<i class="${STATES[n.state].icon} cr-dim-ico" data-tooltip="${STATES[n.state].label}"></i>` : ""}
</li>`;
    }).join("");
    return `<div class="cr-p-head" style="--house:${h.color}">
  <div class="cr-p-emblem">${emblemSVG(h.emblem)}</div>
  <div><h2>${escapeHTML(h.name)}</h2>${h.tagline ? `<div class="cr-p-sub">${escapeHTML(h.tagline)}</div>` : ""}</div>
</div>
${ctx.gm && !ctx.asPlayer ? `<div class="cr-actions"><button type="button" class="cr-btn" data-action="editHouses"><i class="fa-solid fa-pen"></i> Editar casas</button></div>` : ""}
${this.#repSection(ctx, h)}
${h.desc ? `<section class="cr-sec"><p>${multiline(h.desc)}</p></section>` : ""}
${!ctx.asPlayer && h.gmNote ? `<section class="cr-sec cr-secret"><h3><i class="fa-solid fa-user-secret"></i> Nota do mestre</h3><p>${multiline(h.gmNote)}</p></section>` : ""}
<section class="cr-sec"><h3>Membros (${members.length})</h3>${rows ? `<ul class="cr-npc-rows">${rows}</ul>` : `<p class="cr-empty">Ninguém por aqui.</p>`}</section>`;
  }

  #linkLine(ctx, l, from) {
    const other = ctx.byId.get(l.a === from ? l.b : l.a);
    if ( !other ) return "";
    const k = KINDS[l.kind] ?? KINDS.conhecido;
    const shadow = ctx.asPlayer && other.state === "unknown";
    const arrow = l.dir === "both" ? "⇄" : (l.dir === "ab" && l.a === from) || (l.dir === "ba" && l.b === from) ? "→"
      : l.dir === "none" ? "—" : "←";
    const gmTools = ctx.gm && !ctx.asPlayer ? `<span class="cr-link-tools">
  <button type="button" class="cr-mini" data-action="toggleLink" data-link="${l.id}" data-tooltip="${l.hidden ? "Mostrar aos jogadores" : "Ocultar dos jogadores"}"><i class="fa-solid ${l.hidden ? "fa-eye-slash" : "fa-eye"}"></i></button>
  <button type="button" class="cr-mini" data-action="editLink" data-link="${l.id}" data-tooltip="Editar"><i class="fa-solid fa-pen"></i></button>
  <button type="button" class="cr-mini" data-action="removeLink" data-link="${l.id}" data-tooltip="Apagar"><i class="fa-solid fa-trash"></i></button></span>` : "";
    return `<li class="${l.hidden ? "is-hidden" : ""}" style="--k:${k.color}">
  <i class="${k.icon} cr-k"></i>
  <span class="cr-click" data-action="select" data-id="${other.id}"><small>${escapeHTML(l.label || k.label)} ${arrow}</small> ${escapeHTML(shadow ? "???" : other.name)}</span>
  ${gmTools}
</li>`;
  }

  #npcPanel(ctx, n) {
    const h = ctx.housesById.get(n.house);
    const shadow = ctx.asPlayer && n.state === "unknown";
    const gmView = ctx.gm && !ctx.asPlayer;
    const k = KINDS[n.rel.kind];
    const links = ctx.npcLinks.filter(l => l.a === n.id || l.b === n.id);
    const actor = docSync(n.actorUuid);
    const canOpenActor = actor && (game.user.isGM || actor.testUserPermission?.(game.user, "OBSERVER"));
    const seg = gmView ? `<div class="cr-seg">${STATE_KEYS.map(s => `<button type="button" class="${n.state === s ? "is-on" : ""}" data-action="setState" data-id="${n.id}" data-state="${s}" data-tooltip="${STATES[s].hint}"><i class="${STATES[s].icon}"></i> ${STATES[s].label}</button>`).join("")}</div>` : "";
    const actions = gmView ? `<div class="cr-actions">
  <button type="button" class="cr-btn" data-action="editNpc" data-id="${n.id}"><i class="fa-solid fa-pen"></i> Editar</button>
  <button type="button" class="cr-btn" data-action="linkStart" data-id="${n.id}"><i class="fa-solid fa-link"></i> Ligar</button>
  <button type="button" class="cr-btn" data-action="showAll" data-id="${n.id}"><i class="fa-solid fa-tower-broadcast"></i> Mostrar</button>
  ${n.pos ? `<button type="button" class="cr-btn" data-action="unpin" data-id="${n.id}" data-tooltip="Voltar à posição automática"><i class="fa-solid fa-thumbtack-slash"></i></button>` : ""}
  ${canOpenActor ? `<button type="button" class="cr-btn" data-action="openActor" data-id="${n.id}" data-tooltip="Abrir a ficha"><i class="fa-solid fa-id-card"></i></button>` : ""}
  <button type="button" class="cr-btn cr-btn-danger" data-action="removeNpc" data-id="${n.id}" data-tooltip="Remover do chart"><i class="fa-solid fa-trash"></i></button>
</div>` : (canOpenActor && !shadow ? `<div class="cr-actions"><button type="button" class="cr-btn" data-action="openActor" data-id="${n.id}"><i class="fa-solid fa-id-card"></i> Ficha</button></div>` : "");
    let rel = "";
    if ( k && (n.state === "known" || gmView) ) {
      rel = `<div class="cr-p-rel" style="--k:${k.color}"><i class="${k.icon}"></i><span>${escapeHTML(n.rel.label || k.label)}</span><small>com ${escapeHTML(ctx.state.party.name)}</small>
  ${gmView && n.state !== "known" ? `<em>aparece quando conhecido</em>` : ""}</div>`;
    }
    const pista = n.pista && (shadow || gmView)
      ? `<section class="cr-sec cr-pista"><h3><i class="fa-solid fa-magnifying-glass"></i> ${gmView ? "Pista (enquanto desconhecido)" : "O que se sabe"}</h3><p>${multiline(n.pista)}</p></section>` : "";
    const desc = !shadow && n.desc ? `<section class="cr-sec"><h3>Descrição</h3><p>${multiline(n.desc)}</p></section>` : "";
    const linkList = links.length
      ? `<section class="cr-sec"><h3><i class="fa-solid fa-diagram-project"></i> Ligações</h3><ul class="cr-link-rows">${links.map(l => this.#linkLine(ctx, l, n.id)).join("")}</ul></section>` : "";
    const secret = gmView && n.gmNotes ? `<section class="cr-sec cr-secret"><h3><i class="fa-solid fa-user-secret"></i> Notas do mestre</h3><p>${multiline(n.gmNotes)}</p></section>` : "";
    return `<div class="cr-p-head" style="--house:${h?.color ?? "#888"}">
  <div class="cr-p-portrait cr-por-like${shadow ? " is-shadow" : ""}">${this.#portrait(n, { shadow, generic: ctx.generic })}</div>
  <div>
    <h2>${escapeHTML(shadow ? "???" : n.name)}</h2>
    ${!shadow && n.title ? `<div class="cr-p-sub">${escapeHTML(n.title)}</div>` : ""}
    <button type="button" class="cr-chip cr-chip-s" data-action="select" data-id="house:${h?.id ?? NEUTRAL_ID}" style="--house:${h?.color ?? "#888"}"><span class="cr-chip-ico">${emblemSVG(h?.emblem)}</span>${escapeHTML(h?.name ?? "?")}</button>
  </div>
</div>
${seg}${actions}${rel}${pista}${desc}${linkList}
${this.#notes(n.id, n.notes, ctx)}
${secret}`;
  }

  #linkPanel(ctx, l) {
    if ( !l ) return this.#partyPanel(ctx);
    const a = ctx.byId.get(l.a);
    const b = ctx.byId.get(l.b);
    const k = KINDS[l.kind] ?? KINDS.conhecido;
    const nm = n => escapeHTML(ctx.asPlayer && n?.state === "unknown" ? "???" : n?.name ?? "?");
    const arrow = { none: "—", ab: "→", ba: "←", both: "⇄" }[l.dir];
    return `<div class="cr-p-head" style="--house:${k.color}">
  <div class="cr-p-icon" style="color:${k.color}"><i class="${k.icon}"></i></div>
  <div><h2>${escapeHTML(l.label || k.label)}</h2><div class="cr-p-sub">${k.label}${l.hidden ? " · oculta" : ""}</div></div>
</div>
<section class="cr-sec cr-link-pair">
  <span class="cr-click" data-action="select" data-id="${l.a}">${nm(a)}</span><b style="color:${k.color}">${arrow}</b><span class="cr-click" data-action="select" data-id="${l.b}">${nm(b)}</span>
</section>
${ctx.gm && !ctx.asPlayer ? `<div class="cr-actions">
  <button type="button" class="cr-btn" data-action="editLink" data-link="${l.id}"><i class="fa-solid fa-pen"></i> Editar</button>
  <button type="button" class="cr-btn" data-action="toggleLink" data-link="${l.id}"><i class="fa-solid ${l.hidden ? "fa-eye" : "fa-eye-slash"}"></i> ${l.hidden ? "Mostrar" : "Ocultar"}</button>
  <button type="button" class="cr-btn cr-btn-danger" data-action="removeLink" data-link="${l.id}"><i class="fa-solid fa-trash"></i></button>
</div>` : ""}`;
  }

  /* -------------------------------------------- */
  /*  After drawing                               */
  /* -------------------------------------------- */

  async _onFirstRender(context, options) {
    await super._onFirstRender(context, options);
    const el = this.element;
    el.addEventListener("pointerdown", e => this.#onPointerDown(e));
    el.addEventListener("wheel", e => this.#onWheel(e), { passive: false });
    el.addEventListener("dblclick", e => this.#onDoubleClick(e));
    el.addEventListener("contextmenu", e => this.#onContextMenu(e));
    el.addEventListener("dragover", e => {
      if ( e.target.closest?.(".cr-stage") && game.user.isGM ) e.preventDefault();
    });
    el.addEventListener("drop", e => {
      if ( !e.target.closest?.(".cr-stage") || !game.user.isGM ) return;
      e.preventDefault();
      this.#onDrop(e).catch(err => reportError(err, "soltar"));
    });
    el.addEventListener("input", e => {
      const t = e.target;
      if ( t.classList?.contains("cr-note-input") ) this.ui.drafts[t.dataset.node] = t.value;
      else if ( t.classList?.contains("cr-rep-reason") ) this.ui.drafts[`rep:${t.dataset.house}`] = t.value;
      else if ( t.classList?.contains("cr-search") ) {
        this.ui.q = t.value;
        this.#applySearch();
      }
    });
    el.addEventListener("keydown", e => {
      if ( e.key === "Escape" && this.ui.linkFrom ) {
        e.stopPropagation();
        this.ui.linkFrom = null;
        this.render();
      } else if ( e.key === "Enter" && e.target.classList?.contains("cr-search") ) {
        e.preventDefault();
        const hit = this.element.querySelector(".cr-node.is-match");
        if ( hit ) this.#select(hit.dataset.node, { center: true });
      } else if ( e.key === "Enter" && (e.ctrlKey || e.metaKey) && e.target.classList?.contains("cr-note-input") ) {
        e.preventDefault();
        this.#submitNote(e.target.dataset.node).catch(err => reportError(err, "anotar"));
      }
    });
    /* portraits: try .webp/.png/.jpg/.jpeg in turn, then fall back to the initials */
    el.addEventListener("error", e => {
      const img = e.target;
      if ( img?.tagName !== "IMG" || !img.dataset.orig ) return;
      const alts = (img.dataset.alts || "").split("|").filter(Boolean);
      if ( alts.length ) {
        img.dataset.alts = alts.slice(1).join("|");
        img.src = alts[0];
      } else {
        imageMemo.set(img.dataset.orig, null);
        img.remove();
      }
    }, true);
    el.addEventListener("load", e => {
      const img = e.target;
      if ( img?.tagName === "IMG" && img.dataset.orig ) imageMemo.set(img.dataset.orig, img.getAttribute("src"));
    }, true);
    /* close the right-click menu after a choice */
    el.addEventListener("click", e => {
      if ( e.target.closest?.(".cr-menu [data-action]") ) setTimeout(() => this.#closeMenu(), 0);
    });
  }

  async _onRender(context, options) {
    await super._onRender(context, options);
    if ( !this.view.fitted ) {
      this.view.fitted = true;
      this.#fit(false, { initial: true });
    }
    this.#applyView();
    if ( this.pendingFocus ) {
      const id = this.pendingFocus;
      this.pendingFocus = null;
      this.#centerOn(id, true);
    }
    this.#applySearch();
  }

  /* -------------------------------------------- */
  /*  View: pan and zoom                          */
  /* -------------------------------------------- */

  get #stage() {
    return this.element?.querySelector(".cr-stage") ?? null;
  }

  #applyView(animate = false) {
    const world = this.element?.querySelector(".cr-world");
    if ( !world ) return;
    if ( animate ) {
      world.classList.add("cr-anim");
      clearTimeout(this._animTimer);
      this._animTimer = setTimeout(() => world.classList.remove("cr-anim"), 520);
    }
    world.style.transform = `translate(${this.view.x.toFixed(1)}px, ${this.view.y.toFixed(1)}px) scale(${this.view.s.toFixed(4)})`;
  }

  #panelOffset(width) {
    return this.ui.panel && width > 820 ? PANEL_W : 0;
  }

  #fit(animate = true, { initial = false } = {}) {
    const stage = this.#stage;
    if ( !stage ) return;
    const W = stage.clientWidth || 1200;
    const H = stage.clientHeight || 760;
    let minX = -R_PARTY - 40;
    let maxX = R_PARTY + 40;
    let minY = -R_PARTY - 40;
    let maxY = R_PARTY + 90;
    const grow = (x0, y0, x1, y1) => {
      minX = Math.min(minX, x0);
      minY = Math.min(minY, y0);
      maxX = Math.max(maxX, x1);
      maxY = Math.max(maxY, y1);
    };
    for ( const node of this.element.querySelectorAll(".cr-node") ) {
      const p = this.geo.pos.get(node.dataset.node);
      if ( p ) grow(p.x - NODE_R - 50, p.y - NODE_R - 20, p.x + NODE_R + 50, p.y + NODE_R + 60);
    }
    for ( const t of this.element.querySelectorAll(".cr-house-title") ) {
      const x = parseFloat(t.style.left);
      const y = parseFloat(t.style.top);
      grow(x - 230, y - 80, x + 230, y + 80);
    }
    const panel = this.#panelOffset(W);
    const gmBar = game.user.isGM ? 50 : 0;
    const availW = Math.max(200, W - panel - gmBar - 40);
    const availH = Math.max(200, H - TOP - BOTTOM - 20);
    const fitS = clamp(Math.min(availW / (maxX - minX), availH / (maxY - minY)), 0.18, 1.1);
    /* the first view stays readable: never smaller than 0.5, centred on the party when it does not fit */
    const s = initial ? Math.max(fitS, 0.5) : fitS;
    const cx = s > fitS ? 0 : (minX + maxX) / 2;
    const cy = s > fitS ? 0 : (minY + maxY) / 2;
    this.view.s = s;
    this.view.x = -cx * s - panel / 2 + gmBar / 2;
    this.view.y = -cy * s + (TOP - BOTTOM) / 2;
    this.#applyView(animate);
  }

  #centerOn(id, animate = true) {
    const stage = this.#stage;
    if ( !stage ) return;
    let p = id === PARTY_ID ? { x: 0, y: 0 } : this.geo.pos.get(id);
    if ( !p && id?.startsWith("house:") ) {
      const t = this.element.querySelector(`.cr-house-title[data-house="${id.slice(6)}"]`);
      if ( t ) p = { x: parseFloat(t.style.left), y: parseFloat(t.style.top) };
    }
    if ( !p ) return;
    const panel = this.#panelOffset(stage.clientWidth);
    this.view.s = Math.max(this.view.s, 0.7);
    this.view.x = -p.x * this.view.s - panel / 2;
    this.view.y = -p.y * this.view.s + (TOP - BOTTOM) / 2;
    this.#applyView(animate);
  }

  #zoomAt(factor, clientX = null, clientY = null) {
    const stage = this.#stage;
    if ( !stage ) return;
    const rect = stage.getBoundingClientRect();
    const cx = (clientX ?? rect.left + rect.width / 2) - rect.left - rect.width / 2;
    const cy = (clientY ?? rect.top + rect.height / 2) - rect.top - rect.height / 2;
    const wx = (cx - this.view.x) / this.view.s;
    const wy = (cy - this.view.y) / this.view.s;
    const s = clamp(this.view.s * factor, 0.15, 2.4);
    this.view.x = cx - wx * s;
    this.view.y = cy - wy * s;
    this.view.s = s;
  }

  #worldPoint(clientX, clientY) {
    const rect = this.#stage.getBoundingClientRect();
    return {
      x: (clientX - rect.left - rect.width / 2 - this.view.x) / this.view.s,
      y: (clientY - rect.top - rect.height / 2 - this.view.y) / this.view.s
    };
  }

  #onWheel(event) {
    if ( !event.target.closest?.(".cr-stage") ) return;
    event.preventDefault();
    this.#zoomAt(event.deltaY < 0 ? 1.12 : 1 / 1.12, event.clientX, event.clientY);
    this.#applyView();
  }

  #onDoubleClick(event) {
    if ( !event.target.closest?.(".cr-stage") ) return;
    const node = event.target.closest("[data-node]");
    if ( node ) this.#centerOn(node.dataset.node);
    else this.#fit(true);
  }

  #onPointerDown(event) {
    if ( event.button !== 0 ) return;
    if ( !event.target.closest?.(".cr-menu") ) this.#closeMenu();
    const stage = event.target.closest?.(".cr-stage");
    if ( !stage ) return;
    const nodeEl = event.target.closest("[data-node]");
    const badge = event.target.closest(".cr-badge");
    const title = event.target.closest(".cr-house-title");
    const nodeId = nodeEl?.dataset.node;
    const canDrag = nodeEl && nodeId !== PARTY_ID && game.user.isGM && !this.ui.playerView && !this.ui.linkFrom;
    const start = { x: event.clientX, y: event.clientY };
    const v0 = { ...this.view };
    const p0 = canDrag ? { ...this.geo.pos.get(nodeId) } : null;
    let moved = false;
    try {
      stage.setPointerCapture(event.pointerId);
    } catch {
      /* the pointer is gone */
    }
    const move = e => {
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if ( !moved && Math.hypot(dx, dy) < 5 ) return;
      moved = true;
      if ( canDrag ) {
        nodeEl.classList.add("is-dragging");
        this.#moveNode(nodeId, { x: p0.x + dx / this.view.s, y: p0.y + dy / this.view.s }, nodeEl);
      } else {
        stage.classList.add("is-panning");
        this.view.x = v0.x + dx;
        this.view.y = v0.y + dy;
        this.#applyView();
      }
    };
    const up = () => {
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerup", up);
      stage.removeEventListener("pointercancel", up);
      stage.classList.remove("is-panning");
      nodeEl?.classList.remove("is-dragging");
      if ( !moved ) {
        this.#onStageClick(nodeId, badge, title);
        return;
      }
      if ( canDrag ) this.#savePosition(nodeId).catch(err => reportError(err, "mover"));
    };
    stage.addEventListener("pointermove", move);
    stage.addEventListener("pointerup", up);
    stage.addEventListener("pointercancel", up);
  }

  #onStageClick(nodeId, badge, title) {
    if ( this.ui.linkFrom ) {
      if ( nodeId && nodeId !== PARTY_ID && nodeId !== this.ui.linkFrom ) {
        const from = this.ui.linkFrom;
        this.ui.linkFrom = null;
        this.render();
        openLinkEditor(null, { a: from, b: nodeId });
      }
      return;
    }
    if ( nodeId ) return this.#select(nodeId);
    if ( badge ) {
      const key = badge.dataset.link;
      return this.#select(key.startsWith("rel:") ? key.slice(4) : `link:${key}`);
    }
    if ( title ) return this.#select(`house:${title.dataset.house}`);
  }

  #select(id, { center = false } = {}) {
    this.ui.selected = id;
    if ( !this.ui.panel ) this.ui.panel = true;
    if ( center ) this.pendingFocus = id;
    this.render();
  }

  /** Move a node on screen (while dragging) and redraw its lines and badges. */
  #moveNode(id, p, nodeEl) {
    this.geo.pos.set(id, p);
    nodeEl.style.left = `${p.x}px`;
    nodeEl.style.top = `${p.y}px`;
    for ( const g of this.geo.links ) {
      if ( g.a !== id && g.b !== id ) continue;
      const pa = this.geo.pos.get(g.a);
      const pb = g.party ? { x: 0, y: 0 } : this.geo.pos.get(g.b);
      if ( !pa || !pb ) continue;
      const geo = linkGeometry(pa, pb, { party: g.party, labelW: g.labelW });
      for ( const path of this.element.querySelectorAll(`path[data-link="${CSS.escape(g.key)}"]`) ) path.setAttribute("d", geo.d);
      const badge = this.element.querySelector(`.cr-badge[data-link="${CSS.escape(g.key)}"]`);
      if ( badge ) {
        badge.style.left = `${geo.x.toFixed(1)}px`;
        badge.style.top = `${geo.y.toFixed(1)}px`;
      }
    }
  }

  async #savePosition(id) {
    const p = this.geo.pos.get(id);
    if ( !p ) return;
    await mutate(s => {
      const n = s.npcs.find(x => x.id === id);
      if ( n ) n.pos = { x: Math.round(p.x), y: Math.round(p.y) };
    });
  }

  #applySearch() {
    const q = fold(this.ui.q).trim();
    const root = this.element?.querySelector(".cr-root");
    if ( !root ) return;
    root.classList.toggle("is-searching", !!q);
    for ( const node of root.querySelectorAll(".cr-node") ) node.classList.toggle("is-match", !!q && node.dataset.search.includes(q));
  }

  /* -------------------------------------------- */
  /*  Right-click menu (GM)                       */
  /* -------------------------------------------- */

  #closeMenu() {
    this.element?.querySelector(".cr-menu")?.remove();
  }

  #onContextMenu(event) {
    const nodeEl = event.target.closest?.(".cr-node");
    if ( !nodeEl || !game.user.isGM || this.ui.playerView ) return;
    event.preventDefault();
    this.#closeMenu();
    const id = nodeEl.dataset.node;
    const n = getState().npcs.find(x => x.id === id);
    if ( !n ) return;
    const root = this.element.querySelector(".cr-root");
    const rect = root.getBoundingClientRect();
    const item = (action, icon, label, extra = "", on = false) => `<button type="button" class="${on ? "is-on" : ""}" data-action="${action}" data-id="${id}" ${extra}><i class="${icon}"></i> ${label}</button>`;
    const menu = document.createElement("div");
    menu.className = "cr-menu";
    menu.innerHTML = `<div class="cr-menu-title">${escapeHTML(n.name)}</div>
${STATE_KEYS.map(s => item("setState", STATES[s].icon, STATES[s].label, `data-state="${s}"`, n.state === s)).join("")}
<hr>
${item("editNpc", "fa-solid fa-pen", "Editar")}
${item("linkStart", "fa-solid fa-link", "Ligar a outro NPC…")}
${item("showAll", "fa-solid fa-tower-broadcast", "Mostrar a todos aqui")}
${n.pos ? item("unpin", "fa-solid fa-thumbtack-slash", "Posição automática") : ""}
<hr>
${item("removeNpc", "fa-solid fa-trash", "Remover", 'class="cr-danger"')}`;
    root.append(menu);
    const x = clamp(event.clientX - rect.left, 4, rect.width - 220);
    const y = clamp(event.clientY - rect.top, 4, rect.height - menu.offsetHeight - 4);
    menu.style.left = `${x}px`;
    menu.style.top = `${y}px`;
  }

  /* -------------------------------------------- */
  /*  Dropping actors (GM)                        */
  /* -------------------------------------------- */

  async #onDrop(event) {
    const doc = await droppedDocument(event);
    if ( !doc || !["Actor", "Token"].includes(doc.documentName) ) {
      ui.notifications.warn(`${MODULE_TITLE}: solte atores da barra lateral no chart.`);
      return;
    }
    const actor = doc.documentName === "Token" ? doc.actor : doc;
    const img = docImage(doc);
    const onNode = event.target.closest?.("[data-node]")?.dataset.node;
    const p = this.#worldPoint(event.clientX, event.clientY);
    if ( onNode === PARTY_ID || (!onNode && Math.hypot(p.x, p.y) < R_PARTY) ) {
      await mutate(s => {
        if ( !s.party.members.length ) {
          s.party.members = partyMembers(s).map(m => normalizeMember({ uuid: m.uuid, name: m.name, img: m.img }));
        }
        if ( s.party.members.some(m => m.uuid && m.uuid === actor?.uuid) ) return;
        s.party.members.push(normalizeMember({ uuid: actor?.uuid ?? "", name: doc.name, img }));
      });
      ui.notifications.info(`${MODULE_TITLE}: ${doc.name} está no centro do chart.`);
      return;
    }
    if ( onNode ) {
      const name = await mutate(s => {
        const n = s.npcs.find(x => x.id === onNode);
        if ( !n ) return null;
        n.actorUuid = actor?.uuid ?? "";
        if ( !n.img ) n.img = img;
        return n.name;
      });
      if ( name ) ui.notifications.info(`${MODULE_TITLE}: ${doc.name} ligado a ${name}.`);
      return;
    }
    const sector = sectorAt(computeLayout(getState()).sectors, p.x, p.y);
    const id = await mutate(s => {
      const npc = normalizeNpc({
        name: doc.name,
        img,
        actorUuid: actor?.uuid ?? "",
        house: sector?.house.id ?? NEUTRAL_ID,
        state: "hidden",
        pos: { x: p.x, y: p.y },
        order: nextOrder(s)
      }, new Set(s.houses.map(h => h.id)));
      s.npcs.push(npc);
      return npc.id;
    });
    this.ui.selected = id;
    ui.notifications.info(`${MODULE_TITLE}: ${doc.name} entrou em ${sector?.house.name ?? "Independentes"} (oculto para os jogadores).`);
  }

  /* -------------------------------------------- */
  /*  Notes                                       */
  /* -------------------------------------------- */

  async #submitNote(node) {
    const input = this.element.querySelector(`.cr-note-input[data-node="${CSS.escape(node)}"]`);
    const value = (input?.value ?? this.ui.drafts[node] ?? "").trim();
    if ( !value ) {
      ui.notifications.warn(`${MODULE_TITLE}: escreva a anotação primeiro.`);
      return;
    }
    if ( input ) input.disabled = true;
    try {
      const ok = await requestNote({ op: "add", node, text: value });
      if ( ok ) {
        delete this.ui.drafts[node];
        if ( input ) input.value = "";
      }
    } finally {
      if ( input ) input.disabled = false;
    }
  }

  /* -------------------------------------------- */
  /*  Actions                                     */
  /* -------------------------------------------- */

  static #gm() {
    if ( !game.user.isGM ) throw new Error("Só o mestre faz isso.");
  }

  static async #onSelect(event, target) {
    const id = target.dataset.id;
    if ( id ) this.#select(id, { center: true });
  }

  static async #onZoomIn() {
    this.#zoomAt(1.25);
    this.#applyView(true);
  }

  static async #onZoomOut() {
    this.#zoomAt(1 / 1.25);
    this.#applyView(true);
  }

  static async #onFit() {
    this.#fit(true);
  }

  static async #onTogglePanel() {
    this.ui.panel = !this.ui.panel;
    this.render();
  }

  static async #onMaximize() {
    if ( this.ui.restore ) {
      this.setPosition(this.ui.restore);
      this.ui.restore = null;
    } else {
      const { left, top, width, height } = this.position;
      this.ui.restore = { left, top, width, height };
      this.setPosition({ left: 0, top: 0, width: window.innerWidth, height: window.innerHeight });
    }
    setTimeout(() => this.#fit(true), 60);
  }

  static async #onSetState(event, target) {
    ChartApp.#gm();
    const { id, state } = target.dataset;
    if ( !STATE_KEYS.includes(state) ) return;
    await mutate(s => {
      const n = s.npcs.find(x => x.id === id);
      if ( n ) n.state = state;
    });
  }

  static async #onEditNpc(event, target) {
    ChartApp.#gm();
    openNpcEditor(target.dataset.id);
  }

  static async #onNewNpc() {
    ChartApp.#gm();
    const sel = this.ui.selected;
    const house = sel?.startsWith("house:") ? sel.slice(6) : getState().npcs.find(n => n.id === sel)?.house ?? NEUTRAL_ID;
    openNpcEditor(null, { house });
  }

  static async #onAddTokens() {
    ChartApp.#gm();
    openTokensDialog();
  }

  static async #onEditHouses() {
    ChartApp.#gm();
    openHousesEditor();
  }

  static async #onEditParty() {
    ChartApp.#gm();
    openPartyEditor();
  }

  static async #onRelayout() {
    ChartApp.#gm();
    const pinned = getState().npcs.filter(n => n.pos).length;
    if ( !pinned ) {
      ui.notifications.info(`${MODULE_TITLE}: todos os NPCs já estão na posição automática.`);
      return;
    }
    const ok = await DialogV2.confirm({
      window: { title: "Reorganizar" },
      content: `<p>Devolver ${pinned} NPC(s) movidos à mão para a posição automática da casa?</p>`,
      rejectClose: false
    });
    if ( !ok ) return;
    await mutate(s => {
      for ( const n of s.npcs ) n.pos = null;
    });
  }

  static async #onUnpin(event, target) {
    ChartApp.#gm();
    await mutate(s => {
      const n = s.npcs.find(x => x.id === target.dataset.id);
      if ( n ) n.pos = null;
    });
  }

  static async #onPlayerView() {
    ChartApp.#gm();
    this.ui.playerView = !this.ui.playerView;
    this.render();
  }

  static async #onShowAll(event, target) {
    ChartApp.#gm();
    const id = target.dataset.id ?? this.ui.selected ?? null;
    const n = id ? getState().npcs.find(x => x.id === id) : null;
    if ( n?.state === "hidden" ) {
      ui.notifications.warn(`${MODULE_TITLE}: ${n.name} está oculto. Os jogadores vão abrir o chart sem vê-lo.`);
    }
    showToAll(n && n.state !== "hidden" ? n.id : null);
    if ( n ) this.#centerOn(n.id);
  }

  static async #onReset() {
    ChartApp.#gm();
    const ok = await DialogV2.confirm({
      window: { title: "Restaurar padrão" },
      content: "<p>Voltar o chart ao que vem no módulo? Os NPCs, casas, ligações e <b>todas as anotações</b> atuais serão apagados.</p>",
      rejectClose: false
    });
    if ( !ok ) return;
    this.ui.selected = PARTY_ID;
    this.view.fitted = false;
    await saveState(defaultState());
  }

  static async #onLinkStart(event, target) {
    ChartApp.#gm();
    this.ui.linkFrom = target.dataset.id;
    this.render();
  }

  static async #onCancelLink() {
    this.ui.linkFrom = null;
    this.render();
  }

  static async #onRemoveNpc(event, target) {
    ChartApp.#gm();
    const id = target.dataset.id;
    const n = getState().npcs.find(x => x.id === id);
    if ( !n ) return;
    const ok = await DialogV2.confirm({
      window: { title: "Remover NPC" },
      content: `<p>Remover <b>${escapeHTML(n.name)}</b> do chart, com as ligações e anotações dele?</p>`,
      rejectClose: false
    });
    if ( !ok ) return;
    await mutate(s => {
      s.npcs = s.npcs.filter(x => x.id !== id);
      s.links = s.links.filter(l => l.a !== id && l.b !== id);
    });
  }

  static async #onOpenActor(event, target) {
    const n = getState().npcs.find(x => x.id === target.dataset.id);
    const actor = n?.actorUuid ? await foundry.utils.fromUuid(n.actorUuid) : null;
    if ( !actor ) {
      ui.notifications.warn(`${MODULE_TITLE}: o ator ligado não existe mais.`);
      return;
    }
    actor.sheet?.render({ force: true });
  }

  static async #onEditLink(event, target) {
    ChartApp.#gm();
    openLinkEditor(target.dataset.link);
  }

  static async #onToggleLink(event, target) {
    ChartApp.#gm();
    await mutate(s => {
      const l = s.links.find(x => x.id === target.dataset.link);
      if ( l ) l.hidden = !l.hidden;
    });
  }

  static async #onRemoveLink(event, target) {
    ChartApp.#gm();
    const id = target.dataset.link;
    await mutate(s => {
      s.links = s.links.filter(l => l.id !== id);
    });
    if ( this.ui.selected === `link:${id}` ) this.ui.selected = PARTY_ID;
  }

  static async #onRemoveMember(event, target) {
    ChartApp.#gm();
    await mutate(s => {
      s.party.members = s.party.members.filter(m => m.id !== target.dataset.member);
    });
  }

  static async #onRepChange(event, target) {
    ChartApp.#gm();
    const houseId = target.dataset.house;
    const step = (Number(target.dataset.delta) || 0) * (event.shiftKey ? 5 : 1);
    const key = `rep:${houseId}`;
    const input = this.element.querySelector(`.cr-rep-reason[data-house="${CSS.escape(houseId)}"]`);
    const motivo = (input?.value ?? this.ui.drafts[key] ?? "").trim();
    const moved = await mutate(s => {
      const h = s.houses.find(x => x.id === houseId);
      return h ? changeRep(h, { delta: step, motivo }) : 0;
    });
    if ( moved ) {
      delete this.ui.drafts[key];
      if ( input ) input.value = "";
    }
  }

  static async #onRepToggle(event, target) {
    ChartApp.#gm();
    await mutate(s => {
      const h = s.houses.find(x => x.id === target.dataset.house);
      if ( h ) h.repOn = !h.repOn;
    });
  }

  static async #onDelRepLog(event, target) {
    ChartApp.#gm();
    const { house, entry } = target.dataset;
    await mutate(s => {
      const h = s.houses.find(x => x.id === house);
      if ( h ) h.repLog = h.repLog.filter(e => e.id !== entry);
    });
  }

  static async #onAddNote(event, target) {
    await this.#submitNote(target.dataset.node);
  }

  static async #onEditNote(event, target) {
    const { node, note } = target.dataset;
    const state = getState();
    const holder = node === PARTY_ID ? state.party : state.npcs.find(n => n.id === node);
    const found = holder?.notes.find(x => x.id === note);
    if ( found ) openNoteEditor(node, found);
  }

  static async #onDelNote(event, target) {
    const { node, note } = target.dataset;
    const ok = await DialogV2.confirm({
      window: { title: "Apagar anotação" },
      content: "<p>Apagar esta anotação?</p>",
      rejectClose: false
    });
    if ( ok ) await requestNote({ op: "del", node, noteId: note });
  }
}
