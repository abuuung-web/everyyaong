const COLORS = ["var(--color-core)", "var(--color-terra)", "var(--color-rose)", "var(--color-lav)"];

/**
 * 프로필 사진이 없는 사람의 기본 그림: 이름으로 정해지는 바탕색과 그 위의 밝은 좌우 대칭 무늬. 이름이 같으면 늘 같다.
 * cells는 5×5 칸 가운데 칠할 칸의 [x, y].
 */
export function defaultAvatar(name: string) {
  let hash = 2166136261;
  for (const ch of name) hash = Math.imul(hash ^ ch.codePointAt(0)!, 16777619) >>> 0;
  hash ^= hash >>> 15;
  hash = Math.imul(hash, 2246822519) >>> 0;
  hash ^= hash >>> 13;
  const cells: [number, number][] = [];
  for (let i = 0; i < 15; i++) {
    if (!((hash >>> i) & 1)) continue;
    const x = i % 3, y = Math.floor(i / 3);
    cells.push([x, y]);
    if (x < 2) cells.push([4 - x, y]);
  }
  return { cells, color: COLORS[(hash >>> 15) % COLORS.length] };
}
