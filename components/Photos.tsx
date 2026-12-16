/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { Icon } from "./ui";

/** 옆으로 밀어 넘기는 사진 묶음. */
export default function Photos({ photos, alt }: { photos: string[]; alt: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const go = (to: number) => box.current!.scrollTo({ left: to * box.current!.clientWidth, behavior: "smooth" });
  const arrow = "absolute top-1/2 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-paper [@media(hover:hover)]:flex";

  return (
    <div className="relative">
      <div
        ref={box}
        tabIndex={photos.length > 1 ? 0 : undefined}
        onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="flex snap-x rounded-[28px] snap-mandatory overflow-x-auto [scrollbar-width:none]"
      >
        {photos.map((photo, i) => (
          <img key={photo} src={photo} loading="lazy" alt={photos.length > 1 ? `${alt}, ${i + 1}번째 사진` : alt} className="aspect-[6/7] w-full shrink-0 snap-center bg-sand object-cover" />
        ))}
      </div>
      {photos.length > 1 && (
        <>
          <p className="absolute bottom-3.5 right-3.5 rounded-full bg-paper px-3 py-1 text-[13px]">{index + 1} / {photos.length}</p>
          {index > 0 && <button aria-label="이전 사진" onClick={() => go(index - 1)} className={`${arrow} left-3`}><Icon name="left" /></button>}
          {index < photos.length - 1 && <button aria-label="다음 사진" onClick={() => go(index + 1)} className={`${arrow} right-3`}><Icon name="right" /></button>}
        </>
      )}
    </div>
  );
}
