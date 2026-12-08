# 궁극기 (2026-12-08)

## 무엇인가
- 직업마다 기술 갈래가 셋 있고, 갈래마다 궁극기가 하나씩 있다. 17개 직업 × 3 = 궁극기 51개.
- 영웅은 궁극기를 **하나만** 배울 수 있다.
- 배우는 조건:
  - 영웅이 Lv30 이상이다.
  - 그 갈래의 세 단계를 모두 배웠다.
  - 궁극기를 아직 배우지 않았다.
- 배우는 곳은 훈련소다(2026-12-08 변경). 처음에는 기술 탭에서 바로 배웠다.
  - 훈련소 자리를 하나 쓰고, 훈련 3번 길이만큼 걸린다. 훈련소 Lv1은 30분, Lv4는 15분이다.
  - 300골드가 든다. 중간에 그만두면 돌려받는다.
  - 배우는 동안 영웅은 바빠서 원정을 나갈 수 없다.
  - 끝났을 때 조건이 깨져 있으면(그 사이 갈래 기술을 잊었으면) 골드를 돌려준다.
  - 광고로 남은 시간을 줄일 수 있다(훈련과 같다).
  - 값은 `ultimates.json`의 `lessonGold`, `lessonSessions`에 있다.
- 궁극기를 잊으려면:
  - 훈련장이 있어야 한다.
  - 기술 잊기와 같은 골드를 낸다.
- 궁극기를 지닌 동안, 그 갈래의 기술은 잊을 수 없다.
- 저장된 궁극기가 조건(직업, 갈래, 레벨)에 맞지 않으면 불러올 때 지운다.
- 영웅이 궁극기를 배울 수 있게 되면 마을 소식 카드가 뜬다. 누르면 그 영웅의 기술 탭이 열린다.

## 전투에서
궁극기는 층마다 한 번 터진다. 층이 바뀌면 다시 쓸 수 있다.

순서는 침묵 확인 다음, 탱커 도발·치유·지원보다 앞이다.

| 종류 | 터지는 때 | 효과 |
|---|---|---|
| strike | 그 층에서 3번째 행동 | 전술이 고르는 적 하나에게 power배 피해(치명 가능). 보스가 아니면 execute 이하 체력일 때 처형 |
| sweep | 3번째 행동 | 모든 적에게 power배 피해 |
| heal | 체력이 45% 미만인 아군이 있거나, raise가 있고 쓰러진 아군이 있을 때 | share만큼 회복. raise는 쓰러진 아군을 그 비율로 일으킴 |
| shield | 보스가 큰 공격을 모으거나, 파티 평균 체력이 80% 미만일 때 | 최대 체력 share만큼 보호막 |
| rally | 3번째 행동 | 그 층 동안 파티 공격·치명·방어 상승. speed는 다른 아군의 게이지를 채움 |

### 덧붙는 효과
- **stun:** 보스가 아닌 적의 행동을 늦춘다.
- **slow:** 적의 게이지를 깎는다.
- **weaken:** 적을 약화한다.
- **burn, dot:** 지속 피해를 준다.
- **cleanse:** 아군의 독, 화상, 저주를 지운다.
- **taunt:** 적의 표적을 자신에게 끈다.
- **guard:** 그 층 동안 받는 피해를 줄인다.

## 숫자 맞추기
- 측정 도구는 `npx tsx tools/ultimates.ts [레벨] [표본] [직업]`이다.
  - 궁극기마다 궁극기가 없을 때와 비교한다.
  - 승률 차이, 남은 체력 차이, 한 번 원정에서 터진 횟수를 보여준다.
- 측정 조건: Lv34, 하늘 유적·천둥 봉우리·마왕 옥좌·공허 균열, 표본 8.
- 처음 값은 거의 효과가 없었다. 그래서 피해를 1.6배로 올렸고, 단일 대상은 다시 1.25배, 보호막은 1.3배로 올렸다.
- rally와 치명 계열은 승률을 +10~21%p 올려서 너무 셌다. 그래서 값을 낮췄다.
- 적을 묶기만 하는 궁극기(hex)는 영웅의 한 턴을 날려 오히려 손해였다. 그래서 power 0.9짜리 sweep으로 바꿨다.
- strike가 보스를 먼저 노리면 손해여서, 전술이 고르는 대상을 치게 했다.
- 최종 결과는 승률 −3 ~ +8%p다. 대부분 표본 잡음 수준이다.

