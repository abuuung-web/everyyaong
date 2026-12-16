import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import AppLoader from "@/components/AppLoader";
import { buildingById } from "@/lib/data";

const SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL!;

// 공유한 글 링크(/?p=글)를 카카오톡 등에 붙이면 그 고양이 사진이 미리보기로 나온다.
export async function generateMetadata({ searchParams }: PageProps<"/">): Promise<Metadata> {
  const { p } = await searchParams;
  if (typeof p !== "string" || !/^[0-9a-f-]{36}$/.test(p)) return {};
  const res = await fetch(`${SUPABASE}/rest/v1/feed?select=photo_paths,building_id,cat_name,caption&id=eq.${p}`, {
    headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! },
  }).catch(() => undefined);
  const [post] = res?.ok ? await res.json() : [];
  if (!post) return {};
  const place = buildingById.get(post.building_id)?.name ?? "전북대";
  const title = `${post.cat_name || `${place} 고양이`} | 에브리야옹`;
  const description = post.caption || `${place}에서 만난 고양이`;
  return {
    title,
    description,
    openGraph: { title, description, siteName: "에브리야옹", images: [`${SUPABASE}/storage/v1/object/public/photos/${post.photo_paths[0]}`] },
    twitter: { card: "summary_large_image" },
  };
}

// 화면은 미리 만들어 두고 미리보기 정보만 요청할 때 만든다는 표시.
async function Connection() {
  await connection();
  return null;
}

export default function Page() {
  return (
    <>
      <AppLoader />
      <Suspense fallback={null}>
        <Connection />
      </Suspense>
    </>
  );
}
