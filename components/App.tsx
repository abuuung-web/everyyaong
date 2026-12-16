import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { buildingById, COMMENT_REPORT_REASONS, REPORT_REASONS, timeAgo, type Coat, type Post } from "@/lib/data";
import { createPost, deletePost, fetchCoats, fetchIsAdmin, fetchMyName, fetchPosts, reportComment, reportPost, setFavorite, setLike, signInWithKakao, type NewPost } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { popularTags, searchPosts } from "@/lib/tags";
import { useSheets, type SheetState } from "@/lib/useSheets";
import AdminPanel from "./AdminPanel";
import CoatPanel from "./CoatPanel";
import CommentPanel from "./CommentPanel";
import ListView from "./ListView";
import MapView from "./MapView";
import PostCard, { type PostActions } from "./PostCard";
import UploadForm, { EMPTY_DRAFT, type UploadDraft } from "./UploadForm";

const TABS = ["지도", "건물", "사진", "관심"] as const;
type Tab = (typeof TABS)[number];

// 카카오 로그인은 페이지를 떠났다 돌아오므로, 올리려던 건물을 잠깐 적어 둔다.
const RESUME_UPLOAD = "resumeUpload";

function Sheet({ title, note, onClose, children }: { title: string; note?: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="absolute inset-0 z-10 flex flex-col justify-end bg-ink/40" onClick={onClose} onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <section role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} className="flex max-h-[92%] flex-col overflow-hidden rounded-t-3xl bg-white">
        <header className="flex items-center justify-between gap-3 border-b border-line py-2 pl-4 pr-2">
          <div>
            <h2 className="font-display text-xl">{title}</h2>
            {note && <p className="text-sm text-sub">{note}</p>}
          </div>
          <button autoFocus onClick={onClose} className="min-h-11 shrink-0 px-3 font-semibold text-sub">닫기</button>
        </header>
        <div className="overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">{children}</div>
      </section>
    </div>
  );
}

function Login({ onKakao, onDone, onError }: { onKakao: () => void; onDone: () => void; onError: () => void }) {
  return (
    <div className="space-y-3 p-4">
      <p className="leading-relaxed">사진, 댓글, 관심 고양이를 남기려면 로그인해 주세요. 글과 댓글에는 직접 정한 이름이 표시돼요.</p>
      <button
        onClick={() => {
          onKakao();
          signInWithKakao().catch(onError);
        }}
        className="h-14 w-full rounded-xl bg-[#fee500] text-lg font-semibold text-black/85"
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
          className="h-12 w-full rounded-xl bg-mist font-semibold text-sub"
        >
          테스트 로그인 (개발용)
        </button>
      )}
      <Link href="/privacy" className="flex min-h-11 items-center justify-center text-sm text-sub underline">개인정보 처리방침</Link>
    </div>
  );
}

