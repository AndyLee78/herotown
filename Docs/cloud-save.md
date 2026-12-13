# 클라우드 저장 (2026-11-30)

세이브를 Supabase 계정에 두고 여러 기기에서 이어서 한다. 서버 코드는 없다: 게임이 Supabase에 바로 읽고 쓰고, 행 수준 보안(RLS)이 자기 세이브만 보게 한다.

## 플레이어가 보는 것

- 설정 → "클라우드 저장": 이메일을 넣으면 로그인 메일이 온다. 링크를 그 기기에서 열면 로그인된다(코드 로그인은 아래 4번을 켜야 한다)(비밀번호 없음). Supabase 기본 메일은 한 시간에 몇 통만 보낼 수 있다.
- 로그인하면 5분마다, 그리고 앱을 닫거나 다른 탭으로 갈 때 자동으로 올린다. "지금 저장" 버튼도 있다.
- **충돌:** 다른 기기가 이 기기의 마지막 동기화 뒤에 저장했으면 창이 뜬다. 두 세이브의 마을 레벨·영웅 수·골드·저장 시각·기기를 보여 주고 "클라우드로 이어 하기 / 이 기기 것 유지" 중 하나를 고른다(한 번 더 확인). 고르기 전에는 올리지 않는다.
- 처음 로그인한 두 번째 기기도 이 창을 본다. 그래서 새 기기에서 로그인했다고 기존 세이브가 덮이지 않는다.
- 설정이 비어 있으면(아래 1–5 전) "준비 중"으로만 보이고 아무것도 하지 않는다.

## 처음 한 번 설정 (직접)