## 목록
| 직업 | 갈래 | 이름 | 종류 | 값 |
|---|---|---|---|---|
| warrior | 1 | 불굴의 방벽 | shield | share 0.26, guard 0.2, taunt |
| warrior | 2 | 전장의 포효 | sweep | weaken, slow, taunt, power 0.9 |
| warrior | 3 | 대지 가르기 | sweep | power 2.9 |
| rogue | 1 | 독안개 | sweep | power 1.3, dot 15, weaken |
| rogue | 2 | 그림자 습격 | strike | power 5.2, stun |
| rogue | 3 | 급소 찌르기 | strike | power 6.4, execute 0.3 |
| archer | 1 | 필살 저격 | strike | power 6.8 |
| archer | 2 | 화살 폭풍 | sweep | power 2.2 |
| archer | 3 | 사냥꾼의 덫 | sweep | slow, weaken, dot 9, power 0.9 |
| mage | 1 | 유성 낙하 | sweep | power 2.6, burn 9 |
| mage | 2 | 빙하 감옥 | sweep | power 1.3, stun, slow |
| mage | 3 | 마력 해방 | rally | attack 0.12, crit 0.03 |
| cleric | 1 | 기적 | heal | share 0.4, raise 0.3 |
| cleric | 2 | 성역 | shield | share 0.33, cleanse |
| cleric | 3 | 심판의 빛 | sweep | power 2.1, weaken |
| bard | 1 | 영웅의 노래 | rally | attack 0.06, speed 0.25 |
| bard | 2 | 안식의 노래 | heal | share 0.3, cleanse |
| bard | 3 | 불협화음 | sweep | weaken, slow, stun, power 0.9 |
| dancer | 1 | 매혹의 춤 | sweep | stun, weaken, power 0.9 |
| dancer | 2 | 칼날 폭풍 | sweep | power 2.4, dot 9 |
| dancer | 3 | 질풍 | rally | speed 0.25, crit 0.03 |
| paladin | 1 | 신성한 방패 | shield | share 0.29, guard 0.13, taunt |
| paladin | 2 | 치유의 손 | heal | share 0.3, cleanse |
| paladin | 3 | 천벌 | strike | power 5.2, stun |
| alchemist | 1 | 만능 영약 | heal | share 0.25, cleanse, attack 0.09 |
| alchemist | 2 | 대폭발 | sweep | power 2.2, burn 12 |
| alchemist | 3 | 강화 영약 | rally | attack 0.05, crit 0.03, speed 0.1 |
| guardian | 1 | 철옹성 | shield | share 0.36, taunt |
| guardian | 2 | 버티기 | shield | share 0.13, guard 0.26 |
| guardian | 3 | 파쇄 | strike | power 4.8, stun, weaken |
| dragoon | 1 | 용린 | shield | share 0.2, guard 0.16, taunt |
| dragoon | 2 | 하늘 내려찍기 | strike | power 6.0 |
| dragoon | 3 | 용의 숨결 | sweep | power 2.1, burn 12 |
| spellblade | 1 | 룬 절단 | strike | power 6.0, weaken |
| spellblade | 2 | 뇌전 폭풍 | sweep | power 1.9, stun |
| spellblade | 3 | 마력 결계 | shield | share 0.26, guard 0.07 |
| tracker | 1 | 사냥 완수 | strike | power 6.4, execute 0.3 |
| tracker | 2 | 가시 덫 | sweep | power 1.4, dot 15, slow |
| tracker | 3 | 몰이 사냥 | rally | crit 0.04, attack 0.03 |
| nightshade | 1 | 깊은 안개 | sweep | slow, weaken, power 0.9 |
| nightshade | 2 | 그림자 처형 | strike | power 7.2, execute 0.35 |
| nightshade | 3 | 칠흑 | sweep | stun, slow, power 0.9 |
| apostle | 1 | 새벽의 기적 | heal | share 0.45, raise 0.35 |
| apostle | 2 | 빛의 장막 | shield | share 0.39, cleanse |
| apostle | 3 | 태양의 창 | sweep | power 2.2, stun |
| druid | 1 | 재탄생 | heal | share 0.35, raise 0.4 |
| druid | 2 | 나무껍질 갑옷 | shield | share 0.26, guard 0.13 |
| druid | 3 | 휘감는 덩굴 | sweep | slow, dot 12, weaken, power 0.9 |
| bladesinger | 1 | 전투 찬가 | rally | attack 0.08, speed 0.2 |
| bladesinger | 2 | 검무 | sweep | power 2.6 |
| bladesinger | 3 | 메아리 | sweep | weaken, stun, power 0.9 |
