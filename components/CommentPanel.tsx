import { useCallback, useEffect, useState, type FormEvent } from "react";
import { addComment, deleteComment, fetchComments, saveMyName } from "@/lib/api";
import { timeAgo, type Comment } from "@/lib/data";
import { ask } from "./Confirm";
import { Avatar, Badge, field, Icon, pill } from "./ui";

type Props = {
  postId: string;
  /** 보이는 댓글 수. 신고로 숨겨지거나 하면 달라져서 다시 불러온다. */
  count: number;
  loggedIn: boolean;
  isAdmin: boolean;
  /** 댓글마다 확인을 기다리는 신고 수. 관리자에게만 넘어온다. */
  reports?: Map<string, number>;
  /** 신고 확인 창을 연다. 관리자에게만 쓰인다. */
  onAdmin: () => void;
  author: string;
  /** 공개 이름을 정한 적이 있는지. 없으면 첫 댓글을 달 때 정한다. */
  named: boolean;
  onAuthor: (name: string) => void;
  onNamed: () => void;
  onLogin: () => void;
  onReport: (commentId: string) => void;
  onChange: () => Promise<void>;
};

export default function CommentPanel({ postId, count, loggedIn, isAdmin, reports, onAdmin, author, named, onAuthor, onNamed, onLogin, onReport, onChange }: Props) {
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
    if (!(await ask("이 댓글을 지울까요?", "지우기", true))) return;
    setError("");
    try {
      await deleteComment(comment.id);
      await Promise.all([load(), onChange()]);
    } catch {
      setError("댓글을 지우지 못했어요. 다시 시도해 주세요.");
    }
  }

  return (
    <div className="flex min-h-[300px] flex-col">
      {comments?.length === 0 && <p className="px-5 pt-1 text-sub">아직 댓글이 없어요. 첫 댓글을 남겨 보세요.</p>}
      <ul className="flex-1">
        {comments?.map((c) => (
          <li key={c.id} className="flex items-start justify-between gap-3 px-5 py-2.5">
            <div className="min-w-0">
              <p className="text-sm">{c.author && <Avatar name={c.author} src={c.authorAvatar} className="mr-1.5 size-5" />}<span className="font-bold">{c.author}</span><Badge level={c.authorLevel} /> <time className="pl-1 text-sub">{timeAgo(c.createdAt)}</time>{!!reports?.get(c.id) && <button onClick={onAdmin} aria-label={`신고 ${reports.get(c.id)}건, 관리에서 확인하기`} className="-my-3 ml-2 py-3"><span className="rounded-full bg-rose px-2 py-0.5 text-xs font-medium">신고 {reports.get(c.id)}건 ›</span></button>}</p>
              <p className="whitespace-pre-line mt-1 break-words leading-normal">{c.body}</p>
              {c.hidden && <p className="mt-2 rounded-[20px] bg-rose p-4 text-sm">{c.mine ? "신고가 여러 번 들어와 다른 사람에게는 보이지 않아요. 관리자가 확인하고 있어요." : "신고가 여러 번 들어와 숨겨진 댓글이에요. 관리자에게만 보여요."}</p>}
            </div>
            <div className="flex shrink-0">
              {!c.mine && <button onClick={() => onReport(c.id)} className="min-h-11 px-2 text-sm text-sub">신고</button>}
              {(c.mine || isAdmin) && <button onClick={() => remove(c)} className="min-h-11 px-2 text-sm text-danger">지우기</button>}
            </div>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="px-5 pt-3 text-sm text-danger">{error}</p>}
      <div className="sticky bottom-0 mt-auto bg-paper px-5 pb-5 pt-3">
        {loggedIn ? (
          <form onSubmit={send} className="space-y-2">
            {!named && (
              <label className="block">
                <span className="mb-1 block text-sm text-sub">댓글에 표시할 이름을 정해 주세요. 실명 대신 별명을 추천해요.</span>
                <input value={author} onChange={(e) => onAuthor(e.target.value)} maxLength={12} placeholder="예: 공대집사" className={field} />
              </label>
            )}
            <div className="flex gap-2">
              <input value={body} onChange={(e) => setBody(e.target.value)} maxLength={200} placeholder={named && author ? `${author} 이름으로 댓글 쓰기` : "댓글 쓰기"} aria-label="댓글" className={field} />
              <button disabled={!body.trim() || !author.trim() || sending} aria-label="댓글 남기기" className="flex size-[52px] shrink-0 items-center justify-center rounded-full bg-core disabled:bg-sand disabled:text-sub"><Icon name="send" /></button>
            </div>
          </form>
        ) : (
          <button onClick={onLogin} className={`${pill()} min-h-[52px] w-full`}>로그인하고 댓글 달기</button>
        )}
      </div>
    </div>
  );
}
