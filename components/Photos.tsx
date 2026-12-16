/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";

/** 옆으로 밀어 넘기는 사진 묶음. */
export default function Photos({ photos, alt }: { photos: string[]; alt: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const go = (to: number) => box.current!.scrollTo({ left: to * box.current!.clientWidth, behavior: "smooth" });
  const arrow = "absolute top-1/2 hidden size-11 -translate-y-1/2 rounded-full bg-white/85 text-xl [@media(hover:hover)]:block";

  return (
    <div className="relative">
      <div
        ref={box}
        tabIndex={photos.length > 1 ? 0 : undefined}
        onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]"
      >
        {photos.map((photo, i) => (
          <img key={photo} src={photo} loading="lazy" alt={photos.length > 1 ? `${alt}, ${i + 1}번째 사진` : alt} className="aspect-square w-full shrink-0 snap-center bg-mist object-cover" />
        ))}
      </div>
      {photos.length > 1 && (
        <>
          <p className="absolute right-3 top-3 rounded-full bg-ink/65 px-3 py-1 text-sm text-white">{index + 1}/{photos.length}</p>
          {index > 0 && <button aria-label="이전 사진" onClick={() => go(index - 1)} className={`${arrow} left-3`}>‹</button>}
          {index < photos.length - 1 && <button aria-label="다음 사진" onClick={() => go(index + 1)} className={`${arrow} right-3`}>›</button>}
        </>
      )}
    </div>
  );
}
