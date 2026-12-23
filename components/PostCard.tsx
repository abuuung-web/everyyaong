import { buildingById, timeAgo, type AddedPhoto, type Post } from "@/lib/data";
import { captionTags, splitCaption } from "@/lib/tags";
import Photos from "./Photos";
import { healthColor, Icon, pill, round } from "./ui";

export type PostActions = {
  onLike: (post: Post) => void;
  onFavorite: (post: Post) => void;
  onComments: (post: Post) => void;
  onTag: (tag: string) => void;
  onShare: (post: Post) => void;
  onReport: (post: Post) => void;
  onDelete: (post: Post) => void;
  onEdit: (post: Post) => void;
  onSeen: (post: Post) => void;
  onAddPhotos: (post: Post) => void;
  onRemoveAdded: (photo: AddedPhoto) => void;
  onZoom: (photos: string[], index: number) => void;
};

export default function PostCard({ post, isAdmin, actions }: { post: Post; isAdmin: boolean; actions: PostActions }) {
  const building = buildingById.get(post.buildingId)!;
  const inCaption = captionTags(post.caption);
  const showTag = (tag: string) => actions.onTag(tag.replace("#", "").toLowerCase());
  const chip = "inline-flex min-h-9 items-center rounded-full px-3.5 text-sm font-medium";

  return (
    <article className="px-5 pb-3 pt-2">
      <Photos
        items={[
          ...post.photos.map((url, i) => ({ url, alt: `${building.name}에서 만난 ${post.coat} 고양이${post.photos.length > 1 ? `, ${i + 1}번째 사진` : ""}` })),
          ...post.added.map((a) => ({
            url: a.photo,
            alt: `${a.author ?? "다른 사람"} 님이 더한 사진`,
            note: `${a.author ?? "다른 사람"} 님이 더한 사진 · ${timeAgo(a.createdAt)}`,
            onRemove: a.mine || post.mine || isAdmin ? () => actions.onRemoveAdded(a) : undefined,
          })),
        ]}
        onZoom={(i) => actions.onZoom([...post.photos, ...post.added.map((a) => a.photo)], i)}
      />
      <header className="mt-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-xl font-bold leading-snug">{post.catName || `${building.name} 고양이`}</h3>
          <p className="mt-0.5 text-sm text-sub">{[building.name, timeAgo(post.createdAt), post.author].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button onClick={() => actions.onLike(post)} aria-pressed={post.liked} aria-label={`좋아요 ${post.likes}개`} className={pill(post.liked)}>
            <Icon name="heart" filled={post.liked} className="size-5" />
            {post.likes}
          </button>
          <button onClick={() => actions.onFavorite(post)} aria-pressed={post.favorited} aria-label="관심 고양이로 저장" className={round(post.favorited)}>
            <Icon name="bookmark" filled={post.favorited} />
          </button>
        </div>
      </header>
      {post.caption && (
        <p className="mt-3 whitespace-pre-line leading-relaxed">
          {splitCaption(post.caption).map((part, i) =>
            i % 2 ? <button key={i} onClick={() => showTag(part)} className="font-bold underline decoration-core decoration-2 underline-offset-4">{part}</button> : part,
          )}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {post.healths.map((h) => <span key={h} className={`${chip} ${healthColor(h) || "border-[1.2px] border-line"}`}>{h}</span>)}
        {post.fed && <span className={`${chip} border-[1.2px] border-line`}>먹이 줬어요</span>}
        {post.traits.map((t) => <span key={t} className={`${chip} border-[1.2px] border-line`}>{t}</span>)}
        {[post.coat, ...post.tags.filter((t) => t !== post.coat && !inCaption.includes(t))].map((t) => (
          <button key={t} onClick={() => showTag(t)} className={`${chip} bg-sand`}>#{t}</button>
        ))}
      </div>
      <div className="mt-4 flex items-center gap-2">
        <button onClick={() => actions.onSeen(post)} aria-pressed={post.seenByMe} className={pill(post.seenByMe)}>
          <Icon name="eye" className="size-5" />
          오늘 봤어요
        </button>
        <button onClick={() => actions.onAddPhotos(post)} className={pill()}>
          <Icon name="plus" className="size-5" />
          사진 더하기
        </button>
      </div>
      <p className="mt-2 text-sm text-sub">{post.seenToday ? `오늘 ${post.seenToday}명이 봤어요` : `마지막으로 본 때: ${timeAgo(post.lastSeen)}`}</p>
      {post.hidden && <p className="mt-3 rounded-[20px] bg-rose p-4 text-sm">신고가 여러 번 들어와 다른 사람에게는 보이지 않아요. 관리자가 확인하고 있어요.</p>}
      <div className="mt-4 flex items-center gap-5 border-t-[1.2px] border-line pt-1 text-[15px]">
        <button onClick={() => actions.onComments(post)} className="min-h-11 font-medium">{post.comments ? `댓글 ${post.comments}개` : "댓글 달기"}</button>
        <button onClick={() => actions.onShare(post)} className="min-h-11 font-medium">공유하기</button>
        {post.mine ? (
          <>
            <button onClick={() => actions.onEdit(post)} className="ml-auto min-h-11 text-sm">고치기</button>
            <button onClick={() => actions.onDelete(post)} className="min-h-11 text-sm text-danger">지우기</button>
          </>
        ) : (
          <button onClick={() => actions.onReport(post)} className="ml-auto min-h-11 text-sm text-sub">신고하기</button>
        )}
      </div>
    </article>
  );
}
