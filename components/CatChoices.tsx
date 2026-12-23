/* eslint-disable @next/next/no-img-element */
import { buildingById, type Cat } from "@/lib/data";

/** 전에 올라온 고양이들 가운데 하나를 고른다. */
export default function CatChoices({ cats, selected, wrap, onPick }: { cats: Cat[]; selected?: string; wrap?: boolean; onPick: (cat: Cat) => void }) {
  return (
    <div className={wrap ? "grid grid-cols-3 gap-2" : "-mx-5 flex gap-2 overflow-x-auto px-5 py-0.5 [scrollbar-width:none]"}>
      {cats.map((c) => (
        <button key={c.id} type="button" aria-pressed={c.id === selected} onClick={() => onPick(c)} className={`${wrap ? "" : "w-[104px] shrink-0"} overflow-hidden rounded-[20px] border-2 text-left ${c.id === selected ? "border-ink bg-lav" : "border-transparent bg-sand"}`}>
          <img src={c.thumb} alt="" className="aspect-square w-full bg-line object-cover" />
          <span className="block truncate px-2.5 pt-1.5 text-[13px] font-medium">{c.name || `${c.coat} 고양이`}</span>
          <span className="block truncate px-2.5 pb-2 text-xs text-sub">{buildingById.get(c.buildingId)!.name}{c.count > 1 && ` · 글 ${c.count}개`}</span>
        </button>
      ))}
    </div>
  );
}
