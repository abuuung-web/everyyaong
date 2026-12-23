/* eslint-disable @next/next/no-img-element */
import { useRef, useState, type PointerEvent } from "react";
import { Icon, round } from "./ui";

const MAX = 5;

/** 사진을 화면 가득 보여 준다. 두 손가락, 두 번 누르기, 마우스 휠, 버튼으로 확대하고 끌어서 옮긴다. */
export default function PhotoViewer({ photos, start, onClose }: { photos: string[]; start: number; onClose: () => void }) {
  const [index, setIndex] = useState(start);
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 });
  const box = useRef<HTMLDivElement>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(0);
  const lastTap = useRef(0);

  // 사진이 화면 밖으로 완전히 나가지 않게 옮길 수 있는 범위를 막는다.
  function fit(scale: number, x: number, y: number) {
    const s = Math.min(MAX, Math.max(1, scale));
    const { clientWidth: w, clientHeight: h } = box.current!;
    const limit = (v: number, size: number) => Math.min(Math.max(v, (-size * (s - 1)) / 2), (size * (s - 1)) / 2);
    return { scale: s, x: limit(x, w), y: limit(y, h) };
  }
  const zoom = (by: number) => setView((v) => fit(v.scale * by, v.x * by, v.y * by));

  function show(next: number) {
    if (next < 0 || next >= photos.length) return;
    setIndex(next);
    setView({ scale: 1, x: 0, y: 0 });
  }

  function down(e: PointerEvent) {
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.current.size === 1) moved.current = 0;
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function move(e: PointerEvent) {
    const before = fingers.current.get(e.pointerId);
    if (!before) return;
    const others = [...fingers.current].filter(([id]) => id !== e.pointerId).map(([, p]) => p);
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const [dx, dy] = [e.clientX - before.x, e.clientY - before.y];
    moved.current += Math.abs(dx) + Math.abs(dy);
    if (others.length) {
      // 두 손가락 사이가 벌어진 만큼 확대한다.
      const by = Math.hypot(e.clientX - others[0].x, e.clientY - others[0].y) / (Math.hypot(before.x - others[0].x, before.y - others[0].y) || 1);
      setView((v) => fit(v.scale * by, v.x * by + dx / 2, v.y * by + dy / 2));
    } else {
      setView((v) => (v.scale > 1 ? fit(v.scale, v.x + dx, v.y + dy) : { ...v, x: v.x + dx }));
    }
  }

  function up(e: PointerEvent) {
    fingers.current.delete(e.pointerId);
    if (fingers.current.size) return;
    if (view.scale === 1) {
      // 확대하지 않았을 때 옆으로 밀면 다음 사진으로 넘긴다.
      if (Math.abs(view.x) > 60) show(index + (view.x < 0 ? 1 : -1));
      setView((v) => (v.scale === 1 ? { ...v, x: 0 } : v));
    }
    if (moved.current < 10) {
      const now = Date.now();
      if (now - lastTap.current < 300) setView((v) => (v.scale > 1 ? { scale: 1, x: 0, y: 0 } : fit(2.5, 0, 0)));
      lastTap.current = now;
    }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="사진 크게 보기" onKeyDown={(e) => e.key === "Escape" && onClose()} className="absolute inset-0 z-30 flex flex-col bg-ink text-paper">
      <div
        ref={box}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onWheel={(e) => zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15)}
        className="min-h-0 flex-1 touch-none select-none overflow-hidden"
      >
        <img
          src={photos[index]}
          alt={`사진 ${index + 1}`}
          draggable={false}
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
          className="h-full w-full object-contain"
        />
      </div>
      <button autoFocus onClick={onClose} aria-label="닫기" className={`${round()} absolute right-4 top-[calc(env(safe-area-inset-top)+1rem)] !border-paper bg-ink`}><Icon name="close" /></button>
      <div className="flex items-center justify-center gap-2 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        {photos.length > 1 && <button onClick={() => show(index - 1)} disabled={index === 0} aria-label="이전 사진" className={`${round()} !border-paper disabled:opacity-30`}><Icon name="left" /></button>}
        <button onClick={() => zoom(1 / 1.5)} disabled={view.scale === 1} aria-label="축소" className={`${round()} !border-paper text-xl disabled:opacity-30`}>−</button>
        <p className="min-w-16 text-center text-sm" aria-live="polite">{photos.length > 1 ? `${index + 1} / ${photos.length}` : `${Math.round(view.scale * 100)}%`}</p>
        <button onClick={() => zoom(1.5)} disabled={view.scale === MAX} aria-label="확대" className={`${round()} !border-paper disabled:opacity-30`}><Icon name="plus" /></button>
        {photos.length > 1 && <button onClick={() => show(index + 1)} disabled={index === photos.length - 1} aria-label="다음 사진" className={`${round()} !border-paper disabled:opacity-30`}><Icon name="right" /></button>}
      </div>
    </div>
  );
}
