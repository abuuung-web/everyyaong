# 배포 안내 (기획자용)

에브리야옹을 인터넷에 올리는 순서입니다. 위에서부터 차례대로 하면 됩니다.

- 계정 만들기와 화면에서 누르는 일은 기획자가 직접 합니다. 비밀번호와 인증번호는 Claude에게 알려 주지 않습니다.
- 명령을 실행하는 일은 Claude Code에 맡깁니다. 각 단계의 "Claude에게 붙여 넣기"를 그대로 복사하면 됩니다.
- 화면의 메뉴 이름은 서비스가 바꿀 수 있습니다. 안 보이면 화면을 찍어 Claude에게 보여 주세요.
- 모두 무료 요금제로 합니다. Cloudflare는 무료 범위에서도 카드 등록을 요구할 수 있습니다.

## 구성

| 맡는 일 | 서비스 | 무료 한도 |
|---|---|---|
| 웹 화면 | Vercel (Hobby) | 비영리·개인 용도 |
| 로그인, 글과 댓글, 채팅 | Supabase (Free) | DB 500MB, 일주일 접속이 없으면 멈춤 |
| 사진 | Cloudflare R2 | 저장 10GB, 내려받기 무료 |
| 카카오 로그인 | 카카오 개발자 콘솔 | 무료 |

## 적어 둘 값

진행하면서 아래 값이 나옵니다. 메모장에 적어 두었다가 6단계에서 Vercel에 넣습니다. **★ 표시는 비밀 값**이라 저장소, 채팅방, 메신저에 올리지 않습니다.

| 이름 | 어디서 나오나 |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | 1단계 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 1단계 |
| `NEXT_PUBLIC_PHOTO_URL` | 4단계 |
| `R2_ACCOUNT_ID` | 4단계 |
| `R2_BUCKET` | 4단계 |
| `R2_ACCESS_KEY_ID` ★ | 4단계 |
| `R2_SECRET_ACCESS_KEY` ★ | 4단계 |

## 1. Supabase 프로젝트 만들기

1. https://supabase.com 에서 가입합니다.
2. 새 프로젝트를 만듭니다. 이름은 `everyyaong`, 지역(Region)은 **Northeast Asia (Seoul)** 을 고릅니다.
3. DB 비밀번호를 정하라고 하면 "Generate"로 만들고 안전한 곳에 적어 둡니다. 2단계에서 한 번 씁니다.
4. 프로젝트가 만들어지면 설정의 API 항목에서 아래 두 값을 적어 둡니다.
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - Publishable key (`sb_publishable_`로 시작) → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
5. 주소창의 `https://supabase.com/dashboard/project/` 뒤에 붙은 글자가 **프로젝트 ID**입니다. 적어 둡니다.

`sb_secret_`로 시작하는 Secret key는 쓰지 않습니다. 어디에도 넣지 마세요.

## 2. DB 표 올리기

Claude에게 붙여 넣기(프로젝트 ID는 1단계에서 적은 값으로 바꿉니다):

```text
에브리야옹 저장소를 최신으로 받고, 운영 Supabase 프로젝트 <프로젝트 ID>에 DB 표를 올려 줘.
아래 세 가지를 순서대로 진행해 줘.
npx supabase login
npx supabase link --project-ref <프로젝트 ID>
npx supabase db push --remote
--remote 를 빼면 운영이 아니라 이 PC의 로컬 DB에 올라가니 꼭 붙여 줘.
로그인 창과 DB 비밀번호 입력은 내가 직접 할게. 끝나면 적용된 마이그레이션 수를 알려 줘.
```

브라우저에 Supabase 로그인 창이 뜨면 허용하고, 터미널이 DB 비밀번호를 물으면 1단계의 비밀번호를 직접 입력합니다.

## 3. Supabase 로그인 설정

Supabase 대시보드의 Authentication에서 합니다.

1. **카카오 켜기**: Sign In / Providers에서 Kakao를 켭니다.
   - REST API Key 칸에 카카오 앱의 REST API 키, Client Secret 칸에 카카오 클라이언트 시크릿을 넣습니다.
   - **Allow users without an email**을 켭니다. (이메일을 받지 않기 때문입니다.)
   - 이 화면에 보이는 **Callback URL**(`https://<프로젝트 ID>.supabase.co/auth/v1/callback`)을 적어 둡니다. 7단계에서 씁니다.
2. **익명 로그인 끄기**: Anonymous sign-ins가 꺼져 있는지 확인합니다. 켜져 있으면 반드시 끕니다.
3. 주소 설정(URL Configuration)은 6단계에서 사이트 주소가 나온 뒤에 합니다.

## 4. Cloudflare R2 사진 저장소 만들기

1. https://dash.cloudflare.com 에서 가입하고 R2를 엽니다. 카드 등록을 요구하면 등록합니다(무료 한도 안에서는 청구되지 않습니다).
2. 버킷을 만듭니다. 이름은 `everyyaong-photos`, 위치는 Asia-Pacific을 고릅니다. → `R2_BUCKET`
3. 버킷의 Settings에서 **공개 주소**를 켭니다.
   - 가장 쉬운 방법은 "Public Development URL"(`https://pub-….r2.dev`)을 켜는 것입니다. 이 주소가 `NEXT_PUBLIC_PHOTO_URL`입니다.
   - 이 주소는 Cloudflare가 시험용으로 안내하는 것이라 접속이 몰리면 느려질 수 있습니다. 정식 운영에서는 도메인을 사서 Custom Domain으로 연결하는 것이 좋습니다. 도메인은 나중에 바꿔도 사진은 그대로입니다.
