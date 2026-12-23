/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import { clearChatReports, clearCommentReports, clearReports, deleteChat, deleteComment, deletePost, fetchProfilePhotos, fetchReported, fetchReportedChats, fetchReportedComments, removeAvatar } from "@/lib/api";
import { buildingById, timeAgo, type ReportedChat, type ReportedComment, type ReportedPost } from "@/lib/data";
import { ask } from "./Confirm";
import { pill } from "./ui";

type Props = {
  onChange: () => Promise<void>;
  /** 신고된 글을 열어 확인한다. */
  onPost: (postId: string) => void;
  /** 신고된 댓글이 달린 글의 댓글을 열어 확인한다. */
  onComments: (postId: string) => void;
};

const see = "mt-2 flex min-h-11 w-full items-center justify-between rounded-full bg-paper px-4 text-[15px] font-medium";

export default function AdminPanel({ onChange, onPost, onComments }: Props) {
  const [posts, setPosts] = useState<ReportedPost[]>();
  const [comments, setComments] = useState<ReportedComment[]>();
  const [chats, setChats] = useState<ReportedChat[]>();
  const [avatars, setAvatars] = useState<{ key: string; name: string; photo: string }[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([fetchReported(), fetchReportedComments(), fetchReportedChats()]).then(
      ([reportedPosts, reportedComments, reportedChats]) => {
        setPosts(reportedPosts);
        setComments(reportedComments);
        setChats(reportedChats);
      },
      () => setError("신고 목록을 불러오지 못했어요."),
    );
    fetchProfilePhotos().then(setAvatars, () => setError("프로필 사진을 불러오지 못했어요."));
  }, []);

  async function resolve(id: string, action: () => Promise<void>) {
    setError("");
    try {
      await action();
      setPosts((all) => all?.filter((p) => p.id !== id));
      setComments((all) => all?.filter((c) => c.id !== id));
      setChats((all) => all?.filter((c) => c.id !== id));
      await onChange();
    } catch {
      setError("처리하지 못했어요. 다시 시도해 주세요.");
    }
  }

  async function dropAvatar(key: string, name: string) {
    if (!(await ask(`${name} 님의 프로필 사진을 지울까요? 기본 그림으로 바뀌고 되돌릴 수 없어요.`, "지우기", true))) return;
    setError("");
    try {
      await removeAvatar(key);
      setAvatars((all) => all.filter((a) => a.key !== key));
      await onChange();
    } catch {
      setError("처리하지 못했어요. 다시 시도해 주세요.");
    }
  }

  return (
    <div className="space-y-2 px-5 pb-5 pt-1">
      {error && <p role="alert" className="pb-3 text-danger">{error}</p>}
      {posts?.length === 0 && comments?.length === 0 && chats?.length === 0 && <p className="text-sub">확인할 신고가 없어요.</p>}
      {posts?.map((p) => (
        <article key={p.id} className="rounded-3xl bg-sand p-4">
          <button onClick={() => onPost(p.id)} aria-label="신고된 글 보기" className="flex w-full gap-3 text-left">
            <div className="flex w-28 shrink-0 flex-col gap-2">
              {p.photos.map((photo) => <img key={photo} src={photo} alt="신고된 사진" className="size-28 rounded-[18px] bg-line object-cover" />)}
            </div>
            <div className="min-w-0 text-sm">
              <p className="text-base font-bold">{p.catName || `${buildingById.get(p.buildingId)?.name ?? p.buildingId} 고양이`}</p>
              <p className="text-sub">{timeAgo(p.createdAt)} · 신고 {p.reasons.length}건{p.hidden && " · 숨김"}</p>
              <p className="mt-1">{p.caption}</p>
              <p className="mt-1 text-danger">{[...new Set(p.reasons)].join(", ")}</p>
            </div>
          </button>
          <button onClick={() => onPost(p.id)} className={see}>글 보러 가기<span aria-hidden>›</span></button>
          <div className="mt-3 flex gap-2">
            <button onClick={() => resolve(p.id, () => clearReports(p.id))} className={`${pill()} flex-1`}>문제 없음</button>
            <button onClick={async () => (await ask("이 글과 사진을 지울까요? 되돌릴 수 없어요.", "지우기", true)) && resolve(p.id, () => deletePost(p))} className="min-h-11 flex-1 rounded-full bg-danger text-[15px] font-medium text-paper">글 지우기</button>
          </div>
        </article>
      ))}
      {comments?.map((c) => (
        <article key={c.id} className="rounded-3xl bg-sand p-4">
          <p className="text-sm text-sub">댓글 · {c.author} · {timeAgo(c.createdAt)} · 신고 {c.reasons.length}건{c.hidden && " · 숨김"}</p>
          <p className="mt-1 whitespace-pre-line break-words">{c.body}</p>
          <p className="mt-1 text-sm text-danger">{[...new Set(c.reasons)].join(", ")}</p>
          <button onClick={() => onComments(c.postId)} className={see}>댓글이 달린 글 보러 가기<span aria-hidden>›</span></button>
          <div className="mt-3 flex gap-2">
            <button onClick={() => resolve(c.id, () => clearCommentReports(c.id))} className={`${pill()} flex-1`}>문제 없음</button>
            <button onClick={async () => (await ask("이 댓글을 지울까요? 되돌릴 수 없어요.", "지우기", true)) && resolve(c.id, () => deleteComment(c.id))} className="min-h-11 flex-1 rounded-full bg-danger text-[15px] font-medium text-paper">댓글 지우기</button>
          </div>
        </article>
      ))}
      {chats?.map((c) => (
        <article key={c.id} className="rounded-3xl bg-sand p-4">
          <p className="text-sm text-sub">대화방 · {c.author} · {timeAgo(c.createdAt)} · 신고 {c.reasons.length}건{c.hidden && " · 숨김"}</p>
          {c.photo && <img src={c.photo} alt="신고된 사진" className="mt-2 size-28 rounded-[18px] bg-line object-cover" />}
          {c.body && <p className="mt-1 whitespace-pre-line break-words">{c.body}</p>}
          <p className="mt-1 text-sm text-danger">{[...new Set(c.reasons)].join(", ")}</p>
          <div className="mt-3 flex gap-2">
            <button onClick={() => resolve(c.id, () => clearChatReports(c.id))} className={`${pill()} flex-1`}>문제 없음</button>
            <button onClick={async () => (await ask("이 메시지를 지울까요? 되돌릴 수 없어요.", "지우기", true)) && resolve(c.id, () => deleteChat(c))} className="min-h-11 flex-1 rounded-full bg-danger text-[15px] font-medium text-paper">메시지 지우기</button>
          </div>
        </article>
      ))}
      {avatars.length > 0 && (
        <section className="pt-4">
          <h3 className="font-bold">프로필 사진 {avatars.length}개</h3>
          <p className="mb-2 text-sm text-sub">신고 없이도 볼 수 있어요. 사람 얼굴이나 부적절한 사진은 지워 주세요.</p>
          <ul>
            {avatars.map((a) => (
              <li key={a.key} className="flex min-h-[72px] items-center gap-3 border-b border-line last:border-b-0">
                <img src={a.photo} alt={`${a.name} 님의 프로필 사진`} className="size-14 shrink-0 rounded-full bg-line object-cover" />
                <span className="min-w-0 flex-1 truncate font-medium">{a.name}</span>
                <button onClick={() => dropAvatar(a.key, a.name)} className="min-h-11 rounded-full border-[1.2px] border-danger px-4 text-[15px] text-danger">지우기</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
