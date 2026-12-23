/* eslint-disable @next/next/no-img-element */
import { useState, type ChangeEvent, type FormEvent } from "react";
import { addPhotos } from "@/lib/api";
import { resize } from "@/lib/resize";
import { field, Icon, primary } from "./ui";

const MAX_AT_ONCE = 5;
export const MAX_ADDED = 20;

type Props = {
  postId: string;
  /** 이 글에 더 넣을 수 있는 사진 수. */
  room: number;
  author: string;
  /** 공개 이름을 정한 적이 있는지. 없으면 여기서 정한다. */
  named: boolean;
  onAuthor: (name: string) => void;
  onDone: () => Promise<void>;
};

/** 다른 사람이 올린 고양이 글에 내가 찍은 사진을 더한다. */
export default function AddPhotos({ postId, room, author, named, onAuthor, onDone }: Props) {
  const [photos, setPhotos] = useState<{ blob: Blob; url: string }[]>([]);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const max = Math.min(MAX_AT_ONCE, room);

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])];
    e.target.value = "";
    const left = max - photos.length;
    const results = await Promise.allSettled(files.slice(0, left).map((file) => resize(file, 1080)));
    const blobs = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
    setPhotos([...photos, ...blobs.map((blob) => ({ blob, url: URL.createObjectURL(blob) }))]);
    if (blobs.length < results.length) setError("열 수 없는 사진은 뺐어요. JPG나 PNG 사진을 골라 주세요.");
    else setError(files.length > left ? `한 번에 ${max}장까지 더할 수 있어요. 앞에서부터 ${left}장만 넣었어요.` : "");
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    setError("");
    try {
      await addPhotos(postId, photos.map((p) => p.blob), named ? undefined : author.trim());
      await onDone();
    } catch {
      setError("사진을 더하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.");
      setSending(false);
    }
  }

  if (room <= 0) return <p className="px-5 pb-8 text-sub">이 고양이에게는 사진이 {MAX_ADDED}장 더해져 더 넣을 수 없어요.</p>;
  const todo = (!photos.length && "사진을 골라 주세요") || (!named && !author.trim() && "내 이름을 입력해 주세요");

  return (
    <form onSubmit={submit} className="space-y-5 px-5 pb-5 pt-1">
      <p className="leading-relaxed text-sub">같은 고양이를 만났다면 사진을 더해 주세요. 더한 사진에는 내 이름이 보여요.</p>
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none]">
        {photos.map((photo, i) => (
          <div key={photo.url} className="relative h-32 w-24 shrink-0 overflow-hidden rounded-[22px] bg-sand">
            <img src={photo.url} alt={`더할 사진 ${i + 1}`} className="h-full w-full object-cover" />
            <button type="button" aria-label={`사진 ${i + 1} 빼기`} onClick={() => setPhotos(photos.filter((p) => p !== photo))} className="absolute right-0 top-0 flex size-11 items-center justify-center">
              <span aria-hidden className="flex size-7 items-center justify-center rounded-full bg-paper"><Icon name="close" className="size-4" /></span>
            </button>
          </div>
        ))}
        {photos.length < max && (
          <label className={`relative flex h-32 cursor-pointer flex-col items-center justify-center gap-1 overflow-hidden rounded-[22px] border-[1.2px] border-ink text-center -outline-offset-4 focus-within:outline-[2.5px] focus-within:outline-ink ${photos.length ? "w-[88px] shrink-0" : "w-full"}`}>
            <Icon name={photos.length ? "plus" : "camera"} className="size-6" />
            <span className={photos.length ? "sr-only" : "font-bold"}>{photos.length ? "사진 더하기" : "사진 찍기 또는 고르기"}</span>
            <span className="text-sm text-sub">{photos.length ? `${photos.length} / ${max}` : `${max}장까지 한 번에 고를 수 있어요`}</span>
            <input type="file" accept="image/*" multiple onChange={pick} className="absolute inset-0 cursor-pointer opacity-0" aria-label="더할 고양이 사진" />
          </label>
        )}
      </div>
      {!named && (
        <label className="block">
          <span className="mb-2.5 block font-bold">내 이름 <span className="font-normal text-sub">(모두에게 보여요)</span></span>
          <input value={author} onChange={(e) => onAuthor(e.target.value)} maxLength={12} placeholder="예: 공대집사" className={field} />
          <span className="mt-2 block text-sm text-sub">실명 대신 별명을 추천해요.</span>
        </label>
      )}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <button disabled={!!todo || sending} className={primary}>{todo || (sending ? "더하는 중…" : "사진 더하기")}</button>
    </form>
  );
}
