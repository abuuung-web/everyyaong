import buildingsJson from "./buildings.json";

export type Building = { id: string; name: string; lat: number; lng: number; approx?: boolean };

export const BUILDINGS: Building[] = buildingsJson;

export const buildingById = new Map(BUILDINGS.map((b) => [b.id, b]));

export const COATS = [
  "치즈",
  "턱시도",
  "삼색이",
  "카오스",
  "고등어",
  "젖소",
  "올블랙",
  "올화이트",
  "치즈태비",
  "고등어화이트",
] as const;
export type Coat = (typeof COATS)[number];

export const HEALTH = ["건강해 보여요", "조금 걱정돼요", "다친 것 같아요"] as const;
export type Health = (typeof HEALTH)[number];

export type Post = {
  id: string;
  photo: string;
  photoPath: string;
  buildingId: string;
  coat: Coat;
  catName: string;
  health: Health;
  fed: boolean;
  caption: string;
  createdAt: number;
  likes: number;
  liked: boolean;
  mine: boolean;
};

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
