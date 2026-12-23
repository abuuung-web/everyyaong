/* eslint-disable @next/next/no-img-element */
import { Logo, primary } from "./ui";

/** 처음 온 사람에게 한 번 보여 주는 소개. */
export default function Intro({ onStart, onLogin }: { onStart: () => void; onLogin: () => void }) {
  return (
    <section className="absolute inset-0 z-[5] flex flex-col bg-olive px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[calc(env(safe-area-inset-top)+2.75rem)] text-paper">
      <div className="px-2">
        <Logo className="w-[166px]" />
        <h1 className="mt-6 text-[28px] font-bold leading-[1.3]">캠퍼스 고양이의 오늘을<br />함께 기록해요</h1>
        <p className="mt-3 leading-relaxed text-[#dcd8c6]">사진 한 장이면 어디에 사는 아이인지,<br />잘 지내는지 함께 알 수 있어요.</p>
      </div>
      <div className="relative -mx-5 my-3 min-h-0 flex-1">
        <img src="/first-cats.webp" alt="즉석사진 한 장에 함께 들어온 올블랙, 턱시도, 치즈 고양이" className="absolute inset-0 h-full w-full object-contain" />
      </div>
      <button onClick={onStart} className={`${primary} shrink-0 text-ink`}>지도에서 고양이 보기</button>
      <button onClick={onLogin} className="mt-1 min-h-12 shrink-0 font-medium">로그인</button>
    </section>
  );
}
