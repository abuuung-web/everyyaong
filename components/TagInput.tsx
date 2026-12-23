import { useRef, type ChangeEvent, type KeyboardEvent } from "react";
import { MAX_TAGS, mergeTags, parseTags } from "@/lib/tags";
import { pill } from "./ui";

// 아직 태그가 많이 쌓이지 않았을 때 보여줄 예시.
const STARTERS = ["낮잠", "식빵", "개냥이", "산책중", "밥냥이", "아기고양이", "낯가림"];

type Props = {
  tags: string[];
  /** 아직 태그로 만들지 않은 글자. 올릴 때 함께 태그가 된다. */
  text: string;
  popular: string[];
  onChange: (patch: { tags?: string[]; tagText?: string }) => void;
};

export default function TagInput({ tags, text, popular, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const typed = parseTags(text).at(-1) ?? "";
  const suggestions = mergeTags([...popular, ...STARTERS].filter((t) => !tags.includes(t) && t !== typed && t.includes(typed)));
  const full = tags.length >= MAX_TAGS;

  function add(more: string[]) {
    onChange({ tags: mergeTags(tags, more), tagText: "" });
    input.current?.focus();
  }

  function type(e: ChangeEvent<HTMLInputElement>) {
    const value = e.target.value;
    // 띄어쓰기나 쉼표를 치면 바로 태그가 된다.
    if (/[\s,]$/.test(value)) onChange({ tags: mergeTags(tags, parseTags(value)), tagText: "" });
    else onChange({ tagText: value });
  }

  function key(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      // 한글을 조합하는 중의 Enter는 글자를 확정할 뿐이다.
      if (!e.nativeEvent.isComposing) add(parseTags(text));
    } else if (e.key === "Backspace" && !text) {
      onChange({ tags: tags.slice(0, -1) });
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 rounded-[26px] border-[1.2px] border-ink p-[5px] has-[input:focus-visible]:outline-[2.5px] has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-ink">
        {tags.map((t) => (
          <button key={t} type="button" aria-label={`${t} 태그 빼기`} onClick={() => onChange({ tags: tags.filter((x) => x !== t) })} className="min-h-10 rounded-full bg-ink pl-4 pr-3 font-medium text-paper">
            #{t} <span aria-hidden className="pl-1 font-normal">×</span>
          </button>
        ))}
        {!full && (
          <input
            ref={input}
            value={text}
            onChange={type}
            onKeyDown={key}
            enterKeyHint="done"
            autoCapitalize="none"
            placeholder={tags.length ? "더 넣기" : "예: 낮잠 식빵"}
            aria-label="태그"
            className="h-10 min-w-24 flex-1 bg-transparent px-3.5 text-base outline-none! placeholder:text-sub"
          />
        )}
        {typed && <button type="button" onClick={() => add(parseTags(text))} className="min-h-10 px-3 font-bold">추가</button>}
      </div>
      {full ? (
        <p className="mt-2 text-sm text-sub">태그는 {MAX_TAGS}개까지 넣을 수 있어요.</p>
      ) : (
        suggestions.length > 0 && (
          <div role="group" aria-label="추천 태그" className="-mx-5 mt-2 flex gap-2 overflow-x-auto px-5 py-0.5 [scrollbar-width:none]">
            {suggestions.map((t) => (
              <button key={t} type="button" onClick={() => onChange({ tags: mergeTags(tags, [t]), tagText: "" })} className={pill()}>
                #{t}
              </button>
            ))}
          </div>
        )
      )}
    </div>
  );
}
