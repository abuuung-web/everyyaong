import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, Fragment } from "react";
import { BADGES, buildingById, BUILDINGS, COMMENT_REPORT_REASONS, distance, REPORT_REASONS, timeAgo, type Cat, type Coat, type Notice, type Post } from "@/lib/data";
import { fetchPhotoFavorites, setPhotoFavorite, createPost, deletePost, fetchReported, fetchReportedComments, linkPost, unlinkPost, setSeenToday, fetchMyOnSite, saveMyAvatar, saveMyName, updatePost, fetchCoats, fetchIsAdmin, fetchMyName, fetchNotices, fetchPosts, reportComment, reportPost, setFavorite, setLike, signInWithKakao, type NewPost } from "@/lib/api";
import { loafCat, sleepingCat } from "@/lib/catArt";
import { supabase } from "@/lib/supabase";
import { captionTags, popularTags, searchPosts } from "@/lib/tags";
import { useSheets, type SheetState } from "@/lib/useSheets";
import AdminPanel from "./AdminPanel";
import CatChoices from "./CatChoices";
import CoatPanel from "./CoatPanel";
import CommentPanel from "./CommentPanel";
import Confirm, { ask } from "./Confirm";
import Intro from "./Intro";
import ListView from "./ListView";
import MapLegend from "./MapLegend";
import MapSearch from "./MapSearch";
import MapView from "./MapView";
import NoticeBoard from "./NoticeBoard";
import PhotoViewer from "./PhotoViewer";
import PostCard, { type PostActions } from "./PostCard";
import SearchField from "./SearchField";
import { Avatar, CatFace, Icon, Logo, Medal, Pencil, pill, primary, quiet, Tail } from "./ui";
import UploadForm, { EMPTY_DRAFT, type UploadDraft } from "./UploadForm";

const TABS = ["지도", "건물", "사진", "관심"] as const;
type Tab = (typeof TABS)[number];

// 카카오 로그인은 페이지를 떠났다 돌아오므로, 올리려던 건물을 잠깐 적어 둔다.
const RESUME_UPLOAD = "resumeUpload";
// 소개 화면을 이미 본 휴대폰인지 적어 둔다.
const SEEN_INTRO = "seenIntro";
/** 건물에서 이만큼(m) 안에 있으면 현장에서 본 것으로 친다. 실내에서는 위치가 흔들려 넉넉히 둔다. */
const ON_SITE = 150;

/** 현장에서 보고 난 뒤 알려 줄 배지 소식: 방금 받았거나, 다음 배지까지 남은 날. 못 불러오면 알리지 않는다. */
async function badgeNews() {
  const mine = await fetchMyOnSite().catch(() => undefined);
  if (!mine) return "";
  // 오늘 처음 남긴 것이어야 날 수가 올랐다.
  const won = mine.today === 1 && BADGES.find((b) => b.days === mine.days);
  if (won) return `'${won.name}' 배지를 받았어요!`;
  const next = BADGES.find((b) => b.days > mine.days);
  return next ? `'${next.name}' 배지까지 ${next.days - mine.days}일 남았어요.` : "";
}

/** 지금 그 건물 가까이에 있는지. 위치 권한을 이미 허락한 사람만 확인하고, 아니면 묻지 않고 넘어간다. */
async function isNear(buildingId: string) {
  const allowed = await navigator.permissions?.query({ name: "geolocation" }).then((p) => p.state === "granted", () => false);
  if (!allowed) return false;
  return new Promise<boolean>((done) =>
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => done(distance({ lat: coords.latitude, lng: coords.longitude }, buildingById.get(buildingId)!) <= ON_SITE),
      () => done(false),
      { enableHighAccuracy: true, timeout: 5_000, maximumAge: 60_000 },
    ),
  );
}
// 마지막으로 읽은 공지. 새 공지가 올라오면 지도 위 공지 아이콘에 점을 찍는다.
const READ_NOTICE = "readNotice";
// 탭마다 마지막으로 본 소식의 시각. 그보다 새 소식이 오면 탭 이름 옆에 점을 찍는다.
const SEEN_TABS = "seenTabs";
const POST_TABS: Tab[] = ["지도", "건물", "사진"];

function loadSeenTabs(): Partial<Record<Tab, number>> {
  const saved = localStorage.getItem(SEEN_TABS);
  if (saved) return JSON.parse(saved);
  // 처음 온 사람에게는 모든 글이 새것이라 점을 찍지 않는다.
  const now = Date.now();
  return Object.fromEntries(TABS.map((t) => [t, now]));
}

function Sheet({ title, note, art, onClose, children }: { title: string; note?: string; art?: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="absolute inset-0 z-10 flex flex-col justify-end bg-scrim" onClick={onClose} onKeyDown={(e) => e.key === "Escape" && onClose()}>
      {art && <div className="relative z-[1] -mb-11 ml-[24%] aspect-square w-[262px] max-w-[70%] shrink-0 self-start" dangerouslySetInnerHTML={{ __html: art }} />}
      <section role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} className="flex max-h-[94%] flex-col overflow-hidden rounded-t-[36px] bg-paper">
        <header className="flex items-start justify-between gap-3 px-5 pb-3 pt-6">
          <div>
            <h2 className="whitespace-pre-line pt-1 text-[26px] font-bold leading-[1.28]">{title}</h2>
            {note && <p className="mt-1 text-sm text-sub">{note}</p>}
          </div>
          <button autoFocus onClick={onClose} aria-label="닫기" className={`${quiet} size-11 !px-0`}><Icon name="close" /></button>
        </header>
        <div className="overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">{children}</div>
      </section>
    </div>
  );
}

function Login({ onKakao, onDone, onError }: { onKakao: () => void; onDone: () => void; onError: () => void }) {
  return (
    <div className="space-y-2 px-5 pb-4">
      <p className="pb-5 leading-relaxed text-sub">사진, 댓글, 관심 고양이는 로그인하고 남겨요. 글과 댓글에는 직접 정한 이름이 보여요.</p>
      <button
        onClick={() => {
          onKakao();
          signInWithKakao().catch(onError);
        }}
        className={`${primary} !bg-[#fee500]`}
      >
        카카오 로그인
      </button>
      {process.env.NODE_ENV === "development" && (
        <button
          onClick={async () => {
            const { error } = await supabase.auth.signInAnonymously();
            if (error) onError();
            else onDone();
          }}
          className={`${quiet} min-h-12 w-full`}
        >
          테스트 로그인 (개발용)
        </button>
      )}
      <Link href="/privacy" className="flex min-h-11 items-center justify-center text-sm text-sub underline">개인정보 처리방침</Link>
    </div>
  );
}

