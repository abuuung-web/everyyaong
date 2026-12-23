/* eslint-disable @next/next/no-img-element */
import { Logo, primary } from "./ui";

/** 처음 온 사람에게 한 번 보여 주는 소개. */
export default function Intro({ onStart, onLogin }: { onStart: () => void; onLogin: () => void }) {
  return (
    <section className="absolute inset-0 z-[5] flex flex-col bg-olive px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[calc(env(safe-area-inset-top)+2.75rem)] text-paper">
      <div className="px-2">
        <Logo className="w-[166px]" />
        <h1 className="mt-6 text-[26px] font-bold leading-[1.3]">캠퍼스에서 만난 고양이를<br />사진으로 남겨요</h1>
        <p className="mt-3 leading-relaxed text-[#dcd8c6]">마주치면 사진을 찍어서 안부를 전하세요.</p>
      </div>
      <div className="relative -mx-5 my-3 min-h-0 flex-1">
        <img src="/first-cats.webp" alt="즉석사진 한 장에 함께 들어온 올블랙, 턱시도, 치즈 고양이" className="absolute inset-0 h-full w-full object-contain" />
      </div>
      <button onClick={onStart} className={`${primary} shrink-0 text-ink`}>고양이 찾으러 가기</button>
      <button onClick={onLogin} className="mt-1 min-h-12 shrink-0 font-medium">로그인</button>
    </section>
  );
}
