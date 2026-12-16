import { useState, type FormEvent } from "react";
import { proposeCoat, reviewCoat, setCoatVote } from "@/lib/api";
import type { Coat } from "@/lib/data";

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
    <div className="p-4">
      {proposals.length === 0 && <p className="pb-4 text-sub">검토를 기다리는 제안이 없어요. 첫 번째로 제안해 보세요.</p>}
      <ul>
        {proposals.map((c) => (
          <li key={c.name} className="border-b border-line py-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold">{c.name}</p>
                {c.description && <p className="text-sm text-sub">{c.description}</p>}
              </div>
              <button
                disabled={busy}
                aria-pressed={c.voted}
                aria-label={`${c.name} 좋아요 ${c.votes}개`}
                onClick={() => run(() => setCoatVote(c.name, !c.voted))}
                className={`min-h-11 shrink-0 rounded-full px-4 font-semibold ${c.voted ? "bg-cheese" : "bg-mist"}`}
              >
                좋아요 {c.votes}
              </button>
            </div>
            {isAdmin && (
              <div className="mt-2 flex gap-2">
                <button disabled={busy} onClick={() => run(() => reviewCoat(c.name, true))} className="min-h-11 flex-1 rounded-xl bg-forest font-semibold text-white">정식 분류로 넣기</button>
                <button disabled={busy} onClick={() => window.confirm(`'${c.name}' 제안을 지울까요?`) && run(() => reviewCoat(c.name, false))} className="min-h-11 flex-1 rounded-xl bg-mist font-semibold text-[#a02b1c]">제안 지우기</button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <form onSubmit={propose} className="space-y-3 pt-5">
        <h3 className="font-semibold">새 외형 제안하기</h3>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={12} placeholder="이름 (예: 크림)" aria-label="외형 이름" className="h-12 w-full rounded-xl bg-mist px-4 text-base" />
        <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={60} placeholder="어떤 모습인지 (선택)" aria-label="외형 설명" className="h-12 w-full rounded-xl bg-mist px-4 text-base" />
        <p role="status" className="text-sm text-sub">{message}</p>
        <button disabled={busy || !name.trim()} className="h-12 w-full rounded-xl bg-cheese font-semibold disabled:bg-line disabled:text-sub">제안하기</button>
      </form>
    </div>
  );
}
