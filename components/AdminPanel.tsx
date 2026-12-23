/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import { clearChatReports, clearCommentReports, clearReports, deleteAddedPhoto, deleteChat, deleteComment, deletePost, fetchReported, fetchReportedChats, fetchReportedComments } from "@/lib/api";
import { buildingById, timeAgo, type ReportedChat, type ReportedComment, type ReportedPost } from "@/lib/data";
import { pill } from "./ui";

export default function AdminPanel({ onChange }: { onChange: () => Promise<void> }) {
  const [posts, setPosts] = useState<ReportedPost[]>();
  const [comments, setComments] = useState<ReportedComment[]>();
  const [chats, setChats] = useState<ReportedChat[]>();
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

  async function removeAdded(postId: string, photo: { id: string; path: string }) {
    setError("");
    try {
      await deleteAddedPhoto(photo);
      setPosts((all) => all?.map((p) => (p.id === postId ? { ...p, added: p.added.filter((a) => a.id !== photo.id) } : p)));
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
          <div className="flex gap-3">
            <div className="flex w-28 shrink-0 flex-col gap-2">
              {p.photos.map((photo) => <img key={photo} src={photo} alt="신고된 사진" className="size-28 rounded-[18px] bg-line object-cover" />)}
              {p.added.map((a) => (
                <div key={a.id}>
                  <img src={a.photo} alt="다른 사람이 더한 사진" className="size-28 rounded-[18px] bg-line object-cover" />
                  <button onClick={() => window.confirm("더한 사진 한 장만 지울까요? 되돌릴 수 없어요.") && removeAdded(p.id, a)} className="min-h-11 w-full text-sm text-danger">이 사진만 지우기</button>
                </div>
              ))}
            </div>
            <div className="min-w-0 text-sm">
              <p className="text-base font-bold">{p.catName || `${buildingById.get(p.buildingId)?.name ?? p.buildingId} 고양이`}</p>
              <p className="text-sub">{timeAgo(p.createdAt)} · 신고 {p.reasons.length}건{p.hidden && " · 숨김"}</p>
              <p className="mt-1">{p.caption}</p>
              <p className="mt-1 text-danger">{[...new Set(p.reasons)].join(", ")}</p>
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <button onClick={() => resolve(p.id, () => clearReports(p.id))} className={`${pill()} flex-1`}>문제 없음</button>
            <button onClick={() => window.confirm("이 글과 사진을 지울까요? 되돌릴 수 없어요.") && resolve(p.id, () => deletePost(p))} className="min-h-11 flex-1 rounded-full bg-danger text-[15px] font-medium text-paper">글 지우기</button>
          </div>
        </article>
      ))}
      {comments?.map((c) => (
        <article key={c.id} className="rounded-3xl bg-sand p-4">
          <p className="text-sm text-sub">댓글 · {c.author} · {timeAgo(c.createdAt)} · 신고 {c.reasons.length}건{c.hidden && " · 숨김"}</p>
          <p className="mt-1 whitespace-pre-line break-words">{c.body}</p>
          <p className="mt-1 text-sm text-danger">{[...new Set(c.reasons)].join(", ")}</p>
          <div className="mt-3 flex gap-2">
            <button onClick={() => resolve(c.id, () => clearCommentReports(c.id))} className={`${pill()} flex-1`}>문제 없음</button>
            <button onClick={() => window.confirm("이 댓글을 지울까요? 되돌릴 수 없어요.") && resolve(c.id, () => deleteComment(c.id))} className="min-h-11 flex-1 rounded-full bg-danger text-[15px] font-medium text-paper">댓글 지우기</button>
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
            <button onClick={() => window.confirm("이 메시지를 지울까요? 되돌릴 수 없어요.") && resolve(c.id, () => deleteChat(c))} className="min-h-11 flex-1 rounded-full bg-danger text-[15px] font-medium text-paper">메시지 지우기</button>
          </div>
        </article>
      ))}
    </div>
  );
}
