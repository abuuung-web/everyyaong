/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { Icon } from "./ui";

export type PhotoItem = { url: string; alt: string };

/** 옆으로 밀어 넘기는 사진 묶음. 사진을 누르면 크게 본다. */
export default function Photos({ items, onZoom }: { items: PhotoItem[]; onZoom: (index: number) => void }) {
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
