import { useState, type FormEvent } from "react";
import { deleteNotice, saveNotice } from "@/lib/api";
import { timeAgo, type Notice } from "@/lib/data";
import { ask } from "./Confirm";
import { field, pill, primary, quiet } from "./ui";

type Props = {
  notices?: Notice[];
  isAdmin: boolean;
  onChange: () => Promise<void>;
};

type Draft = { id?: string; title: string; body: string };

function NoticeForm({ draft, onDraft, onCancel, onSaved }: { draft: Draft; onDraft: (d: Draft) => void; onCancel: () => void; onSaved: () => Promise<void> }) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    setError("");
    try {
      await saveNotice({ id: draft.id, title: draft.title.trim(), body: draft.body.trim() });
      await onSaved();
    } catch {
      setError("공지를 저장하지 못했어요. 다시 시도해 주세요.");
      setSending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-2 rounded-3xl bg-sand p-4">
      <input value={draft.title} onChange={(e) => onDraft({ ...draft, title: e.target.value })} maxLength={60} placeholder="제목" aria-label="공지 제목" className={`${field} bg-paper`} />
      <textarea
        value={draft.body}
        onChange={(e) => onDraft({ ...draft, body: e.target.value })}
        maxLength={2000}
        rows={6}
        placeholder="내용"
        aria-label="공지 내용"
        className="w-full rounded-[26px] border-[1.2px] border-ink bg-paper px-5 py-3 text-base placeholder:text-sub"
      />
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={onCancel} className={`${pill()} flex-1`}>취소</button>
        <button disabled={!draft.title.trim() || !draft.body.trim() || sending} className={`${primary} !min-h-11 flex-1 !text-[15px]`}>{draft.id ? "고치기" : "올리기"}</button>
      </div>
    </form>
  );
}

export default function NoticeBoard({ notices, isAdmin, onChange }: Props) {
  const [open, setOpen] = useState<string>();
  const [draft, setDraft] = useState<Draft>();
  const [error, setError] = useState("");

  async function remove(notice: Notice) {
    if (!(await ask(`"${notice.title}" 공지를 지울까요? 되돌릴 수 없어요.`, "지우기", true))) return;
    setError("");
    try {
      await deleteNotice(notice.id);
      await onChange();
    } catch {
      setError("공지를 지우지 못했어요. 다시 시도해 주세요.");
    }
  }

  async function saved() {
    setDraft(undefined);
    await onChange();
  }

  return (
    <div className="h-full space-y-2 overflow-y-auto px-5 pb-5">
      {isAdmin && !draft && <button onClick={() => setDraft({ title: "", body: "" })} className={`${pill()} w-full`}>공지 쓰기</button>}
      {draft && !draft.id && <NoticeForm draft={draft} onDraft={setDraft} onCancel={() => setDraft(undefined)} onSaved={saved} />}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {notices?.length === 0 && <p className="pt-6 text-center text-sub">아직 공지가 없어요.</p>}
      {notices?.map((n) =>
        draft?.id === n.id ? (
          <NoticeForm key={n.id} draft={draft} onDraft={setDraft} onCancel={() => setDraft(undefined)} onSaved={saved} />
        ) : (
          <article key={n.id} className="rounded-3xl border-[1.2px] border-ink">
            <button onClick={() => setOpen(open === n.id ? undefined : n.id)} aria-expanded={open === n.id} className="block w-full px-5 py-4 text-left">
              <h3 className="text-[17px] font-bold leading-snug">{n.title}</h3>
              <p className="mt-0.5 text-sm text-sub">{timeAgo(n.createdAt)}</p>
            </button>
            {open === n.id && (
              <div className="px-5 pb-4">
                <p className="whitespace-pre-line break-words leading-relaxed">{n.body}</p>
                {isAdmin && (
                  <div className="mt-3 flex gap-2">
                    <button onClick={() => setDraft({ id: n.id, title: n.title, body: n.body })} className={`${quiet} flex-1`}>고치기</button>
                    <button onClick={() => remove(n)} className="min-h-11 flex-1 rounded-full border-[1.2px] border-danger text-[15px] text-danger">지우기</button>
                  </div>
                )}
              </div>
            )}
          </article>
        ),
      )}
    </div>
  );
}