const NO_REPORTS = { posts: new Map<string, number>(), comments: new Map<string, number>() };

export default function App() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [userId, setUserId] = useState<string | null>();
  const [notice, setNotice] = useState(() =>
    new URLSearchParams(window.location.search).has("error") ? "로그인하지 못했어요. 다시 시도해 주세요." : "",
  );
  const [tab, setTab] = useState<Tab>("지도");
  const [notices, setNotices] = useState<Notice[]>();
  const [readNotice, setReadNotice] = useState(() => localStorage.getItem(READ_NOTICE));
  const [seen, setSeen] = useState(loadSeenTabs);
  const [coats, setCoats] = useState<Coat[]>([]);
  const [coat, setCoat] = useState<string>();
  const [isAdmin, setIsAdmin] = useState(false);
  // 지도에서 찾아 고른 건물.
  const [mapFocus, setMapFocus] = useState<{ id: string; n: number }>();
  // 지도에 찍을 내 위치. 서버로 보내거나 저장하지 않는다.
  const [me, setMe] = useState<{ lat: number; lng: number; n: number }>();
  const [locating, setLocating] = useState(false);
  // 내가 현장에서 본 날 수. "오늘 봤어요"를 남기면 글을 다시 불러오므로 그때 함께 센다.
  const [myAvatar, setMyAvatar] = useState<string | null>(null);
  const [savingAvatar, setSavingAvatar] = useState(false);
  // 내 프로필에서 이름을 고치는 동안에만 값이 있다.
  const [nameDraft, setNameDraft] = useState<string>();
  const [savingName, setSavingName] = useState(false);
  const [myDays, setMyDays] = useState<number>();
  useEffect(() => {
    if (!userId) return;
    let stale = false;
    fetchMyOnSite().then((mine) => !stale && setMyDays(mine.days), () => {});
    return () => {
      stale = true;
    };
  }, [userId, posts]);
  const myLevel = BADGES.filter((b) => b.days <= (myDays ?? 0)).length;
  const nextBadge = BADGES[myLevel];
  const watch = useRef<number>(undefined);
  const locateCount = useRef(0);
  useEffect(() => () => {
    if (watch.current !== undefined) navigator.geolocation.clearWatch(watch.current);
  }, []);
  const [draft, setDraft] = useState<UploadDraft>(EMPTY_DRAFT);
  // 고치는 글은 올리던 글과 따로 들고 있어, 고치다 닫아도 쓰던 새 글이 남는다.
  const [editDraft, setEditDraft] = useState<UploadDraft>(EMPTY_DRAFT);
  const [author, setAuthor] = useState("");
  const [intro, setIntro] = useState(() => !localStorage.getItem(SEEN_INTRO));
  // 관심 탭은 작은 사진 목록이 기본이고, 큰 사진으로 보는 갤러리를 고를 수 있다.
  const [savedPhotos, setSavedPhotos] = useState<{ postId: string; path: string }[]>([]);
  const [named, setNamed] = useState(false);
  const [query, setQuery] = useState("");
  const feed = useRef<HTMLDivElement>(null);
  const { sheets, open, replace, close, closeAll, top } = useSheets();

  const shown = useMemo(() => (coat ? posts.filter((p) => p.coat === coat) : posts), [posts, coat]);
  // 같은 고양이로 묶인 글. posts가 최신순이라 묶음 안에서도 최신순이다.
  const byCat = useMemo(() => Map.groupBy(posts, (p) => p.catId), [posts]);
  /** 묶인 글 가운데 가장 먼저 붙은 이름. */
  const catName = useCallback((id: string) => byCat.get(id)?.findLast((p) => p.catName)?.catName ?? "", [byCat]);
  /** 올릴 때 고를 수 있는 고양이 목록. except 글은 빼고 센다(고치는 글 자신). */
  const catList = useCallback(
    (except?: string): Cat[] =>
      [...byCat].flatMap(([id, all]) => {
        const list = all.filter((p) => p.id !== except);
        return list.length ? [{ id, name: catName(id), thumb: list[0].thumb, buildingId: list[0].buildingId, coat: list[0].coat, traits: [...new Set(list.flatMap((p) => p.traits))], count: list.length }] : [];
      }),
    [byCat, catName],
  );
  const select = useCallback((id: string) => open({ kind: "building", id }), [open]);

  const refresh = useCallback(async () => {
    try {
      const [all, coatList] = await Promise.all([fetchPosts(), fetchCoats()]);
      setPosts(all);
      setCoats(coatList);
      setLoaded(true);
    } catch {
      setNotice("글을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.");
    }
  }, []);

  // 관리자에게는 신고가 들어온 글과 댓글에 표시를 붙인다. 글을 다시 불러올 때마다 함께 새로 센다.
  const [reportCounts, setReportCounts] = useState({ posts: new Map<string, number>(), comments: new Map<string, number>() });
  useEffect(() => {
    if (!isAdmin) return;
    Promise.all([fetchReported(), fetchReportedComments()]).then(
      ([reportedPosts, reportedComments]) =>
        setReportCounts({
          posts: new Map(reportedPosts.map((p) => [p.id, p.reasons.length])),
          comments: new Map(reportedComments.map((c) => [c.id, c.reasons.length])),
        }),
      () => {},
    );
  }, [isAdmin, posts]);
  const reported = isAdmin ? reportCounts : NO_REPORTS;

  const loadNotices = useCallback(() => fetchNotices().then(setNotices, () => setNotice("공지를 불러오지 못했어요.")), []);

  useEffect(() => {
    fetchNotices().then(setNotices, () => {});
  }, []);

  // 닫는 중인 알림. 사라지는 움직임(globals.css의 .notice-*)이 끝날 때에 맞춰 지운다.
  // 잘됐다는 알림은 잠시 뒤 저절로 사라지고, 실패 알림은 놓치지 않게 눌러서 닫는다.
  const [leaving, setLeaving] = useState("");
  useEffect(() => {
    const closing = leaving === notice;
    if (!notice || (!closing && notice.includes("못했어요"))) return;
    const timer = setTimeout(() => {
      setNotice("");
      setLeaving("");
    }, closing ? 250 : 3800);
    return () => clearTimeout(timer);
  }, [notice, leaving]);

  function openNotices() {
    const id = notices?.[0]?.id;
    if (id) {
      localStorage.setItem(READ_NOTICE, id);
      setReadNotice(id);
    }
    open({ kind: "notices" });
  }

  // 탭마다 가장 최근 소식의 시각. 내가 올린 글은 새 소식으로 치지 않는다.
  const latest = useMemo(() => {
    const post = Math.max(0, ...posts.filter((p) => !p.mine).map((p) => p.createdAt));
    return { 지도: post, 건물: post, 사진: post, 관심: 0 } satisfies Record<Tab, number>;
  }, [posts]);

  const markSeen = useCallback((...tabs: Tab[]) => {
    setSeen((old) => {
      const next = { ...old };
      // 지도, 건물, 사진은 같은 글을 보여 주므로 한 곳에서 보면 함께 본 것으로 한다.
      const all = tabs.flatMap((t) => (POST_TABS.includes(t) ? POST_TABS : [t]));
      for (const t of all) next[t] = Math.max(old[t] ?? 0, latest[t]);
      localStorage.setItem(SEEN_TABS, JSON.stringify(next));
      return next;
    });
  }, [latest]);

  function goTab(next: Tab) {
    markSeen(tab, next);
    setTab(next);
  }

  // 보던 탭에서 앱을 닫거나 다른 앱으로 가면, 그 탭의 소식은 본 것으로 한다.
  useEffect(() => {
    const leave = () => document.visibilityState === "hidden" && markSeen(tab);
    document.addEventListener("visibilitychange", leave);
    return () => document.removeEventListener("visibilitychange", leave);
  }, [markSeen, tab]);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user.id ?? null);
      const buildingId = sessionStorage.getItem(RESUME_UPLOAD);
      if (session && buildingId !== null) {
        sessionStorage.removeItem(RESUME_UPLOAD);
        if (buildingId) setDraft((d) => ({ ...d, buildingId }));
        open({ kind: "upload" });
      }
    });
    return () => data.subscription.unsubscribe();
  }, [open]);

  // 관심 사진은 사람마다 달라서 로그인 상태가 바뀌면 다시 불러온다.
  useEffect(() => {
    if (userId === undefined) return;
    let stale = false;
    (userId ? fetchPhotoFavorites() : Promise.resolve([])).then((list) => stale || setSavedPhotos(list), () => {});
    return () => {
      stale = true;
    };
  }, [userId]);

  // 좋아요와 내 글 여부가 사람마다 달라서 로그인 상태가 바뀌면 다시 불러온다.
  useEffect(() => {
    if (userId === undefined) return;
    let stale = false;
    Promise.all([fetchPosts(), fetchCoats(), userId ? fetchIsAdmin() : false, userId ? fetchMyName() : { name: "", saved: false, avatar: null }]).then(
      ([all, coatList, admin, me]) => {
        if (stale) return;
        setPosts(all);
        setCoats(coatList);
        setIsAdmin(admin);
        setAuthor(me.name);
        setNamed(me.saved);
        setMyAvatar(me.avatar);
        setLoaded(true);
      },
      () => !stale && setNotice("글을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요."),
    );
    return () => {
      stale = true;
    };
  }, [userId]);

  async function like(post: Post) {
    if (!userId) return open({ kind: "login" });
    const liked = !post.liked;
    setPosts((all) => all.map((p) => (p.id === post.id ? { ...p, liked, likes: p.likes + (liked ? 1 : -1) } : p)));
    try {
      await setLike(post.id, liked);
    } catch {
      setNotice("좋아요를 저장하지 못했어요.");
      refresh();
    }
  }

  async function favorite(post: Post) {
    if (!userId) return open({ kind: "login" });
    const favorited = !post.favorited;
    // 관심은 고양이 단위라서 같은 고양이로 묶인 글이 함께 바뀐다.
    setPosts((all) => all.map((p) => (p.catId === post.catId ? { ...p, favorited } : p)));
    try {
      await setFavorite(post.catId, favorited);
    } catch {
      setNotice("관심 고양이를 저장하지 못했어요.");
      refresh();
    }
  }

  async function savePhoto(post: Post, index: number) {
    if (!userId) return open({ kind: "login" });
    const path = post.photoPaths[index];
    const saved = !savedPhotos.some((s) => s.path === path);
    setSavedPhotos((all) => (saved ? [{ postId: post.id, path }, ...all] : all.filter((s) => s.path !== path)));
    try {
      await setPhotoFavorite(post.id, path, saved);
    } catch {
      setNotice("관심 사진을 저장하지 못했어요.");
      fetchPhotoFavorites().then(setSavedPhotos, () => {});
    }
  }

  async function markSighting(post: Post) {
    if (!userId) return open({ kind: "login" });
    const seenByMe = !post.seenByMe;
    setPosts((all) => all.map((p) => (p.id === post.id ? { ...p, seenByMe, seenToday: p.seenToday + (seenByMe ? 1 : -1) } : p)));
    try {
      const onSite = seenByMe && (await isNear(post.buildingId));
      await setSeenToday(post.id, seenByMe, onSite);
      if (onSite) setNotice(`현장에서 본 것으로 남겼어요. ${await badgeNews()}`.trim());
      refresh();
    } catch {
      setNotice("저장하지 못했어요. 다시 시도해 주세요.");
      refresh();
    }
  }

  async function unlink(post: Post) {
    if (!(await ask("이 글을 묶음에서 뺄까요? 다른 고양이의 글이 돼요.", "빼기"))) return;
    try {
      await unlinkPost(post.id);
      await refresh();
      setNotice("묶음에서 뺐어요.");
    } catch {
      setNotice("묶음에서 빼지 못했어요. 다시 시도해 주세요.");
    }
  }

  async function link(post: Post, cat: Cat) {
    close();
    try {
      await linkPost(post.id, cat.id);
      await refresh();
      setNotice(`${cat.name || `${cat.coat} 고양이`}와 묶었어요.`);
    } catch {
      setNotice("묶지 못했어요. 다시 시도해 주세요.");
    }
  }

  async function changeAvatar(photo: Blob | null) {
    setSavingAvatar(true);
    try {
      setMyAvatar(await saveMyAvatar(photo));
      refresh();
    } catch {
      setNotice("프로필 사진을 바꾸지 못했어요. JPG나 PNG 사진으로 다시 시도해 주세요.");
    } finally {
      setSavingAvatar(false);
    }
  }

  async function rename() {
    const name = nameDraft?.trim();
    if (!name) return;
    // 고치지 않고 저장하면 그대로 닫는다.
    if (named && name === author) return setNameDraft(undefined);
    setSavingName(true);
    try {
      await saveMyName(name);
      setAuthor(name);
      setNamed(true);
      setNameDraft(undefined);
      refresh();
    } catch {
      setNotice("이름을 바꾸지 못했어요. 다시 시도해 주세요.");
    } finally {
      setSavingName(false);
    }
  }

  function stopLocating() {
    if (watch.current !== undefined) navigator.geolocation.clearWatch(watch.current);
    watch.current = undefined;
    setMe(undefined);
    setLocating(false);
  }

  /** 내 위치를 켠다. 끌 때까지 걸음을 따라 점을 옮긴다. */
  function locate() {
    if (watch.current !== undefined) return;
    setNotice("위치를 찾고 있어요…");
    setLocating(true);
    let found = false;
    watch.current = navigator.geolocation.watchPosition(
      ({ coords }) => {
        const here = { lat: coords.latitude, lng: coords.longitude };
        if (!found) {
          if (Math.min(...BUILDINGS.map((b) => distance(here, b))) > 300) {
            stopLocating();
            return setNotice("지금은 캠퍼스 밖이에요.");
          }
          found = true;
          setNotice("");
          // 처음 찾았을 때만 지도를 그곳으로 옮긴다.
          locateCount.current += 1;
        }
        setMe({ ...here, n: locateCount.current });
      },
      () => {
        // 찾은 뒤에 잠깐 놓치는 것은 넘어간다.
        if (found) return;
        stopLocating();
        setNotice("위치를 알지 못했어요. 위치 권한을 확인해 주세요.");
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  function showTag(tag: string) {
    setCoat(undefined);
    setQuery(`#${tag}`);
    goTab("사진");
    feed.current?.scrollTo(0, 0);
    closeAll();
  }

  async function remove(post: Post) {
    if (!(await ask("이 글과 사진을 지울까요? 되돌릴 수 없어요.", "지우기", true))) return;
    try {
      await deletePost(post);
      setPosts((all) => all.filter((p) => p.id !== post.id));
      if (top()?.kind === "post") close();
    } catch {
      setNotice("글을 지우지 못했어요. 다시 시도해 주세요.");
    }
  }

  function startEdit(post: Post) {
    const inCaption = captionTags(post.caption);
    setEditDraft({
      photos: [],
      buildingId: post.buildingId,
      coat: post.coat,
      healths: post.healths,
      fed: post.fed,
      catName: post.catName,
      caption: post.caption,
      // 한마디 속 #태그는 한마디를 고치면 함께 바뀌도록 따로 두지 않는다.
      tags: post.tags.filter((t) => !inCaption.includes(t)),
      traits: post.traits,
      catId: post.catId,
      tagText: "",
    });
    open({ kind: "edit", id: post.id });
  }

  async function edit(id: string, post: NewPost) {
    await updatePost(id, post);
    await refresh();
    close();
    setNotice("글을 고쳤어요.");
  }

  function startReport(post: Post) {
    open(userId ? { kind: "report", post } : { kind: "login" });
  }

  async function report(send: () => Promise<void>) {
    close();
    try {
      await send();
      setNotice("신고했어요. 관리자가 확인할게요.");
      refresh();
    } catch {
      setNotice("신고를 보내지 못했어요. 다시 시도해 주세요.");
    }
  }

  async function share(post: Post) {
    const url = `${window.location.origin}/?p=${post.id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${buildingById.get(post.buildingId)!.name}에서 만난 고양이`, url });
      } else {
        await navigator.clipboard.writeText(url);
        setNotice("링크를 복사했어요.");
      }
    } catch (e) {
      // 공유 창을 그냥 닫은 경우는 실패가 아니다.
      if ((e as Error).name !== "AbortError") setNotice("공유하지 못했어요. 다시 시도해 주세요.");
    }
  }

  async function add(post: NewPost) {
    await createPost(post);
    await refresh();
    setNamed(true);
    setDraft(EMPTY_DRAFT);
    setCoat(undefined);
    if (top()?.kind !== "upload") return setNotice("사진을 올렸어요.");
    const below = sheets.at(-2);
    if (below?.kind === "building" && below.id === post.buildingId) close();
    else replace({ kind: "building", id: post.buildingId });
  }

  /** 이 글의 고양이를 나도 만났다고 새 글을 쓴다. 건물, 생김새, 이름을 미리 채운다. */
  function startSameCat(post: Post) {
    setDraft((d) => ({ ...d, catId: post.catId, buildingId: post.buildingId, coat: post.coat, catName: d.catName || catName(post.catId) }));
    open(userId ? { kind: "upload" } : { kind: "login", thenUpload: true });
  }

  function startUpload(buildingId?: string) {
    if (buildingId) setDraft((d) => ({ ...d, buildingId }));
    open(userId ? { kind: "upload" } : { kind: "login", thenUpload: true });
  }

  function start() {
    localStorage.setItem(SEEN_INTRO, "1");
    setIntro(false);
  }

  function logout() {
    setDraft(EMPTY_DRAFT);
    setNotice("");
    supabase.auth.signOut({ scope: "local" });
  }

  const officialCoats = coats.filter((c) => c.official).map((c) => c.name);
  const unreadNotice = !!notices?.length && notices[0].id !== readNotice;
  const found = searchPosts(shown, query);
  // 관심 사진: 지워진 글이나 빠진 사진은 건너뛰고, 고른 외형만 보여 준다.
  const photoFavorites = savedPhotos.flatMap(({ postId, path }) => {
    const post = shown.find((p) => p.id === postId);
    const index = post ? post.photoPaths.indexOf(path) : -1;
    return post && index >= 0 ? [{ post, index }] : [];
  });
  /** 관심 고양이 한 줄: 작은 사진, 이름, 건물, 마지막으로 본 때. 누르면 그 글이 열린다. */
  const favoriteRow = (p: Post) => (
    <li key={p.id}>
      <button onClick={() => open({ kind: "post", id: p.id })} className="flex min-h-[84px] w-full items-center gap-3 rounded-[22px] bg-sand p-2.5 pr-4 text-left">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={p.thumb} alt="" className="size-16 shrink-0 rounded-[14px] bg-line object-cover" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold">{p.catName || `${buildingById.get(p.buildingId)?.name ?? ""} 고양이`}</span>
          <span className="block truncate text-sm text-sub">{buildingById.get(p.buildingId)?.name} · {p.coat}</span>
          <span className="block text-sm text-sub">마지막으로 본 때 {timeAgo(p.lastSeen)}</span>
        </span>
        <Icon name="right" className="size-5 shrink-0" />
      </button>
    </li>
  );
  // 신고 확인 창에서 넘어온 글이나 댓글이면 그 창으로 돌아가고, 아니면 새로 연다.
  const openAdmin = () => (sheets.at(-2)?.kind === "admin" ? close() : open({ kind: "admin" }));
  const actions: PostActions = {
    onLike: like,
    onFavorite: favorite,
    onSavePhoto: savePhoto,
    photoSaved: (path) => savedPhotos.some((s) => s.path === path),
    onComments: (post) => open({ kind: "comments", id: post.id }),
    onTag: showTag,
    onShare: share,
    onReport: startReport,
    onDelete: remove,
    onEdit: startEdit,
    onSeen: markSighting,
    onSameCat: startSameCat,
    onCat: (post) => open({ kind: "cat", id: post.catId }),
    onAdmin: openAdmin,
    onAuthor: (post) => open({ kind: "author", id: post.authorKey }),
    onUnlink: unlink,
    onLink: (post) => open({ kind: "link", id: post.id }),
    onZoom: (photos, index) => open({ kind: "viewer", photos, index }),
  };
  const sameCat = (p: Post) => ({ count: byCat.get(p.catId)?.length ?? 1, name: catName(p.catId) });
  const card = (p: Post) => <PostCard key={p.id} post={p} sameCat={sameCat(p)} isAdmin={isAdmin} reports={reported.posts.get(p.id)} actions={actions} />;

  function renderSheet(sheet: SheetState) {
    switch (sheet.kind) {
      case "building": {
        const here = shown.filter((p) => p.buildingId === sheet.id);
        const lastFed = posts.find((p) => p.buildingId === sheet.id && p.fed);
        return (
          <Sheet key="building" title={buildingById.get(sheet.id)!.name} note={lastFed && `마지막 먹이 ${timeAgo(lastFed.createdAt)}`} onClose={close}>
            {here.map(card)}
            <div className="px-5 pb-5 pt-2">
              {loaded && here.length === 0 && (
                <p className="pb-4 text-center leading-relaxed text-sub">
                  {coat ? `여기서 찍은 ${coat} 고양이 사진이 아직 없어요.` : <>아직 이 건물에서 만난 고양이가 없어요.<br />첫 제보를 기다려요.</>}
                </p>
              )}
              <button onClick={() => startUpload(sheet.id)} className={primary}>
                여기서 찍은 사진 올리기
              </button>
            </div>
          </Sheet>
        );
      }
      case "post": {
        const post = posts.find((p) => p.id === sheet.id);
        return (
          <Sheet key="post" title={sheet.review ? "신고된 글" : "공유받은 고양이"} onClose={close}>
            {post ? card(post) : <p className="px-5 pb-8 text-sub">{loaded ? "지워졌거나 볼 수 없는 글이에요." : "불러오는 중…"}</p>}
          </Sheet>
        );
      }
      case "upload":
        return (
          <Sheet key="upload" title="고양이 사진 올리기" onClose={close}>
            <UploadForm
              coats={officialCoats}
              cats={catList()}
              popularTags={popularTags(posts)}
              draft={draft}
              onDraft={(patch) => setDraft((d) => ({ ...d, ...patch }))}
              onReset={() => setDraft(EMPTY_DRAFT)}
              author={author}
              onAuthor={setAuthor}
              onSubmit={add}
            />
          </Sheet>
        );
      case "edit": {
        const post = posts.find((p) => p.id === sheet.id);
        return (
          <Sheet key="edit" title="내 글 고치기" onClose={close}>
            {post && (
              <UploadForm
                coats={officialCoats}
                cats={catList(post.id)}
                popularTags={popularTags(posts)}
                draft={editDraft}
                onDraft={(patch) => setEditDraft((d) => ({ ...d, ...patch }))}
                onReset={() => {}}
                author={author}
                onAuthor={setAuthor}
                onSubmit={(next) => edit(post.id, next)}
                editing={post.photos}
              />
            )}
          </Sheet>
        );
      }
      case "cat": {
        const list = byCat.get(sheet.id) ?? [];
        return (
          <Sheet key="cat" title={catName(sheet.id) || "같은 고양이"} note={list.length ? `이 고양이를 만난 글 ${list.length}개` : undefined} onClose={close}>
            {list.map((p) => <PostCard key={p.id} post={p} sameCat={sameCat(p)} inCat isAdmin={isAdmin} reports={reported.posts.get(p.id)} actions={actions} />)}
            {loaded && list.length === 0 && <p className="px-5 pb-8 text-sub">지워졌거나 볼 수 없는 고양이예요.</p>}
          </Sheet>
        );
      }
      case "author": {
        const list = posts.filter((p) => p.authorKey === sheet.id);
        return (
          <Sheet key="author" title={list[0]?.author ? `${list[0].author}님의 글` : "올린 글"} note={list.length ? [BADGES[list[0].authorLevel - 1]?.name, `올린 글 ${list.length}개`].filter(Boolean).join(" · ") : undefined} onClose={close}>
            {list.map((p) => <PostCard key={p.id} post={p} sameCat={sameCat(p)} inAuthor isAdmin={isAdmin} reports={reported.posts.get(p.id)} actions={actions} />)}
            {loaded && list.length === 0 && <p className="px-5 pb-8 text-sub">지워졌거나 볼 수 없는 글이에요.</p>}
          </Sheet>
        );
      }
      case "link": {
        const post = posts.find((p) => p.id === sheet.id);
        const choices = post ? catList(post.id).filter((c) => c.id !== post.catId) : [];
        return (
          <Sheet key="link" title="어느 고양이와 같은가요?" note="고르면 이 글이 그 고양이로 묶여요" onClose={close}>
            <div className="px-5 pb-6 pt-1">
              {post && <CatChoices cats={choices} buildingId={post.buildingId} coat={post.coat} first={12} onPick={(c) => link(post, c)} />}
            </div>
          </Sheet>
        );
      }
      case "viewer":
        return <PhotoViewer key="viewer" photos={sheet.photos} start={sheet.index} onClose={close} />;
      case "report":
        return (
          <Sheet key="report" title="어떤 점이 문제인가요?" onClose={close}>
            <div className="space-y-2 px-5 pb-6 pt-1">
            {REPORT_REASONS.map((reason) => (
              <button key={reason} onClick={() => report(() => reportPost(sheet.post.id, reason))} className="block min-h-14 w-full rounded-full bg-sand px-5 text-left">{reason}</button>
            ))}
            </div>
          </Sheet>
        );
      case "comments":
        return (
          <Sheet key="comments" title="댓글" note={posts.find((p) => p.id === sheet.id)?.catName} onClose={close}>
            <CommentPanel
              postId={sheet.id}
              count={posts.find((p) => p.id === sheet.id)?.comments ?? 0}
              loggedIn={!!userId}
              isAdmin={isAdmin}
              reports={reported.comments}
              onAdmin={openAdmin}
              author={author}
              named={named}
              onAuthor={setAuthor}
              onNamed={() => setNamed(true)}
              onLogin={() => open({ kind: "login" })}
              onReport={(id) => open(userId ? { kind: "reportComment", id } : { kind: "login" })}
              onChange={refresh}
            />
          </Sheet>
        );
      case "reportComment":
        return (
          <Sheet key="reportComment" title="어떤 점이 문제인가요?" onClose={close}>
            <div className="space-y-2 px-5 pb-6 pt-1">
            {COMMENT_REPORT_REASONS.map((reason) => (
              <button key={reason} onClick={() => report(() => reportComment(sheet.id, reason))} className="block min-h-14 w-full rounded-full bg-sand px-5 text-left">{reason}</button>
            ))}
            </div>
          </Sheet>
        );
      case "notices":
        return (
          <Sheet key="notices" title="공지" onClose={close}>
            <NoticeBoard notices={notices} isAdmin={isAdmin} onChange={loadNotices} />
          </Sheet>
        );
      case "coats":
        return (
          <Sheet key="coats" title="외형 제안" note="좋아요를 많이 받은 이름은 관리자가 정식 분류로 넣어요" onClose={close}>
            <CoatPanel coats={coats} isAdmin={isAdmin} loggedIn={!!userId} onLogin={() => open({ kind: "login" })} onChange={refresh} />
          </Sheet>
        );
      case "admin":
        return (
          <Sheet key="admin" title="신고 확인" note="3명 이상 신고하면 자동으로 숨겨져요" onClose={close}>
            <AdminPanel onChange={refresh} onPost={(id) => open({ kind: "post", id, review: true })} onComments={(id) => open({ kind: "comments", id })} />
          </Sheet>
        );
      case "badges": {
        const days = myDays ?? 0;
        const myFavorites = posts.filter((p) => p.favorited);
        return (
          <Sheet key="badges" title="내 프로필" onClose={close}>
            {/* 고양이 글과 헷갈리지 않게, 내 기록은 보랏빛 판에 메달로 보여 준다. */}
            <div className="mx-5 flex flex-col items-center rounded-[28px] bg-lav px-5 pb-5 pt-6 text-center">
              <span className="relative">
                <Avatar name={author} src={myAvatar} className="size-24" />
                {myLevel > 0 && <Medal level={myLevel} className="absolute -bottom-1 -right-2 size-9" />}
              </span>
              {named ? (
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  <label className={`${pill()} relative cursor-pointer bg-paper focus-within:outline-[2.5px] focus-within:outline-offset-2 focus-within:outline-ink ${savingAvatar ? "opacity-50" : ""}`}>
                    {savingAvatar ? "올리는 중…" : myAvatar ? "사진 바꾸기" : "프로필 사진 올리기"}
                    <input type="file" accept="image/*" disabled={savingAvatar} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) changeAvatar(file); }} className="absolute inset-0 cursor-pointer opacity-0" aria-label="프로필 사진 고르기" />
                  </label>
                  {myAvatar && <button disabled={savingAvatar} onClick={() => changeAvatar(null)} className={`${pill()} bg-paper`}>기본 그림으로</button>}
                </div>
              ) : (
                <p className="mt-3 text-sm">이름을 정하면 프로필 사진을 올릴 수 있어요.</p>
              )}
              {nameDraft === undefined ? (
                <p className="mt-1 flex min-h-11 items-center justify-center text-sm font-medium">
                  {named && author ? (
                    <>
                      <span className="pl-8">{author} 님</span>
                      <button onClick={() => setNameDraft(author)} aria-label="이름 바꾸기" className="flex h-11 w-8 items-center justify-start pl-1"><Pencil className="size-4" /></button>
                    </>
                  ) : (
                    <button onClick={() => setNameDraft(author)} className="min-h-11 underline">이름 정하기</button>
                  )}
                </p>
              ) : (
                <form onSubmit={(e) => { e.preventDefault(); rename(); }} className="mt-1">
                  {/* 이름이 있던 자리에서 밑줄 하나로 바로 고친다. */}
                  <div className="flex min-h-11 items-center justify-center pl-[72px]">
                    <input autoFocus value={nameDraft} onChange={(e) => setNameDraft(e.target.value)} onKeyDown={(e) => { if (e.key !== "Escape") return; e.stopPropagation(); setNameDraft(undefined); }} maxLength={12} placeholder="이름" aria-label="내 이름" className="w-[9em] border-0! border-b-[1.2px]! border-ink! bg-transparent py-1 text-center text-base font-medium outline-none! placeholder:text-sub" />
                    <button disabled={savingName || !nameDraft.trim()} aria-label="저장" className="flex h-11 w-9 items-center justify-center disabled:opacity-40"><Icon name="check" className="size-5" /></button>
                    <button type="button" onClick={() => setNameDraft(undefined)} aria-label="취소" className="flex h-11 w-9 items-center justify-center"><Icon name="close" className="size-5" /></button>
                  </div>
                  <p className="mb-3 text-xs">전에 쓴 글과 댓글의 이름도 함께 바뀌어요.</p>
                </form>
              )}
              <p className="text-[22px] font-bold leading-[1.3]">{myLevel ? BADGES[myLevel - 1].name : "아직 배지가 없어요"}</p>
              <p className="mt-1 text-sm">현장에서 본 날 <b>{days}일</b></p>
              {nextBadge && (
                <>
                  <div role="progressbar" aria-valuemin={0} aria-valuemax={nextBadge.days} aria-valuenow={days} aria-label="다음 배지까지" className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-paper">
                    <div className="h-full rounded-full bg-ink" style={{ width: `${(days / nextBadge.days) * 100}%` }} />
                  </div>
                  <p className="mt-2 text-sm">&lsquo;{nextBadge.name}&rsquo;까지 {nextBadge.days - days}일 남았어요</p>
                </>
              )}
            </div>
            {/* 외형을 골라 둔 것과 상관없이 관심 고양이를 모두 보여 준다. */}
            <h3 className="px-5 pb-2 pt-6 font-bold">관심 고양이 {myFavorites.length || ""}</h3>
            {myFavorites.length ? <ul className="space-y-2 px-5">{myFavorites.map(favoriteRow)}</ul> : <p className="px-5 text-sm text-sub">사진 아래 책갈피를 누르면 그 고양이가 여기에 모여요.</p>}
            <h3 className="px-5 pt-6 font-bold">배지</h3>
            <ul className="px-5">
              {BADGES.map((b, i) => (
                <li key={b.name} className="flex min-h-[64px] items-center gap-3 border-b border-line last:border-b-0">
                  <Medal level={i + 1} got={i < myLevel} className="size-10" />
                  <span className="min-w-0 flex-1">
                    <span className={`block font-bold ${i < myLevel ? "" : "text-sub"}`}>{b.name}</span>
                    <span className="block text-sm text-sub">현장에서 본 날 {b.days}일</span>
                  </span>
                  <span className={`text-sm ${i < myLevel ? "font-bold" : "text-sub"}`}>{i < myLevel ? "받았어요" : `${b.days - days}일 남음`}</span>
                </li>
              ))}
            </ul>
            <p className="px-5 pb-4 pt-4 text-sm leading-relaxed text-sub">
              고양이가 있는 건물 가까이에서 &ldquo;오늘 봤어요&rdquo;를 누른 날을 세요. 하루에 여러 마리를 봐도 하루로 세요. 지도의 내 위치 버튼을 눌러 위치를 허락해야 현장에서 본 것으로 남아요.
            </p>
            <div className="px-5 pb-8">
              <button onClick={() => { close(); logout(); }} className={`${pill()} w-full justify-center`}>로그아웃</button>
            </div>
          </Sheet>
        );
      }
      case "login":
        return (
          <Sheet key="login" title={"이름을 정하고\n함께 남겨요"} art={loafCat} onClose={close}>
            <Login
              onKakao={() => (sheet.thenUpload ? sessionStorage.setItem(RESUME_UPLOAD, draft.buildingId ?? "") : sessionStorage.removeItem(RESUME_UPLOAD))}
              onDone={() => (sheet.thenUpload ? replace({ kind: "upload" }) : close())}
              onError={() => {
                close();
                setNotice("로그인하지 못했어요. 다시 시도해 주세요.");
              }}
            />
          </Sheet>
        );
    }
  }

  return (
    <div className="relative mx-auto flex h-dvh max-w-[480px] flex-col overflow-hidden bg-paper">
      <header className="pt-[env(safe-area-inset-top)]">
        <div className="flex min-h-11 items-center justify-between gap-2 px-5 pt-4">
          <h1 className="text-[30px] font-bold leading-[1.28]">{tab === "지도" ? <Logo className="w-[132px]" /> : tab}</h1>
          {userId !== undefined && (
            <div className="flex gap-2">
            {/* 공지가 있으면 누구에게나, 관리자에게는 쓸 수 있게 늘 보인다. 새 공지는 점으로 알린다. */}
            {(!!notices?.length || (isAdmin && userId)) && (
              <button onClick={openNotices} aria-label={unreadNotice ? "새 공지 보기" : "공지 보기"} className={`${pill()} relative`}>
                공지
                {unreadNotice && <span className="absolute right-1 top-1 size-2 rounded-full bg-core" />}
              </button>
            )}
            {isAdmin && userId && <button onClick={() => open({ kind: "admin" })} className={pill()}>관리</button>}
            {/* 로그인하면 내 프로필 그림이 버튼이 된다. 로그아웃은 내 프로필 안에 있다. */}
            {userId ? (
              <button onClick={() => open({ kind: "badges" })} aria-label="내 프로필" className="flex size-11 items-center justify-center rounded-full">
                <Avatar name={author} src={myAvatar} className="size-10" />
              </button>
            ) : (
              <button onClick={() => open({ kind: "login" })} className={quiet}>로그인</button>
            )}
            </div>
          )}
        </div>
        <div role="group" aria-label="외형으로 골라 보기" className="flex gap-[7px] overflow-x-auto px-5 py-3 [scrollbar-width:none]">
          {[undefined, ...officialCoats].map((c) => (
            <button key={c ?? "전체"} aria-pressed={coat === c} onClick={() => setCoat(c)} className={pill(coat === c)}>
              {c && <CatFace coat={c} className="-ml-1 size-[27px]" />}
              {c ?? "전체"}
            </button>
          ))}
          <button onClick={() => open({ kind: "coats" })} className={quiet}>외형 제안</button>
        </div>
      </header>

      <main className="relative min-h-0 flex-1">
        {tab === "지도" && (
          <div className="h-full px-2">
            <div className="relative isolate h-full overflow-hidden rounded-[30px]">
              <MapView posts={shown} onSelect={select} focus={mapFocus} me={me} />
              <MapSearch cats={catList()} onPick={(id) => setMapFocus((f) => ({ id, n: (f?.n ?? 0) + 1 }))} />
              <button onClick={() => (locating ? stopLocating() : locate())} aria-pressed={locating} aria-label="내 위치 보기" className={`absolute right-3 top-[68px] z-[1001] flex size-11 items-center justify-center rounded-full border-[1.2px] border-ink ${locating ? "bg-ink text-paper" : "bg-paper"}`}>
                <Icon name="locate" filled={locating} />
              </button>
              <MapLegend />
            </div>
          </div>
        )}
        {tab === "건물" && <ListView posts={shown} onSelect={select} me={me} onLocate={locate} />}
        {tab === "사진" && (
          <div ref={feed} className="h-full overflow-y-auto">
            <SearchField value={query} onChange={setQuery} placeholder="한마디나 #태그 찾기" label="글 찾기" />
            {found.map(card)}
            {loaded && found.length === 0 && (
              <p className="p-8 text-center text-sub">{query.trim() ? `"${query.trim()}"${coat ? ` ${coat}` : ""} 글을 찾지 못했어요.` : coat ? `${coat} 고양이 사진이 아직 없어요.` : "아직 사진이 없어요. 첫 고양이를 올려 주세요."}</p>
            )}
          </div>
        )}
        {tab === "관심" && (
          <div className="h-full overflow-y-auto">
            <ul className="grid grid-cols-3 gap-1 px-5 pb-5">
              {photoFavorites.map(({ post, index }) => (
                <li key={post.photoPaths[index]}>
                  <button onClick={() => open({ kind: "post", id: post.id })} aria-label={`${post.catName || `${buildingById.get(post.buildingId)?.name ?? ""} 고양이`} 사진, 글 열기`} className="block aspect-square w-full overflow-hidden rounded-[14px] -outline-offset-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={post.photos[index]} loading="lazy" alt="" className="h-full w-full bg-sand object-cover" />
                  </button>
                </li>
              ))}
            </ul>
            {loaded && photoFavorites.length === 0 && (
              <div className="flex flex-col items-center px-7 pb-8 text-center">
                <div className="-mb-4 w-[240px] max-w-[65%]" dangerouslySetInnerHTML={{ __html: sleepingCat }} />
                <h2 className="text-[26px] font-bold leading-[1.28]">다시 보고 싶은<br />사진을 모아요</h2>
                <p className="mb-5 mt-3 leading-relaxed text-sub">
                  {!userId ? "로그인하면 관심 사진을 모아 볼 수 있어요." : coat ? `관심 사진 중에 ${coat} 고양이는 없어요.` : <>사진 위 별을 누르면<br />그 사진이 여기에 모여요.</>}
                </p>
                {userId ? <button onClick={() => goTab("사진")} className={pill()}>사진 둘러보기</button> : <button onClick={() => open({ kind: "login" })} className={pill()}>로그인</button>}
              </div>
            )}
            <Link href="/privacy" className="flex min-h-11 items-center justify-center pb-4 text-sm text-sub underline">개인정보 처리방침 · 회원 탈퇴</Link>
          </div>
        )}
        {loaded && tab === "지도" && shown.length === 0 && (
          <p className={`absolute inset-x-6 top-4 rounded-3xl border-[1.2px] border-ink bg-paper p-4 text-center`}>{coat ? `${coat} 고양이 사진이 아직 없어요.` : "아직 사진이 없어요. 첫 고양이를 올려 주세요."}</p>
        )}
      </main>

      <nav className="flex items-center pb-[max(1rem,env(safe-area-inset-bottom))] pl-2 pr-3 pt-3">
        {TABS.map((t) => (
          <button key={t} aria-current={tab === t ? "page" : undefined} onClick={() => goTab(t)} className={`relative h-[52px] flex-1 ${tab === t ? "font-bold" : "text-sub"}`}>
            <span className="relative">
              {t}
              {tab !== t && latest[t] > (seen[t] ?? 0) && <span aria-label="새 소식" className="absolute -right-2 top-0 size-[7px] rounded-full bg-core" />}
            </span>
            {tab === t && <Tail className="absolute -bottom-1 left-1/2 w-[18px] -translate-x-1/2" />}
          </button>
        ))}
        <button onClick={() => startUpload()} aria-label="사진 올리기" className="ml-1.5 flex h-[52px] items-center gap-1.5 rounded-full bg-core pl-4 pr-5 font-bold"><Icon name="camera" />올리기</button>
      </nav>

      {intro && !userId && !sheets.some((s) => s.kind !== "login") && <Intro onStart={start} onLogin={() => open({ kind: "login" })} />}
      {/* 같은 종류의 창이 겹쳐 열릴 수 있어(게시자 → 고양이 → 게시자) 쌓인 자리로 구분한다. */}
      {sheets.map((sheet, i) => <Fragment key={i}>{renderSheet(sheet)}</Fragment>)}
      <Confirm />
      {notice && (
        <div
          key={notice}
          role="alert"
          className={`${leaving === notice ? "notice-leaving" : notice.includes("못했어요") ? "notice" : "notice-auto"} absolute inset-x-4 bottom-24 z-20 flex items-center justify-between rounded-[28px] bg-ink pl-5 text-paper`}
        >
          <p className="py-3">{notice}</p>
          <button onClick={() => setLeaving(notice)} className="min-h-11 shrink-0 px-5 font-bold">확인</button>
        </div>
      )}
    </div>
  );
}
