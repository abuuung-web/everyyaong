# 에브리야옹 (everyyaong)

전북대학교 고양이를 찍어 올리고 지도에서 함께 보는 모바일 웹앱입니다.

## 실행

Node.js 22.18 이상과 Docker가 필요합니다.

```bash
npm install
npm run db    # 로컬 Supabase (Docker 필요)
npm run seed  # 샘플 글 (선택)
npm run dev
```

`.env.local`에는 `npx supabase status`에 나오는 값을 넣습니다.

```
NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

## 휴대폰에서 보기

`npm run dev`를 켠 채로 다른 터미널에서 `npm run phone`을 실행하고, 같은 와이파이의 휴대폰에서 나오는 주소를 엽니다. 직접 만든 인증서라 처음 한 번 휴대폰에 설치해야 합니다.

- 아이폰: `.certs/everyyaong-phone.crt`를 AirDrop으로 보낸 뒤, 설정 > 일반 > VPN 및 기기 관리에서 설치하고, 설정 > 일반 > 정보 > 인증서 신뢰 설정에서 "Everyyaong Dev"를 켭니다.
- 컴퓨터의 와이파이 주소가 바뀌거나 90일이 지나면 `.certs` 폴더를 지우고 다시 실행해 새 인증서를 설치합니다. 테스트가 끝나면 휴대폰에서 프로파일을 삭제합니다.

휴대폰에서 카카오 로그인을 쓰려면 카카오 개발자 콘솔의 리다이렉트 URI에 `https://<컴퓨터 와이파이 주소>:3443/supabase/auth/v1/callback`을 추가합니다. 등록하기 전에는 테스트 로그인을 씁니다.

## 카카오 로그인

카카오 앱 "에브리야옹"은 로컬용으로 1~3번 설정을 마쳤습니다. 새 PC에서는 키를 전달받아 4번만 하면 됩니다.

1. [카카오 개발자 콘솔](https://developers.kakao.com)에서 앱을 만듭니다.
2. 앱 > 플랫폼 키 > REST API 키에서 카카오 로그인 리다이렉트 URI에 `http://localhost:54321/auth/v1/callback`을 넣고, 클라이언트 시크릿을 켭니다.
3. 카카오 로그인을 ON으로 바꾸고, 동의항목에서 **닉네임**을 켭니다. 이메일은 쓰지 않습니다.
4. `supabase/.env`에 `KAKAO_CLIENT_ID`(REST API 키)와 `KAKAO_CLIENT_SECRET`을 넣고 `npx supabase stop && npm run db`로 다시 켭니다.

운영 Supabase에서는 카카오의 "Allow users without an email"을 켜고, **익명 로그인은 반드시 끕니다**(로컬 테스트 로그인 전용).

## 관리자 지정

관리자는 앱에서 지정할 수 없고 SQL로만 추가합니다. 먼저 그 계정으로 앱에 한 번 로그인한 뒤, 로컬에서는 아래 명령을 실행합니다. 카카오로 가장 최근에 로그인한 사람이 관리자가 됩니다.

```bash
docker exec supabase_db_everyyaong psql -U postgres -c "insert into public.admins select id from auth.users where raw_app_meta_data->>'provider' = 'kakao' order by last_sign_in_at desc limit 1 on conflict do nothing"
```

이미 받아둔 DB에 새 마이그레이션을 적용할 때는 `npx supabase migration up`을 실행합니다.

## 건물 데이터 (`lib/buildings.json`)

- 이름과 번호: [전북대학교 캠퍼스 지도](https://www.jbnu.ac.kr/web/intro/campus/sub02.do) (2026년 11월판). 캠퍼스 밖의 평생교육원은 제외했습니다.
- 좌표: © OpenStreetMap contributors (ODbL)
- `approx: true`: OpenStreetMap에 없어 공식 그림지도의 위치로 추정한 좌표입니다. 현장 확인이 필요합니다.

## 진행 상황

- [x] 1단계: 지도, 건물 목록, 사진 피드, 올리기 화면
- [x] 2단계: 글·사진·좋아요·삭제 저장과 권한 규칙
- [x] 2단계: 카카오 로그인(로컬에서 실제 계정으로 확인). 배포할 때 운영용 리다이렉트 URI를 추가해야 합니다.
- [x] 3단계: 신고(3명 이상이면 자동 숨김), 관리자 화면, 외형 분류 제안과 좋아요
- [x] 사용성 개선: 건물 별명 검색, 쓰던 내용 보존, 로그인 후 이어서 올리기, 뒤로 가기, 글 공유 링크, 올린 사람 이름
- [x] 관심 고양이, 사진 여러 장(5장까지), 해시태그, 한마디·태그 검색, 댓글과 댓글 신고
- [x] 4단계 준비: 사진 전송량 줄이기, 공유 미리보기, 개인정보 처리방침 초안, 회원 탈퇴
- [ ] 4단계: Vercel과 운영 Supabase 배포([순서](DEPLOY.md)), 소수 시범 운영

아직 확인하지 못한 것: 실제 휴대폰에서의 동작, "내 위치" 버튼, 추정 좌표 14곳(`approx: true`).

## 결정한 것

- 보기는 로그인 없이 누구나, 올리기와 좋아요는 간편 로그인 후에 합니다. 전북대 이메일 인증은 하지 않습니다.
- 글에 올린 사람 이름을 표시합니다. 카카오 닉네임은 실명일 수 있어 제안만 하고, 올릴 때 본인이 정한 이름(`profiles`)을 씁니다. 계정 식별자는 공개하지 않고, 공개 조회는 DB의 `feed` 뷰로만 합니다.
- 건물은 학생들이 부르는 이름으로도 찾습니다. 별명은 `lib/searchBuildings.ts`에 추가합니다.
- 고양이는 글 하나로 봅니다. 관심 저장, 댓글, 태그가 모두 글에 붙습니다.
- 검색은 화면에 불러온 최근 글 500개 안에서 합니다. 글이 더 쌓이면 DB 검색으로 바꿔야 합니다.
- 댓글은 쓴 사람과 관리자가 지울 수 있습니다. 글처럼 3명 이상이 신고하면 자동으로 숨기고, 관리자 화면에서 확인합니다.
- 건강 상태는 미리 골라 두지 않고, "잘 모르겠어요"를 고를 수 있습니다.
- 고양이를 해치는 데 쓰일 수 있어 정확한 좌표 대신 건물 단위로만 보여줍니다. 사진의 위치 정보는 올릴 때 지워집니다.
- 외형 분류는 10종으로 시작합니다. 누구나 새 이름을 제안하고 좋아요를 누를 수 있고, 관리자가 승인하면 정식 분류가 됩니다. 목록은 DB의 `coats` 테이블에 있습니다.
- 신고한 사람이 누구인지는 관리자 화면에도 나오지 않습니다. 관리자가 "문제 없음"으로 처리하면 그 전의 신고는 세지 않습니다.
- 고양이별 프로필은 같은 고양이인지 가리기 어려워 나중으로 미뤘습니다.
- 지도는 OpenStreetMap 기본 타일입니다. 이용자가 늘면 타일 제공 서비스를 바꿔야 합니다.

## 함께 작업하기

- 별도 브랜치 없이 `main`에서 바로 작업합니다. 시작할 때와 푸시하기 전에 `git pull --rebase`로 최신 내용을 받습니다.
- `.env.local`과 `supabase/.env`는 커밋하지 않습니다.
