/* eslint-disable @next/next/no-img-element */
import { useState, type ChangeEvent, type FormEvent } from "react";
import type { NewPost } from "@/lib/api";
import { buildingById, BUILDINGS, distance, HEALTH, type Health } from "@/lib/data";
import { searchBuildings } from "@/lib/searchBuildings";
import { captionTags, mergeTags, parseTags } from "@/lib/tags";
import TagInput from "./TagInput";

const MAX_PHOTOS = 5;

/** 올리기 창을 닫아도 남도록 App이 들고 있는 입력 내용. */
export type UploadDraft = {
  photos: { blob: Blob; url: string }[];
  buildingId?: string;
  coat?: string;
  health?: Health;
  fed: boolean;
  catName: string;
  caption: string;
  tags: string[];
  tagText: string;
};
export const EMPTY_DRAFT: UploadDraft = { photos: [], fed: false, catName: "", caption: "", tags: [], tagText: "" };

/** 긴 변 1080px로 줄인다. 다시 그리면서 사진에 든 위치 정보도 지워진다. */
async function shrink(file: File) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1080 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width * scale;
  canvas.height = bitmap.height * scale;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.85));
  if (!blob) throw new Error("사진을 변환하지 못했습니다");
  return blob;
}

const chip = (on: boolean) => `min-h-11 rounded-full px-4 ${on ? "bg-forest font-semibold text-white" : "bg-mist"}`;

type Props = {
  coats: string[];
  popularTags: string[];
  draft: UploadDraft;
  onDraft: (patch: Partial<UploadDraft>) => void;
  onReset: () => void;
  author: string;
  onAuthor: (name: string) => void;
  onSubmit: (post: NewPost) => Promise<void>;
};

