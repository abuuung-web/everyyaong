/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { CHAT_PAGE, deleteChat, fetchChat, fetchChatMessage, saveMyName, sendChat, subscribeChat } from "@/lib/api";
import { timeAgo, type ChatMessage } from "@/lib/data";
import { resize } from "@/lib/resize";
import { ask } from "./Confirm";
import { field, Icon, pill, quiet } from "./ui";

type Props = {
  loggedIn: boolean;
  isAdmin: boolean;
  author: string;
  /** 공개 이름을 정한 적이 있는지. 없으면 첫 메시지를 보낼 때 정한다. */
  named: boolean;
  onAuthor: (name: string) => void;
  onNamed: () => void;
  onLogin: () => void;
  onReport: (messageId: string) => void;
  /** 맨 위에 보여 줄 최신 공지 제목. */
  latestNotice?: string;
  onNotices: () => void;
};

const byTime = (a: ChatMessage, b: ChatMessage) => a.createdAt - b.createdAt;

/** 같은 메시지가 두 번 들어오지 않게 합친다. */
function merge(current: ChatMessage[], incoming: ChatMessage[]) {
  const all = new Map(current.map((m) => [m.id, m]));
  for (const m of incoming) all.set(m.id, m);
  return [...all.values()].sort(byTime);
}

