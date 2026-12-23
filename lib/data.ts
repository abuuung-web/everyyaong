import buildingsJson from "./buildings.json";

export type Building = { id: string; name: string; lat: number; lng: number; approx?: boolean };

export const BUILDINGS: Building[] = buildingsJson;

export const buildingById = new Map(BUILDINGS.map((b) => [b.id, b]));

/** 외형 분류. 정식 분류만 글에 쓸 수 있고, 나머지는 검토를 기다리는 제안이다. */
export type Coat = { name: string; description: string; official: boolean; votes: number; voted: boolean };

export const REPORT_REASONS = ["고양이 사진이 아니에요", "사람 얼굴이나 개인정보가 보여요", "불쾌하거나 폭력적이에요", "장난이나 광고예요"] as const;

export const COMMENT_REPORT_REASONS = ["욕설이나 비방이에요", "개인정보가 들어 있어요", "불쾌하거나 폭력적이에요", "장난이나 광고예요"] as const;

export type ReportedComment = { id: string; postId: string; body: string; author: string | null; createdAt: number; reasons: string[]; hidden: boolean };

export type ReportedPost = {
  id: string;
  photoPaths: string[];
  photos: string[];
  buildingId: string;
  catName: string;
  caption: string;
  createdAt: number;
  reasons: string[];
  hidden: boolean;
};

export const HEALTH = ["건강해 보여요", "조금 걱정돼요", "다친 것 같아요", "임신한 것 같아요", "감기 걸린 것 같아요", "눈곱이 끼었어요", "잘 모르겠어요"] as const;
export type Health = (typeof HEALTH)[number];
/** 여러 상태를 골랐을 때 앞에 오는 것이 대표 상태가 된다. 지도와 목록의 색에 쓴다. */
const WORST_FIRST: Health[] = ["다친 것 같아요", "조금 걱정돼요", "감기 걸린 것 같아요", "눈곱이 끼었어요", "임신한 것 같아요", "건강해 보여요", "잘 모르겠어요"];
export const sortHealth = (list: Health[]) => WORST_FIRST.filter((h) => list.includes(h));
/** 이 둘은 다른 상태와 함께 고를 수 없다. */
export const ALONE: Health[] = ["건강해 보여요", "잘 모르겠어요"];

/** 글에 고를 수 있는 외모 특징. */
export const TRAITS = ["중성화(귀 잘림)", "꼬리 잘림", "장화 야옹이"] as const;

/** 같은 고양이로 묶인 글들. 올릴 때 "전에 본 고양이"로 고른다. */
export type Cat = { id: string; name: string; thumb: string; buildingId: string; coat: string; traits: string[]; count: number };

export type Post = {
  id: string;
  /** 같은 고양이를 올린 글은 이 값이 같다. 관심 저장도 고양이 단위다. */
  catId: string;
  /** 첫 장이 대표 사진이다. */
  photos: string[];
  /** 지도와 목록에 쓰는 작은 대표 사진. */
  thumb: string;
  photoPaths: string[];
  buildingId: string;
  coat: string;
  catName: string;
  /** 대표 상태. */
  health: Health;
  /** 고른 상태 모두. 대표 상태가 맨 앞이다. */
  healths: Health[];
  fed: boolean;
  caption: string;
  tags: string[];
  traits: string[];
  /** 오늘 "봤어요"를 남긴 사람 수와 내가 남겼는지. */
  seenToday: number;
  /** 그 가운데 건물 가까이에서 남긴 사람 수. */
  seenOnSite: number;
  seenByMe: boolean;
  /** 글을 올린 때와 "봤어요" 가운데 가장 최근 시각. */
  lastSeen: number;
  createdAt: number;
  likes: number;
  liked: boolean;
  favorited: boolean;
  comments: number;
  mine: boolean;
  hidden: boolean;
  author: string | null;
  /** 게시자를 구분하는 값. 이름은 겹칠 수 있어 이 값으로 글을 모은다. */
  authorKey: string;
  /** 올린 사람의 인증 배지 단계. 0이면 없음, 1부터 BADGES의 차례. */
  authorLevel: number;
  /** 올린 사람의 프로필 사진. 없으면 이름으로 기본 그림을 만든다. */
  authorAvatar: string | null;
};

export type Comment = { id: string; body: string; createdAt: number; author: string | null; authorLevel: number; authorAvatar: string | null; mine: boolean; hidden: boolean };

/** 인증 배지. 현장에서 "오늘 봤어요"를 남긴 날 수로 받는다. 기준을 바꾸면 DB의 feed, comment_list도 함께 바꾼다. */
export const BADGES = [
  { days: 3, name: "새내기 집사" },
  { days: 10, name: "단골 집사" },
  { days: 30, name: "캠퍼스 집사" },
];

export function timeAgo(time: number) {
  const minutes = Math.floor((Date.now() - time) / 60_000);
  if (minutes < 1) return "방금";
  if (minutes < 60) return `${minutes}분 전`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}시간 전`;
  return `${Math.floor(minutes / 60 / 24)}일 전`;
}

/** 위경도 두 점 사이의 거리(m). 캠퍼스 크기에서는 평면 근사로 충분하다. */
export function distance(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  return Math.hypot((a.lat - b.lat) * 111_000, (a.lng - b.lng) * 90_200);
}

/** 대화방 메시지. 글, 사진, 또는 둘 다 담긴다. */
export type ChatMessage = {
  id: string;
  body: string;
  photo: string | null;
  /** 대화방에 바로 보여 주는 작은 사진. */
  thumb: string | null;
  photoPath: string | null;
  createdAt: number;
  author: string | null;
  mine: boolean;
  hidden: boolean;
};

export type ReportedChat = Omit<ReportedComment, "postId"> & { photo: string | null; photoPath: string | null };

export type Notice = { id: string; title: string; body: string; createdAt: number };
