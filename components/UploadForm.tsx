/* eslint-disable @next/next/no-img-element */
import { useEffect, useEffectEvent, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import type { NewPost } from "@/lib/api";
import { ALONE, buildingById, BUILDINGS, distance, HEALTH, TRAITS, type Cat, type Health } from "@/lib/data";
import { resize } from "@/lib/resize";
import { searchBuildings } from "@/lib/searchBuildings";
import { captionTags, mergeTags, parseTags } from "@/lib/tags";
import CatChoices from "./CatChoices";
import TagInput from "./TagInput";
import { CatFace, field, Icon, pill, primary, quiet } from "./ui";

const MAX_PHOTOS = 5;

/** 올리기 창을 닫아도 남도록 App이 들고 있는 입력 내용. */
export type UploadDraft = {
  photos: { blob: Blob; url: string }[];
  buildingId?: string;
  coat?: string;
  healths: Health[];
  fed: boolean;
  catName: string;
  caption: string;
  tags: string[];
  traits: string[];
  /** 전에 올라온 고양이와 같은 고양이로 고른 경우. */
  catId?: string;
  tagText: string;
};
export const EMPTY_DRAFT: UploadDraft = { photos: [], healths: [], fed: false, catName: "", caption: "", tags: [], traits: [], tagText: "" };

type Props = {
  coats: string[];
  /** 이미 올라온 고양이들. 같은 고양이를 골라 글을 묶는다. */
  cats: Cat[];
  popularTags: string[];
  draft: UploadDraft;
  onDraft: (patch: Partial<UploadDraft>) => void;
  onReset: () => void;
  author: string;
  onAuthor: (name: string) => void;
  onSubmit: (post: NewPost) => Promise<void>;
  /** 이미 올린 글을 고칠 때의 사진. 사진은 고칠 수 없어 보여 주기만 한다. */
  editing?: string[];
};

export default function UploadForm({ coats, cats, popularTags, draft, onDraft, onReset, author, onAuthor, onSubmit, editing }: Props) {
  const { photos, buildingId, coat, healths, fed, catName, caption, tags, traits, catId, tagText } = draft;
  const building = buildingId ? buildingById.get(buildingId) : undefined;
  const [query, setQuery] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [placeNote, setPlaceNote] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  // 처음 올리는 사람이 헷갈리지 않게, 묶을 고양이 고르기는 눌렀을 때만 펼친다.
  const [opened, setOpened] = useState(false);
  const linking = opened || !!catId;
  const [restored, setRestored] = useState(!editing && !!(photos.length || coat || healths.length || catName || caption || tags.length || traits.length || catId));

  async function pickPhotos(e: ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])];
    e.target.value = ""; // 뺀 사진을 다시 고를 수 있게 한다.
    const room = MAX_PHOTOS - photos.length;
    const results = await Promise.allSettled(files.slice(0, room).map((file) => resize(file, 1080)));
    const blobs = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
    onDraft({ photos: [...photos, ...blobs.map((blob) => ({ blob, url: URL.createObjectURL(blob) }))] });
    if (blobs.length < results.length) setPhotoError("열 수 없는 사진은 뺐어요. JPG나 PNG 사진을 골라 주세요.");
    else setPhotoError(files.length > room ? `사진은 ${MAX_PHOTOS}장까지 올릴 수 있어요. 앞에서부터 ${room}장만 넣었어요.` : "");
  }

  /** 가장 가까운 건물을 고른다. auto는 양식을 열 때 저절로 찾는 경우로, 못 찾아도 조용히 넘어간다. */
  function locate(auto = false) {
    if (!auto) setPlaceNote("위치를 찾고 있어요…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        // 찾는 사이에 건물을 직접 골랐으면 그대로 둔다.
        if (auto && chosen.current) return;
        const here = { lat: coords.latitude, lng: coords.longitude };
        const nearest = BUILDINGS.reduce((a, b) => (distance(here, b) < distance(here, a) ? b : a));
        if (distance(here, nearest) > 300) {
          if (!auto) setPlaceNote("지금은 캠퍼스 밖이에요. 건물 이름으로 찾아 주세요.");
        } else {
          onDraft({ buildingId: nearest.id });
          setPlaceNote(auto ? "가장 가까운 건물을 골라 두었어요. 다르면 바꿔 주세요." : "가장 가까운 건물이에요. 다르면 바꿔 주세요.");
        }
      },
      () => auto || setPlaceNote("위치를 알 수 없어요. 건물 이름으로 찾아 주세요."),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  const chosen = useRef(buildingId);
  useEffect(() => {
    chosen.current = buildingId;
  }, [buildingId]);
  // 위치 권한을 이미 허락한 사람은 양식을 열면 가까운 건물을 골라 둔다. 허락한 적이 없으면 묻지 않는다.
  const autoLocate = useEffectEvent(() => locate(true));
  useEffect(() => {
    if (editing || chosen.current) return;
    navigator.permissions?.query({ name: "geolocation" }).then((p) => p.state === "granted" && autoLocate(), () => {});
  }, [editing]);

  // 화면 순서대로, 다음에 할 일 하나만 알려 준다.
  const todo =
    (!editing && !photos.length && "사진을 골라 주세요") ||
    (!building && "위치를 입력해 주세요") ||
    (!coat && "생김새를 골라 주세요") ||
    (!healths.length && "상태를 골라 주세요") ||
    (!author.trim() && "내 이름을 입력해 주세요");

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (todo || !building || !coat || sending) return;
    setSending(true);
    setSendError("");
    try {
      await onSubmit({ photos: photos.map((p) => p.blob), buildingId: building.id, coat, catName: catName.trim(), healths, fed, caption: caption.trim(), tags: mergeTags(tags, parseTags(tagText), captionTags(caption)), traits, catId, author: author.trim() });
    } catch {
      setSendError(`${editing ? "고치지" : "올리지"} 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.`);
      setSending(false);
    }
  }

  // "건강해 보여요"와 "잘 모르겠어요"는 혼자만 고를 수 있고, 나머지는 여러 개를 함께 고를 수 있다.
  function toggleHealth(h: Health) {
    if (healths.includes(h)) onDraft({ healths: healths.filter((x) => x !== h) });
    else onDraft({ healths: ALONE.includes(h) ? [h] : [...healths.filter((x) => !ALONE.includes(x)), h] });
  }

  function pickCat(c: Cat) {
    if (c.id === catId) onDraft({ catId: undefined });
    else onDraft({ catId: c.id, coat: coat ?? c.coat, catName: catName || c.name });
  }

  const found = query.trim() ? searchBuildings(query) : [];

  return (
    <form onSubmit={submit} className="space-y-7 px-5 pt-1">
      {restored && (
        <div className="flex items-center justify-between rounded-full bg-sand pl-5 text-sm">
          <p className="py-3">쓰던 내용을 그대로 두었어요.</p>
          <button type="button" onClick={() => { onReset(); setRestored(false); }} className="min-h-11 shrink-0 px-5 font-bold">새로 쓰기</button>
        </div>
      )}
      {editing ? (
        <div>
          <div className="-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none]">
            {editing.map((photo, i) => <img key={photo} src={photo} alt={`올린 사진 ${i + 1}`} className={`h-32 shrink-0 rounded-[22px] bg-sand object-cover ${i ? "w-24" : "w-40"}`} />)}
          </div>
          <p className="mt-2 text-sm text-sub">사진은 고칠 수 없어요. 바꾸려면 글을 지우고 다시 올려 주세요.</p>
        </div>
      ) : (
      <div>
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none]">
          {photos.map((photo, i) => (
            <div key={photo.url} className={`relative h-32 shrink-0 overflow-hidden rounded-[22px] bg-sand ${i ? "w-24" : "w-40"}`}>
              <img src={photo.url} alt={`올릴 사진 ${i + 1}`} className="h-full w-full object-cover" />
              {i === 0 && photos.length > 1 && <span className="absolute bottom-2 left-2 rounded-full bg-paper px-2.5 py-0.5 text-[13px]">대표 사진</span>}
              <button type="button" aria-label={`사진 ${i + 1} 빼기`} onClick={() => onDraft({ photos: photos.filter((p) => p !== photo) })} className="absolute right-0 top-0 flex size-11 items-center justify-center">
                <span aria-hidden className="flex size-7 items-center justify-center rounded-full bg-paper"><Icon name="close" className="size-4" /></span>
              </button>
            </div>
          ))}
          {photos.length < MAX_PHOTOS && (
            <label className={`relative flex h-32 cursor-pointer flex-col items-center justify-center gap-1 overflow-hidden rounded-[22px] border-[1.2px] border-ink text-center -outline-offset-4 focus-within:outline-[2.5px] focus-within:outline-ink ${photos.length ? "w-[88px] shrink-0" : "w-full"}`}>
              <Icon name={photos.length ? "plus" : "camera"} className="size-6" />
              <span className={photos.length ? "sr-only" : "font-bold"}>{photos.length ? "사진 더하기" : "사진 찍기 또는 고르기"}</span>
              <span className="text-sm text-sub">{photos.length ? `${photos.length} / ${MAX_PHOTOS}` : `${MAX_PHOTOS}장까지 한 번에 고를 수 있어요`}</span>
              <input type="file" accept="image/*" multiple onChange={pickPhotos} className="absolute inset-0 cursor-pointer opacity-0" aria-label="고양이 사진" />
            </label>
          )}
        </div>
        {photoError && <p role="alert" className="mt-2 text-sm text-danger">{photoError}</p>}
      </div>
      )}

      <fieldset>
        <legend className="mb-2.5 font-bold">어디서 만났나요?</legend>
        {building ? (
          <div className="flex min-h-[52px] items-center gap-2 rounded-full bg-sand pl-4">
            <Icon name="pin" />
            <span className="flex-1">{building.name}</span>
            <button type="button" onClick={() => { onDraft({ buildingId: undefined }); setPlaceNote(""); }} className="min-h-[52px] px-5 text-sm text-sub">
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
                className={field}
              />
              <button type="button" onClick={() => locate()} className={`${quiet} min-h-[52px]`}>
                내 위치
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto">
              {found.map((b) => (
                <button key={b.id} type="button" onClick={() => { onDraft({ buildingId: b.id }); setQuery(""); setPlaceNote(""); }} className="block min-h-12 w-full border-b border-line px-5 text-left">
                  {b.name}
                </button>
              ))}
            </div>
            {query.trim() && found.length === 0 && <p className="mt-2 text-sm text-sub">그런 이름의 건물이 없어요.</p>}
          </>
        )}
        <p role="status" className="mt-2 text-sm text-sub">{placeNote}</p>
      </fieldset>

      {cats.length > 0 &&
        (linking ? (
          <fieldset>
            <legend className="font-bold">전에 올라온 고양이인가요? <span className="font-normal text-sub">(선택)</span></legend>
            <p className="mb-2.5 mt-1 text-sm text-sub">같은 고양이를 고르면 글이 한 고양이로 묶여요.</p>
            <CatChoices cats={cats} buildingId={buildingId} coat={coat} selected={catId} first={6} onPick={pickCat} />
          </fieldset>
        ) : (
          // 처음 올리는 사람이 지나치기 쉽게, 펼치기 전에는 작은 글 한 줄로만 둔다.
          <button type="button" onClick={() => setOpened(true)} className="-mt-5! mb-3! flex min-h-11 items-center text-sm text-sub underline">전에 올라온 고양이라면 같은 고양이로 묶기</button>
        ))}

      <fieldset>
        <legend className="mb-2.5 font-bold">어떻게 생겼나요?</legend>
        <div className="grid grid-cols-4 gap-[7px]">
          {coats.map((c) => (
            <button key={c} type="button" aria-pressed={coat === c} onClick={() => onDraft({ coat: c })} className={`flex min-h-20 flex-col items-center justify-center gap-0.5 rounded-[20px] border-2 py-1.5 text-[13px] leading-tight tracking-[-0.06em] ${coat === c ? "border-ink bg-lav font-medium" : "border-transparent bg-sand"}`}>
              <CatFace coat={c} className="size-[46px]" />
              {c}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2.5 font-bold">외모 특징은 어떤가요? <span className="font-normal text-sub">(선택, 여러 개)</span></legend>
        <div className="flex flex-wrap gap-2">
          {TRAITS.map((t) => (
            <button key={t} type="button" aria-pressed={traits.includes(t)} onClick={() => onDraft({ traits: traits.includes(t) ? traits.filter((x) => x !== t) : [...traits, t] })} className={pill(traits.includes(t))}>{t}</button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2.5 font-bold">오늘 상태는 어때 보였나요? <span className="font-normal text-sub">(여러 개)</span></legend>
        <div className="flex flex-wrap gap-2">
          {HEALTH.map((h) => (
            <button key={h} type="button" aria-pressed={healths.includes(h)} onClick={() => toggleHealth(h)} className={pill(healths.includes(h))}>{h}</button>
          ))}
        </div>
        <label className="mt-3 flex min-h-11 items-center gap-3">
          <input type="checkbox" checked={fed} onChange={(e) => onDraft({ fed: e.target.checked })} className="size-5 accent-ink" />
          먹이를 줬어요
        </label>
      </fieldset>

      <div className="space-y-4">
        <label className="block">
          <span className="mb-2.5 block font-bold">고양이 이름 <span className="font-normal text-sub">(선택)</span></span>
          <input value={catName} onChange={(e) => onDraft({ catName: e.target.value })} maxLength={20} placeholder="예: 박물관 고양이" className={field} />
        </label>
        <label className="block">
          <span className="mb-2.5 block font-bold">한마디 <span className="font-normal text-sub">(선택)</span></span>
          <textarea value={caption} onChange={(e) => onDraft({ caption: e.target.value })} maxLength={200} rows={3} className="block w-full rounded-[26px] border-[1.2px] border-ink bg-transparent px-5 py-3.5 text-base" />
        </label>
        <div>
          <p className="mb-2.5 font-bold">태그 <span className="font-normal text-sub">(선택)</span></p>
          <TagInput tags={tags} text={tagText} popular={popularTags} onChange={onDraft} />
        </div>
        {!editing && <label className="block">
          <span className="mb-2.5 block font-bold">내 이름 <span className="font-normal text-sub">(모두에게 보여요)</span></span>
          <input value={author} onChange={(e) => onAuthor(e.target.value)} maxLength={12} placeholder="예: 공대집사" className={field} />
          <span className="mt-2 block text-sm text-sub">실명 대신 별명을 추천해요. 바꾸면 전에 올린 글에도 적용돼요.</span>
        </label>}
      </div>

      {sendError && <p role="alert" className="text-sm text-danger">{sendError}</p>}
      <div className="sticky bottom-0 z-[1] -mx-5 bg-paper px-5 pb-5 pt-3">
        <button disabled={!!todo || sending} className={primary}>{todo ? todo : editing ? (sending ? "고치는 중…" : "고치기") : sending ? "올리는 중…" : "올리기"}</button>
      </div>
    </form>
  );
}
