// Dev-only data check for src/data/places.json.
// 1. Confirms each sourceUrl (Wikipedia) resolves to a real article.
// 2. Looks each place up on OpenStreetMap Nominatim and reports how far our
//    coordinates are from the OSM match.
// It never sets `verified: true` — that flag means a human checked the entry.
//
// Usage: node scripts/check-places.mjs [--out report.json]
// Respects the Nominatim usage policy: max 1 request per second, identifying UA.

import { readFile, writeFile } from "node:fs/promises";

const UA = "YatraAI-places-check/0.1 (hackathon dev script)";
const places = JSON.parse(await readFile(new URL("../src/data/places.json", import.meta.url), "utf8"));
const outIdx = process.argv.indexOf("--out");
const outPath = outIdx > -1 ? process.argv[outIdx + 1] : null;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const km = (a, b) => {
  const R = 6371, toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

async function checkWiki(url) {
  const m = url.match(/wikipedia\.org\/wiki\/(.+)$/);
  if (!m) return { ok: null, note: "not a Wikipedia URL" };
  const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${m[1]}`, { headers: { "User-Agent": UA } });
  if (!res.ok) return { ok: false, status: res.status };
  const j = await res.json();
  return { ok: j.type !== "disambiguation", title: j.title, type: j.type };
}

async function geocode(p) {
  const q = encodeURIComponent(`${p.name.replace(/\(.*?\)/g, "").trim()}, ${p.town}`);
  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?q=${q}&format=jsonv2&limit=1&countrycodes=in&viewbox=88.0,27.3,88.8,26.6&bounded=1`,
    { headers: { "User-Agent": UA } },
  );
  if (!res.ok) return null;
  const [hit] = await res.json();
  return hit ? { lat: +hit.lat, lng: +hit.lon, label: hit.display_name } : null;
}

const report = [];
for (const p of places) {
  const wiki = await checkWiki(p.sourceUrl).catch((e) => ({ ok: false, error: String(e) }));
  const osm = await geocode(p).catch(() => null);
  await sleep(1100);
  const row = {
    id: p.id,
    wiki,
    osm,
    offsetKm: osm ? +km(p, osm).toFixed(2) : null,
  };
  report.push(row);
  console.log(
    `${p.id.padEnd(32)} wiki:${String(wiki.ok).padEnd(5)} osm:${osm ? row.offsetKm + " km" : "no match"}`,
  );
}

if (outPath) await writeFile(outPath, JSON.stringify(report, null, 2));
