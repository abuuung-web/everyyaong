// 지도 바탕에 쓸 길과 건물 모양을 OpenStreetMap에서 받아 lib/campusMap.json으로 줄인다.
// 캠퍼스 모습이 바뀌었을 때만 다시 실행한다: node scripts/map.mjs
import { writeFileSync } from "node:fs";

const BOX = "35.8345,127.1095,35.8590,127.1590";
const QUERY = `[out:json][timeout:60][bbox:${BOX}];(
  way[building];way[highway];way[natural~"wood|water"];way[leisure~"pitch|park"];way[landuse=grass];way[amenity=university];
  relation[building];relation[natural~"wood|water"];relation[leisure=park];relation[amenity=university];
);out geom;`;

const res = await fetch("https://overpass-api.de/api/interpreter", {
  method: "POST",
  headers: { "User-Agent": "campus-map-script/1.0" },
  body: new URLSearchParams({ data: QUERY }),
});
if (!res.ok) throw new Error(`OpenStreetMap 응답 ${res.status}`);
const { elements } = await res.json();

function kind(t) {
  if (t.building) return "building";
  if (/^(primary|secondary|tertiary|unclassified)/.test(t.highway)) return "big";
  if (/^(residential|living_street)$/.test(t.highway)) return "mid";
  if (t.highway === "service") return "small";
  if (t.natural) return t.natural;
  if (t.leisure === "pitch") return "pitch";
  if (t.amenity === "university") return "campus";
  if (t.leisure === "park" || t.landuse === "grass") return "green";
}

// 1m 단위로 줄이고, 앞 점과의 차이만 적어 파일을 작게 만든다.
const layers = {};
for (const e of elements) {
  const k = kind(e.tags ?? {});
  if (!k) continue;
  const shapes = e.geometry ? [e.geometry] : e.members.filter((m) => m.geometry && m.role !== "inner").map((m) => m.geometry);
  for (const shape of shapes) {
    let last = [3_583_000, 12_710_000];
    const line = [];
    for (const { lat, lon } of shape) {
      const now = [Math.round(lat * 1e5), Math.round(lon * 1e5)];
      if (line.length && now[0] === last[0] && now[1] === last[1]) continue;
      line.push(now[0] - last[0], now[1] - last[1]);
      last = now;
    }
    (layers[k] ??= []).push(line);
  }
}
writeFileSync("lib/campusMap.json", `${JSON.stringify(layers)}\n`);
console.log(Object.entries(layers).map(([k, v]) => `${k} ${v.length}`).join(", "));
