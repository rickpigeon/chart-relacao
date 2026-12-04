/**
 * Chart de Relação: constants and small helpers. Labels are Portuguese (no lang files).
 */
export const MODULE_ID = "chart-relacao";
export const MODULE_TITLE = "Chart de Relação";
export const SOCKET = `module.${MODULE_ID}`;
export const QUERY_NOTE = `${MODULE_ID}.nota`;

/** Folder (inside the Foundry Data folder) where the portraits of the bundled NPCs are looked for. */
export const PORTRAIT_DIR = "chart-relacao-retratos";

/** The center node. */
export const PARTY_ID = "party";
/** The house that holds NPCs without a house. It cannot be removed. */
export const NEUTRAL_ID = "neutros";

export const STATES = {
  hidden: { label: "Oculto", icon: "fa-solid fa-eye-slash", hint: "Os jogadores não veem." },
  unknown: { label: "Desconhecido", icon: "fa-solid fa-question", hint: "Os jogadores veem a sombra e ???." },
  known: { label: "Conhecido", icon: "fa-solid fa-eye", hint: "Os jogadores veem nome, retrato e ligação com o grupo." }
};
export const STATE_KEYS = Object.keys(STATES);

/** Kinds of relationship: icon and colour of the line. */
export const KINDS = {
  conhecido: { label: "Conhecido", icon: "fa-solid fa-link", color: "#c9b27a" },
  aliado: { label: "Aliado", icon: "fa-solid fa-handshake", color: "#3cc6c4" },
  afeto: { label: "Afeto", icon: "fa-solid fa-heart", color: "#e66aa6" },
  resgate: { label: "Resgate", icon: "fa-solid fa-hand", color: "#5aa6ee" },
  contrato: { label: "Contrato", icon: "fa-solid fa-file-signature", color: "#e0b64a" },
  divida: { label: "Dívida / favor", icon: "fa-solid fa-hand-holding-dollar", color: "#b48cf0" },
  comando: { label: "Comando", icon: "fa-solid fa-crown", color: "#f0d27a" },
  suspeita: { label: "Suspeita", icon: "fa-solid fa-eye", color: "#9aa6bd" },
  rival: { label: "Rival", icon: "fa-solid fa-bolt", color: "#f08a3c" },
  inimigo: { label: "Inimigo", icon: "fa-solid fa-crosshairs", color: "#e24848" }
};
export const KIND_KEYS = Object.keys(KINDS);

/** Reputation of the party with each house, from REP_MIN to REP_MAX. */
export const REP_MIN = -10;
export const REP_MAX = 10;
export const REP_TIERS = [
  { min: -10, max: -8, label: "Inimigos jurados", icon: "fa-solid fa-skull", color: "#e24848", hint: "A casa quer o grupo fora do caminho, custe o que custar." },
  { min: -7, max: -4, label: "Hostis", icon: "fa-solid fa-hand-fist", color: "#f08a3c", hint: "Portas fechadas, preços dobrados e olhos nas costas." },
  { min: -3, max: -1, label: "Desconfiados", icon: "fa-solid fa-eye", color: "#d9b25a", hint: "Falam com o grupo, mas não confiam nele." },
  { min: 0, max: 0, label: "Neutros", icon: "fa-solid fa-scale-balanced", color: "#9aa6bd", hint: "O grupo é só mais um nome na lista." },
  { min: 1, max: 3, label: "Cordiais", icon: "fa-solid fa-handshake-simple", color: "#7cc6a0", hint: "Recebem o grupo bem e às vezes fazem um favor." },
  { min: 4, max: 7, label: "Aliados", icon: "fa-solid fa-handshake", color: "#3cc6c4", hint: "Abrem portas, dividem informações e mandam ajuda." },
  { min: 8, max: 10, label: "Honrados", icon: "fa-solid fa-crown", color: "#f0d27a", hint: "O grupo tem a confiança da casa e voz nas decisões dela." }
];
export const repTier = value => REP_TIERS.find(t => value >= t.min && value <= t.max) ?? REP_TIERS[3];
/** "+3", "0", "−2" */
export const signed = value => (value > 0 ? `+${value}` : value < 0 ? `−${Math.abs(value)}` : "0");

/** Direction of a line. For the party relation, "a" is the NPC and "b" is the party. */
export const DIRS = {
  none: "Sem seta",
  ab: "Seta para o segundo",
  ba: "Seta para o primeiro",
  both: "Setas dos dois lados"
};

export const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, c => (
  { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
));

/** Escape and keep line breaks. */
export const multiline = value => escapeHTML(value).replace(/\n/g, "<br>");

export function initials(name) {
  const parts = String(name ?? "?").replace(/[^\p{L}\s]/gu, " ").split(/\s+/).filter(Boolean);
  if ( !parts.length ) return "?";
  return ((parts[0][0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

const DIACRITICS = new RegExp(`[${String.fromCharCode(0x300)}-${String.fromCharCode(0x36f)}]`, "g");
export const fold = s => String(s ?? "").normalize("NFD").replace(DIACRITICS, "").toLowerCase();

export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

/** "#rrggbb" or a fallback. */
export function hexColor(value, fallback = "#8a8f9c") {
  const v = String(value ?? "").trim();
  if ( /^#[0-9a-f]{6}$/i.test(v) ) return v.toLowerCase();
  if ( /^#[0-9a-f]{3}$/i.test(v) ) return `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`.toLowerCase();
  return fallback;
}

/** Image path without the extension, used to try .webp/.png/.jpg/.jpeg in turn. */
export function imageAlternatives(src) {
  const s = String(src ?? "");
  const m = s.match(/^(.*)\.(webp|png|jpe?g|gif|avif)$/i);
  if ( !m || /^(https?:|data:|blob:)/i.test(s) ) return [];
  return ["webp", "png", "jpg", "jpeg", "avif"].filter(e => e !== m[2].toLowerCase()).map(e => `${m[1]}.${e}`);
}
