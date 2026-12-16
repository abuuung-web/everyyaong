# 배포 순서 (Vercel + Supabase)

계정은 저장소 주인(기획자) 이름으로 만듭니다. 비밀번호, 시크릿, 키는 채팅이나 저장소에 남기지 않습니다.

## 1. Supabase (데이터, 로그인, 사진)

1. [supabase.com](https://supabase.com)에서 새 프로젝트를 만듭니다. 지역은 **Seoul (ap-northeast-2)**. 처리방침에 서울이라고 적어 두었습니다.
2. 프로젝트 폴더에서 표와 권한 규칙을 올립니다. `<ref>`는 프로젝트 주소의 앞부분입니다.

   ```bash
   npx supabase login
   ```

   ```bash
   npx supabase link --project-ref <ref>
   ```

   ```bash
   npx supabase db push
   ```

   `supabase config push`는 쓰지 않습니다. 개발용 설정(테스트 로그인)이 운영에 올라갑니다. `npm run seed`도 로컬 전용입니다.
3. Authentication 설정
   - **Anonymous sign-ins: 끔** (켜져 있으면 누구나 로그인 없이 글을 쓸 수 있습니다)
   - Email: 끔
   - Kakao: 켬. REST API 키와 클라이언트 시크릿을 넣고 **Allow users without an email**을 켭니다.

## 2. Vercel (화면)

1. [vercel.com](https://vercel.com)에 저장소 주인의 깃허브 계정으로 가입하고 `everyyaong` 저장소를 가져옵니다.
   무료(Hobby) 계정은 **비공개 저장소에서 계정 주인이 만든 커밋만** 배포합니다. 다른 사람의 커밋은 막히므로 배포 전에 저장소를 공개로 바꾸거나, Vercel Pro를 씁니다. ([Vercel 안내](https://vercel.com/docs/deployments/troubleshoot-project-collaboration))
2. 환경 변수 두 개를 넣고 배포합니다. 값은 Supabase 프로젝트의 API 설정에 있습니다.
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (공개용 키. secret 키를 넣으면 안 됩니다)
3. 이후에는 `main`에 푸시할 때마다 자동으로 배포됩니다. DB 변경이 있으면 **푸시하기 전에** `npx supabase db push`를 먼저 합니다.

## 3. 주소 연결

1. Supabase > Authentication > URL Configuration: Site URL과 Redirect URLs에 `https://<배포 주소>`를 넣습니다.
2. 카카오 개발자 콘솔 > 플랫폼 키 > REST API 키: 카카오 로그인 리다이렉트 URI에 `https://<ref>.supabase.co/auth/v1/callback`을 추가합니다.

## 4. 공개하기 전 확인

- [ ] `app/privacy/page.tsx`의 운영자 이름, 문의 이메일, 시행일을 채우고 내용을 검토
- [ ] 아래 결과에서 `anonymous_users`와 `email`이 `false`, `kakao`가 `true`

  ```bash
  curl -s "https://<ref>.supabase.co/auth/v1/settings" -H "apikey: <공개용 키>"
  ```

- [ ] 휴대폰에서 카카오 로그인, 사진 올리기, 댓글, 관심, 신고, 탈퇴
- [ ] 카카오톡에 글 링크를 보내 사진 미리보기 확인
- [ ] 관리자 지정 (README의 SQL을 Supabase SQL Editor에서 실행)

## 무료 한도

Supabase 무료는 사진 저장 1GB, 전송 월 5GB(캐시 5GB 별도)이고 일주일 동안 쓰지 않으면 멈춥니다. Vercel 무료는 비상업 용도만 되고 한도를 넘으면 멈출 수 있습니다. 첫 주에는 두 곳의 Usage 화면을 매일 봅니다.
