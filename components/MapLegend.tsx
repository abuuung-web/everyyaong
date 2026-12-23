import { useState, type ReactNode } from "react";
import { CatFace, Icon } from "./ui";

const count = "flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-[5px] text-xs font-medium text-paper";

/** 지도 구석의 범례 버튼(색 점과 줄). 누르면 지도에 그려진 표시들의 뜻을 보여 준다. */
export default function MapLegend() {
  const [open, setOpen] = useState(false);
  const row = (sample: ReactNode, title: string, text: string) => (
    <li className="flex items-center gap-3 border-b border-line py-2.5 last:border-b-0">
      <span className="flex w-[76px] shrink-0 justify-center">{sample}</span>
      <span className="min-w-0 text-[13px] leading-snug">
        <b className="block text-sm">{title}</b>
        {text}
      </span>
    </li>
  );
  return (
    <>
      {/* 지도를 가리지 않게 구석에 작게 둔다. 누르는 영역은 그림보다 넓다. */}
      <button onClick={() => setOpen(!open)} aria-expanded={open} aria-label="지도 보는 법" className="absolute bottom-1 left-1 z-[1001] flex size-11 items-center justify-center">
        <span className="flex size-7 items-center justify-center rounded-lg bg-paper/85">
          <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <circle cx="6" cy="7" r="2" fill="var(--color-rose)" stroke="none" />
            <circle cx="6" cy="12" r="2" fill="var(--color-terra)" stroke="none" />
            <circle cx="6" cy="17" r="2" fill="currentColor" stroke="none" />
            <path d="M11 7h7.5M11 12h7.5M11 17h7.5" />
          </svg>
        </span>
      </button>
      {/* 카드 바깥의 지도를 눌러도 닫힌다. */}
      {open && <div onClick={() => setOpen(false)} className="absolute inset-0 z-[1002]" />}
      {open && (
        <div role="region" aria-label="지도 보는 법" className="absolute inset-x-3 bottom-3 z-[1003] max-h-[calc(100%-1.5rem)] overflow-y-auto rounded-[24px] border-[1.2px] border-ink bg-paper px-4 pb-1">
          <div className="sticky top-0 flex items-center justify-between bg-paper pb-1 pt-3">
            <h2 className="font-bold">지도 보는 법</h2>
            <button onClick={() => setOpen(false)} aria-label="닫기" className="flex size-11 items-center justify-center rounded-full bg-sand"><Icon name="close" /></button>
          </div>
          <ul>
            {row(<CatFace coat="치즈" className="size-10" />, "얼굴만", "건강해 보이거나 상태를 모르는 고양이예요. 얼굴 무늬는 외형이에요.")}
            {row(<span className="flex size-12 items-center justify-center rounded-full border-[1.2px] border-ink bg-rose"><CatFace coat="고등어" className="size-9" /></span>, "분홍 동그라미", "조금 걱정되거나, 감기에 걸렸거나, 눈곱이 낀 고양이예요.")}
            {row(<span className="flex size-12 items-center justify-center rounded-full border-[1.2px] border-ink bg-terra"><CatFace coat="올블랙" className="size-9" /></span>, "주황 동그라미", "다친 것 같은 고양이예요.")}
            {row(<span className="flex h-9 items-center gap-1 rounded-full border-[1.2px] border-ink bg-rose pl-1 pr-2 text-[10px] leading-tight"><CatFace coat="고등어" className="size-7" /><span><b>건물</b><br />상태</span></span>, "이름표", "색이 있는 고양이는 건물과 상태를 함께 적어요. 옆 고양이를 가릴 때는 동그라미만 남고, 지도를 확대하면 다시 펼쳐져요.")}
            {row(<span className={count}>2</span>, "숫자", "그 건물에 올라온 글 수예요.")}
            {row(
              <svg viewBox="0 0 24 24" className="size-5" fill="#c4b79d" aria-hidden>
                <ellipse cx="12" cy="15.8" rx="5" ry="4.1" /><ellipse cx="5.4" cy="10.6" rx="2" ry="2.5" /><ellipse cx="9.6" cy="6.4" rx="2" ry="2.6" /><ellipse cx="14.4" cy="6.4" rx="2" ry="2.6" /><ellipse cx="18.6" cy="10.6" rx="2" ry="2.5" />
              </svg>,
              "작은 발바닥",
              "아직 고양이 글이 없는 건물이에요. 누르면 그 건물이 열려요.",
            )}
          </ul>
        </div>
      )}
    </>
  );
}
