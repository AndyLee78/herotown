# 언어 (2026-12-13)

한국어, 영어, 일본어. 처음에는 기기 언어를 따르고(없으면 영어), 설정 → 언어에서 바꾼다. 고른 언어는 localStorage `locale`에 남는다.

- 글: `src/locales/ko.json`, `en.json`, `ja.json`. 세 파일의 키가 같아야 한다(`locales.test.ts`). **문장을 더하거나 바꾸면 세 언어를 함께 고친다.**
- 목록과 고르는 규칙: `src/ui/languages.ts`. 일본어는 고른 사람만 내려받는다(`src/ui/i18n.ts`).
- 조사 처리(`josa`)는 한국어에만 쓴다.
- **영웅 이름**(2026-12-26부터 화면의 언어로 보인다): 세이브와 `src/core`에서는 언제나 로마자다. 화면에서만 `src/locales/names.ko.json`·`names.ja.json`으로 바꾼다.
  - `App.tsx`의 `game`이 진짜 상태, `save`는 이름만 바꾼 화면용 사본이다(`src/ui/names.ts`의 `withLocalNames`). **저장, 클라우드, 내보내기, `reduce`에는 `game`만 쓴다.** `apply` 안에서 새 상태의 이름을 화면에 띄울 때는 `localNames`를 거친다.
  - 플레이어가 지은 별명은 바꾸지 않는다. 표에 없는 이름은 로마자로 나온다.
  - 가문은 이름으로 구별하므로 한 언어 안에서 두 이름의 표기가 같으면 안 된다. `names.json`에 이름을 더하면 두 표에도 더한다(`names.test.ts`가 둘 다 확인한다).

## 일본어

- 원문은 한국어다. 시스템 글은 だ・である체, 주민과 영웅의 말은 구어체. 영웅 이름에 さん을 붙이지 않고, 성별을 짐작하지 않는다.
- 용어: 영웅의 마을=英雄の村, 가문=家門, 원정=遠征, 출정=出発, 궁극기=奥義, 혈맥=血統, 혈통 시험=血統の試練, 사기=士気, 술자리=宴席, 난이도·티어=難易度, 용맹 훈장=武勇の勲章. 능력치 체력은 体力, 깎이는 체력은 HP.
- 번역은 Claude가 했다. 일본어를 쓰는 사람의 검수는 아직 받지 않았다.
- 제목·버튼 글꼴: M PLUS Rounded 1c ExtraBold(SIL OFL)에서 게임이 쓰는 글자만 남긴 `public/fonts/MPLUSRounded1c-ja.woff2`(약 250KB). `ja.json`에 새 한자가 들어가면 테스트가 실패하니 `tools/subset-ja-font.py`를 다시 돌린다.
- 일본어는 글이 넓어서 목록 줄이 다음 줄로 넘어가게 했다(`styles.css` 끝의 `:lang(ja)`).

## 언어 더하기

1. `ko.json`을 옮긴 새 파일을 만들고 `locales.test.ts`에 넣는다.
2. `languages.ts`의 목록과 `i18n.ts`의 `load`에 넣는다.
3. Jua에 없는 글자를 쓰면 글꼴을 더한다.
4. 앱 이름: `android/app/src/main/res/values-<언어>/strings.xml`.
5. 360px 너비에서 모든 화면을 열어 넘치는 글을 본다.