export default function UploadForm({ coats, popularTags, draft, onDraft, onReset, author, onAuthor, onSubmit }: Props) {
  const { photos, buildingId, coat, health, fed, catName, caption, tags, tagText } = draft;
  const building = buildingId ? buildingById.get(buildingId) : undefined;
  const [query, setQuery] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [placeNote, setPlaceNote] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [restored, setRestored] = useState(!!(photos.length || coat || health || catName || caption || tags.length));

  async function pickPhotos(e: ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])];
    e.target.value = ""; // 뺀 사진을 다시 고를 수 있게 한다.
    const room = MAX_PHOTOS - photos.length;
    const results = await Promise.allSettled(files.slice(0, room).map(shrink));
    const blobs = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
    onDraft({ photos: [...photos, ...blobs.map((blob) => ({ blob, url: URL.createObjectURL(blob) }))] });
    if (blobs.length < results.length) setPhotoError("열 수 없는 사진은 뺐어요. JPG나 PNG 사진을 골라 주세요.");
    else setPhotoError(files.length > room ? `사진은 ${MAX_PHOTOS}장까지 올릴 수 있어요. 앞에서부터 ${room}장만 넣었어요.` : "");
  }

  function locate() {
    setPlaceNote("위치를 찾고 있어요…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const here = { lat: coords.latitude, lng: coords.longitude };
        const nearest = BUILDINGS.reduce((a, b) => (distance(here, b) < distance(here, a) ? b : a));
        if (distance(here, nearest) > 300) {
          setPlaceNote("지금은 캠퍼스 밖이에요. 건물 이름으로 찾아 주세요.");
        } else {
          onDraft({ buildingId: nearest.id });
          setPlaceNote("가장 가까운 건물이에요. 다르면 바꿔 주세요.");
        }
      },
      () => setPlaceNote("위치를 알 수 없어요. 건물 이름으로 찾아 주세요."),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  // 화면 순서대로, 다음에 할 일 하나만 알려 준다.
  const todo =
    (!photos.length && "사진을 골라 주세요") ||
    (!building && "위치를 입력해 주세요") ||
    (!coat && "생김새를 골라 주세요") ||
    (!health && "상태를 골라 주세요") ||
    (!author.trim() && "내 이름을 입력해 주세요");

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (todo || !building || !coat || !health || sending) return;
    setSending(true);
    setSendError("");
    try {
      await onSubmit({ photos: photos.map((p) => p.blob), buildingId: building.id, coat, catName: catName.trim(), health, fed, caption: caption.trim(), tags: mergeTags(tags, parseTags(tagText), captionTags(caption)), author: author.trim() });
    } catch {
      setSendError("올리지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.");
      setSending(false);
    }
  }

  const found = query.trim() ? searchBuildings(query) : [];

  return (
    <form onSubmit={submit} className="space-y-7 p-4">
      {restored && (
        <div className="flex items-center justify-between rounded-xl bg-mist pl-4 text-sm">
          <p className="py-3">쓰던 내용을 그대로 두었어요.</p>
          <button type="button" onClick={() => { onReset(); setRestored(false); }} className="min-h-11 shrink-0 px-4 font-semibold text-forest">새로 쓰기</button>
        </div>
      )}
      <div>
        <div className="grid grid-cols-3 gap-2">
          {photos.map((photo, i) => (
            <div key={photo.url} className={`relative overflow-hidden rounded-2xl bg-mist ${i ? "aspect-square" : "col-span-3 aspect-[4/3]"}`}>
              <img src={photo.url} alt={`올릴 사진 ${i + 1}`} className="h-full w-full object-cover" />
              {i === 0 && photos.length > 1 && <span className="absolute left-2 top-2 rounded-full bg-ink/65 px-3 py-1 text-sm text-white">대표 사진</span>}
              <button type="button" aria-label={`사진 ${i + 1} 빼기`} onClick={() => onDraft({ photos: photos.filter((p) => p !== photo) })} className="absolute right-1 top-1 flex size-11 items-center justify-center">
                <span aria-hidden className="flex size-8 items-center justify-center rounded-full bg-ink/65 text-xl leading-none text-white">×</span>
              </button>
            </div>
          ))}
          {photos.length < MAX_PHOTOS && (
            <label className={`relative flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl bg-mist text-center focus-within:outline-3 focus-within:outline-cheese ${photos.length ? "aspect-square" : "col-span-3 aspect-[4/3]"}`}>
              <span className="font-semibold text-forest">{photos.length ? "사진 더하기" : "사진 찍기 또는 고르기"}</span>
              <span className="text-sm text-sub">{photos.length ? `${photos.length}/${MAX_PHOTOS}` : `${MAX_PHOTOS}장까지 한 번에 고를 수 있어요`}</span>
              <input type="file" accept="image/*" multiple onChange={pickPhotos} className="absolute inset-0 cursor-pointer opacity-0" aria-label="고양이 사진" />
            </label>
          )}
        </div>
        {photoError && <p role="alert" className="mt-2 text-sm text-[#a02b1c]">{photoError}</p>}
      </div>

      <fieldset>
        <legend className="mb-2 font-semibold">어디서 만났나요?</legend>
        {building ? (
          <div className="flex min-h-12 items-center justify-between rounded-xl bg-mist pl-4">
            <span>{building.name}</span>
            <button type="button" onClick={() => { onDraft({ buildingId: undefined }); setPlaceNote(""); }} className="min-h-12 px-4 font-semibold text-forest">
              바꾸기
            </button>
          </div>
        ) : (
          <>
            <div className="flex gap-2">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="예: 공대 5호관, 중도"
                aria-label="건물 이름"
                className="h-12 min-w-0 flex-1 rounded-xl bg-mist px-4 text-base"
              />
              <button type="button" onClick={locate} className="h-12 shrink-0 rounded-xl border border-line px-4 font-semibold text-forest">
                내 위치
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto">
              {found.map((b) => (
                <button key={b.id} type="button" onClick={() => { onDraft({ buildingId: b.id }); setQuery(""); setPlaceNote(""); }} className="block min-h-12 w-full border-b border-line px-4 text-left">
                  {b.name}
                </button>
              ))}
            </div>
            {query.trim() && found.length === 0 && <p className="mt-2 text-sm text-sub">그런 이름의 건물이 없어요.</p>}
          </>
        )}
        <p role="status" className="mt-2 text-sm text-sub">{placeNote}</p>
      </fieldset>

      <fieldset>
        <legend className="mb-2 font-semibold">어떻게 생겼나요?</legend>
        <div className="flex flex-wrap gap-2">
          {coats.map((c) => (
            <button key={c} type="button" aria-pressed={coat === c} onClick={() => onDraft({ coat: c })} className={chip(coat === c)}>{c}</button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 font-semibold">상태는 어때 보였나요?</legend>
        <div className="flex flex-wrap gap-2">
          {HEALTH.map((h) => (
            <button key={h} type="button" aria-pressed={health === h} onClick={() => onDraft({ health: h })} className={chip(health === h)}>{h}</button>
          ))}
        </div>
        <label className="mt-3 flex min-h-11 items-center gap-3">
          <input type="checkbox" checked={fed} onChange={(e) => onDraft({ fed: e.target.checked })} className="size-5 accent-forest" />
          먹이를 줬어요
        </label>
      </fieldset>

      <div className="space-y-4">
        <label className="block">
          <span className="mb-2 block font-semibold">고양이 이름 <span className="font-normal text-sub">(선택)</span></span>
          <input value={catName} onChange={(e) => onDraft({ catName: e.target.value })} maxLength={20} placeholder="예: 박물관 고양이" className="h-12 w-full rounded-xl bg-mist px-4 text-base" />
        </label>
        <label className="block">
          <span className="mb-2 block font-semibold">한마디 <span className="font-normal text-sub">(선택)</span></span>
          <textarea value={caption} onChange={(e) => onDraft({ caption: e.target.value })} maxLength={200} rows={3} className="w-full rounded-xl bg-mist p-4 text-base" />
        </label>
        <div>
          <p className="mb-2 font-semibold">태그 <span className="font-normal text-sub">(선택)</span></p>
          <TagInput tags={tags} text={tagText} popular={popularTags} onChange={onDraft} />
        </div>
        <label className="block">
          <span className="mb-2 block font-semibold">내 이름 <span className="font-normal text-sub">(모두에게 보여요)</span></span>
          <input value={author} onChange={(e) => onAuthor(e.target.value)} maxLength={12} placeholder="예: 공대집사" className="h-12 w-full rounded-xl bg-mist px-4 text-base" />
          <span className="mt-2 block text-sm text-sub">실명 대신 별명을 추천해요. 바꾸면 전에 올린 글에도 적용돼요.</span>
        </label>
      </div>

      {sendError && <p role="alert" className="text-sm text-[#a02b1c]">{sendError}</p>}
      <button disabled={!!todo || sending} className="min-h-14 w-full rounded-2xl bg-forest px-4 text-lg font-semibold text-white disabled:bg-line disabled:text-sub">
        {todo ? todo : sending ? "올리는 중…" : "올리기"}
      </button>
    </form>
  );
}
