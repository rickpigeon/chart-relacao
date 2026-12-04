/**
 * Chart de Relação: the small form windows (GM editors and the note editor).
 * One generic ApplicationV2 form; each editor gives its body, what to do on submit and its listeners.
 */
import {
  DIRS, KINDS, KIND_KEYS, MODULE_ID, MODULE_TITLE, NEUTRAL_ID, PARTY_ID, REP_MAX, REP_MIN, STATES, STATE_KEYS, escapeHTML, hexColor,
  imageAlternatives, initials, repTier
} from "./constants.mjs";
import { EMBLEMS, emblemSVG } from "./emblems.mjs";
import {
  changeRep, getState, mutate, nextOrder, normalizeHouse, normalizeLink, normalizeMember, normalizeNpc, requestNote
} from "./store.mjs";
import { guard, guardActions, reportError } from "./errors.mjs";

const { ApplicationV2 } = foundry.applications.api;

/* -------------------------------------------- */
/*  HTML helpers                                */
/* -------------------------------------------- */

const opt = (value, label, current) => `<option value="${escapeHTML(value)}"${value === current ? " selected" : ""}>${escapeHTML(label)}</option>`;
export const selectHTML = (name, options, current) => `<select name="${name}">${options.map(o => opt(o.value, o.label, current)).join("")}</select>`;
const inputHTML = (name, value, attrs = "") => `<input type="text" name="${name}" value="${escapeHTML(value)}" ${attrs}>`;
const areaHTML = (name, value, rows = 3, attrs = "") => `<textarea name="${name}" rows="${rows}" ${attrs}>${escapeHTML(value)}</textarea>`;
const group = (label, inner, hint = "", cls = "") => `<div class="form-group ${cls}"><label>${label}</label><div class="form-fields">${inner}</div>${hint ? `<p class="hint">${hint}</p>` : ""}</div>`;
const stacked = (label, inner, hint = "") => group(label, inner, hint, "stacked");

const houseOptions = state => state.houses.map(h => ({ value: h.id, label: h.name }));
const stateOptions = () => STATE_KEYS.map(k => ({ value: k, label: STATES[k].label }));
const kindOptions = (withNone = false) => [
  ...(withNone ? [{ value: "none", label: "Sem ligação com o grupo" }] : []),
  ...KIND_KEYS.map(k => ({ value: k, label: KINDS[k].label }))
];

function readForm(form) {
  const out = {};
  for ( const el of form.querySelectorAll("[name]") ) {
    const name = el.getAttribute("name");
    if ( el.type === "radio" ) {
      if ( el.checked ) out[name] = el.value;
    } else if ( el.type === "checkbox" ) {
      out[name] = el.checked;
    } else {
      out[name] = el.value;
    }
  }
  return out;
}

async function openChart(focus) {
  const { ChartApp } = await import("./chart-app.mjs");
  ChartApp.open({ focus });
}

function pickImage(input, onPick) {
  const FP = foundry.applications.apps.FilePicker.implementation;
  const picker = new FP({
    type: "image",
    current: input?.value || "",
    callback: path => {
      if ( input ) input.value = path;
      onPick?.(path);
    }
  });
  picker.render({ force: true });
}

/** Parse what was dropped (an Actor from the sidebar, usually). */
export async function droppedDocument(event) {
  let data;
  try {
    data = JSON.parse(event.dataTransfer?.getData("text/plain") || "null");
  } catch {
    return null;
  }
  if ( !data?.uuid ) return null;
  const doc = await foundry.utils.fromUuid(data.uuid);
  return doc ?? null;
}

/** Picture of an actor or a token for a portrait. */
export function docImage(doc) {
  if ( !doc ) return "";
  const actor = doc.documentName === "Token" ? doc.actor : doc;
  const img = actor?.img && !String(actor.img).includes("mystery-man") ? actor.img : "";
  return img || doc.texture?.src || actor?.prototypeToken?.texture?.src || actor?.img || "";
}

/* -------------------------------------------- */
/*  Generic form window                         */
/* -------------------------------------------- */

export class FormWindow extends ApplicationV2 {
  constructor(options = {}) {
    super(options);
    this.cfg = options.cfg ?? {};
  }

