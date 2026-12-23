import { catFace } from "@/lib/catArt";
import { BADGES } from "@/lib/data";

// 여러 화면이 함께 쓰는 모양.
const PILL = "flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border-[1.2px] font-medium";
/** 얇은 테두리 버튼. on이면 먹색으로 채운다. */
export const pill = (on = false) => `${PILL} min-h-11 px-4 text-[15px] ${on ? "border-ink bg-ink text-paper" : "border-ink"}`;
export const quiet = `${PILL} min-h-11 border-sand bg-sand px-4 text-[15px]`;
export const round = (on = false) => `${PILL} size-11 ${on ? "border-ink bg-ink text-paper" : "border-ink"}`;
/** 화면마다 하나뿐인 가장 중요한 버튼. */
export const primary = "flex min-h-[58px] w-full items-center justify-center rounded-full bg-core px-5 text-[17px] font-bold disabled:bg-sand disabled:font-medium disabled:text-sub";
export const field = "h-[52px] w-full min-w-0 rounded-full border-[1.2px] border-ink bg-transparent px-5 text-base placeholder:text-sub";
export const danger = `${PILL} min-h-11 border-danger px-4 text-[15px] text-danger`;

const ICONS = {
  close: "M6.5 6.5l11 11M17.5 6.5l-11 11",
  heart: "M12 19.5s-7-4.3-8.5-8.8C2.4 7.3 4.5 5 7.2 5c2 0 3.7 1.2 4.8 2.9C13.1 6.2 14.8 5 16.8 5c2.7 0 4.8 2.3 3.7 5.7-1.5 4.5-8.5 8.8-8.5 8.8z",
  bookmark: "M6.5 4.5h11v15L12 15.5l-5.5 4z",
  search: "M11 4.5a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM15.8 15.8l4 4",
  camera: "M4 8.5h4l1.5-2.5h5L16 8.5h4v10H4zM12 10.7a2.8 2.8 0 100 5.6 2.8 2.8 0 000-5.6z",
  plus: "M12 5.5v13M5.5 12h13",
  pin: "M12 20.5s-6-5.6-6-10.5a6 6 0 0112 0c0 4.9-6 10.5-6 10.5zM12 8.2a1.9 1.9 0 100 3.8 1.9 1.9 0 000-3.8z",
  send: "M12 19V5.5M6.5 11L12 5.5l5.5 5.5",
  left: "M14.5 5.5L8 12l6.5 6.5",
  right: "M9.5 5.5L16 12l-6.5 6.5",
  eye: "M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6zM12 9.3a2.7 2.7 0 100 5.4 2.7 2.7 0 000-5.4z",
  locate: "M12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zM12 3v3M12 18v3M3 12h3M18 12h3",
};

export function Icon({ name, filled, className = "size-[22px]" }: { name: keyof typeof ICONS; filled?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={ICONS[name]} />
    </svg>
  );
}

export function CatFace({ coat, className }: { coat: string; className: string }) {
  return <span aria-hidden className={`block shrink-0 ${className}`} dangerouslySetInnerHTML={{ __html: catFace(coat) }} />;
}

/** 고양이 상태 표시. 걱정되는 상태만 눈에 띄는 색을 쓴다. */
export const healthColor = (health: string) =>
  ["조금 걱정돼요", "감기 걸린 것 같아요", "눈곱이 끼었어요"].includes(health) ? "bg-rose" : health === "다친 것 같아요" ? "bg-terra" : "";

export function Logo({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 1016 206" role="img" aria-label="에브리야옹" className={className} fill="none" strokeWidth="28" strokeLinejoin="round">
      <g stroke="currentColor">
        <path d="M16 102a34 34 0 1 0 68 0a34 34 0 1 0 -68 0zM84 102H136M136 16V188M180 2V202" />
        <path d="M232 8V106H322V8M232 57H322M212 172H342" />
        <path d="M372 23H448V98H386V172H462M500 2V202" />
        <path d="M552 102a34 34 0 1 0 68 0a34 34 0 1 0 -68 0zM660 2V202M660 74H702M660 130H702" />
        <path d="M768 42a26 26 0 1 0 52 0a26 26 0 1 0 -52 0zM794 80V112M724 112H864M771 166a23 23 0 1 0 46 0a23 23 0 1 0 -46 0z" />
      </g>
      <path d="M863 112C892 112 890 70 918 70C950 70 946 132 974 132C996 132 1000 108 1000 78" className="stroke-core" />
      <circle cx="1000" cy="78" r="14" className="fill-core" />
    </svg>
  );
}

/** 로고의 꼬리. 지금 보고 있는 탭을 표시한다. */
export function Tail({ className }: { className: string }) {
  return (
    <svg viewBox="-3 -3 106 110" className={className} fill="none" strokeWidth="17" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M6 62C18 26 38 26 50 50C62 74 84 72 92 28" className="stroke-core" />
    </svg>
  );
}

/** 이름 옆의 인증 배지. 단계가 없으면 아무것도 그리지 않는다. */
export function Badge({ level }: { level: number }) {
  const badge = BADGES[level - 1];
  return badge ? <span className="ml-1.5 inline-block rounded-full bg-core px-2 py-0.5 align-middle text-[12px] font-bold leading-none text-ink">{badge.name}</span> : null;
}
