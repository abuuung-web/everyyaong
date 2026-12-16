/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import { clearReports, deletePost, fetchReported } from "@/lib/api";
import { buildingById, timeAgo, type ReportedPost } from "@/lib/data";

export default function AdminPanel({ onChange }: { onChange: () => Promise<void> }) {
  const [posts, setPosts] = useState<ReportedPost[]>();
  const [error, setError] = useState("");

  useEffect(() => {
    fetchReported().then(setPosts, () => setError("신고 목록을 불러오지 못했어요."));
  }, []);

  async function resolve(post: ReportedPost, action: () => Promise<void>) {
    setError("");
    try {
      await action();
      setPosts((all) => all?.filter((p) => p.id !== post.id));
      await onChange();
    } catch {
      setError("처리하지 못했어요. 다시 시도해 주세요.");
    }
  }

  return (
    <div className="p-4">
      {error && <p role="alert" className="pb-3 text-[#a02b1c]">{error}</p>}
      {posts?.length === 0 && <p className="text-sub">확인할 신고가 없어요.</p>}
      {posts?.map((p) => (
        <article key={p.id} className="border-b border-line py-4">
          <div className="flex gap-3">
            <div className="flex w-28 shrink-0 flex-col gap-2">
              {p.photos.map((photo) => <img key={photo} src={photo} alt="신고된 사진" className="size-28 rounded-xl bg-mist object-cover" />)}
            </div>
            <div className="min-w-0 text-sm">
              <p className="text-base font-semibold">{p.catName || `${buildingById.get(p.buildingId)?.name ?? p.buildingId} 고양이`}</p>
              <p className="text-sub">{timeAgo(p.createdAt)} · 신고 {p.reasons.length}건{p.hidden && " · 숨김"}</p>
              <p className="mt-1">{p.caption}</p>
              <p className="mt-1 text-[#a02b1c]">{[...new Set(p.reasons)].join(", ")}</p>
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <button onClick={() => resolve(p, () => clearReports(p.id))} className="min-h-11 flex-1 rounded-xl bg-mist font-semibold">문제 없음</button>
            <button onClick={() => window.confirm("이 글과 사진을 지울까요? 되돌릴 수 없어요.") && resolve(p, () => deletePost(p))} className="min-h-11 flex-1 rounded-xl bg-[#a02b1c] font-semibold text-white">글 지우기</button>
          </div>
        </article>
      ))}
    </div>
  );
}
