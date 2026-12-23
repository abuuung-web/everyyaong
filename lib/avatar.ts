const COATS = ["치즈", "턱시도", "삼색이", "카오스", "고등어", "젖소", "올블랙", "올화이트", "치즈화이트", "고등어화이트"];
const BACKS = ["bg-sand", "bg-lav", "bg-rose", "bg-core", "bg-terra"];

/** 프로필 사진이 없는 사람의 기본 그림. 이름이 같으면 늘 같은 고양이와 바탕색이 나온다. */
export function defaultAvatar(name: string) {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.codePointAt(0)!) >>> 0;
  return { coat: COATS[hash % COATS.length], back: BACKS[Math.floor(hash / COATS.length) % BACKS.length] };
}
