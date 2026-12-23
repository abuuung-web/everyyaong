/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { buildingById, type Cat } from "@/lib/data";
import { field, pill } from "./ui";

type Props = {
  cats: Cat[];
  /** 지금 글의 건물과 생김새. 이와 가까운 고양이를 먼저 보여 준다. */
  buildingId?: string;
  coat?: string;
  selected?: string;
  /** 처음에 보여 줄 수. 나머지는 "더 보기"로 잇는다. */
  first: number;
  onPick: (cat: Cat) => void;
};

/** 카드에는 짧게 적는다. 예: "중성화(귀 잘림)" → "귀 잘림" */
const shortTrait = (trait: string) => trait.match(/\((.+)\)/)?.[1] ?? trait;

/**
 * 전에 올라온 고양이들 가운데 하나를 고른다.
 * 찾는 말이 없으면 같은 건물이나 같은 생김새인 고양이만, 있으면 이름·건물·생김새가 맞는 모든 고양이를 보여 준다.
 */
export default function CatChoices({ cats, buildingId, coat, selected, first, onPick }: Props) {
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(first);

  const q = query.trim().toLowerCase();
  const place = (c: Cat) => buildingById.get(c.buildingId)!.name;
  // 이름이 없는 고양이는 생김새로 부른다. 찾을 때도 이 이름으로 찾는다.
  const label = (c: Cat) => c.name || `${c.coat} 고양이`;
  // 고른 고양이, 건물과 생김새가 모두 같은 고양이, 같은 건물, 같은 생김새 순.
  const rank = (c: Cat) => (c.id === selected ? 0 : 4 - (c.buildingId === buildingId ? 2 : 0) - (c.coat === coat ? 1 : 0));
  const list = cats
    .filter((c) => (q ? [label(c), place(c)].some((text) => text.toLowerCase().includes(q)) : rank(c) < 4))
    .sort((a, b) => rank(a) - rank(b));

  return (
    <div>
      <input
        type="search"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setLimit(first);
        }}
        // 양식 안에서 Enter를 눌러도 글이 올라가지 않게 한다.
        onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
        aria-label="고양이 이름이나 건물로 찾기"
        placeholder="고양이 이름이나 건물로 찾기"
        className={field}
      />
      {list.length === 0 && (
        <p className="mt-3 text-sm text-sub">{q ? "찾는 고양이가 없어요." : "이 건물이나 생김새로 올라온 고양이가 아직 없어요. 다른 곳에서 본 고양이는 이름이나 건물로 찾아보세요."}</p>
      )}
      <div className="mt-3 grid grid-cols-3 gap-2">
        {list.slice(0, limit).map((c) => (
          <button key={c.id} type="button" aria-pressed={c.id === selected} onClick={() => onPick(c)} className={`overflow-hidden rounded-[20px] border-2 text-left ${c.id === selected ? "border-ink bg-lav" : "border-transparent bg-sand"}`}>
            <img src={c.thumb} alt="" className="aspect-square w-full bg-line object-cover" />
            <span className="block truncate px-2.5 pt-1.5 text-[13px] font-medium">{label(c)}</span>
            <span className="block truncate px-2.5 text-xs text-sub">{place(c)}{c.count > 1 && ` · 글 ${c.count}개`}</span>
            <span className="flex flex-wrap gap-1 px-2 pb-2 pt-1">
              {c.traits.map((t) => <span key={t} className="rounded-full bg-paper px-1.5 py-0.5 text-[11px] leading-tight text-sub">{shortTrait(t)}</span>)}
            </span>
          </button>
        ))}
      </div>
      {list.length > limit && (
        <button type="button" onClick={() => setLimit(limit + first)} className={`${pill()} mt-3 w-full`}>더 보기 ({list.length - limit}마리 더)</button>
      )}
    </div>
  );
}
