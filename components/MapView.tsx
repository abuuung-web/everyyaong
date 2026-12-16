import { useEffect, useRef } from "react";
import L from "leaflet";
import { buildingById, type Post } from "@/lib/data";

const CAMPUS = L.latLngBounds([35.8412, 127.1222], [35.8522, 127.1462]);

type Props = { posts: Post[]; onSelect: (buildingId: string) => void };

export default function MapView({ posts, onSelect }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const layer = useRef<L.LayerGroup>(null);

  useEffect(() => {
    const map = L.map(box.current!, {
      center: [35.8467, 127.1304],
      zoom: 15.5,
      zoomSnap: 0.5,
      minZoom: 14,
      maxBounds: CAMPUS.pad(0.4),
      zoomControl: false,
    });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    layer.current = L.layerGroup().addTo(map);
    return () => {
      map.remove();
    };
  }, []);

  useEffect(() => {
    const group = layer.current!;
    group.clearLayers();
    // posts는 최신순이므로 건물마다 첫 글이 대표 사진이 된다.
    for (const [id, list] of Map.groupBy(posts, (p) => p.buildingId)) {
      const building = buildingById.get(id)!;
      const button = document.createElement("button");
      button.setAttribute("aria-label", `${building.name}, 고양이 글 ${list.length}개`);
      const img = document.createElement("img");
      img.src = list[0].photos[0];
      img.alt = "";
      button.append(img);
      if (list.length > 1) {
        const count = document.createElement("span");
        count.textContent = String(list.length);
        button.append(count);
      }
      button.onclick = () => onSelect(id);
      L.marker([building.lat, building.lng], {
        icon: L.divIcon({ html: button, className: "cat-marker", iconSize: [52, 52] }),
        keyboard: false,
      }).addTo(group);
    }
  }, [posts, onSelect]);

  return <div ref={box} className="isolate h-full w-full" />;
}