4. 같은 Settings의 **CORS Policy**에 아래를 붙여 넣습니다. 사이트 주소는 6단계에서 나오니, 지금은 그대로 넣고 6단계 뒤에 고칩니다.

   ```json
   [
     {
       "AllowedOrigins": ["https://여기에-사이트-주소.vercel.app"],
       "AllowedMethods": ["PUT"],
       "AllowedHeaders": ["content-type", "cache-control"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```

5. R2 첫 화면의 **API Tokens**(Manage R2 API Tokens)에서 토큰을 만듭니다.
   - 권한은 **Object Read & Write**, 적용 범위는 `everyyaong-photos` 버킷 하나만 고릅니다.
   - 만들면 Access Key ID와 Secret Access Key가 **한 번만** 보입니다. 바로 적어 둡니다. → `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`
6. R2 첫 화면 오른쪽의 Account ID를 적어 둡니다. → `R2_ACCOUNT_ID`

## 5. GitHub 저장소 공개하기

1. https://github.com/abuuung-web/everyyaong 의 Settings 맨 아래 Danger Zone에서 **Change visibility → Public**을 누릅니다.
2. 공개하면 README의 화면 그림(별명과 고양이 사진)도 누구나 볼 수 있습니다. 괜찮은지 먼저 확인합니다.

비밀 값은 저장소에 들어 있지 않습니다(개발자가 커밋 기록 전체를 확인했습니다).

## 6. Vercel에 올리기

1. https://vercel.com 에서 **GitHub 계정(abuuung-web)으로** 가입합니다. 요금제는 Hobby입니다.
2. Add New → Project에서 `everyyaong` 저장소를 Import 합니다.
3. Environment Variables에 "적어 둘 값" 표의 일곱 가지를 이름과 값 그대로 넣습니다.
4. Deploy를 누릅니다. 몇 분 뒤 `https://….vercel.app` 주소가 나옵니다. 이것이 **사이트 주소**입니다.
5. 사이트 주소가 나왔으니 두 곳을 고칩니다.
   - Cloudflare R2의 CORS Policy에서 `https://여기에-사이트-주소.vercel.app`을 실제 사이트 주소로 바꿉니다. 끝에 `/`는 붙이지 않습니다.
   - Supabase의 Authentication → URL Configuration에서 **Site URL**에 사이트 주소를 넣고, Redirect URLs에도 같은 주소를 추가합니다.

이후에는 개발자가 코드를 올릴 때마다 Vercel이 저절로 다시 배포합니다.

## 7. 카카오 로그인 연결

[카카오 개발자 콘솔](https://developers.kakao.com)의 "에브리야옹" 앱에서 합니다.

1. 카카오 로그인의 Redirect URI에 3단계에서 적어 둔 Callback URL을 **추가**합니다. 로컬용 주소는 지우지 않습니다.
2. 플랫폼(Web)의 사이트 도메인에 사이트 주소를 추가합니다.
3. 동의항목은 닉네임만 켜져 있으면 됩니다.

## 8. 확인하기

휴대폰으로 사이트 주소를 열고 아래를 차례로 해 봅니다.

1. 카카오로 로그인이 된다.
2. 사진을 한 장 올리면 지도와 사진 탭에 보인다.
3. 올린 글을 지우면 사라진다.

안 되는 것이 있으면 화면을 찍어 개발자에게 보내 주세요. 사진만 안 올라가면 4단계의 CORS 주소와 6단계의 R2 값을 먼저 확인합니다.

## 9. 관리자 지정

관리자로 쓸 계정으로 사이트에 한 번 로그인한 뒤, Supabase 대시보드의 SQL Editor에서 아래를 실행합니다. 카카오로 가장 최근에 로그인한 사람이 관리자가 됩니다.

```sql
insert into public.admins
select id from auth.users where raw_app_meta_data->>'provider' = 'kakao'
order by last_sign_in_at desc limit 1
on conflict do nothing;
```

## 10. 공개하기 전에

- **개인정보 처리방침**: 운영자 이름, 문의 이메일, 시행일을 정해 개발자에게 알려 주세요. 지금은 빈칸입니다.
- **방학**: Supabase 무료 요금제는 일주일 동안 접속이 없으면 멈춥니다. 멈추면 대시보드에서 다시 켤 수 있습니다.
- **사용량 확인**: 한 달에 한 번 Cloudflare R2의 저장량과 Supabase의 사용량 화면을 봅니다.

## 이후에 DB가 바뀌면

개발자가 "DB가 바뀌었다"고 알리면 Claude에게 아래를 붙여 넣습니다.

```text
에브리야옹 저장소를 최신으로 받고 npx supabase db push --remote 로 운영 DB에 새 마이그레이션을 올려 줘.
```
