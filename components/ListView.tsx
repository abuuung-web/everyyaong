import { useState } from "react";
import { timeAgo, type Post } from "@/lib/data";
import { searchBuildings } from "@/lib/searchBuildings";
import { CatFace, healthColor } from "./ui";
import SearchField from "./SearchField";

type Props = { posts: Post[]; onSelect: (buildingId: string) => void };

export default function ListView({ posts, onSelect }: Props) {
  const [query, setQuery] = useState("");
  const byBuilding = Map.groupBy(posts, (p) => p.buildingId);
  const rows = searchBuildings(query)
    .map((b) => ({ building: b, list: byBuilding.get(b.id) ?? [] }))
    .sort((a, b) => b.list.length - a.list.length);

  return (
    <div className="h-full overflow-y-auto">
      <SearchField value={query} onChange={setQuery} placeholder="공대 5호관, 중도" label="건물 이름 찾기" />
      {!query.trim() && byBuilding.size > 0 && <p className="px-5 pt-1 text-sm text-sub">고양이를 만난 건물 {byBuilding.size}곳</p>}
      <ul className="space-y-2 px-5 pb-5 pt-2.5">
        {rows.map(({ building, list: [latest, ...rest] }) => (
          <li key={building.id}>
            <button onClick={() => onSelect(building.id)} className={`flex min-h-[74px] w-full items-center gap-3 rounded-[22px] py-2 pl-3 pr-4 text-left ${latest ? "bg-sand" : "border-[1.2px] border-line"}`}>
              {latest && <CatFace coat={latest.coat} className="size-[50px]" />}
              <span className={`min-w-0 flex-1 ${latest ? "" : "pl-1.5"}`}>
                <span className="block font-bold">{building.name}</span>
                <span className="mt-0.5 block text-sm text-sub">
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
