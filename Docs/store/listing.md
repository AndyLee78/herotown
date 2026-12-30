# 플레이스토어 등록 자료 (2026-12-13)

아래 상자 안의 글을 플레이 콘솔에 그대로 붙여 넣는다. 그림은 이 폴더에 있다.

| 콘솔 칸 | 파일 |
|---|---|
| 앱 아이콘 (512×512) | `icon-512.png` |
| 그래픽 이미지 (1024×500) | `ko/feature-1024x500.png`, `en/feature-1024x500.png`, `ja/feature-1024x500.png` |
| 휴대전화 스크린샷 (1080×1920) | `ko/1-village.jpg` … `ko/7-smith.jpg`, 영어는 `en/`, 일본어는 `ja/` |

스크린샷은 시험용 세이브로 찍은 실제 게임 화면이다(2026-12-29에 다시 찍음). 다시 찍으려면 `npm run build` 뒤에 `node tools/store-shots.mjs <세이브 파일>`. 따로 연 빈 브라우저에서 찍으므로 하던 게임의 세이브는 건드리지 않는다. 화면마다 보여 줄 곳은 `tools/store-scenes.mjs`에 있다.

## 한국어 (기본 언어)

### 앱 이름

```
영웅의 마을
```

### 간단한 설명

```
빈터에 마을을 세우고 영웅을 키워 던전으로. 세대를 이어 가는 마을 경영 RPG
```

### 자세한 설명

```
작은 빈터의 영주가 되어 마을을 세우고, 찾아온 방랑자를 영웅으로 키우세요.
영웅은 나이를 먹고, 결혼하고, 아이를 낳습니다. 한 세대가 은퇴하면 다음 세대가 마을을 이어 갑니다.

■ 마을 키우기
여관, 대장간, 신전, 훈련소, 시장, 온천까지 건물을 하나씩 세우고 넓혀 갑니다. 귀여운 블록 모양의 3D 마을에서 영웅들이 걸어 다니며 이야기를 나눕니다.

■ 숨은 원석 찾기
여관에 찾아온 손님과 면담해 잠재력과 특성을 알아보세요. 영웅마다 능력치, 적성, 성격이 다릅니다.

■ 파티를 꾸려 던전으로
17가지 직업으로 5인 파티를 짜고 20단계 난이도, 56곳의 던전에 도전합니다. 함정, 독, 저주처럼 던전마다 다른 위험을 미리 살피고 장비와 물약을 준비하세요. 전투는 자동으로 진행되고, 끝난 뒤 다시 볼 수 있습니다.

■ 패배에서 배우기
왜 졌는지 원정 기록이 알려 줍니다. 편성, 장비, 기술을 바꿔 다시 도전하세요.

■ 가문과 세대
영웅을 맺어 주고 가문을 세우세요. 부모의 재능을 물려받은 아이가 자라 더 깊은 던전의 열쇠가 됩니다.

■ 내 속도대로
자동 출정을 맡겨 두면 게임을 닫아도 최대 12시간까지 마을이 돌아갑니다. 서버에 접속하지 않아도 즐길 수 있는 싱글 플레이 게임입니다.

■ 광고 안내
돈을 내고 사는 아이템이 없습니다. 광고는 보상을 받고 싶을 때 직접 눌러서 볼 때만 나옵니다.

■ 저장
게임은 기기에 저장됩니다. 원하면 로그인해서 클라우드에 저장하고 다른 기기에서 이어 할 수 있습니다.
```

## 영어

### App name

```
Hero Town
```

### Short description

```
Build a town, raise heroes and lead their families through the generations.
```

### Full description

```
Become the lord of a small clearing. Build a town, hire the wanderers who visit and raise them into heroes.
Heroes grow older, marry and have children. When one generation retires, the next carries the town on.

■ Grow your town
Put up an inn, a smithy, a temple, a training ground, a market and even a hot spring, one building at a time. Your heroes stroll and chat in a charming blocky 3D town.

■ Find hidden talent
Interview the guests at your inn to learn their potential and traits. Every hero has their own stats, aptitudes and personality.

■ Take a party into the dungeon
Choose from 17 classes, form a party of five and face 56 dungeons across 20 tiers. Scout each dungeon's dangers, such as traps, venom and curses, then pack the right gear and potions. Battles play out on their own, and you can watch them again afterwards.

■ Learn from defeat
The chronicle shows why a party fell. Change your line-up, gear or skills and try again.

■ Families and generations
Match couples and found houses. Children who inherit their parents' gifts grow up to open the way to deeper dungeons.

■ Play at your own pace
Set up automatic expeditions and the town keeps going for up to 12 hours while the game is closed. It is a single-player game that also works offline.

■ About ads
There is nothing to buy with real money. Ads play only when you tap to watch one for a reward.

■ Saving
The game saves on your device. If you like, sign in to keep a cloud save and continue on another device.
```

