import { useCallback, useEffect, useState, type FormEvent } from "react";
import { addComment, deleteComment, fetchComments, saveMyName } from "@/lib/api";
import { timeAgo, type Comment } from "@/lib/data";

type Props = {
  postId: string;
  /** 보이는 댓글 수. 신고로 숨겨지거나 하면 달라져서 다시 불러온다. */
  count: number;
  loggedIn: boolean;
  isAdmin: boolean;
  author: string;
  /** 공개 이름을 정한 적이 있는지. 없으면 첫 댓글을 달 때 정한다. */
  named: boolean;
  onAuthor: (name: string) => void;
  onNamed: () => void;
  onLogin: () => void;
  onReport: (commentId: string) => void;
  onChange: () => Promise<void>;
};

export default function CommentPanel({ postId, count, loggedIn, isAdmin, author, named, onAuthor, onNamed, onLogin, onReport, onChange }: Props) {
  const [comments, setComments] = useState<Comment[]>();
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const load = useCallback(
    () => fetchComments(postId).then(setComments, () => setError("댓글을 불러오지 못했어요.")),
    [postId],
  );
  // 로그인하면 내 댓글 표시가 달라진다.
  useEffect(() => {
    load();
  }, [load, loggedIn, count]);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    setError("");
    try {
      if (!named) {
        await saveMyName(author.trim());
        onNamed();
      }
      await addComment(postId, body.trim());
      setBody("");
      await Promise.all([load(), onChange()]);
    } catch {
      setError("댓글을 달지 못했어요. 다시 시도해 주세요.");
    }
    setSending(false);
  }

  async function remove(comment: Comment) {
    if (!window.confirm("이 댓글을 지울까요?")) return;
    setError("");
    try {
      await deleteComment(comment.id);
      await Promise.all([load(), onChange()]);
    } catch {
      setError("댓글을 지우지 못했어요. 다시 시도해 주세요.");
    }
  }

  return (
    <div>
      {comments?.length === 0 && <p className="p-4 text-sub">아직 댓글이 없어요. 첫 댓글을 남겨 보세요.</p>}
      <ul>
        {comments?.map((c) => (
          <li key={c.id} className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
            <div className="min-w-0">
              <p className="text-sm"><span className="font-semibold">{c.author}</span> <time className="pl-1 text-sub">{timeAgo(c.createdAt)}</time></p>
              <p className="whitespace-pre-line break-words leading-relaxed">{c.body}</p>
              {c.hidden && <p className="mt-1 rounded-xl bg-[#fff1cf] p-3 text-sm text-[#7a4b00]">신고가 여러 번 들어와 다른 사람에게는 보이지 않아요. 관리자가 확인하고 있어요.</p>}
            </div>
            <div className="flex shrink-0">
              {!c.mine && <button onClick={() => onReport(c.id)} className="min-h-11 px-2 text-sm text-sub">신고</button>}
              {(c.mine || isAdmin) && <button onClick={() => remove(c)} className="min-h-11 px-2 text-sm text-[#a02b1c]">지우기</button>}
            </div>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="px-4 pt-3 text-sm text-[#a02b1c]">{error}</p>}
      <div className="sticky bottom-0 bg-white p-4">
        {loggedIn ? (
          <form onSubmit={send} className="space-y-2">
            {!named && (
              <label className="block">
                <span className="mb-1 block text-sm text-sub">댓글에 표시할 이름을 정해 주세요. 실명 대신 별명을 추천해요.</span>
                <input value={author} onChange={(e) => onAuthor(e.target.value)} maxLength={12} placeholder="예: 공대집사" className="h-12 w-full rounded-xl bg-mist px-4 text-base" />
              </label>
            )}
            <div className="flex gap-2">
              <input value={body} onChange={(e) => setBody(e.target.value)} maxLength={200} placeholder="댓글 쓰기" aria-label="댓글" className="h-12 min-w-0 flex-1 rounded-xl bg-mist px-4 text-base" />
              <button disabled={!body.trim() || !author.trim() || sending} className="h-12 shrink-0 rounded-xl bg-forest px-5 font-semibold text-white disabled:bg-line disabled:text-sub">남기기</button>
            </div>
          </form>
        ) : (
          <button onClick={onLogin} className="h-12 w-full rounded-xl bg-mist font-semibold text-forest">로그인하고 댓글 달기</button>
        )}
      </div>
    </div>
  );
}
