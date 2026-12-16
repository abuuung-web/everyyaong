# 에브리야옹 (everyyaong)

전북대학교 고양이를 찍어 올리고 지도에서 함께 보는 모바일 웹앱입니다.

| 지도 | 사진 |
|---|---|
| <img src="docs/screen-map.jpg" alt="건물마다 고양이 사진이 놓인 캠퍼스 지도" width="280"> | <img src="docs/screen-photos.jpg" alt="고양이 사진과 한마디, 태그가 나오는 사진 목록" width="280"> |

화면 속 고양이는 개발용 샘플 그림입니다.

## Windows에서 테스트하기 (기획자용)

Claude Code를 열고 아래 글을 그대로 복사해 붙여 넣습니다. 설치부터 앱이 열릴 때까지 Claude가 진행합니다.

```text
에브리야옹 앱을 이 Windows PC에서 테스트하고 싶어. 나는 개발자가 아니니 쉬운 한국어로 안내하고, 명령은 네가 직접 실행해 줘.

1. 저장소 https://github.com/abuuung-web/everyyaong 를 준비해 줘. 이미 받은 폴더가 있으면 새로 받지 말고 git pull --rebase 로 최신 코드를 받아. 저장하지 않은 변경이 있으면 지우지 말고 나에게 먼저 물어봐.
2. README.md와 AGENTS.md를 읽어 줘.
3. Node.js 22.18 이상과 Docker Desktop이 있는지 확인해 줘. 없으면 무엇을 왜 설치하는지 알려주고, 내가 허락하면 설치해 줘. 관리자 승인이나 재시작처럼 내가 직접 해야 하는 일은 하나씩 알려주고 기다려 줘.
4. Docker Desktop이 켜진 것을 확인한 뒤 npm install, npm run db 를 차례로 실행해 줘. 처음에는 내려받을 것이 많아 오래 걸릴 수 있어. 전에 받은 DB가 있으면 npx supabase migration up 도 실행해 줘.
5. .env.local 이 없으면 npx supabase status 의 API URL과 Publishable key로 만들어 줘. 변수 이름은 README에 있어. BOM 없는 UTF-8로 저장하고, secret key는 넣지 마.
6. DB에 글이 하나도 없을 때만 npm run seed 로 샘플 고양이를 넣어 줘.
7. npm run dev 를 켜 둔 채 브라우저에서 http://localhost:3000 을 열고, 지도에 고양이가 보이는지 네가 먼저 확인해 줘.
8. 다 되면 아래 테스트를 하나씩 안내해 줘. 로그인은 "테스트 로그인 (개발용)" 버튼을 쓰면 돼.
   - 지도에서 고양이를 눌러 글 보기
   - 건물과 사진 탭에서 "중도", "#낮잠" 검색하기
   - 사진을 여러 장 골라 태그와 함께 올리기
   - 좋아요, 관심 저장, 댓글 달기
   - 내가 올린 글 지우기

오류가 나면 원인을 설명하고 해결해 줘. 코드를 고쳐야 하면 먼저 물어보고, 내가 말하기 전에는 커밋하거나 푸시하지 마. 비밀번호나 키는 채팅에 보여주지 마.
```

다음에 다시 켤 때는 이렇게 말하면 됩니다.

```text
에브리야옹 최신 코드를 받아서 테스트할 수 있게 켜 줘. Docker Desktop이 꺼져 있으면 알려줘. DB에 새로 적용할 변경이 있으면 적용하고, http://localhost:3000 이 열리는지 확인해 줘.
```

알아둘 점
- 글과 사진은 이 PC에만 저장됩니다. 개발자 PC의 글은 보이지 않고, 여기서 올린 글도 다른 사람에게 보이지 않습니다.
- 카카오 로그인은 키를 따로 받아야 됩니다([설정](#카카오-로그인)). 키가 없어도 테스트 로그인으로 모든 이용자 기능을 쓸 수 있습니다.
- [휴대폰에서 보기](#휴대폰에서-보기)는 Mac에서만 확인했습니다. Windows에서는 브라우저 창을 좁혀 휴대폰 크기로 봅니다.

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
