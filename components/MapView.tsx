import { useEffect, useRef } from "react";
import L from "leaflet";
import campusMap from "@/lib/campusMap.json";
import { catFace } from "@/lib/catArt";
import { BUILDINGS, buildingById, type Post } from "@/lib/data";
import { healthColor } from "./ui";

const CAMPUS = L.latLngBounds([35.8412, 127.1222], [35.8522, 127.1462]);
/** 이만큼 확대하면 건물 이름을 보여 준다. */
const NAME_ZOOM = 17;

// 아래부터 차례로 그린다. 길은 15.5배율에서의 굵기를 적는다.
const AREAS = [["campus", "#f1ebdf"], ["wood", "#d2d2b6"], ["green", "#dfdcc5"], ["pitch", "#cfd0b2"], ["water", "#c3ced0"]] as const;
const ROADS = [["small", 1.4], ["mid", 2.6], ["big", 5.6]] as const;

/** scripts/map.mjs가 줄여 둔 좌표를 위경도로 되돌린다. */
function shapes(key: keyof typeof campusMap) {
  return campusMap[key].map((line) => {
    let [lat, lng] = [3_583_000, 12_710_000];
    const points: [number, number][] = [];
    for (let i = 0; i < line.length; i += 2) points.push([(lat += line[i]) / 1e5, (lng += line[i + 1]) / 1e5]);
    return points;
  });
}

type Props = {
  posts: Post[];
  onSelect: (buildingId: string) => void;
  /** 찾아서 고른 건물. 지도를 그곳으로 옮기고 동그라미로 짚어 준다. 같은 건물을 다시 골라도 움직이게 n을 올린다. */
  focus?: { id: string; n: number };
  /** 내 위치. 지도를 그곳으로 옮기고 점으로 찍는다. */
  me?: { lat: number; lng: number; n: number };
};