export default function ChatRoom({ loggedIn, isAdmin, author, named, onAuthor, onNamed, onLogin, onReport, latestNotice, onNotices }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>();
  const [more, setMore] = useState(false);
  const [body, setBody] = useState("");
  const [photo, setPhoto] = useState<{ blob: Blob; url: string }>();
  const [viewing, setViewing] = useState<string>();
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  // 새 메시지가 오면 맨 아래를 보고 있을 때만 따라 내려간다.
  const stick = useRef(true);
  const keepFromBottom = useRef<number>(undefined);

  const loadLatest = useCallback(
    () =>
      fetchChat().then(
        (latest) => {
          setMessages((current) => {
            // 지워진 메시지는 빼고, 이미 불러 둔 이전 대화는 남긴다.
            const oldest = latest[0]?.createdAt ?? Infinity;
            const older = (current ?? []).filter((m) => m.createdAt < oldest);
            return merge(older, latest);
          });
          setMore((was) => was || latest.length === CHAT_PAGE);
        },
        () => setError("대화를 불러오지 못했어요."),
      ),
    [],
  );

  // 로그인 상태가 바뀌면 내 메시지 표시가 달라진다.
  useEffect(() => {
    stick.current = true;
    loadLatest();
  }, [loadLatest, loggedIn]);

  useEffect(
    () =>
      subscribeChat({
        onInsert: (id) =>
          fetchChatMessage(id).then(
            (m) => m && setMessages((current) => merge(current ?? [], [m])),
            () => {},
          ),
        onDelete: (id) => setMessages((current) => current?.filter((m) => m.id !== id)),
        onConnect: loadLatest,
      }),
    [loadLatest],
  );

  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    if (keepFromBottom.current !== undefined) {
      // 이전 대화를 위에 붙여도 보던 자리를 지킨다.
      el.scrollTop = el.scrollHeight - keepFromBottom.current;
      keepFromBottom.current = undefined;
    } else if (stick.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages]);

  async function loadOlder() {
    const el = list.current;
    if (!messages?.length || !el) return;
    try {
      const older = await fetchChat(messages[0].createdAt);
      keepFromBottom.current = el.scrollHeight - el.scrollTop;
      setMessages((current) => merge(current ?? [], older));
      setMore(older.length === CHAT_PAGE);
    } catch {
      setError("이전 대화를 불러오지 못했어요.");
    }
  }

  async function pickPhoto(file?: File) {
    if (!file) return;
    setError("");
    try {
      const blob = await resize(file, 1080);
      if (photo) URL.revokeObjectURL(photo.url);
      setPhoto({ blob, url: URL.createObjectURL(blob) });
    } catch {
      setError("이 사진은 열 수 없어요. 다른 사진을 골라 주세요.");
    }
  }

  function clearPhoto() {
    if (photo) URL.revokeObjectURL(photo.url);
    setPhoto(undefined);
  }

  async function send(e: FormEvent) {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    setError("");
    try {
      if (!named) {
        await saveMyName(author.trim());
        onNamed();
      }
      await sendChat(body.trim(), photo?.blob);
      setBody("");
      clearPhoto();
      stick.current = true;
      await loadLatest();
    } catch {
      setError("보내지 못했어요. 다시 시도해 주세요.");
    }
    setSending(false);
  }

  async function remove(message: ChatMessage) {
    if (!(await ask("이 메시지를 지울까요?", "지우기", true))) return;
    setError("");
    try {
      await deleteChat(message);
      setMessages((current) => current?.filter((m) => m.id !== message.id));
    } catch {
      setError("메시지를 지우지 못했어요. 다시 시도해 주세요.");
    }
  }

  const canSend = (body.trim() || photo) && author.trim() && !sending;

  return (
    <div className="flex h-full flex-col">
      {latestNotice && (
        <button onClick={onNotices} className="mx-5 mb-2 flex min-h-11 items-center gap-2 rounded-full bg-sand px-4 text-left text-[15px]">
          <span className="shrink-0 font-bold">공지</span>
          <span className="min-w-0 flex-1 truncate">{latestNotice}</span>
          <Icon name="right" className="size-[18px]" />
        </button>
      )}
      <div
        ref={list}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-2"
      >
        {more && (
          <div className="flex justify-center pb-3">
            <button onClick={loadOlder} className={quiet}>이전 대화 더 보기</button>
          </div>
        )}
        {messages?.length === 0 && <p className="pt-6 text-center text-sub">아직 대화가 없어요. 첫인사를 남겨 보세요.</p>}
        <ul className="space-y-3">
          {messages?.map((m) => (
            <li key={m.id} className={`flex flex-col ${m.mine ? "items-end" : "items-start"}`}>
              {!m.mine && <p className="mb-1 px-1 text-sm font-bold">{m.author}</p>}
              <div className={`max-w-[80%] overflow-hidden rounded-[22px] ${m.mine ? "rounded-br-md bg-core" : "rounded-bl-md bg-sand"}`}>
                {m.thumb && (
                  <button onClick={() => setViewing(m.photo ?? undefined)} aria-label="사진 크게 보기" className="block">
                    <img src={m.thumb} alt="대화방 사진" loading="lazy" className="max-h-64 w-full min-w-[160px] bg-line object-cover" />
                  </button>
                )}
                {m.body && <p className="whitespace-pre-line break-words px-4 py-2.5 leading-normal">{m.body}</p>}
              </div>
              {m.hidden && <p className="mt-1 max-w-[80%] rounded-[20px] bg-rose p-3 text-sm">신고가 여러 번 들어와 다른 사람에게는 보이지 않아요.</p>}
              <p className="flex items-center px-1 text-xs text-sub">
                <time>{timeAgo(m.createdAt)}</time>
                {!m.mine && <button onClick={() => onReport(m.id)} className="min-h-8 px-2">신고</button>}
                {(m.mine || isAdmin) && <button onClick={() => remove(m)} className="min-h-8 px-2 text-danger">지우기</button>}
              </p>
            </li>
          ))}
        </ul>
      </div>
      {error && <p role="alert" className="px-5 pt-2 text-sm text-danger">{error}</p>}
      <div className="px-5 pb-1 pt-2">
        {loggedIn ? (
          <form onSubmit={send} className="space-y-2">
            {!named && (
              <label className="block">
                <span className="mb-1 block text-sm text-sub">대화방에 표시할 이름을 정해 주세요. 실명 대신 별명을 추천해요.</span>
                <input value={author} onChange={(e) => onAuthor(e.target.value)} maxLength={12} placeholder="예: 공대집사" className={field} />
              </label>
            )}
            {photo && (
              <div className="relative w-fit">
                <img src={photo.url} alt="보낼 사진" className="h-20 rounded-[16px] object-cover" />
                <button type="button" onClick={clearPhoto} aria-label="사진 빼기" className="absolute -right-2 -top-2 flex size-7 items-center justify-center rounded-full bg-ink text-paper">
                  <Icon name="close" className="size-4" />
                </button>
              </div>
            )}
            <div className="flex gap-2">
              <label className={`${pill()} relative size-[52px] shrink-0 cursor-pointer !px-0`} aria-label="사진 보내기">
                <Icon name="camera" />
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    pickPhoto(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                  className="absolute inset-0 cursor-pointer opacity-0"
                />
              </label>
              <input value={body} onChange={(e) => setBody(e.target.value)} maxLength={500} placeholder={named && author ? `${author} 이름으로 보내기` : "메시지 보내기"} aria-label="메시지" className={field} />
              <button disabled={!canSend} aria-label="보내기" className="flex size-[52px] shrink-0 items-center justify-center rounded-full bg-core disabled:bg-sand disabled:text-sub"><Icon name="send" /></button>
            </div>
          </form>
        ) : (
          <button onClick={onLogin} className={`${pill()} min-h-[52px] w-full`}>로그인하고 대화하기</button>
        )}
      </div>
      {viewing && (
        <div role="dialog" aria-modal="true" aria-label="사진" onClick={() => setViewing(undefined)} className="absolute inset-0 z-30 flex items-center justify-center bg-ink/90 p-4">
          <img src={viewing} alt="대화방 사진" className="max-h-full max-w-full rounded-[18px] object-contain" />
          <button autoFocus onClick={() => setViewing(undefined)} aria-label="닫기" className="absolute right-4 top-[max(1rem,env(safe-area-inset-top))] flex size-11 items-center justify-center rounded-full bg-paper">
            <Icon name="close" />
          </button>
        </div>
      )}
    </div>
  );
}
