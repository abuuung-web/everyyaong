import { buildingById, timeAgo, type Post } from "@/lib/data";
import { captionTags, splitCaption } from "@/lib/tags";
import Photos from "./Photos";
import { Avatar, Badge, healthColor, Icon, pill, round } from "./ui";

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
  /** 같은 고양이를 새 글로 올린다. */
  onSameCat: (post: Post) => void;
  /** 같은 고양이로 묶인 글을 모아 본다. */
  onCat: (post: Post) => void;
  /** 신고 확인 창을 연다. 관리자에게만 쓰인다. */
  onAdmin: () => void;
  /** 게시자의 글을 모아 본다. */
  onAuthor: (post: Post) => void;
  /** 잘못 묶인 글을 묶음에서 뺀다. */
  onUnlink: (post: Post) => void;
  /** 전에 올라온 고양이를 골라 이 글을 묶는다. */
  onLink: (post: Post) => void;
  onZoom: (photos: string[], index: number) => void;
  /** 사진 한 장을 관심 사진에 담거나 뺀다. */
  onSavePhoto: (post: Post, index: number) => void;
  photoSaved: (path: string) => boolean;
};

type Props = {
  post: Post;
  /** 같은 고양이로 묶인 글 수와, 그 글들에서 읽은 고양이 이름. */
  sameCat: { count: number; name: string };
  /** 고양이 모아 보기 안에서는 모아 보기 버튼을 숨긴다. */
  inCat?: boolean;
  /** 게시자의 글 모음 안에서는 이름을 눌러 다시 여는 길을 숨긴다. */
  inAuthor?: boolean;
  isAdmin: boolean;
  /** 확인을 기다리는 신고 수. 관리자에게만 넘어온다. */
  reports?: number;
  actions: PostActions;
};

export default function PostCard({ post, sameCat, inCat, inAuthor, isAdmin, reports, actions }: Props) {
  const building = buildingById.get(post.buildingId)!;
  const inCaption = captionTags(post.caption);
  const showTag = (tag: string) => actions.onTag(tag.replace("#", "").toLowerCase());
  const chip = "inline-flex min-h-9 items-center rounded-full px-3.5 text-sm font-medium";

  return (
    <article className="px-5 pb-3 pt-2 [article+&]:mt-3 [article+&]:border-t-[10px] [article+&]:border-sand [article+&]:pt-6">
      <Photos
        items={post.photos.map((url, i) => ({ url, saved: actions.photoSaved(post.photoPaths[i]), alt: `${building.name}에서 만난 ${post.coat} 고양이${post.photos.length > 1 ? `, ${i + 1}번째 사진` : ""}` }))}
        onZoom={(i) => actions.onZoom(post.photos, i)}
        onSave={(i) => actions.onSavePhoto(post, i)}
      />
      <header className="mt-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-xl font-bold leading-snug">{post.catName || sameCat.name || `${building.name} 고양이`}</h3>
          <p className="mt-0.5 text-sm text-sub">
            {building.name} · {timeAgo(post.createdAt)}
            {post.author && " · "}
            {post.author && <Avatar name={post.author} src={post.authorAvatar} className="mr-1 size-5" />}
            {post.author && (inAuthor ? post.author : (
              <button onClick={() => actions.onAuthor(post)} aria-label={`${post.author}님이 올린 글 보기`} className="-my-3 py-3 font-medium text-ink underline decoration-line underline-offset-4">{post.author}</button>
            ))}
            {post.author && <Badge level={post.authorLevel} />}
          </p>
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
        <button onClick={() => actions.onSameCat(post)} className={pill()}>
          <Icon name="camera" className="size-5" />
          나도 만났어요
        </button>
      </div>
      {sameCat.count > 1 && !inCat && (
        <button onClick={() => actions.onCat(post)} className="mt-3 flex min-h-12 w-full items-center justify-between rounded-full bg-sand px-5 text-left text-[15px] font-medium">
          이 고양이를 만난 글 {sameCat.count}개
          <Icon name="right" className="size-5" />
        </button>
      )}
      {(post.mine || isAdmin) &&
        (sameCat.count > 1 ? (
          <button onClick={() => actions.onUnlink(post)} className="mt-1 min-h-11 text-sm text-sub underline">다른 고양이예요 (묶음에서 빼기)</button>
        ) : (
          <button onClick={() => actions.onLink(post)} className="mt-1 min-h-11 text-sm text-sub underline">전에 올라온 고양이와 묶기</button>
        ))}
      <p className="mt-2 text-sm text-sub">{post.seenToday ? `오늘 ${post.seenToday}명이 봤어요${post.seenOnSite ? ` (현장에서 ${post.seenOnSite}명)` : ""}` : `마지막으로 본 때: ${timeAgo(post.lastSeen)}`}</p>
      {reports ? (
        // 관리자에게만: 누르면 신고 확인 창으로 간다.
        <button onClick={actions.onAdmin} className="mt-3 flex w-full items-center justify-between gap-3 rounded-[20px] bg-rose p-4 text-left text-sm">
          <span>{post.hidden ? `신고 ${reports}건이 들어와 숨겨진 글이에요. 관리자에게만 보여요.` : `신고 ${reports}건이 들어온 글이에요.`} <span className="font-bold">관리에서 확인하기</span></span>
          <span aria-hidden>›</span>
        </button>
      ) : (
        post.hidden && <p className="mt-3 rounded-[20px] bg-rose p-4 text-sm">{post.mine ? "신고가 여러 번 들어와 다른 사람에게는 보이지 않아요. 관리자가 확인하고 있어요." : "신고가 여러 번 들어와 숨겨진 글이에요. 관리자에게만 보여요."}</p>
      )}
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