export default function MapView({ posts, onSelect, focus, me }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const layer = useRef<L.LayerGroup>(null);
  const mapRef = useRef<L.Map>(null);
  /** 찾기로 고른 건물. 이름이 겹칠 때 이 건물의 이름을 먼저 보여 준다. */
  const focused = useRef<string>(undefined);
  const arrangeRef = useRef<() => void>(undefined);

  useEffect(() => {
    const map = L.map(box.current!, {
      center: [35.8467, 127.1304],
      zoom: 15.5,
      zoomSnap: 0.5,
      minZoom: 14,
      maxZoom: 19,
      maxBounds: CAMPUS.pad(0.4),
      zoomControl: false,
    });
    map.attributionControl.setPrefix(false).addAttribution('&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>');

    const renderer = L.canvas({ padding: 0.5 });
    const area = (key: keyof typeof campusMap, fillColor: string) =>
      L.polygon(shapes(key).map((s) => [s]), { renderer, stroke: false, fillColor, fillOpacity: 1, fillRule: "nonzero", interactive: false }).addTo(map);
    for (const [key, color] of AREAS) area(key, color);
    const roads = ROADS.map(([key, width]) => ({ width, line: L.polyline(shapes(key), { renderer, color: "#fbf8f2", interactive: false }).addTo(map) }));
    area("building", "#cdbfa5");

    const fit = () => {
      for (const { width, line } of roads) line.setStyle({ weight: width * 2 ** (map.getZoom() - 15.5) });
    };
    fit();
    map.on("zoomend", fit);

    layer.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
    };
  }, []);

  useEffect(() => {
    const group = layer.current!;
    const map = mapRef.current!;
    group.clearLayers();
    const placed: { at: L.LatLngTuple; button: HTMLButtonElement; worry: boolean }[] = [];
    const byBuilding = Map.groupBy(posts, (p) => p.buildingId);
    const labels: { id: string; at: L.LatLngTuple; name: HTMLSpanElement; top: number }[] = [];
    const names = L.layerGroup(
      BUILDINGS.map((b) => {
        const name = document.createElement("span");
        name.textContent = b.name;
        // top은 건물 자리에서 이름까지의 거리로, globals.css의 .map-name과 맞춘다.
        labels.push({ id: b.id, at: [b.lat, b.lng], name, top: byBuilding.has(b.id) ? 32 : 8 });
        return L.marker([b.lat, b.lng], {
          icon: L.divIcon({ html: name, className: `map-name ${byBuilding.has(b.id) ? "under-cat" : ""}`, iconSize: [0, 0] }),
          interactive: false,
          keyboard: false,
          zIndexOffset: -1000,
        });
      }),
    );
    // 고양이를 만난 건물의 이름부터 자리를 잡게 한다.
    labels.sort((a, b) => b.top - a.top);
    // 아직 글이 없는 건물은 작은 점으로 두고, 누르면 첫 제보를 받는 창이 열린다.
    for (const b of BUILDINGS) {
      if (byBuilding.has(b.id)) continue;
      const button = document.createElement("button");
      button.setAttribute("aria-label", `${b.name}, 첫 제보를 기다려요`);
      button.onclick = () => onSelect(b.id);
      L.marker([b.lat, b.lng], { icon: L.divIcon({ html: button, className: "empty-marker", iconSize: [30, 30] }), keyboard: false, zIndexOffset: -900 }).addTo(group);
    }
    // posts는 최신순이므로 건물마다 첫 글이 대표 고양이가 된다.
    for (const [id, list] of byBuilding) {
      const building = buildingById.get(id)!;
      const worry = healthColor(list[0].health);
      const button = document.createElement("button");
      button.setAttribute("aria-label", `${building.name}, 고양이 글 ${list.length}개${worry && `, ${list[0].health}`}`);
      const face = document.createElement("span");
      face.className = "face";
      face.innerHTML = catFace(list[0].coat);
      button.append(face);
      placed.push({ at: [building.lat, building.lng], button, worry: !!worry });
      if (worry) {
        button.className = `worry ${worry}`;
        const text = document.createElement("span");
        const name = document.createElement("b");
        name.textContent = building.name;
        text.className = "label";
        text.append(name, document.createElement("br"), list[0].health);
        button.append(text);
      }
      if (list.length > 1) {
        const count = document.createElement("span");
        count.className = "count";
        count.textContent = String(list.length);
        button.append(count);
      }
      button.onclick = () => onSelect(id);
      L.marker([building.lat, building.lng], {
        // 이름이 붙어 길어져도 고양이 얼굴이 건물 자리에 오게 한다.
        icon: L.divIcon({ html: button, className: "cat-marker", iconSize: [54, 54], iconAnchor: worry ? [32, 33] : [27, 27] }),
        keyboard: false,
        zIndexOffset: worry ? -500 : 0,
      }).addTo(group);
    }

    // 옆 고양이를 가리는 이름표는 접어서 얼굴만 남긴다. 확대하면 자리가 생겨 다시 펼쳐진다.
    const arrange = () => {
      if (map.getZoom() >= NAME_ZOOM) names.addTo(map);
      else names.remove();
      // 먼저 자리 잡은 이름과 겹치는 이름은 숨긴다. 확대하면 자리가 생겨 다시 보인다.
      const taken: { x: number; y: number; w: number; h: number }[] = [];
      const first = labels.filter((l) => l.id === focused.current);
      for (const { at, name, top } of map.hasLayer(names) ? [...first, ...labels.filter((l) => !first.includes(l))] : []) {
        const center = map.latLngToLayerPoint(at);
        const w = name.offsetWidth + 6;
        const h = name.offsetHeight + 2;
        const spot = { x: center.x - w / 2, y: center.y + top, w, h };
        const free = taken.every((t) => spot.x >= t.x + t.w || t.x >= spot.x + spot.w || spot.y >= t.y + t.h || t.y >= spot.y + spot.h);
        name.style.visibility = free ? "" : "hidden";
        if (free) taken.push(spot);
      }
      for (const { at, button, worry } of placed) {
        if (!worry) continue;
        button.classList.remove("folded");
        const here = map.latLngToLayerPoint(at);
        const right = button.offsetWidth - 32;
        const crowded = placed.some((other) => {
          if (other.button === button) return false;
          const there = map.latLngToLayerPoint(other.at);
          const dx = there.x - here.x;
          return dx > -45 && dx < right + 20 && Math.abs(there.y - here.y) < 48;
        });
        button.classList.toggle("folded", crowded);
      }
    };
    arrange();
    arrangeRef.current = arrange;
    map.on("zoomend", arrange);
    return () => {
      map.off("zoomend", arrange);
      names.remove();
    };
  }, [posts, onSelect]);

  useEffect(() => {
    const building = focus && buildingById.get(focus.id);
    if (!building) return;
    const map = mapRef.current!;
    const at: L.LatLngTuple = [building.lat, building.lng];
    focused.current = building.id;
    arrangeRef.current?.();
    // 건물 이름이 보이는 배율까지 다가간다.
    map.flyTo(at, Math.max(map.getZoom(), NAME_ZOOM + 0.5), { duration: 0.8 });
    const ring = L.marker(at, { icon: L.divIcon({ html: "<span></span>", className: "map-focus", iconSize: [0, 0] }), interactive: false, keyboard: false, zIndexOffset: -950 }).addTo(map);
    // 지도를 누르면 짚어 둔 동그라미를 지운다.
    const clear = () => {
      ring.remove();
      focused.current = undefined;
      arrangeRef.current?.();
    };
    map.once("click", clear);
    return () => {
      map.off("click", clear);
      clear();
    };
  }, [focus]);

  // 내 위치가 바뀌면 점만 옮긴다. 지도는 위치를 처음 찾았을 때(n이 오를 때)만 그곳으로 간다.
  const dot = useRef<L.Marker>(undefined);
  const flownTo = useRef(0);
  useEffect(() => {
    if (!me) {
      dot.current?.remove();
      return;
    }
    const map = mapRef.current!;
    const at: L.LatLngTuple = [me.lat, me.lng];
    dot.current ??= L.marker(at, { icon: L.divIcon({ html: "<span></span>", className: "map-me", iconSize: [0, 0] }), interactive: false, keyboard: false, zIndexOffset: 500 });
    dot.current.setLatLng(at).addTo(map);
    if (me.n !== flownTo.current) {
      flownTo.current = me.n;
      map.flyTo(at, Math.max(map.getZoom(), NAME_ZOOM), { duration: 0.8 });
    }
  }, [me]);

  return <div ref={box} className="isolate h-full w-full" />;
}
