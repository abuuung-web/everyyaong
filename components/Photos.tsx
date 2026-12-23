/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { Icon } from "./ui";

export type PhotoItem = { url: string; alt: string; saved: boolean };

/** 옆으로 밀어 넘기는 사진 묶음. 사진을 누르면 크게 본다. */
export default function Photos({ items, onZoom, onSave }: { items: PhotoItem[]; onZoom: (index: number) => void; onSave: (index: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const go = (to: number) => box.current!.scrollTo({ left: to * box.current!.clientWidth, behavior: "smooth" });
  const arrow = "absolute top-1/2 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-paper [@media(hover:hover)]:flex";

  return (
    <div className="relative">
      <div
        ref={box}
        tabIndex={items.length > 1 ? 0 : undefined}
        onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="flex snap-x rounded-[28px] snap-mandatory overflow-x-auto [scrollbar-width:none]"
      >
        {items.map((item, i) => (
          <button key={item.url} onClick={() => onZoom(i)} aria-label={`${item.alt} 크게 보기`} className="aspect-[6/7] w-full shrink-0 snap-center -outline-offset-4">
            <img src={item.url} loading="lazy" alt={item.alt} className="h-full w-full bg-sand object-cover" />
          </button>
        ))}
      </div>
      {/* 지금 보이는 사진 한 장을 관심 사진에 담는다. */}
      <button onClick={() => onSave(index)} aria-pressed={items[index].saved} aria-label="관심 사진으로 저장" className={`absolute right-3 top-3 flex size-11 items-center justify-center rounded-full ${items[index].saved ? "bg-ink text-paper" : "bg-paper"}`}>
        <Icon name="star" filled={items[index].saved} />
      </button>
      {items.length > 1 && (
        <>
          <p className="absolute bottom-3.5 right-3.5 rounded-full bg-paper px-3 py-1 text-[13px]">{index + 1} / {items.length}</p>
          {index > 0 && <button aria-label="이전 사진" onClick={() => go(index - 1)} className={`${arrow} left-3`}><Icon name="left" /></button>}
          {index < items.length - 1 && <button aria-label="다음 사진" onClick={() => go(index + 1)} className={`${arrow} right-3`}><Icon name="right" /></button>}
        </>
      )}
    </div>
  );
}
