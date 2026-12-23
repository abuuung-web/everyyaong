import type { Metadata } from "next";
import Link from "next/link";
import DeleteAccount from "@/components/DeleteAccount";
import { quiet } from "@/components/ui";

export const metadata: Metadata = { title: "개인정보 처리방침 | 에브리야옹" };

// 공개하기 전에 반드시 채운다.
const OPERATOR = "[운영자 이름]";
const CONTACT = "[문의 이메일]";
const EFFECTIVE = "[시행일]";

const SECTIONS: [string, string[]][] = [
  ["모으는 정보", [
    "로그인할 때: 카카오 회원번호, 카카오 닉네임. 이메일과 전화번호는 받지 않습니다.",
    "이용할 때: 직접 정한 이름, 프로필 사진(올린 경우), 올린 사진과 글, 고른 건물, 댓글, 좋아요, 관심 고양이와 관심 사진, 신고 내용",
    "자동으로: 접속 기록(IP 주소, 접속 시각, 브라우저 종류)",
  ]],
  ["쓰는 목적", ["로그인과 본인 확인, 글과 댓글 표시, 신고 처리, 오류와 부정 이용 확인에만 씁니다. 광고에는 쓰지 않습니다."]],
  ["다른 사람에게 보이는 정보", [
    "직접 정한 이름, 프로필 사진, 인증 배지, 사진, 글, 건물, 댓글은 로그인하지 않은 사람에게도 보입니다.",
    "카카오 회원번호와 닉네임, 관심 고양이와 관심 사진, 누가 신고했는지는 공개하지 않습니다. 카카오 닉네임은 이름 칸에 미리 채워지며, 바꾸지 않고 올리면 그 이름이 공개됩니다.",
  ]],
  ["위치 정보", ["위치는 휴대폰 안에서 지도에 내 위치를 보여 주고 가까운 건물을 찾는 데만 쓰고, 좌표를 서버로 보내거나 저장하지 않습니다. 건물 가까이에서 '오늘 봤어요'를 누르면 가까이에 있었다는 사실만 저장하고, 그 날 수로 인증 배지를 정합니다. 사진에 들어 있는 촬영 위치는 올리기 전에 지웁니다."]],
  ["보관 기간", ["탈퇴할 때까지 보관하고, 탈퇴하면 바로 지웁니다. 글이나 댓글만 따로 지울 수도 있습니다. 접속 기록은 아래 업체가 정한 기간이 지나면 지워집니다."]],
  ["맡기는 곳", [
    "Supabase, Inc.(미국): 로그인, 글과 사진 저장. 데이터는 서울에 있는 서버에 둡니다.",
    "Vercel Inc.(미국): 화면 제공과 접속 기록 처리",
    "카카오: 로그인",
  ]],
  ["이용자의 권리", ["내 정보를 보거나 고치거나 지워 달라고 할 수 있습니다. 탈퇴는 아래에서 바로 할 수 있고, 나머지는 문의처로 알려 주세요."]],
];

export default function Privacy() {
  return (
    <main className="mx-auto min-h-dvh max-w-[640px] space-y-8 bg-paper p-5 pb-16 leading-relaxed">
      <Link href="/" className={`${quiet} w-fit`}>에브리야옹으로 돌아가기</Link>
      <h1 className="text-3xl font-bold">개인정보 처리방침</h1>
      {SECTIONS.map(([title, lines]) => (
        <section key={title}>
          <h2 className="mb-2 text-lg font-bold">{title}</h2>
          <ul className="list-disc space-y-1 pl-5">{lines.map((line) => <li key={line}>{line}</li>)}</ul>
        </section>
      ))}
      <section>
        <h2 className="mb-2 text-lg font-bold">문의</h2>
        <p>운영자 {OPERATOR}, {CONTACT}</p>
        <p>시행일 {EFFECTIVE}</p>
      </section>
      <section>
        <h2 className="mb-2 text-lg font-bold">회원 탈퇴</h2>
        <p className="mb-3">내 사진, 글, 댓글, 좋아요, 관심 고양이, 관심 사진과 계정이 모두 지워지고 되돌릴 수 없습니다.</p>
        <DeleteAccount />
      </section>
    </main>
  );
}
