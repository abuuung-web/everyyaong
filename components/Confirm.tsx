"use client";

import { useEffect, useState } from "react";
import { pill } from "./ui";

type Question = { message: string; ok: string; danger: boolean; answer: (yes: boolean) => void };

let show: ((question: Question) => void) | undefined;

/** 앱 모양의 확인 창을 띄우고 답을 기다린다. 지우기처럼 되돌릴 수 없는 일은 danger로 표시한다. */
export function ask(message: string, ok = "확인", danger = false) {
  return new Promise<boolean>((answer) => (show ? show({ message, ok, danger, answer }) : answer(window.confirm(message))));
}

/** ask()가 띄우는 창이 그려지는 자리. 화면마다 하나 둔다. */
export default function Confirm({ fixed }: { fixed?: boolean }) {
  const [question, setQuestion] = useState<Question>();

  useEffect(() => {
    show = setQuestion;
    return () => {
      show = undefined;
    };
  }, []);

  if (!question) return null;
  const reply = (yes: boolean) => {
    question.answer(yes);
    setQuestion(undefined);
  };
  // 첫 문장은 물음, 나머지는 설명으로 보여 준다.
  const [title, ...rest] = question.message.split(/(?<=[?.])\s+/);

  return (
    <div className={`${fixed ? "fixed" : "absolute"} inset-0 z-40 flex items-center justify-center bg-scrim p-6`} onClick={() => reply(false)} onKeyDown={(e) => e.key === "Escape" && reply(false)}>
      <section role="alertdialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} className="w-full max-w-[340px] rounded-[32px] bg-paper p-6 text-ink">
        <h2 className="text-xl font-bold leading-snug">{title}</h2>
        {rest.length > 0 && <p className="mt-2 leading-relaxed text-sub">{rest.join(" ")}</p>}
        <div className="mt-6 flex gap-2">
          <button autoFocus onClick={() => reply(false)} className={`${pill()} min-h-[52px] flex-1`}>취소</button>
          <button onClick={() => reply(true)} className={`min-h-[52px] flex-1 rounded-full text-[15px] font-bold ${question.danger ? "bg-danger text-paper" : "bg-core"}`}>{question.ok}</button>
        </div>
      </section>
    </div>
  );
}
