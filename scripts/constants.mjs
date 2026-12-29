export const MODULE_ID = "chart-relacao";
export const MODULE_TITLE = "Chart de Relação";
export const SOCKET = `module.${MODULE_ID}`;
export const QUERY_NOTE = `${MODULE_ID}.nota`;

export const PORTRAIT_DIR = "chart-relacao-retratos";

export const PARTY_ID = "party";
export const NEUTRAL_ID = "neutros";

export const STATES = {
  hidden: { label: "Oculto", icon: "cr-ic cr-ic-eye-off", hint: "Os jogadores não veem." },
  unknown: { label: "Desconhecido", icon: "cr-ic cr-ic-circle-help", hint: "Os jogadores veem a sombra e ???." },
  known: { label: "Conhecido", icon: "cr-ic cr-ic-eye", hint: "Os jogadores veem nome, retrato e ligação com o grupo." }
};
export const STATE_KEYS = Object.keys(STATES);

export const KINDS = {
  conhecido: { label: "Conhecido", icon: "cr-ic cr-ic-link", color: "#c9b27a" },
  aliado: { label: "Aliado", icon: "cr-ic cr-ic-users-round", color: "#3cc6c4" },
  afeto: { label: "Afeto", icon: "cr-ic cr-ic-heart", color: "#e66aa6" },
  resgate: { label: "Resgate", icon: "cr-ic cr-ic-hand", color: "#5aa6ee" },
  contrato: { label: "Contrato", icon: "cr-ic cr-ic-signature", color: "#e0b64a" },
  divida: { label: "Dívida / favor", icon: "cr-ic cr-ic-coins", color: "#b48cf0" },
  comando: { label: "Comando", icon: "cr-ic cr-ic-crown", color: "#f0d27a" },
  suspeita: { label: "Suspeita", icon: "cr-ic cr-ic-eye", color: "#9aa6bd" },
  rival: { label: "Rival", icon: "cr-ic cr-ic-zap", color: "#f08a3c" },
  inimigo: { label: "Inimigo", icon: "cr-ic cr-ic-crosshair", color: "#e24848" }
};
export const KIND_KEYS = Object.keys(KINDS);

export const REP_MIN = -10;
export const REP_MAX = 10;
export const REP_TIERS = [
  { min: -10, max: -8, label: "Inimigos jurados", icon: "cr-ic cr-ic-skull", color: "#e24848", hint: "A casa quer o grupo fora do caminho, custe o que custar." },
  { min: -7, max: -4, label: "Hostis", icon: "cr-ic cr-ic-boxing-glove", color: "#f08a3c", hint: "Portas fechadas, preços dobrados e olhos nas costas." },
  { min: -3, max: -1, label: "Desconfiados", icon: "cr-ic cr-ic-eye", color: "#d9b25a", hint: "Falam com o grupo, mas não confiam nele." },
  { min: 0, max: 0, label: "Neutros", icon: "cr-ic cr-ic-scale", color: "#9aa6bd", hint: "O grupo é só mais um nome na lista." },
  { min: 1, max: 3, label: "Cordiais", icon: "cr-ic cr-ic-users", color: "#7cc6a0", hint: "Recebem o grupo bem e às vezes fazem um favor." },
  { min: 4, max: 7, label: "Aliados", icon: "cr-ic cr-ic-users-round", color: "#3cc6c4", hint: "Abrem portas, dividem informações e mandam ajuda." },
  { min: 8, max: 10, label: "Honrados", icon: "cr-ic cr-ic-crown", color: "#f0d27a", hint: "O grupo tem a confiança da casa e voz nas decisões dela." }
];
export const repTier = value => REP_TIERS.find(t => value >= t.min && value <= t.max) ?? REP_TIERS[3];
export const signed = value => (value > 0 ? `+${value}` : value < 0 ? `−${Math.abs(value)}` : "0");

export const DIRS = {
  none: "Sem seta",
  ab: "Seta para o segundo",
  ba: "Seta para o primeiro",
  both: "Setas dos dois lados"
};

export const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, c => (
  { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
));

export const multiline = value => escapeHTML(value).replace(/\n/g, "<br>");

export function initials(name) {
  const parts = String(name ?? "?").replace(/[^\p{L}\s]/gu, " ").split(/\s+/).filter(Boolean);
  if ( !parts.length ) return "?";
  return ((parts[0][0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

const DIACRITICS = new RegExp(`[${String.fromCharCode(0x300)}-${String.fromCharCode(0x36f)}]`, "g");
export const fold = s => String(s ?? "").normalize("NFD").replace(DIACRITICS, "").toLowerCase();

export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export function hexColor(value, fallback = "#8a8f9c") {
  const v = String(value ?? "").trim();
  if ( /^#[0-9a-f]{6}$/i.test(v) ) return v.toLowerCase();
  if ( /^#[0-9a-f]{3}$/i.test(v) ) return `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`.toLowerCase();
  return fallback;
}

export function imageAlternatives(src) {
  const s = String(src ?? "");
  const m = s.match(/^(.*)\.(webp|png|jpe?g|gif|avif)$/i);
  if ( !m || /^(https?:|data:|blob:)/i.test(s) ) return [];
  return ["webp", "png", "jpg", "jpeg", "avif"].filter(e => e !== m[2].toLowerCase()).map(e => `${m[1]}.${e}`);
}
