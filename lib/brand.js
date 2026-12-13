/** Central identity — ✦ 𝘼𝙉𝙄𝙈𝙀-𝙈𝘿 ✦ */
export const PROJECT_NAME = "✦ 𝘼𝙉𝙄𝙈𝙀-𝙈𝘿 ✦";
export const BOT_NAME = "Anime-MD";
export const DEVELOPER_NAME = "Only GOATS";
export const OWNER_LABEL = "Only FiXa";
export const WATERMARK = "★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔛𝔄 ★";
export const FOOTER = `★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★
𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖`;
export const LOGO_PATH = "./media/anime-md-logo.png";
export const LOGO_URL = "https://i.ibb.co/6PZ8Z9X/anime-md.jpg";
export const REPOSITORY_URL = process.env.REPO_URL || "";
export const SUPPORT_LINK = process.env.SUPPORT_LINK || "";

export function withWatermark(text = "", { clean = false } = {}) {
  if (clean) return String(text || "");
  const body = String(text || "").trimEnd();
  if (!body) return FOOTER;
  if (body.includes("𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔛𝔄") || body.includes("𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖")) return body;
  return `${body}\n\n${FOOTER}`;
}

export function brandCaption(lines = [], { clean = false } = {}) {
  const body = Array.isArray(lines) ? lines.join("\n") : String(lines || "");
  return withWatermark(body, { clean });
}

export default {
  PROJECT_NAME, BOT_NAME, DEVELOPER_NAME, OWNER_LABEL,
  WATERMARK, FOOTER, LOGO_PATH, LOGO_URL, REPOSITORY_URL, SUPPORT_LINK,
  withWatermark, brandCaption,
};
