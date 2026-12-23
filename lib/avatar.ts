const BACKS = ["bg-sand", "bg-lav", "bg-rose", "bg-core", "bg-terra"];

/** 프로필 사진이 없는 사람의 기본 그림: 이름 첫 글자와, 이름에 따라 정해지는 바탕색. 이름이 같으면 늘 같다. */
export function defaultAvatar(name: string) {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.codePointAt(0)!) >>> 0;
  return { letter: [...name.trim()][0] ?? "", back: BACKS[hash % BACKS.length] };
}
