import { MODULE_ID, MODULE_TITLE, QUERY_NOTE } from "./constants.mjs";
import { getState, needsMigration, noteQuery, registerSettings, saveState, setting } from "./store.mjs";
import { ChartApp } from "./chart-app.mjs";
import { listenSocket, showToAll } from "./broadcast.mjs";
import { guard, reportError, watchUncaught } from "./errors.mjs";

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

async function saveMigration() {
  if ( !game.users.activeGM?.isSelf || !needsMigration() ) return;
  const before = new Set((setting("dados", {})?.npcs ?? []).map(n => n?.id));
  const state = await saveState(getState());
  const added = state.npcs.filter(n => !before.has(n.id)).length;
  ui.notifications.info(`${MODULE_TITLE}: reputação das casas ligada (começa em 0)${added ? ` e ${added} NPCs novos no chart, ocultos para os jogadores` : ""}.`);
}

Hooks.once("ready", () => {
  listenSocket();
  ChartApp.rememberKnown();
  saveMigration().catch(err => reportError(err, "migração"));
  const module = game.modules.get(MODULE_ID);
  if ( module ) {
    module.api = {
      open: (focus = null) => ChartApp.open({ focus }),
      show: (focus = null) => showToAll(focus),
      data: () => getState()
    };
  }
});

function onSettingChanged(setting) {
  if ( String(setting?.key ?? "").startsWith(`${MODULE_ID}.`) ) scheduleRefresh();
}
Hooks.on("createSetting", onSettingChanged);
Hooks.on("updateSetting", onSettingChanged);

Hooks.on("getSceneControlButtons", controls => {
  const tokens = controls?.tokens;
  if ( !tokens?.tools ) return;
  tokens.tools.chartRelacao = {
    name: "chartRelacao",
    title: MODULE_TITLE,
    icon: "cr-ic cr-ic-network",
    order: Object.keys(tokens.tools).length,
    button: true,
    visible: true,
    onChange: guard(() => ChartApp.open(), "abrir")
  };
});