  static DEFAULT_OPTIONS = {
    tag: "form",
    classes: ["chart-relacao-form"],
    window: { resizable: true, icon: "fa-solid fa-pen" },
    position: { width: 560, height: "auto" },
    form: { handler: FormWindow.#onSubmit, submitOnChange: false, closeOnSubmit: true },
    actions: guardActions({ browse: FormWindow.#onBrowse })
  };

  static open({ id, title, icon, width, height, ...cfg }) {
    const existing = foundry.applications.instances.get(id);
    if ( existing ) {
      existing.bringToFront?.();
      return existing;
    }
    const app = new FormWindow({
      id,
      window: { title, icon: icon ?? "fa-solid fa-pen" },
      position: { width: width ?? 560, height: height ?? "auto" },
      cfg
    });
    app.render({ force: true });
    return app;
  }

  async _renderHTML() {
    const label = this.cfg.submitLabel ?? "Salvar";
    return `<div class="cr-form-body">${this.cfg.body ?? ""}</div>
<footer class="form-footer"><button type="submit"><i class="fa-solid fa-check"></i> ${escapeHTML(label)}</button></footer>`;
  }

  _replaceHTML(result, content) {
    content.innerHTML = result;
  }

  async _onRender(context, options) {
    await super._onRender(context, options);
    if ( this.cfg.onRender ) guard(this.cfg.onRender, "formulário")(this.element, this);
  }

  static async #onSubmit(event, form) {
    try {
      await this.cfg.onSubmit?.(readForm(form), form, this);
    } catch ( err ) {
      reportError(err, "salvar");
    }
  }

  static async #onBrowse(event, target) {
    const input = this.element.querySelector(`[name="${target.dataset.target}"]`);
    pickImage(input, () => input?.dispatchEvent(new Event("change", { bubbles: true })));
  }
}

/* -------------------------------------------- */
/*  NPC editor                                  */
/* -------------------------------------------- */

const portraitPreview = (img, name, x = 50, y = 22, z = 100) => `<div class="cr-ed-portrait"><span>${escapeHTML(initials(name))}</span>${img ? `<img src="${escapeHTML(img)}" data-alts="${escapeHTML(imageAlternatives(img).join("|"))}" alt="" style="--fx:${x}%;--fy:${y}%;--fz:${z / 100}">` : ""}</div>`;

/** A preview image that does not load tries the same name with another extension, then disappears. */
function previewFallback(root) {
  root.addEventListener("error", e => {
    const img = e.target;
    if ( img?.tagName !== "IMG" || !img.closest(".cr-ed-portrait") ) return;
    const alts = (img.dataset.alts || "").split("|").filter(Boolean);
    if ( alts.length ) {
      img.dataset.alts = alts.slice(1).join("|");
      img.src = alts[0];
    } else {
      img.remove();
    }
  }, true);
}

/**
 * Edit an NPC (or create one with `preset`).
 * preset: { house, state, name, img, actorUuid, pos }
 */
export function openNpcEditor(npcId = null, preset = {}) {
  if ( !game.user.isGM ) return null;
  const state = getState();
  const existing = npcId ? state.npcs.find(n => n.id === npcId) : null;
  if ( npcId && !existing ) {
    ui.notifications.warn(`${MODULE_TITLE}: esse NPC não existe mais.`);
    return null;
  }
  const n = existing ?? normalizeNpc({ name: preset.name || "Novo NPC", state: preset.state ?? "hidden", house: preset.house ?? NEUTRAL_ID, ...preset });
  const isNew = !existing;
  const dirOptions = [
    { value: "none", label: "Sem seta" },
    { value: "ab", label: "NPC → grupo" },
    { value: "ba", label: "Grupo → NPC" },
    { value: "both", label: "Dos dois lados" }
  ];
  const body = `
<div class="cr-ed-head">
  ${portraitPreview(n.img, n.name, n.imgX, n.imgY, n.imgZoom)}
  <div class="cr-ed-head-fields">
    ${group("Nome", inputHTML("name", n.name, "required"))}
    ${group("Título", inputHTML("title", n.title, 'placeholder="O Olho de Ferro, A Mercadora…"'))}
  </div>
</div>
${group("Casa", selectHTML("house", houseOptions(state), n.house))}
${group("Para os jogadores", selectHTML("state", stateOptions(), n.state), "Oculto: não aparece. Desconhecido: sombra e ???. Conhecido: nome, retrato e ligação com o grupo.")}
${group("Retrato", `${inputHTML("img", n.img, 'placeholder="caminho da imagem ou link"')}<button type="button" class="icon fa-solid fa-file-import" data-action="browse" data-target="img" data-tooltip="Escolher imagem"></button>`)}
${group("Enquadramento", `<input type="range" name="imgX" min="0" max="100" step="1" value="${n.imgX}" data-tooltip="Esquerda / direita"><input type="range" name="imgY" min="0" max="100" step="1" value="${n.imgY}" data-tooltip="Altura do rosto"><input type="range" name="imgZoom" min="100" max="300" step="5" value="${n.imgZoom}" data-tooltip="Zoom">`, "Lado (esquerda), altura do rosto (meio) e zoom (direita) do retrato no círculo. Útil para artes de corpo inteiro.")}
${group("Ator ligado", `${inputHTML("actorUuid", n.actorUuid, 'placeholder="solte um ator nesta janela"')}`, "Solte um ator da barra lateral nesta janela para ligar. Nome e retrato vêm junto quando estiverem vazios.")}
<fieldset class="cr-ed-rel"><legend>Ligação com o grupo (quando conhecido)</legend>
  ${group("Tipo", selectHTML("relKind", kindOptions(true), n.rel.kind))}
  ${group("Rótulo", inputHTML("relLabel", n.rel.label, 'placeholder="Contratante, Salvou o grupo…" maxlength="40"'))}
  ${group("Seta", selectHTML("relDir", dirOptions, n.rel.dir))}
</fieldset>
${stacked("Pista (o que os jogadores veem enquanto é desconhecido)", areaHTML("pista", n.pista, 2))}
${stacked("Descrição (aparece quando é conhecido)", areaHTML("desc", n.desc, 4))}
${stacked('<i class="fa-solid fa-user-secret"></i> Notas do mestre (só o mestre vê)', areaHTML("gmNotes", n.gmNotes, 3))}`;

  return FormWindow.open({
    id: `${MODULE_ID}-npc-${isNew ? foundry.utils.randomID() : n.id}`,
    title: isNew ? "Novo NPC" : `Editar: ${n.name}`,
    icon: "fa-solid fa-user-pen",
    width: 620,
    height: 820,
    body,
    onRender: (el) => {
      previewFallback(el);
      const img = el.querySelector("[name=img]");
      const nameInput = el.querySelector("[name=name]");
      const preview = () => {
        const box = el.querySelector(".cr-ed-portrait");
        if ( box ) box.outerHTML = portraitPreview(img.value.trim(), nameInput.value, el.querySelector("[name=imgX]").value, el.querySelector("[name=imgY]").value, el.querySelector("[name=imgZoom]").value);
      };
      img?.addEventListener("change", preview);
      for ( const r of el.querySelectorAll("input[type=range]") ) r.addEventListener("input", preview);
      el.addEventListener("dragover", e => e.preventDefault());
      el.addEventListener("drop", e => {
        e.preventDefault();
        droppedDocument(e).then(doc => {
          if ( !doc || !["Actor", "Token"].includes(doc.documentName) ) {
            ui.notifications.warn(`${MODULE_TITLE}: solte um ator aqui.`);
            return;
          }
          const actor = doc.documentName === "Token" ? doc.actor : doc;
          el.querySelector("[name=actorUuid]").value = actor?.uuid ?? doc.uuid;
          if ( !nameInput.value.trim() || nameInput.value === "Novo NPC" ) nameInput.value = doc.name;
          if ( !img.value.trim() ) {
            img.value = docImage(doc);
            preview();
          }
        }).catch(err => reportError(err, "soltar ator"));
      });
    },
    onSubmit: async v => {
      const saved = await mutate(s => {
        const base = isNew ? { ...n, order: nextOrder(s) } : s.npcs.find(x => x.id === n.id);
        if ( !base ) throw new Error("Esse NPC não existe mais.");
        const next = normalizeNpc({
          ...base,
          name: v.name,
          title: v.title,
          house: v.house,
          state: v.state,
          img: v.img,
          imgX: v.imgX,
          imgY: v.imgY,
          imgZoom: v.imgZoom,
          actorUuid: v.actorUuid,
          rel: { kind: v.relKind, label: v.relLabel, dir: v.relDir },
          pista: v.pista,
          desc: v.desc,
          gmNotes: v.gmNotes
        }, new Set(s.houses.map(h => h.id)));
        /* a new house puts the node back in the automatic layout of that house */
        if ( !isNew && base.house !== next.house ) next.pos = null;
        if ( isNew ) s.npcs.push(next);
        else s.npcs[s.npcs.indexOf(base)] = next;
        return next;
      });
      await openChart(saved.id);
    }
  });
}

/* -------------------------------------------- */
/*  Link editor                                 */
/* -------------------------------------------- */

/** Edit a link between two NPCs, or create one ({ a, b }). */
export function openLinkEditor(linkId = null, preset = {}) {
  if ( !game.user.isGM ) return null;
  const state = getState();
  const existing = linkId ? state.links.find(l => l.id === linkId) : null;
  if ( linkId && !existing ) {
    ui.notifications.warn(`${MODULE_TITLE}: essa ligação não existe mais.`);
    return null;
  }
  const l = existing ?? normalizeLink({ kind: "aliado", dir: "none", hidden: false, ...preset });
  const houses = new Map(state.houses.map(h => [h.id, h.name]));
  const npcOptions = [...state.npcs]
    .sort((x, y) => (houses.get(x.house) ?? "").localeCompare(houses.get(y.house) ?? "", "pt-BR") || x.name.localeCompare(y.name, "pt-BR"))
    .map(n => ({ value: n.id, label: `${n.name} (${houses.get(n.house) ?? "?"})` }));
  const dirOptions = Object.entries(DIRS).map(([value, label]) => ({ value, label }));
  const body = `
${group("Primeiro", selectHTML("a", npcOptions, l.a))}
${group("Segundo", selectHTML("b", npcOptions, l.b))}
${group("Tipo", selectHTML("kind", kindOptions(false), l.kind))}
${group("Rótulo", inputHTML("label", l.label, 'placeholder="Melhores amigos, Dívida…" maxlength="40"'))}
${group("Seta", selectHTML("dir", dirOptions, l.dir))}
${group("Oculta", `<input type="checkbox" name="hidden" ${l.hidden ? "checked" : ""}>`, "Ligações ocultas só aparecem para o mestre. Uma ligação visível aparece para os jogadores quando os dois NPCs não estão ocultos.")}`;
  return FormWindow.open({
    id: `${MODULE_ID}-link-${existing ? l.id : foundry.utils.randomID()}`,
    title: existing ? "Editar ligação" : "Nova ligação",
    icon: "fa-solid fa-link",
    width: 520,
    body,
    onSubmit: async v => {
      if ( !v.a || !v.b || v.a === v.b ) {
        ui.notifications.warn(`${MODULE_TITLE}: escolha dois NPCs diferentes.`);
        return;
      }
      await mutate(s => {
        const next = normalizeLink({ ...l, a: v.a, b: v.b, kind: v.kind, label: v.label, dir: v.dir, hidden: v.hidden });
        const i = s.links.findIndex(x => x.id === l.id);
        if ( i >= 0 ) s.links[i] = next;
        else s.links.push(next);
      });
    }
  });
}

/* -------------------------------------------- */
/*  Houses                                      */
/* -------------------------------------------- */

function houseRow(h, i) {
  const neutral = h.id === NEUTRAL_ID;
  const emblemOptions = Object.entries(EMBLEMS).map(([value, label]) => ({ value, label }));
  return `<fieldset class="cr-house-row" data-row="${i}" style="--house:${h.color}">
  <legend><span class="cr-house-ico">${emblemSVG(h.emblem)}</span> ${escapeHTML(h.name)}${neutral ? " <em>(fixa)</em>" : ""}</legend>
  <input type="hidden" name="h${i}.id" value="${escapeHTML(h.id)}">
  ${group("Nome", inputHTML(`h${i}.name`, h.name, 'maxlength="60"'))}
  ${group("Cor e emblema", `<input type="color" name="h${i}.color" value="${hexColor(h.color)}">${selectHTML(`h${i}.emblem`, emblemOptions, h.emblem)}`)}
  ${group("Subtítulo", inputHTML(`h${i}.tagline`, h.tagline, 'maxlength="60" placeholder="Militaristas…"'))}
  ${stacked("Descrição (todos veem)", areaHTML(`h${i}.desc`, h.desc, 2))}
  ${stacked('<i class="fa-solid fa-user-secret"></i> Nota do mestre', areaHTML(`h${i}.gmNote`, h.gmNote, 2))}
  ${group("Reputação do grupo", `<input type="number" name="h${i}.rep" value="${h.rep}" min="${REP_MIN}" max="${REP_MAX}" step="1"><span class="cr-ed-tier">${repTier(h.rep).label}</span><label class="checkbox"><input type="checkbox" name="h${i}.repOn"${h.repOn ? " checked" : ""}> os jogadores veem</label>`, `De ${REP_MIN} a +${REP_MAX}. Uma mudança aqui entra no histórico sem motivo; para dar um motivo, use os botões − e + no painel da casa.`)}
  ${neutral ? "" : group("Remover", `<input type="checkbox" name="h${i}.remove">`, "Os NPCs desta casa passam para Independentes.")}
</fieldset>`;
}

export function openHousesEditor() {
  if ( !game.user.isGM ) return null;
  const state = getState();
  const body = `<p class="hint">Cada casa ganha uma fatia do círculo, na ordem abaixo (a primeira fica no alto). Independentes só aparece quando tem alguém.</p>
<div class="cr-house-rows">${state.houses.map(houseRow).join("")}</div>
<button type="button" class="cr-add-house"><i class="fa-solid fa-plus"></i> Nova casa</button>`;
  return FormWindow.open({
    id: `${MODULE_ID}-casas`,
    title: "Casas",
    icon: "fa-solid fa-chess-rook",
    width: 620,
    height: 820,
    body,
    onRender: el => {
      const rows = el.querySelector(".cr-house-rows");
      let nextRow = 1000;
      el.querySelector(".cr-add-house")?.addEventListener("click", () => {
        const i = nextRow++;
        const h = normalizeHouse({ id: foundry.utils.randomID(), name: "Nova casa", color: "#8c5cd6", emblem: "escudo" });
        rows.insertAdjacentHTML("beforeend", houseRow(h, i));
        rows.lastElementChild?.scrollIntoView({ block: "nearest" });
      });
      el.addEventListener("input", e => {
        const row = e.target.closest(".cr-house-row");
        if ( !row ) return;
        const color = row.querySelector("input[type=color]")?.value;
        if ( color ) row.style.setProperty("--house", color);
        const repInput = row.querySelector("input[type=number]");
        const tier = row.querySelector(".cr-ed-tier");
        if ( repInput && tier ) tier.textContent = repTier(Math.max(REP_MIN, Math.min(REP_MAX, Math.round(Number(repInput.value)) || 0))).label;
        const emblem = row.querySelector("select")?.value;
        const ico = row.querySelector(".cr-house-ico");
        if ( ico && emblem ) ico.innerHTML = emblemSVG(emblem);
      });
    },
    onSubmit: async (v, form) => {
      const rows = [...form.querySelectorAll(".cr-house-row")].map(r => r.dataset.row);
      await mutate(s => {
        const keep = [];
        const removed = new Set();
        for ( const i of rows ) {
          const get = k => v[`h${i}.${k}`];
          const houseId = get("id");
          if ( get("remove") && houseId !== NEUTRAL_ID ) {
            removed.add(houseId);
            continue;
          }
          /* the reputation and its history stay; a new value goes through changeRep (history) */
          const old = s.houses.find(h => h.id === houseId);
          const house = normalizeHouse({
            id: houseId, name: get("name"), color: get("color"), emblem: get("emblem"), tagline: get("tagline"), desc: get("desc"),
            gmNote: get("gmNote"), rep: old?.rep ?? 0, repLog: old?.repLog ?? [], repOn: get("repOn")
          });
          changeRep(house, { set: get("rep") });
          keep.push(house);
        }
        /* the neutral house stays last */
        const neutral = keep.find(h => h.id === NEUTRAL_ID);
        s.houses = [...keep.filter(h => h.id !== NEUTRAL_ID), ...(neutral ? [neutral] : [])];
        for ( const n of s.npcs ) {
          if ( removed.has(n.house) ) {
            n.house = NEUTRAL_ID;
            n.pos = null;
          }
        }
      });
    }
  });
}

/* -------------------------------------------- */
/*  Party and chart title                       */
/* -------------------------------------------- */

export function openPartyEditor() {
  if ( !game.user.isGM ) return null;
  const state = getState();
  const members = state.party.members;
  const list = members.length
    ? `<ul class="cr-member-list">${members.map((m, i) => `<li>
        <span class="cr-ed-mini">${m.img ? `<img src="${escapeHTML(m.img)}" alt="">` : escapeHTML(initials(m.name))}</span>
        <span>${escapeHTML(m.name)}</span>
        <label><input type="checkbox" name="rm${i}"> remover</label></li>`).join("")}</ul>`
    : `<p class="hint">Nenhum membro escolhido: o centro mostra os personagens ligados aos jogadores (em Configurar jogador).</p>`;
  const body = `
${group("Título do chart", inputHTML("title", state.title, 'maxlength="60"'))}
${group("Nome do grupo", inputHTML("name", state.party.name, 'maxlength="60"'))}
<fieldset><legend>Membros no centro</legend>
  ${list}
  ${group("Adicionar", '<label class="checkbox"><input type="checkbox" name="addUsers"> os personagens dos jogadores</label>')}
  <p class="hint">Também dá para arrastar atores da barra lateral até o centro do chart.</p>
</fieldset>`;
  return FormWindow.open({
    id: `${MODULE_ID}-grupo`,
    title: "Grupo e título",
    icon: "fa-solid fa-users",
    width: 520,
    body,
    onSubmit: async v => {
      await mutate(s => {
        s.title = v.title;
        s.party.name = v.name;
        s.party.members = s.party.members.filter((m, i) => !v[`rm${i}`]);
        if ( v.addUsers ) {
          for ( const u of game.users ) {
            const c = u.character;
            if ( u.isGM || !c || s.party.members.some(m => m.uuid === c.uuid) ) continue;
            s.party.members.push(normalizeMember({ uuid: c.uuid, name: c.name, img: c.img }));
          }
        }
      });
    }
  });
}

/* -------------------------------------------- */
/*  Selected tokens -> NPCs                     */
/* -------------------------------------------- */

export function openTokensDialog() {
  if ( !game.user.isGM ) return null;
  const tokens = canvas?.tokens?.controlled ?? [];
  if ( !tokens.length ) {
    ui.notifications.warn(`${MODULE_TITLE}: selecione um ou mais tokens na cena primeiro (ou arraste atores para o chart).`);
    return null;
  }
  const state = getState();
  const body = `<ul class="cr-member-list">${tokens.map(t => `<li><span class="cr-ed-mini"><img src="${escapeHTML(docImage(t.document))}" alt=""></span><span>${escapeHTML(t.document.name)}</span></li>`).join("")}</ul>
${group("Casa", selectHTML("house", houseOptions(state), NEUTRAL_ID))}
${group("Para os jogadores", selectHTML("state", stateOptions(), "hidden"))}`;
  return FormWindow.open({
    id: `${MODULE_ID}-tokens`,
    title: `Adicionar ${tokens.length} token(s)`,
    icon: "fa-solid fa-user-plus",
    width: 480,
    submitLabel: "Adicionar ao chart",
    body,
    onSubmit: async v => {
      const ids = await mutate(s => {
        let order = nextOrder(s);
        const houseIds = new Set(s.houses.map(h => h.id));
        return tokens.map(t => {
          const npc = normalizeNpc({
            name: t.document.name,
            img: docImage(t.document),
            actorUuid: t.actor?.uuid ?? "",
            house: v.house,
            state: v.state,
            order: order++
          }, houseIds);
          s.npcs.push(npc);
          return npc.id;
        });
      });
      ui.notifications.info(`${MODULE_TITLE}: ${ids.length} NPC(s) adicionados.`);
      await openChart(ids[0]);
    }
  });
}

/* -------------------------------------------- */
/*  Notes                                       */
/* -------------------------------------------- */

export function openNoteEditor(node, note) {
  const body = stacked("Anotação", areaHTML("texto", note.texto, 6, 'maxlength="1500"'));
  return FormWindow.open({
    id: `${MODULE_ID}-nota-${note.id}`,
    title: "Editar anotação",
    icon: "fa-solid fa-feather",
    width: 480,
    body,
    onSubmit: async v => {
      await requestNote({ op: "edit", node, noteId: note.id, text: v.texto });
    }
  });
}

export { PARTY_ID };