## 일본어

### 앱 이름

```
英雄の村
```

### 간단한 설명

```
更地に村を築き、英雄を育ててダンジョンへ。世代を受け継ぐ村づくりRPG
```

### 자세한 설명

```
小さな更地の領主となって村を築き、訪れる旅人を英雄に育てましょう。
英雄は年を取り、結婚し、子を授かります。ひとつの世代が引退すると、次の世代が村を受け継ぎます。

■ 村を育てる
宿屋、鍛冶屋、神殿、訓練所、市場、温泉まで、建物をひとつずつ建てて広げていきます。かわいいブロック調の3Dの村で、英雄たちが歩き回り、おしゃべりをします。

■ 隠れた原石を見つける
宿屋を訪れた客と面談し、潜在力と特性を見抜きましょう。能力値、適性、性格は英雄ごとに違います。

■ パーティを組んでダンジョンへ
17の職業から5人パーティを組み、20段階の難易度、56か所のダンジョンに挑みます。罠、毒、呪いなど、ダンジョンごとに違う危険を調べ、装備と薬を準備しましょう。戦闘は自動で進み、終わったあとに見返せます。

■ 敗北から学ぶ
なぜ負けたのかを遠征記録が教えてくれます。編成、装備、スキルを変えて再挑戦しましょう。

■ 家門と世代
英雄の縁を結び、家門を興しましょう。親の才能を受け継いだ子が育ち、より深いダンジョンへの鍵となります。

■ 自分のペースで
自動出発を設定しておけば、ゲームを閉じていても最大12時間まで村が動き続けます。オフラインでも遊べる一人用ゲームです。

■ 広告について
お金で買うアイテムはありません。広告は、報酬がほしいときに自分で押した場合にだけ流れます。

■ セーブ
ゲームは端末に保存されます。ログインすればクラウドにも保存でき、ほかの端末で続きから遊べます。
```

## 스토어 설정

- 앱 또는 게임: **게임** / 카테고리: **롤플레잉** (다른 후보: 시뮬레이션)
- 무료. 무료로 출시하면 유료로 바꿀 수 없다.
- 연락처 이메일: 스토어에 **공개된다**. 개인 메일 대신 게임용 메일을 쓰는 편이 좋다.
- 계정 삭제 URL: `https://andylee78.github.io/herotown/delete-account.html`
- 개인정보처리방침: `https://andylee78.github.io/herotown/privacy.html`

## 앱 콘텐츠 설문 답안 (초안)

콘솔의 질문 문구는 바뀔 수 있다. 제출하기 전에 개발자가 읽고 확정한다.

| 항목 | 답 |
|---|---|
| 광고 | 예, 광고가 있음 |
| 앱 액세스 권한 | 로그인 없이 모든 게임 기능을 쓸 수 있음. 로그인은 클라우드 저장에만 쓰는 선택 기능 |
| 광고 ID | 사용함. 목적: 광고 |
| 뉴스·정부·금융·건강 앱 | 아니요 |
| 대상 연령 | **개발자가 정한다.** 추천은 만 13세 이상. 13세 미만을 넣으면 가족 정책 대상이 되고 광고 설정을 바꿔야 한다 |

### 콘텐츠 등급

- 폭력: 있음. 블록 모양 캐릭터의 판타지 전투. 영웅이 쓰러지거나 죽을 수 있다.
- 술: 나옴. 선술집에서 영웅들이 함께 술을 마신다.
- 성적 내용: 없음. 결혼과 출산은 글과 짧은 장면으로만 나온다.
- 욕설, 약물, 혐오: 없음.
- 도박: 실제 돈을 거는 것은 없음. 행운의 분수에서 낮은 확률로 게임 골드가 많이 나온다(무료이고 살 수 없음).
- 사용자끼리 대화, 위치 공유, 디지털 상품 구매: 없음.

### 데이터 보안

수집·공유 여부: **예**. 전송 중 암호화: **예**.

