# 안드로이드 앱과 애드몹 광고 (2026-12-13)

웹 게임을 Capacitor 9로 감싼 안드로이드 앱이다. 게임 코드는 하나이고, 앱에서만 다른 것은 `src/ui/nativeApp.ts`와 `src/ui/admobAds.ts`에 있다.

## 광고

- 앱: 애드몹 보상형 광고. 광고 하나를 미리 받아 두고, 버튼을 누르면 바로 튼다. 애드몹이 "보상"을 알렸을 때만, 광고가 닫힌 뒤 보상을 준다.
- 끝까지 안 봤거나 광고가 없으면(오프라인 포함) 안내 문구만 나오고 하루 횟수는 줄지 않는다.
- 동의(UMP)가 필요한 지역은 광고 전에 동의 창이 뜬다. 그 지역에서는 설정에 "광고 개인정보 설정"이 보인다. 동의 창 문구는 애드몹 콘솔의 "개인 정보 보호 및 메시지"에서 만들어야 한다.
- 광고 등급은 전체 이용가(`MaxAdContentRating.General`).
- 웹: 아직 가짜 광고(1초 뒤 보상)다.

## 시험 광고와 진짜 광고

| 빌드 | 광고 |
|---|---|
| 시험용(`assembleDebug`) | 항상 구글 시험 광고. 수익 없음 |
| 스토어용(`bundleRelease`, `assembleRelease`) | 진짜 광고 |

- 광고 단위 ID는 `src/data/admob.json`의 `rewarded`, 앱 ID는 `android/app/src/main/res/values/strings.xml`의 `admob_app_id`에 있다. 앱 파일 안에 그대로 들어가는 값이라 비밀이 아니다.
- **자기 앱의 진짜 광고를 직접 보거나 누르면 애드몹 계정이 정지될 수 있다.** 개발에는 시험용 빌드를 쓴다. 스토어용을 자기 휴대폰에서 쓰려면 먼저 애드몹 콘솔 → 설정 → 테스트 기기에 그 휴대폰을 등록한다. 에뮬레이터는 자동으로 테스트 기기다.
- 새 광고 단위는 광고가 나오기까지 시간이 걸릴 수 있고, 앱이 스토어에 연결되어 검토를 받기 전에는 광고가 제한된다.

## 빌드

- Android Studio(`D:\Android Studio`)로 `android` 폴더를 열거나, 명령으로:
  - `npm run android:sync` — 웹 빌드를 앱에 복사
  - `android` 폴더에서 `JAVA_HOME`을 Android Studio의 `jbr`로 두고 `gradlew assembleDebug`(시험용 APK). 스토어용 AAB는 아래 릴리즈 명령으로만 만든다
- 앱 이름(패키지): `com.novelsoft.herotown`. **스토어에 한 번 올리면 바꿀 수 없다.**
- 서명 키: 개발자가 직접 `powershell -ExecutionPolicy Bypass -File tools\make-upload-key.ps1`을 한 번 실행해 만든다. 키는 `D:\Dev\keys\herotown-upload.jks`, 빌드가 읽는 비밀번호는 `android/keystore.properties`(git 제외)에 들어간다. 이미 있으면 덮어쓰지 않는다. 키 파일과 비밀번호는 다른 곳에도 보관한다. 둘 다 저장소·대화에 넣지 않는다.
- **스토어용 파일은 개발자가 릴리즈를 원할 때만 만든다.** 평소 확인은 `assembleDebug`로 한다.
- 릴리즈: `npm run release -- patch`(고침), `minor`(새 기능), `major`(큰 개편). 콘솔에서 가장 높은 버전 번호를 `--above=N`으로 적으면 그보다 큰 번호로 만든다. `--dry`를 붙이면 만들지 않고 결과만 보여 준다. 테스트를 돌리고, 버전 이름과 빌드 번호(`versionCode`)를 올리고, `release/herotown-v<버전>-<빌드 번호>.aab`를 만든다. 실패하면 버전은 그대로다.
- 바뀐 내용: `release/versions.txt`의 `[다음 버전]` 칸에 적어 두면 릴리즈할 때 그 버전의 기록으로 옮겨진다. 비어 있으면 릴리즈하지 않는다.
- 아이콘·시작 화면: `node tools/render-pwa-icons.mjs`. 아이콘에는 "Hero Town" 글자가 들어간다(2026-12-13). 바꾸면 `public/icons/icon-512.png`를 `Docs/store/icon-512.png`로도 복사한다.

## 웹과 다른 점

- 뒤로 가기: 맨 위 창을 닫고, 마을에서는 앱을 내린다.
- 세이브 내보내기: 파일 내려받기 대신 공유 창.
- 세이브는 웹과 따로다. 클라우드 저장(메일 코드 로그인)이나 내보내기·가져오기로 옮긴다.
- 화면 꺼짐 방지(설정, 2027-01-01): 앱은 `KeepAwakePlugin.java`가 창에 화면 유지 표시를 켜고 끈다. 권한은 필요 없다. 웹은 브라우저 기능(Screen Wake Lock)을 쓴다. 자세한 것은 `Docs/idle.md`.
- 기기 알림은 아직 앱에서 안 된다(웹 알림은 웹뷰에서 지원하지 않음).
- 앱 안에서는 서비스 워커를 쓰지 않는다. 업데이트는 스토어로 한다.

## 광고와 업데이트 확인 (2026-12-29)

에뮬레이터(안드로이드 17)에서 시험용 빌드와 구글 시험 광고로 확인했다. 실제 휴대폰과 진짜 광고로는 확인하지 않았다.

- 끝까지 보면 보상을 받고 횟수가 하나 준다.
- 광고 도중 홈으로 나갔다가 아이콘으로 돌아오면 광고가 닫히고 "광고를 끝까지 봐야 보상을 받습니다."가 나온다. 횟수는 그대로이고 버튼도 다시 눌린다.
- 인터넷이 없으면 "지금은 볼 수 있는 광고가 없습니다."가 나온다.
- 2026-12-13 앱 위에 새 앱을 덮어 설치하면 마을이 그대로 이어진다. 같은 확인을 `tests/oldSave.test.ts`가 매번 한다.

## 출시 전에 할 일

- 애드몹 앱·광고 단위 만들기, ID 넣기(2026-12-13에 함). 스토어에 나온 뒤 애드몹에서 앱과 스토어를 연결한다.
- 스토어 글·그림·설문 답안: `Docs/store/listing.md`.
- 계정 삭제: 앱 안 버튼과 `delete-account.html`(2026-12-13). Supabase에 함수를 넣어야 된다(`Docs/cloud-save.md`).
- 플레이 콘솔: 앱 만들기, 개인정보처리방침 `https://andylee78.github.io/herotown/privacy.html`, 데이터 보안(광고 ID·기기 정보는 AdMob이 수집), "광고 포함", 대상 연령, 콘텐츠 등급.
- 아이가 대상 연령에 들어가면 가족 정책을 따라야 하고 광고 설정(`tagForChildDirectedTreatment`)도 바꿔야 한다.
- 애드몹의 app-ads.txt는 스토어에 적은 개발자 웹사이트의 맨 위 주소에 둔다. `andylee78.github.io/app-ads.txt`라면 `andylee78.github.io` 저장소가 따로 있어야 한다.
