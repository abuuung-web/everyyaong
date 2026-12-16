import { buildingById, HEALTH, timeAgo, type Post } from "@/lib/data";
import { captionTags, splitCaption } from "@/lib/tags";
import Photos from "./Photos";

const HEALTH_STYLE = ["bg-mist text-forest", "bg-[#fff1cf] text-[#7a4b00]", "bg-[#fde3df] text-[#a02b1c]", "bg-mist text-sub"];

export type PostActions = {
  onLike: (post: Post) => void;
  onFavorite: (post: Post) => void;
  onComments: (post: Post) => void;
  onTag: (tag: string) => void;
  onShare: (post: Post) => void;
  onReport: (post: Post) => void;
  onDelete: (post: Post) => void;
};

export default function PostCard({ post, actions }: { post: Post; actions: PostActions }) {
  const building = buildingById.get(post.buildingId)!;
  const inCaption = captionTags(post.caption);
  const tagButton = (tag: string, key: string | number = tag) => (
    <button key={key} onClick={() => actions.onTag(tag.replace("#", "").toLowerCase())} className="font-semibold text-forest">{tag}</button>
  );

  return (
    <article className="border-b border-line bg-white pb-3">
      <header className="flex items-baseline justify-between gap-3 px-4 py-3">
        <h3 className="font-semibold">{post.catName || `${building.name} 고양이`}</h3>
        <time className="shrink-0 text-sm text-sub">{timeAgo(post.createdAt)}</time>
      </header>
      <Photos photos={post.photos} alt={`${building.name}에서 만난 ${post.coat} 고양이`} />
      <div className="space-y-3 px-4 pt-3">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-sub">
            {building.name}
            {post.author && <span className="block">올린 사람 {post.author}</span>}
          </p>
          <div className="flex shrink-0 gap-2">
            <button
              onClick={() => actions.onLike(post)}
              aria-pressed={post.liked}
              aria-label={`좋아요 ${post.likes}개`}
              className={`flex min-h-11 items-center gap-1.5 rounded-full px-4 font-semibold ${post.liked ? "bg-cheese" : "bg-mist"}`}
            >
              <svg viewBox="0 0 24 24" className="size-5" fill={post.liked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M12 20s-7.5-4.6-9-9.3C1.9 7 4.2 4.5 7 4.5c2.1 0 3.8 1.200 5 3 1.200-1.800 2.900-3 5-3 2.800 0 5.100 2.500 4 6.200-1.500 4.700-9 9.300-9 9.300z" />
              </svg>
              {post.likes}
            </button>
            <button
              onClick={() => actions.onFavorite(post)}
              aria-pressed={post.favorited}
              aria-label="관심 고양이로 저장"
              className={`flex size-11 items-center justify-center rounded-full ${post.favorited ? "bg-cheese" : "bg-mist"}`}
            >
              <svg viewBox="0 0 24 24" className="size-5" fill={post.favorited ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>
                <path d="M6 4h12v16l-6-4.500L6 20z" />
              </svg>
            </button>
          </div>
        </div>
        {post.caption && (
          <p className="whitespace-pre-line leading-relaxed">{splitCaption(post.caption).map((part, i) => (i % 2 ? tagButton(part, i) : part))}</p>
        )}
        <p className="flex flex-wrap gap-x-3 gap-y-2">
          {[post.coat, ...post.tags.filter((t) => t !== post.coat && !inCaption.includes(t))].map((t) => tagButton(`#${t}`))}
        </p>
        <p className="flex flex-wrap gap-2 text-sm">
          <span className={`rounded-md px-2 py-1 ${HEALTH_STYLE[HEALTH.indexOf(post.health)]}`}>{post.health}</span>
          {post.fed && <span className="rounded-md bg-mist px-2 py-1 text-forest">먹이 줬어요</span>}
        </p>
        {post.hidden && <p className="rounded-xl bg-[#fff1cf] p-3 text-sm text-[#7a4b00]">신고가 여러 번 들어와 다른 사람에게는 보이지 않아요. 관리자가 확인하고 있어요.</p>}
        <div className="flex gap-5 text-sm">
          <button onClick={() => actions.onComments(post)} className="min-h-11 font-semibold text-forest">{post.comments ? `댓글 ${post.comments}개` : "댓글 달기"}</button>
          <button onClick={() => actions.onShare(post)} className="min-h-11 font-semibold text-forest">공유하기</button>
          {post.mine ? (
            <button onClick={() => actions.onDelete(post)} className="min-h-11 font-semibold text-[#a02b1c]">내 글 지우기</button>
          ) : (
            <button onClick={() => actions.onReport(post)} className="min-h-11 text-sub">신고하기</button>
          )}
        </div>
      </div>
    </article>
  );
}
