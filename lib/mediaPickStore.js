/**
 * videoId → { title, url, thumbnail, ts } — keeps card click matched to media
 */
const STORE = new Map();
const TTL = 15 * 60 * 1000;

function prune() {
  const now = Date.now();
  for (const [k, v] of STORE) {
    if (!v || now - v.ts > TTL) STORE.delete(k);
  }
}

export function putMediaPick(videoId, data) {
  if (!videoId) return;
  prune();
  STORE.set(String(videoId), {
    title: data.title || "",
    url: data.url || (videoId ? `https://www.youtube.com/watch?v=${videoId}` : ""),
    thumbnail: data.thumbnail || "",
    duration: data.duration || "",
    channel: data.channel || "",
    ts: Date.now(),
  });
}

export function getMediaPick(videoId) {
  prune();
  return STORE.get(String(videoId)) || null;
}

export default { putMediaPick, getMediaPick };