| 데이터 | 누가 | 수집/공유 | 필수 여부 | 목적 |
|---|---|---|---|---|
| 대략적인 위치(IP 주소) | AdMob | 수집·공유 | 필수 | 광고, 분석, 사기 방지 |
| 앱 상호작용(실행, 누르기, 광고 시청) | AdMob | 수집·공유 | 필수 | 광고, 분석, 사기 방지 |
| 비정상 종료 로그·진단 | AdMob | 수집·공유 | 필수 | 광고, 분석, 사기 방지 |
| 기기 또는 기타 ID(광고 ID 등, 클라우드 세이브의 기기 구분 번호) | AdMob, 클라우드 저장 | 수집·공유 | 필수 | 광고, 분석, 사기 방지, 앱 기능(수집만) |
| 이메일 주소, 사용자 ID, 이름 | 클라우드 저장 로그인 | 수집 | 선택 | 계정 관리, 앱 기능 |
| 사진(구글 프로필 사진) | 클라우드 저장 로그인 | 수집 | 선택 | 계정 관리 |
| 게임 세이브(앱 활동의 기타 작업) | 클라우드 저장 | 수집 | 선택 | 앱 기능 |

AdMob 항목은 [구글의 Next-Gen SDK 안내](https://developers.google.com/admob/android/next-gen/privacy/play-data-disclosure)와 대조했다(2026-12-30). 계정 만들기 방법은 구글 로그인(OAuth)과 이메일 링크(사용자 이름 및 기타 인증) 두 가지다.

## 출시 전에 남은 일

- **계정 삭제**: 앱 안 기능과 웹 주소가 둘 다 있어야 한다([구글 안내](https://support.google.com/googleplay/android-developer/answer/13327111)). 만들었다(2026-12-13). 콘솔의 계정 삭제 URL: `https://andylee78.github.io/herotown/delete-account.html`. 세이브만 지우는 방법도 같은 페이지에 있다.
- **비공개 테스트**: 2023년 11월 13일 뒤에 만든 개인 개발자 계정은 12명 이상이 14일 동안 계속 참여해야 정식 출시를 신청할 수 있다([구글 안내](https://support.google.com/googleplay/android-developer/answer/14151465)).

## 파일로 가져오기와 동영상 (2026-12-13)

- `translations.txt`: 콘솔의 "AI로 번역 가져오기"에 올리는 파일. 위의 세 언어 글과 같아야 하니, 글을 고치면 함께 고친다.
- `en/promo.mp4`, `ko/promo.mp4`, `ja/promo.mp4`: 홍보 동영상(1920×1080, 29초). 게임 화면만 썼고, 음악은 이 게임용으로 직접 만든 것이다. git에는 넣지 않는다.
- 스토어에는 파일이 아니라 YouTube 주소를 넣는다. 공개 또는 일부 공개, 연령 제한 없음, 퍼가기 허용, 수익 창출(광고) 끔.
- `en/promo.srt`, `ko/promo.srt`, `ja/promo.srt`: YouTube 자막 파일. 영어 영상 하나만 올릴 때 한국어와 일본어를 자막으로 더한다.

## 자동 등록 도구 (2026-12-29)

`D:\Dev\PlayStoreUpload`의 도구가 이 폴더의 `translations.txt`, `release-notes.txt`, 그림을 검사하고 콘솔에 넣는다. 쓰는 법은 그 폴더의 `안내.md`.

- `release-notes.txt`: 스토어에 나가는 변경 내용. 언어마다 500자까지. 지금은 정식 출시용 글이다.
- 2026-12-29에 숫자를 게임 데이터와 비교했다: 직업 17가지, 던전 56곳, 난이도 20단계, 5인 파티, 최대 12시간 모두 맞다.
- 콘솔 상태(2026-12-29): 앱과 첫 파일이 올라가 있고 비공개 테스트가 끝났다. 12월 28일에 프로덕션 액세스를 신청해 구글이 검토 중이다. 콘솔의 버전은 1.0(번호 1) 하나이고, 출시용으로 1.1.0(번호 2)을 만들어 두었다. 2026-12-30에 프로덕션 승인이 났고, 1.1.0을 내부 테스트 초안으로, 새 스크린샷과 아이콘을 스토어 정보에 넣었다. 같은 날 프로덕션 1.1.0과 데이터 보안 답변을 심사에 제출했다. 관리형 게시를 켜 두어, 심사를 통과한 뒤 콘솔에서 직접 게시를 눌러야 공개된다. 2026-12-30에 심사를 통과했고, 같은 날 사용자가 게시를 눌렀다(177개 나라, 한국 포함). 스토어 페이지가 한국·미국·일본에서 1.1.0으로 열린 것을 확인했다. 다음은 애드몹에서 스토어 앱 연결이다.
- 데이터 보안: `data-safety.csv`는 2026-12-30에 콘솔에서 내보낸 답변, `data-safety-new.csv`는 빠진 17칸(프로필 사진, 분석 목적, 기기 번호의 앱 기능, 이메일 로그인)을 채운 것이다. 콘솔의 "CSV에서 가져오기"로 넣었다.
