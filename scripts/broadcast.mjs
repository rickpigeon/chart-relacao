import { MODULE_TITLE, SOCKET } from "./constants.mjs";
import { reportError } from "./errors.mjs";
import { applyNote } from "./store.mjs";

export function showToAll(focus = null) {
  if ( !game.user.isGM ) return;
  game.socket.emit(SOCKET, { type: "open", focus, from: game.user.id });
  ui.notifications.info(`${MODULE_TITLE}: chart aberto na tela de todos os jogadores.`);
}

export function listenSocket() {
  game.socket.on(SOCKET, async (data, senderId) => {
    try {
      const from = senderId ?? data?.from;
      if ( data?.type === "note" ) {
        if ( game.users.activeGM?.isSelf ) await applyNote({ ...data.payload, userId: from });
        return;
      }
      if ( !game.users.get(from)?.isGM ) return;
      if ( data.type === "open" ) {
        const { ChartApp } = await import("./chart-app.mjs");
        ChartApp.open({ focus: typeof data.focus === "string" ? data.focus : null });
      }
    } catch ( err ) {
      reportError(err, "socket");
    }
  });
}