export default function App() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [userId, setUserId] = useState<string | null>();
  const [notice, setNotice] = useState(() =>
    new URLSearchParams(window.location.search).has("error") ? "로그인하지 못했어요. 다시 시도해 주세요." : "",
  );
  const [tab, setTab] = useState<Tab>("지도");
  const [coats, setCoats] = useState<Coat[]>([]);
  const [coat, setCoat] = useState<string>();
  const [isAdmin, setIsAdmin] = useState(false);
  const [draft, setDraft] = useState<UploadDraft>(EMPTY_DRAFT);
  const [author, setAuthor] = useState("");
  const [named, setNamed] = useState(false);
  const [query, setQuery] = useState("");
  const feed = useRef<HTMLDivElement>(null);
  const { sheets, open, replace, close, closeAll, top } = useSheets();

  const shown = useMemo(() => (coat ? posts.filter((p) => p.coat === coat) : posts), [posts, coat]);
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

  // 좋아요와 내 글 여부가 사람마다 달라서 로그인 상태가 바뀌면 다시 불러온다.
  useEffect(() => {
    if (userId === undefined) return;
    let stale = false;
    Promise.all([fetchPosts(), fetchCoats(), userId ? fetchIsAdmin() : false, userId ? fetchMyName() : { name: "", saved: false }]).then(
      ([all, coatList, admin, me]) => {
        if (stale) return;
        setPosts(all);
        setCoats(coatList);
        setIsAdmin(admin);
        setAuthor(me.name);
        setNamed(me.saved);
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
    setPosts((all) => all.map((p) => (p.id === post.id ? { ...p, favorited } : p)));
    try {
      await setFavorite(post.id, favorited);
    } catch {
      setNotice("관심 고양이를 저장하지 못했어요.");
      refresh();
    }
  }

  function showTag(tag: string) {
    setCoat(undefined);
    setQuery(`#${tag}`);
    setTab("사진");
    feed.current?.scrollTo(0, 0);
    closeAll();
  }

  async function remove(post: Post) {
    if (!window.confirm("이 글과 사진을 지울까요? 되돌릴 수 없어요.")) return;
    try {
      await deletePost(post);
      setPosts((all) => all.filter((p) => p.id !== post.id));
      if (top()?.kind === "post") close();
    } catch {
      setNotice("글을 지우지 못했어요. 다시 시도해 주세요.");
    }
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

  function startUpload(buildingId?: string) {
    if (buildingId) setDraft((d) => ({ ...d, buildingId }));
    open(userId ? { kind: "upload" } : { kind: "login", thenUpload: true });
  }

  function logout() {
    setDraft(EMPTY_DRAFT);
    supabase.auth.signOut({ scope: "local" });
  }

  const officialCoats = coats.filter((c) => c.official).map((c) => c.name);
  const found = searchPosts(shown, query);
  const favorites = shown.filter((p) => p.favorited);
  const actions: PostActions = {
    onLike: like,
    onFavorite: favorite,
    onComments: (post) => open({ kind: "comments", id: post.id }),
    onTag: showTag,
    onShare: share,
    onReport: startReport,
    onDelete: remove,
  };
  const card = (p: Post) => <PostCard key={p.id} post={p} actions={actions} />;

  function renderSheet(sheet: SheetState) {
    switch (sheet.kind) {
      case "building": {
        const here = shown.filter((p) => p.buildingId === sheet.id);
        const lastFed = posts.find((p) => p.buildingId === sheet.id && p.fed);
        return (
          <Sheet key="building" title={buildingById.get(sheet.id)!.name} note={lastFed && `마지막 먹이 ${timeAgo(lastFed.createdAt)}`} onClose={close}>
            {here.map(card)}
            <div className="p-4">
              {loaded && here.length === 0 && <p className="pb-4 text-center text-sub">{coat ? `여기서 찍은 ${coat} 고양이 사진이 아직 없어요.` : "아직 사진이 없어요. 여기서 고양이를 만났나요?"}</p>}
              <button onClick={() => startUpload(sheet.id)} className="h-12 w-full rounded-xl bg-cheese font-semibold">
                여기서 찍은 사진 올리기
              </button>
            </div>
          </Sheet>
        );
      }
      case "post": {
        const post = posts.find((p) => p.id === sheet.id);
        return (
          <Sheet key="post" title="공유받은 고양이" onClose={close}>
            {post ? card(post) : <p className="p-4 text-sub">{loaded ? "지워졌거나 볼 수 없는 글이에요." : "불러오는 중…"}</p>}
          </Sheet>
        );
      }
      case "upload":
        return (
          <Sheet key="upload" title="고양이 사진 올리기" onClose={close}>
            <UploadForm
              coats={officialCoats}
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
      case "report":
        return (
          <Sheet key="report" title="어떤 점이 문제인가요?" onClose={close}>
            {REPORT_REASONS.map((reason) => (
              <button key={reason} onClick={() => report(() => reportPost(sheet.post.id, reason))} className="block min-h-14 w-full border-b border-line px-4 text-left">{reason}</button>
            ))}
          </Sheet>
        );
      case "comments":
        return (
          <Sheet key="comments" title="댓글" onClose={close}>
            <CommentPanel
              postId={sheet.id}
              count={posts.find((p) => p.id === sheet.id)?.comments ?? 0}
              loggedIn={!!userId}
              isAdmin={isAdmin}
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
            {COMMENT_REPORT_REASONS.map((reason) => (
              <button key={reason} onClick={() => report(() => reportComment(sheet.id, reason))} className="block min-h-14 w-full border-b border-line px-4 text-left">{reason}</button>
            ))}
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
            <AdminPanel onChange={refresh} />
          </Sheet>
        );
      case "login":
        return (
          <Sheet key="login" title="로그인" onClose={close}>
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
    <div className="relative mx-auto flex h-dvh max-w-[480px] flex-col overflow-hidden bg-white">
      <header className="bg-forest pt-[env(safe-area-inset-top)] text-white">
        <div className="flex items-center justify-between pl-4 pr-2 pt-1">
          <h1 className="font-display text-2xl">에브리야옹</h1>
          {userId !== undefined && (
            <div>
            {isAdmin && userId && <button onClick={() => open({ kind: "admin" })} className="min-h-11 px-3 text-sm font-semibold text-cheese">관리</button>}
            <button onClick={() => (userId ? logout() : open({ kind: "login" }))} className="min-h-11 px-3 text-sm">
              {userId ? "로그아웃" : "로그인"}
            </button>
            </div>
          )}
        </div>
        <div role="group" aria-label="외형으로 골라 보기" className="flex gap-2 overflow-x-auto px-4 pb-3 pt-1 [scrollbar-width:none]">
          {[undefined, ...officialCoats].map((c) => (
            <button key={c ?? "전체"} aria-pressed={coat === c} onClick={() => setCoat(c)} className={`min-h-10 shrink-0 rounded-full px-4 text-sm ${coat === c ? "bg-cheese font-semibold text-ink" : "bg-white/15"}`}>
              {c ?? "전체"}
            </button>
          ))}
          <button onClick={() => open({ kind: "coats" })} className="min-h-10 shrink-0 rounded-full border border-white/50 px-4 text-sm">외형 제안</button>
        </div>
      </header>

      <main className="relative min-h-0 flex-1">
        {tab === "지도" && <MapView posts={shown} onSelect={select} />}
        {tab === "건물" && <ListView posts={shown} onSelect={select} />}
        {tab === "사진" && (
          <div ref={feed} className="h-full overflow-y-auto">
            <div className="sticky top-0 z-[1] bg-white p-4 pb-2">
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="한마디나 #태그 찾기" aria-label="글 찾기" className="h-12 w-full rounded-xl bg-mist px-4 text-base" />
            </div>
            {found.map(card)}
            {loaded && found.length === 0 && (
              <p className="p-8 text-center text-sub">{query.trim() ? `"${query.trim()}"${coat ? ` ${coat}` : ""} 글을 찾지 못했어요.` : coat ? `${coat} 고양이 사진이 아직 없어요.` : "아직 사진이 없어요. 첫 고양이를 올려 주세요."}</p>
            )}
          </div>
        )}
        {tab === "관심" && (
          <div className="h-full overflow-y-auto">
            {favorites.map(card)}
            {userId === null ? (
              <div className="p-8 text-center">
                <p className="pb-4 text-sub">로그인하면 관심 고양이를 모아 볼 수 있어요.</p>
                <button onClick={() => open({ kind: "login" })} className="h-12 rounded-xl bg-cheese px-6 font-semibold">로그인</button>
              </div>
            ) : (
              loaded && favorites.length === 0 && <p className="p-8 text-center leading-relaxed text-sub">{coat ? `관심 고양이 중에 ${coat} 고양이는 없어요.` : "아직 관심 고양이가 없어요. 사진 아래 책갈피를 누르면 여기에 모여요."}</p>
            )}
            <Link href="/privacy" className="flex min-h-11 items-center justify-center pb-4 text-sm text-sub underline">개인정보 처리방침 · 회원 탈퇴</Link>
          </div>
        )}
        {loaded && tab === "지도" && shown.length === 0 && (
          <p className="absolute inset-x-4 top-4 rounded-xl bg-white p-4 text-center shadow">{coat ? `${coat} 고양이 사진이 아직 없어요.` : "아직 사진이 없어요. 첫 고양이를 올려 주세요."}</p>
        )}
      </main>

      <nav className="flex items-center gap-1 border-t border-line bg-white px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2">
        {TABS.map((t) => (
          <button key={t} aria-current={tab === t ? "page" : undefined} onClick={() => setTab(t)} className={`h-12 flex-1 rounded-xl ${tab === t ? "bg-mist font-semibold text-forest" : "text-sub"}`}>
            {t}
          </button>
        ))}
        <button onClick={() => startUpload()} className="ml-1 h-12 flex-[1.8] rounded-xl bg-cheese font-semibold">사진 올리기</button>
      </nav>

      {sheets.map(renderSheet)}
      {notice && (
        <div role="alert" className="absolute inset-x-4 bottom-24 z-20 flex items-center justify-between rounded-xl bg-ink pl-4 text-white">
          <p className="py-3">{notice}</p>
          <button onClick={() => setNotice("")} className="min-h-11 shrink-0 px-4 font-semibold">확인</button>
        </div>
      )}
    </div>
  );
}
