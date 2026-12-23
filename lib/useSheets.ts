import { useCallback, useEffect, useRef, useState } from "react";
import { buildingById, type Post } from "./data";

/** 화면 위에 겹쳐 뜨는 창. */
export type SheetState =
  | { kind: "building"; id: string }
  | { kind: "post"; id: string; review?: boolean }
  | { kind: "upload" }
  | { kind: "edit"; id: string }
  | { kind: "cat"; id: string }
  | { kind: "author"; id: string }
  | { kind: "link"; id: string }
  | { kind: "viewer"; photos: string[]; index: number }
  | { kind: "login"; thenUpload?: boolean }
  | { kind: "report"; post: Post }
  | { kind: "comments"; id: string }
  | { kind: "reportComment"; id: string }
  | { kind: "notices" }
  | { kind: "coats" }
  | { kind: "admin" }
  | { kind: "badges" };

function urlFor(sheets: SheetState[]) {
  const shared = sheets.findLast((s) => s.kind === "post" || s.kind === "building");
  if (!shared) return "/";
  return shared.kind === "post" ? `/?p=${shared.id}` : `/?b=${shared.id}`;
}

function sheetsFromUrl(): SheetState[] {
  const params = new URLSearchParams(window.location.search);
  const post = params.get("p");
  const building = params.get("b");
  if (post) return [{ kind: "post", id: post }];
  if (building && buildingById.has(building)) return [{ kind: "building", id: building }];
  return [];
}

/** 열린 창들을 방문 기록에 담아, 휴대폰의 뒤로 가기로 맨 위 창부터 닫히게 한다. */
export function useSheets() {
  const [sheets, setSheets] = useState<SheetState[]>(() => window.history.state?.sheets ?? sheetsFromUrl());
  const current = useRef(sheets);
  const closing = useRef(false);

  const update = useCallback((next: SheetState[]) => {
    current.current = next;
    setSheets(next);
  }, []);

  const open = useCallback(
    (sheet: SheetState) => {
      const next = [...current.current, sheet];
      window.history.pushState({ sheets: next }, "", urlFor(next));
      update(next);
    },
    [update],
  );

  /** 맨 위 창을 다른 창으로 바꾼다. */
  const replace = useCallback(
    (sheet: SheetState) => {
      const next = [...current.current.slice(0, -1), sheet];
      window.history.replaceState({ sheets: next }, "", urlFor(next));
      update(next);
    },
    [update],
  );

  const close = useCallback(() => {
    // 닫기를 빠르게 두 번 눌러도 한 칸만 뒤로 간다.
    if (closing.current || !current.current.length) return;
    closing.current = true;
    window.history.back();
  }, []);

  const closeAll = useCallback(() => {
    if (closing.current || !current.current.length) return;
    closing.current = true;
    window.history.go(-current.current.length);
  }, []);

  const top = useCallback(() => current.current.at(-1), []);

  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      closing.current = false;
      update(e.state?.sheets ?? []);
    };
    window.addEventListener("popstate", onPop);
    // 공유 링크로 바로 들어온 경우에도 뒤로 가면 지도가 나오도록 첫 기록을 깔아 둔다.
    if (current.current.length && !window.history.state?.sheets) {
      window.history.replaceState({ sheets: [] }, "", "/");
      window.history.pushState({ sheets: current.current }, "", urlFor(current.current));
    }
    return () => window.removeEventListener("popstate", onPop);
  }, [update]);

  return { sheets, open, replace, close, closeAll, top };
}
