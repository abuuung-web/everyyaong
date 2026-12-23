import { useState } from "react";
import { distance, timeAgo, type Post } from "@/lib/data";
import { searchBuildings } from "@/lib/searchBuildings";
import { CatFace, healthColor, Icon, pill } from "./ui";
import SearchField from "./SearchField";

type Props = {
  posts: Post[];
  onSelect: (buildingId: string) => void;
  /** 내 위치. 알면 가까운 순으로 볼 수 있다. */
  me?: { lat: number; lng: number };
  onLocate: () => void;
};

const meters = (m: number) => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)}m` : `${(m / 1000).toFixed(1)}km`);

export default function ListView({ posts, onSelect, me, onLocate }: Props) {
  const [query, setQuery] = useState("");
  // 내 위치를 이미 아는 채로 들어오면 가까운 순으로 보여 준다.
  const [near, setNear] = useState(!!me);
  const byBuilding = Map.groupBy(posts, (p) => p.buildingId);
  const byNear = near && me;
  const rows = searchBuildings(query)
    .map((b) => ({ building: b, list: byBuilding.get(b.id) ?? [], far: me ? distance(me, b) : 0 }))
    // 가까운 순: 고양이를 만난 건물을 먼저, 그 안에서 가까운 곳부터. 아니면 글이 많은 순.
    .sort((a, b) => (byNear ? Number(!a.list.length) - Number(!b.list.length) || a.far - b.far : b.list.length - a.list.length));

  function toggleNear() {
    // 지도에서 내 위치를 꺼서 순서가 풀려 있으면, 다시 켜는 것으로 친다.
    if (!byNear && !me) onLocate();
    setNear(!byNear);
  }

  return (
    <div className="h-full overflow-y-auto">
      <SearchField value={query} onChange={setQuery} placeholder="공대 5호관, 중도" label="건물 이름 찾기" />
      <div className="flex items-center justify-between gap-3 px-5 pt-1">
        <p className="text-sm text-sub">{!query.trim() && byBuilding.size > 0 && `고양이를 만난 건물 ${byBuilding.size}곳`}</p>
        <button onClick={toggleNear} aria-pressed={!!byNear} className={`${pill(!!byNear)} shrink-0 gap-1.5`}>
          <Icon name="locate" className="size-[18px]" />내 주변 순
        </button>
      </div>
      <ul className="space-y-2 px-5 pb-5 pt-2.5">
        {rows.map(({ building, far, list: [latest, ...rest] }) => (
          <li key={building.id}>
            <button onClick={() => onSelect(building.id)} className={`flex min-h-[74px] w-full items-center gap-3 rounded-[22px] py-2 pl-3 pr-4 text-left ${latest ? "bg-sand" : "border-[1.2px] border-line"}`}>
              {latest && <CatFace coat={latest.coat} className="size-[50px]" />}
              <span className={`min-w-0 flex-1 ${latest ? "" : "pl-1.5"}`}>
                <span className="block font-bold">{building.name}</span>
                <span className="mt-0.5 block text-sm text-sub">
                  {byNear && `${meters(far)} · `}
                  {latest ? `글 ${rest.length + 1}개 · ${timeAgo(latest.createdAt)}` : "첫 제보를 기다려요"}
                </span>
              </span>
              {latest && healthColor(latest.health) && <span className={`shrink-0 rounded-full px-3 py-1 text-[13px] font-medium ${healthColor(latest.health)}`}>{latest.health}</span>}
            </button>
          </li>
        ))}
      </ul>
      {rows.length === 0 && <p className="p-8 text-center text-sub">그런 이름의 건물이 없어요.</p>}
    </div>
  );
}
