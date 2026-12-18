// 로컬 Supabase에 샘플 글을 넣는다. 실행: npm run seed
import { execSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { catPicture } from "../lib/catPicture.ts";

// [건물, 외형, 이름, 건강, 먹이, 한마디, 몇 분 전, 태그]
const SAMPLES = [
  ["17-2", "치즈", "박물관 고양이", "건강해 보여요", true, "박물관 계단에서 햇볕 쬐는 중. 사람이 지나가도 안 비켜요.", 12, ["식빵", "낮잠"]],
  ["14-1", "턱시도", "인문대 1호관 고양이", "건강해 보여요", false, "오늘도 정장 차림으로 등교 완료", 48, ["개냥이"]],
  ["16-1", "고등어", "", "조금 걱정돼요", true, "도서관 앞인데 눈곱이 많이 껴 있어요.", 95, ["눈병"]],
  ["1-37", "삼색이", "문회루 마님", "건강해 보여요", false, "연못 물고기만 한참 구경하다 갔어요", 180, ["물멍"]],
  ["1-9", "젖소", "", "건강해 보여요", true, "후생관 앞에서 밥 기다리는 애 줬어요", 260, ["밥냥이"]],
  ["8-1", "올블랙", "", "다친 것 같아요", false, "왼쪽 앞발을 살짝 절어요. 보신 분 계세요?", 390, ["절뚝이"]],
  ["17-2", "치즈화이트", "", "건강해 보여요", false, "박물관 고양이 옆에 새 친구가 생겼어요", 600, ["낮잠", "새친구"]],
  ["3-0", "카오스", "", "건강해 보여요", true, "농대 본부 화단 안쪽에 자주 있어요", 1500, ["숨바꼭질"]],
  ["13-1", "올화이트", "예대 눈송이", "건강해 보여요", false, "흰 벽 앞이라 처음엔 못 봤어요", 2100, ["낮잠"]],
  ["2-1", "고등어화이트", "", "건강해 보여요", true, "공대 시험 기간을 함께 버티는 중", 3200, ["시험기간"]],
  ["1-37", "치즈", "", "건강해 보여요", false, "광장 한가운데에서 식빵 굽는 중", 4400, ["식빵"]],
];

// Windows의 npx는 npx.cmd라서 셸을 거쳐야 실행된다.
const env = JSON.parse(execSync("npx supabase status -o json", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
const admin = createClient(env.API_URL, env.SECRET_KEY, { auth: { persistSession: false } });

function check({ data, error }) {
  if (error) throw error;
  return data;
}

const { user } = check(await admin.auth.admin.createUser({ email: `seed-${randomUUID()}@example.test` }));
for (const [building_id, coat, cat_name, health, fed, caption, minutes, tags] of SAMPLES) {
  const svg = decodeURIComponent(catPicture(coat).split(",").slice(1).join(","));
  const photo_path = `${randomUUID()}.jpg`;
  const jpeg = await sharp(Buffer.from(svg)).resize(1080).jpeg({ quality: 85 }).toBuffer();
  const thumb = await sharp(jpeg).resize(240).jpeg({ quality: 70 }).toBuffer();
  check(await admin.storage.from("photos").upload(photo_path, jpeg, { contentType: "image/jpeg" }));
  check(await admin.storage.from("photos").upload(photo_path.replace(".jpg", "_s.jpg"), thumb, { contentType: "image/jpeg" }));
  check(
    await admin.from("posts").insert({
      user_id: user.id, photo_paths: [photo_path], building_id, coat, cat_name, health, fed, caption, tags,
      created_at: new Date(Date.now() - minutes * 60_000).toISOString(),
    }),
  );
}
console.log(`샘플 ${SAMPLES.length}건을 넣었습니다.`);
