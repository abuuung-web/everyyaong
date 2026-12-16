"use client";

import { useState } from "react";

export default function DeleteAccount() {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function run() {
    if (!window.confirm("탈퇴하면 내 사진, 글, 댓글이 모두 지워지고 되돌릴 수 없어요. 탈퇴할까요?")) return;
    setBusy(true);
    try {
      const { deleteAccount } = await import("@/lib/api");
      setMessage((await deleteAccount()) ? "탈퇴했어요. 내 정보와 사진을 모두 지웠어요." : "로그인한 뒤에 탈퇴할 수 있어요.");
    } catch {
      setMessage("탈퇴하지 못했어요. 잠시 뒤 다시 시도해 주세요.");
    }
    setBusy(false);
  }

  return (
    <div>
      <button onClick={run} disabled={busy} className="min-h-12 rounded-xl border border-[#a02b1c] px-5 font-semibold text-[#a02b1c] disabled:opacity-50">
        {busy ? "지우는 중…" : "회원 탈퇴"}
      </button>
      <p role="status" className="mt-3">{message}</p>
    </div>
  );
}
