import { useState } from "react";
import { searchBuildings } from "@/lib/searchBuildings";
import type { Building } from "@/lib/data";
import { field, Icon } from "./ui";

/** 지도 위의 찾기 버튼. 누르면 건물 이름을 찾는 창이 펼쳐지고, 건물을 고르면 지도가 그곳으로 간다. */
export default function MapSearch({ onPick }: { onPick: (building: Building) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const found = query.trim() ? searchBuildings(query) : [];

  function close() {
    setOpen(false);
    setQuery("");
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} aria-label="건물 찾기" className="absolute left-3 top-3 z-[1001] flex size-11 items-center justify-center rounded-full border-[1.2px] border-ink bg-paper">
        <Icon name="search" className="size-[22px]" />
      </button>
    );
  }
  return (
    <div className="absolute inset-x-3 top-3 z-[1002] overflow-hidden rounded-[28px] border-[1.2px] border-ink bg-paper" onKeyDown={(e) => e.key === "Escape" && close()}>
      <div className="relative flex items-center">
        <Icon name="search" className="pointer-events-none absolute left-4 size-[22px]" />
        <input autoFocus type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="건물 이름으로 찾기" aria-label="건물 이름으로 찾기" className={`${field} border-0 pl-12 pr-2`} />
        <button onClick={close} aria-label="찾기 닫기" className="flex size-[52px] shrink-0 items-center justify-center">
          <Icon name="close" className="size-5" />
        </button>
      </div>
      {found.length > 0 && (
        <div className="max-h-60 overflow-y-auto border-t border-line">
          {found.map((b) => (
            <button key={b.id} onClick={() => { onPick(b); close(); }} className="block min-h-12 w-full border-b border-line px-5 text-left last:border-b-0">
              {b.name}
            </button>
          ))}
        </div>
      )}
      {query.trim() && found.length === 0 && <p className="border-t border-line px-5 py-3 text-sm text-sub">그런 이름의 건물이 없어요.</p>}
    </div>
  );
}
