import type { Post } from "./data";

export const MAX_TAGS = 10;
const HASHTAG = /(#[\p{L}\p{N}_]{1,20})/u;

const cleanTag = (text: string) => text.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}_]/gu, "").slice(0, 20);

/** 띄어쓰기, 쉼표, #으로 나눠 태그 목록으로 만든다. */
export const parseTags = (text: string) => text.split(/[\s,#]+/).map(cleanTag).filter(Boolean);

export const mergeTags = (...lists: string[][]) => [...new Set(lists.flat())].slice(0, MAX_TAGS);

/** 한마디를 보통 글과 #태그 조각으로 나눈다. 홀수 번째가 태그다. */
export const splitCaption = (caption: string) => caption.split(HASHTAG);
export const captionTags = (caption: string) => splitCaption(caption).filter((_, i) => i % 2).map(cleanTag);

/** 많이 쓴 순서. */
export function popularTags(posts: Post[]) {
  const counts = new Map<string, number>();
  for (const tag of posts.flatMap((p) => p.tags)) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]).map(([tag]) => tag);
}

/** 낱말이 모두 들어 있는 글만 찾는다. #으로 시작하면 태그나 외형이 정확히 같은 글을 찾는다. */
export function searchPosts(posts: Post[], query: string) {
  const words = query.normalize("NFC").toLowerCase().split(/\s+/).filter((w) => w && w !== "#");
  return posts.filter((p) =>
    words.every((word) =>
      word.startsWith("#")
        ? p.tags.includes(word.slice(1)) || p.coat === word.slice(1)
        : [p.caption, p.catName, ...p.tags].some((text) => text.toLowerCase().includes(word)),
    ),
  );
}
