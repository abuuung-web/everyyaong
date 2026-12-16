/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { timeAgo, type Post } from "@/lib/data";
import { searchBuildings } from "@/lib/searchBuildings";

type Props = { posts: Post[]; onSelect: (buildingId: string) => void };

export default function ListView({ posts, onSelect }: Props) {
  const [query, setQuery] = useState("");
  const byBuilding = Map.groupBy(posts, (p) => p.buildingId);
  const rows = searchBuildings(query)
    .map((b) => ({ building: b, list: byBuilding.get(b.id) ?? [] }))
    .sort((a, b) => b.list.length - a.list.length);

  return (
    <div className="h-full overflow-y-auto bg-white">
      <div className="sticky top-0 bg-white p-4 pb-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="건물 찾기 (예: 공대 5호관, 중도)"
          aria-label="건물 이름 찾기"
          className="h-12 w-full rounded-xl bg-mist px-4 text-base"
        />
      </div>
      <ul>
        {rows.map(({ building, list }) => (
          <li key={building.id}>
            <button onClick={() => onSelect(building.id)} className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left">
              {list[0] ? (
                <img src={list[0].photos[0]} alt="" className="size-12 shrink-0 rounded-full object-cover" />
              ) : (
                <span className="size-12 shrink-0 rounded-full border-2 border-dashed border-line" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{building.name}</span>
                <span className="block text-sm text-sub">
                  {list[0] ? `글 ${list.length}개 · ${timeAgo(list[0].createdAt)}` : "아직 사진이 없어요"}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {rows.length === 0 && <p className="p-8 text-center text-sub">그런 이름의 건물이 없어요.</p>}
    </div>
  );
}