1. [supabase.com](https://supabase.com)에서 무료 프로젝트를 만든다.
2. SQL Editor에서 아래를 실행한다.

```sql
create table public.saves (
  user_id uuid primary key references auth.users on delete cascade,
  data text not null,
  summary jsonb not null,
  device_id text not null,
  updated_at timestamptz not null default now()
);
-- Lets signed-in players reach the table through the Data API (needed when
-- "Grant API access to new tables automatically" was left off).
grant select, insert, update, delete on public.saves to authenticated;
alter table public.saves enable row level security;
create policy "own save: read" on public.saves for select using (auth.uid() = user_id);
create policy "own save: insert" on public.saves for insert with check (auth.uid() = user_id);
create policy "own save: update" on public.saves for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own save: delete" on public.saves for delete using (auth.uid() = user_id);
```

3. Authentication → URL Configuration
   - Site URL: `https://andylee78.github.io/herotown/`
   - Redirect URLs에 추가: `https://andylee78.github.io/herotown/`, `http://127.0.0.1:5175/`(테스트용), `com.novelsoft.herotown://login`(안드로이드 앱)
4. (선택) 코드 로그인: Supabase 기본 메일은 템플릿을 바꿀 수 없다. Custom SMTP(예: Resend)를 연결한 뒤 **Magic link or OTP**와 **Confirm signup** 템플릿에 `<p>코드: {{ .Token }}</p>`를 넣고 `src/data/cloud.json`의 `codeLogin`을 `true`로 바꾸면 게임에 코드 입력칸이 나온다. 설치한 앱(특히 iOS)은 메일 링크가 브라우저로 열려 앱에 로그인되지 않으므로 앱 출시 전에는 필요하다. 지금(2026-11-30)은 꺼 두고 링크로만 로그인한다.
5. Project Settings → API Keys의 **Publishable key**와 Data API의 **Project URL**(`/rest/v1/` 없이)을 `src/data/cloud.json`에 넣는다(2026-11-30 설정됨).

예전 안내(같은 내용): Project Settings → API에서 **Project URL**과 **anon(publishable) key**를 `src/data/cloud.json`의 `url`, `anonKey`에 넣는다. 이 키는 공개용이라 저장소에 올려도 된다(권한은 RLS가 막는다). service_role 키는 절대 넣지 않는다.

## Google 로그인 (2026-11-30)

이메일은 Supabase 기본 메일 한도(한 시간에 약 2통, 팀원 주소 위주)에 묶여 공개용으로 쓸 수 없다. Google 로그인을 기본으로 둔다.

1. [Google Cloud Console](https://console.cloud.google.com)에서 프로젝트를 만든다.
2. Google 인증 플랫폼(OAuth 동의 화면): 앱 이름 "영웅의 마을", 지원 이메일, 대상 "외부". 기본 범위(email, profile, openid)만 쓰므로 심사 없이 "앱 게시(프로덕션)"할 수 있다. 테스트 상태로 두면 등록한 테스트 사용자만 로그인된다.
3. 클라이언트 → OAuth 클라이언트 ID 만들기 → 웹 애플리케이션.
   - 승인된 JavaScript 원본: `https://andylee78.github.io`, `http://127.0.0.1:5175`
   - 승인된 리디렉션 URI: `https://mvwezbprkuciutozbaln.supabase.co/auth/v1/callback`
4. 만든 클라이언트 ID와 보안 비밀을 Supabase → Authentication → Sign In / Providers → Google에 넣고 켠다. 보안 비밀은 Supabase에만 둔다(저장소·대화에 넣지 않는다).
5. `src/data/cloud.json`의 `googleLogin`을 `true`로 바꾸면 설정 카드에 "Google로 로그인" 버튼이 나온다.

## 안드로이드 앱의 로그인 (2026-12-13)

- 구글은 앱 안 웹뷰에서의 로그인을 막는다. 그래서 로그인 화면은 휴대폰 브라우저에서 열리고, 끝나면 `com.novelsoft.herotown://login?code=…` 링크로 앱에 돌아온다(PKCE). 이메일 링크도 같은 길로 돌아온다.
- Supabase의 Redirect URLs에 `com.novelsoft.herotown://login`이 없으면 로그인 뒤 웹 게임이 열리고 앱은 로그인되지 않는다.

## 서버가 멈추면

- Supabase 무료 프로젝트는 7일 동안 거의 쓰이지 않으면 멈춘다([안내](https://supabase.com/docs/guides/platform/free-project-pausing)). 멈추기 약 1주 전에 메일이 온다. 대시보드에서 프로젝트를 열고 **Resume project**를 누르면 데이터와 설정 그대로 돌아온다(멈춘 뒤 1년 안).
- 2026-12-13: 서버 주소가 사라져 로그인이 모두 안 됐고, 같은 날 다시 응답했다.
- 서버에 닿지 않으면 게임은 로그인 화면으로 넘어가지 않고 "저장 서버에 연결할 수 없다"고 알린다.

## 개인정보처리방침과 삭제

- `public/privacy.html` → `https://andylee78.github.io/herotown/privacy.html`. Google OAuth 앱 게시에 필요한 개인정보처리방침 URL이다. 홈페이지 URL은 `https://andylee78.github.io/herotown/`.
- 설정 → 클라우드 저장 → "클라우드 세이브 삭제": 클라우드 세이브를 지우고 로그아웃한다(이 기기 세이브는 남는다).
- 설정 → 클라우드 저장 → "계정 삭제"(2026-12-13): 로그인 계정과 클라우드 세이브를 함께 지운다(`saves`는 `on delete cascade`). 아래 함수를 SQL Editor에서 한 번 실행해야 된다. 함수는 부른 사람 자신의 계정만 지운다.
- 웹 안내 주소(플레이 콘솔의 계정 삭제 URL): `https://andylee78.github.io/herotown/delete-account.html`. 로그인할 수 없는 사람은 GitHub 이슈로 요청받아 Supabase → Authentication → Users에서 지운다.

```sql
create or replace function public.delete_account()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from auth.users where id = auth.uid();
$$;
revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
```

## 코드

- `src/ui/cloudSync.ts`: 업로드/충돌 판단(`decide`), 세이브 요약, 기기 id(localStorage `herotown.cloud`).
- `src/ui/supabaseBackend.ts`: Supabase 호출. 설정이 있을 때만 불러온다(번들 분리).
- `src/ui/cloud.ts`: `useCloudSync` 훅. 내려받은 세이브는 `importSave`(체크섬·버전 확인)를 거친다.
- `src/ui/game/cloudScreens.tsx`: 설정 카드, 충돌 창.
- 세이브는 내보내기 파일과 같은 형식(`exportSave`)으로 올린다.

## 아직 없는 것

- Google 로그인(Supabase에서 Google 공급자를 켜면 버튼만 붙이면 된다).
- 모바일 앱의 플랫폼 저장(Play 게임즈·iCloud)은 앱 출시 때 따로.
