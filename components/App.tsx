import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { buildingById, REPORT_REASONS, timeAgo, type Coat, type Post } from "@/lib/data";
import { createPost, deletePost, fetchCoats, fetchIsAdmin, fetchPosts, reportPost, setLike, signInWithKakao, type Draft } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import AdminPanel from "./AdminPanel";
import CoatPanel from "./CoatPanel";
import ListView from "./ListView";
import MapView from "./MapView";
import PostCard from "./PostCard";
import UploadForm from "./UploadForm";

const TABS = ["지도", "건물", "사진"] as const;
type Tab = (typeof TABS)[number];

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

function Login({ onDone, onError }: { onDone: () => void; onError: () => void }) {
  return (
    <div className="space-y-3 p-4">
      <p className="leading-relaxed">사진을 올리고 좋아요를 누르려면 로그인해 주세요. 닉네임은 글에 표시되지 않아요.</p>
      <button onClick={() => signInWithKakao().catch(onError)} className="h-14 w-full rounded-xl bg-[#fee500] text-lg font-semibold text-black/85">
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
    </div>
  );
}

export default function App() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [userId, setUserId] = useState<string | null>();
  const [loggingIn, setLoggingIn] = useState(false);
  const [notice, setNotice] = useState(() =>
    new URLSearchParams(window.location.search).has("error") ? "로그인하지 못했어요. 다시 시도해 주세요." : "",
  );
  const [tab, setTab] = useState<Tab>("지도");
  const [coats, setCoats] = useState<Coat[]>([]);
  const [coat, setCoat] = useState<string>();
  const [isAdmin, setIsAdmin] = useState(false);
  const [reporting, setReporting] = useState<Post>();
  const [panel, setPanel] = useState<"외형 제안" | "관리">();
  const [openBuilding, setOpenBuilding] = useState<string>();
  const [uploading, setUploading] = useState<{ buildingId?: string }>();

  const shown = useMemo(() => (coat ? posts.filter((p) => p.coat === coat) : posts), [posts, coat]);
  const select = useCallback((id: string) => setOpenBuilding(id), []);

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
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUserId(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  // 좋아요와 내 글 여부가 사람마다 달라서 로그인 상태가 바뀌면 다시 불러온다.
  useEffect(() => {
    if (userId === undefined) return;
    let stale = false;
    Promise.all([fetchPosts(), fetchCoats(), userId ? fetchIsAdmin() : false]).then(
      ([all, coatList, admin]) => {
        if (stale) return;
        setPosts(all);
        setCoats(coatList);
        setIsAdmin(admin);
        setLoaded(true);
      },
      () => !stale && setNotice("글을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요."),
    );
    return () => {
      stale = true;
    };
  }, [userId]);

  async function like(post: Post) {
    if (!userId) return setLoggingIn(true);
    const liked = !post.liked;
    setPosts((all) => all.map((p) => (p.id === post.id ? { ...p, liked, likes: p.likes + (liked ? 1 : -1) } : p)));
    try {
      await setLike(post.id, liked);
    } catch {
      setNotice("좋아요를 저장하지 못했어요.");
      refresh();
    }
  }

  async function remove(post: Post) {
    if (!window.confirm("이 글과 사진을 지울까요? 되돌릴 수 없어요.")) return;
    try {
      await deletePost(post);
      setPosts((all) => all.filter((p) => p.id !== post.id));
    } catch {
      setNotice("글을 지우지 못했어요. 다시 시도해 주세요.");
    }
  }

  function startReport(post: Post) {
    if (!userId) return setLoggingIn(true);
    setReporting(post);
  }

  async function report(post: Post, reason: string) {
    setReporting(undefined);
    try {
      await reportPost(post.id, reason);
      setNotice("신고했어요. 관리자가 확인할게요.");
      refresh();
    } catch {
      setNotice("신고를 보내지 못했어요. 다시 시도해 주세요.");
    }
  }

  async function add(draft: Draft) {
    await createPost(draft);
    await refresh();
    setUploading(undefined);
    setCoat(undefined);
    setOpenBuilding(draft.buildingId);
  }

  function startUpload(buildingId?: string) {
    if (!userId) return setLoggingIn(true);
    setUploading({ buildingId });
    setOpenBuilding(undefined);
  }

  const officialCoats = coats.filter((c) => c.official).map((c) => c.name);
  const here = shown.filter((p) => p.buildingId === openBuilding);
  const lastFed = posts.find((p) => p.buildingId === openBuilding && p.fed);

  return (
    <div className="relative mx-auto flex h-dvh max-w-[480px] flex-col overflow-hidden bg-white">
      <header className="bg-forest pt-[env(safe-area-inset-top)] text-white">
        <div className="flex items-center justify-between pl-4 pr-2 pt-1">
          <h1 className="font-display text-2xl">에브리야옹</h1>
          {userId !== undefined && (
            <div>
            {isAdmin && userId && <button onClick={() => setPanel("관리")} className="min-h-11 px-3 text-sm font-semibold text-cheese">관리</button>}
            <button onClick={() => (userId ? supabase.auth.signOut({ scope: "local" }) : setLoggingIn(true))} className="min-h-11 px-3 text-sm">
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
          <button onClick={() => setPanel("외형 제안")} className="min-h-10 shrink-0 rounded-full border border-white/50 px-4 text-sm">외형 제안</button>
        </div>
      </header>

      <main className="relative min-h-0 flex-1">
        {tab === "지도" && <MapView posts={shown} onSelect={select} />}
        {tab === "건물" && <ListView posts={shown} onSelect={select} />}
        {tab === "사진" && (
          <div className="h-full overflow-y-auto">
            {shown.map((p) => <PostCard key={p.id} post={p} onLike={like} onDelete={remove} onReport={startReport} />)}
          </div>
        )}
        {loaded && tab !== "건물" && shown.length === 0 && (
          <p className="absolute inset-x-4 top-4 rounded-xl bg-white p-4 text-center shadow">{coat ? `${coat} 고양이 사진이 아직 없어요.` : "아직 사진이 없어요. 첫 고양이를 올려 주세요."}</p>
        )}
      </main>

      <nav className="flex items-center gap-1 border-t border-line bg-white px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2">
        {TABS.map((t) => (
          <button key={t} aria-current={tab === t ? "page" : undefined} onClick={() => setTab(t)} className={`h-12 flex-1 rounded-xl ${tab === t ? "bg-mist font-semibold text-forest" : "text-sub"}`}>
            {t}
          </button>
        ))}
        <button onClick={() => startUpload()} className="ml-1 h-12 flex-[1.4] rounded-xl bg-cheese font-semibold">사진 올리기</button>
      </nav>

      {openBuilding && (
        <Sheet title={buildingById.get(openBuilding)!.name} note={lastFed && `마지막 먹이 ${timeAgo(lastFed.createdAt)}`} onClose={() => setOpenBuilding(undefined)}>
          {here.map((p) => <PostCard key={p.id} post={p} onLike={like} onDelete={remove} onReport={startReport} />)}
          <div className="p-4">
            {here.length === 0 && <p className="pb-4 text-center text-sub">{coat ? `여기서 찍은 ${coat} 고양이 사진이 아직 없어요.` : "아직 사진이 없어요. 여기서 고양이를 만났나요?"}</p>}
            <button onClick={() => startUpload(openBuilding)} className="h-12 w-full rounded-xl bg-cheese font-semibold">
              여기서 찍은 사진 올리기
            </button>
          </div>
        </Sheet>
      )}
      {uploading && (
        <Sheet title="고양이 사진 올리기" onClose={() => setUploading(undefined)}>
          <UploadForm coats={officialCoats} initialBuildingId={uploading.buildingId} onSubmit={add} />
        </Sheet>
      )}
      {reporting && (
        <Sheet title="어떤 점이 문제인가요?" onClose={() => setReporting(undefined)}>
          {REPORT_REASONS.map((reason) => (
            <button key={reason} onClick={() => report(reporting, reason)} className="block min-h-14 w-full border-b border-line px-4 text-left">{reason}</button>
          ))}
        </Sheet>
      )}
      {panel === "외형 제안" && (
        <Sheet title="외형 제안" note="좋아요를 많이 받은 이름은 관리자가 정식 분류로 넣어요" onClose={() => setPanel(undefined)}>
          <CoatPanel coats={coats} isAdmin={isAdmin} loggedIn={!!userId} onLogin={() => setLoggingIn(true)} onChange={refresh} />
        </Sheet>
      )}
      {panel === "관리" && (
        <Sheet title="신고된 글" note="3명 이상 신고하면 자동으로 숨겨져요" onClose={() => setPanel(undefined)}>
          <AdminPanel onChange={refresh} />
        </Sheet>
      )}
      {loggingIn && (
        <Sheet title="로그인" onClose={() => setLoggingIn(false)}>
          <Login
            onDone={() => setLoggingIn(false)}
            onError={() => {
              setLoggingIn(false);
              setNotice("로그인하지 못했어요. 다시 시도해 주세요.");
            }}
          />
        </Sheet>
      )}
      {notice && (
        <div role="alert" className="absolute inset-x-4 bottom-24 z-20 flex items-center justify-between rounded-xl bg-ink pl-4 text-white">
          <p className="py-3">{notice}</p>
          <button onClick={() => setNotice("")} className="min-h-11 shrink-0 px-4 font-semibold">확인</button>
        </div>
      )}
    </div>
  );
}
