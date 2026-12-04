/**
 * Chart de Relação: entry point.
 *
 * Opening the chart (everybody): the "Chart de Relação" button in the Token controls, a keybinding
 * (unassigned by default) or `game.modules.get("chart-relacao").api.open()`.
 * The GM can open it on every screen at once ("Mostrar a todos").
 */
import { MODULE_ID, MODULE_TITLE, QUERY_NOTE } from "./constants.mjs";
import { getState, needsMigration, noteQuery, registerSettings, saveState, setting } from "./store.mjs";
import { ChartApp } from "./chart-app.mjs";
import { listenSocket, showToAll } from "./broadcast.mjs";
import { watchUncaught } from "./errors.mjs";

/* Several settings can change in one save: redraw once. */
let refreshTimer = null;
function scheduleRefresh() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => ChartApp.onDataChanged(), 40);
}

Hooks.once("init", () => {
  watchUncaught();
  registerSettings();
  CONFIG.queries[QUERY_NOTE] = noteQuery;
  game.keybindings.register(MODULE_ID, "abrir", {
    name: `Abrir ${MODULE_TITLE}`,
    editable: [],
    restricted: false,
    onDown: () => {
      ChartApp.open();
      return true;
    }
  });
});

/** A chart saved by 1.0.0: the active GM saves it in the new format once (new NPCs come in as Ocultos). */
async function saveMigration() {
  if ( !game.users.activeGM?.isSelf || !needsMigration() ) return;
  const before = new Set((setting("dados", {})?.npcs ?? []).map(n => n?.id));
  const state = await saveState(getState());
  const added = state.npcs.filter(n => !before.has(n.id)).length;
  ui.notifications.info(`${MODULE_TITLE} 1.1.0: reputação das casas ligada (começa em 0)${added ? ` e ${added} NPCs novos no chart, ocultos para os jogadores` : ""}.`);
}

Hooks.once("ready", () => {
  listenSocket();
  ChartApp.rememberKnown();
  saveMigration().catch(err => console.error(`${MODULE_ID} | migração`, err));
  const module = game.modules.get(MODULE_ID);
  if ( module ) {
    module.api = {
      /** Open the chart on this screen. `focus`: an NPC id, "party" or "house:<id>". */
      open: (focus = null) => ChartApp.open({ focus }),
      /** GM: open the chart on every screen. */
      show: (focus = null) => showToAll(focus),
      /** A copy of the whole chart (GM data included: use it only as GM). */
      data: () => getState()
    };
  }
});

/* Redraw when the stored chart or an option changes (every client). */
function onSettingChanged(setting) {
  if ( String(setting?.key ?? "").startsWith(`${MODULE_ID}.`) ) scheduleRefresh();
}
Hooks.on("createSetting", onSettingChanged);
Hooks.on("updateSetting", onSettingChanged);

/* v13: controls is a record of controls, each with a record of tools. Visible to everybody. */
Hooks.on("getSceneControlButtons", controls => {
  const tokens = controls?.tokens;
  if ( !tokens?.tools ) return;
  tokens.tools.chartRelacao = {
    name: "chartRelacao",
    title: MODULE_TITLE,
    icon: "fa-solid fa-diagram-project",
    order: Object.keys(tokens.tools).length,
    button: true,
    visible: true,
    onChange: () => ChartApp.open()
  };
});
