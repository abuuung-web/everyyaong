import { useState, type FormEvent } from "react";
import { proposeCoat, reviewCoat, setCoatVote } from "@/lib/api";
import type { Coat } from "@/lib/data";
import { ask } from "./Confirm";
import { CatFace, danger, field, Icon, pill, primary } from "./ui";

type Props = { coats: Coat[]; isAdmin: boolean; loggedIn: boolean; onLogin: () => void; onChange: () => Promise<void> };

export default function CoatPanel({ coats, isAdmin, loggedIn, onLogin, onChange }: Props) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const proposals = coats.filter((c) => !c.official).sort((a, b) => b.votes - a.votes);

  async function run(action: () => Promise<unknown>) {
    if (!loggedIn) return onLogin();
    setBusy(true);
    setMessage("");
    try {
      await action();
      await onChange();
    } catch {
      setMessage("저장하지 못했어요. 다시 시도해 주세요.");
    }
    setBusy(false);
  }

  function propose(e: FormEvent) {
    e.preventDefault();
    run(async () => {
      const problem = await proposeCoat(name, description);
      setMessage(problem ?? "제안했어요.");
      if (!problem) {
        setName("");
        setDescription("");
      }
    });
  }

  return (
    <div className="px-5 pb-5 pt-1">
      {proposals.length === 0 && <p className="pb-4 text-sub">검토를 기다리는 제안이 없어요. 첫 번째로 제안해 보세요.</p>}
      <ul className="space-y-2">
        {proposals.map((c) => (
          <li key={c.name} className="rounded-3xl bg-sand p-3.5">
            <div className="flex items-center gap-3">
              <CatFace coat={c.name} className="size-[54px]" />
              <div className="min-w-0 flex-1">
                <p className="font-bold">{c.name}</p>
                {c.description && <p className="text-sm text-sub">{c.description}</p>}
              </div>
              <button
                disabled={busy}
                aria-pressed={c.voted}
                aria-label={`${c.name} 좋아요 ${c.votes}개`}
                onClick={() => run(() => setCoatVote(c.name, !c.voted))}
                className={pill(c.voted)}
              >
                <Icon name="heart" filled={c.voted} className="size-[18px]" />
                {c.votes}
              </button>
            </div>
            {isAdmin && (
              <div className="mt-3 flex gap-2">
                <button disabled={busy} onClick={() => run(() => reviewCoat(c.name, true))} className={`${pill(true)} flex-1`}>정식 분류로 넣기</button>
                <button disabled={busy} onClick={async () => (await ask(`'${c.name}' 제안을 지울까요?`, "지우기", true)) && run(() => reviewCoat(c.name, false))} className={`${danger} flex-1`}>제안 지우기</button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <form onSubmit={propose} className="space-y-2 pt-7">
        <h3 className="pb-1 font-bold">새 외형 제안하기</h3>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={12} placeholder="이름 (예: 크림)" aria-label="외형 이름" className={field} />
        <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={60} placeholder="어떤 모습인지 (선택)" aria-label="외형 설명" className={field} />
        <p role="status" className="min-h-5 text-sm text-sub">{message}</p>
        <button disabled={busy || !name.trim()} className={primary}>제안하기</button>
      </form>
    </div>
  );
}
