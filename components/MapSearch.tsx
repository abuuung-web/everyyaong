import { useState } from "react";
import { searchBuildings } from "@/lib/searchBuildings";
import { buildingById, type Cat } from "@/lib/data";
import { CatFace, field, Icon } from "./ui";

const squash = (text: string) => text.replace(/\s/g, "").toLowerCase();

/** 지도 위의 찾기 버튼. 누르면 찾는 창이 펼쳐지고, 고양이나 건물을 고르면 지도가 그곳으로 간다. */
export default function MapSearch({ cats, onPick }: { cats: Cat[]; onPick: (buildingId: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const q = squash(query);
  // 이름이 있는 고양이만 찾는다. 고양이는 가장 최근에 만난 건물로 안내한다.
  const foundCats = q ? cats.filter((c) => c.name && squash(c.name).includes(q)) : [];
  const foundBuildings = q ? searchBuildings(query) : [];
  const row = "flex min-h-12 w-full items-center gap-3 border-b border-line px-5 text-left last:border-b-0";
  const heading = "bg-sand px-5 py-1.5 text-[13px] font-bold text-sub";

  function close() {
    setOpen(false);
    setQuery("");
  }
  function pick(buildingId: string) {
    onPick(buildingId);
    close();
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} aria-label="고양이나 건물 찾기" className="absolute right-3 top-3 z-[1001] flex size-11 items-center justify-center rounded-full border-[1.2px] border-ink bg-paper">
        <Icon name="search" className="size-[22px]" />
      </button>
    );
  }
  return (
    <div className="absolute inset-x-3 top-3 z-[1002] overflow-hidden rounded-[28px] border-[1.2px] border-ink bg-paper has-[input:focus-visible]:outline-[2.5px] has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-ink" onKeyDown={(e) => e.key === "Escape" && close()}>
      <div className="relative flex items-center">
        <Icon name="search" className="pointer-events-none absolute left-4 size-[22px]" />
        <input autoFocus type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="고양이나 건물 이름으로 찾기" aria-label="고양이나 건물 이름으로 찾기" className={`${field} border-0! pl-12 pr-2 outline-none!`} />
        <button onClick={close} aria-label="찾기 닫기" className="flex size-[52px] shrink-0 items-center justify-center">
          <Icon name="close" className="size-5" />
        </button>
      </div>
      {foundCats.length + foundBuildings.length > 0 && (
        <div className="max-h-60 overflow-y-auto border-t border-line">
          {foundCats.length > 0 && <p className={heading}>고양이 {foundCats.length}</p>}
          {foundCats.map((c) => (
            <button key={c.id} onClick={() => pick(c.buildingId)} className={row}>
              <CatFace coat={c.coat} className="size-7" />
              <span className="min-w-0 flex-1 truncate">{c.name}</span>
              <span className="shrink-0 text-sm text-sub">{buildingById.get(c.buildingId)!.name}</span>
            </button>
          ))}
          {foundBuildings.length > 0 && <p className={heading}>건물 {foundBuildings.length}</p>}
          {foundBuildings.map((b) => (
            <button key={b.id} onClick={() => pick(b.id)} className={row}>
              <Icon name="pin" className="size-7 p-0.5 text-sub" />
              <span className="min-w-0 flex-1 truncate">{b.name}</span>
            </button>
          ))}
        </div>
      )}
      {q && foundCats.length + foundBuildings.length === 0 && <p className="border-t border-line px-5 py-3 text-sm text-sub">그런 이름의 고양이나 건물이 없어요.</p>}
    </div>
  );
}
