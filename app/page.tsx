"use client";

import dynamic from "next/dynamic";

// 지도 라이브러리가 window를 쓰기 때문에 브라우저에서만 그린다.
const App = dynamic(() => import("@/components/App"), {
  ssr: false,
  loading: () => <p className="p-8 text-center text-sub">고양이를 부르는 중…</p>,
});

export default function Page() {
  return <App />;
}
