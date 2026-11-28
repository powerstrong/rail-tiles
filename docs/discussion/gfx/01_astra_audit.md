# rail-tiles 그래픽 품질 감사와 개선 설계

작성일: 2026-11-28 · 작업 트리: `/data/projects/rt_gfx/wt` · 대상 브랜치: `feat/gfx`

**결론: 기존의 명료한 벡터 퍼즐 위에 ‘들꽃 종이극장’이라는 하나의 그림책 세계를 입힌다.** 체감 개선이 가장 큰 곳은 타이틀, 노선도, 월드 도입부, 완료 보상이다. 현재 보드는 기능과 상태 구분이 상당히 정돈되어 있어, 전부 그림으로 교체하면 선명도와 조작성까지 잃는다. 생성 이미지의 투자처는 풍경·인물·여행 보상이며, 동시에 글자·버튼·패널·빛의 규칙을 통일해야 한다.

이 문서는 **감사와 다음 단계 설계**이다. 게임 코드·스타일·배포 설정을 변경하지 않았고, 이미지 생성·커밋·푸시도 하지 않았다. 저장소에 추가한 파일은 촬영 도구 `e2e/tools/gfxShots.shot.ts` 하나다.

## 조사 범위와 증거 읽는 법

- `npm run build` 성공 후 요청한 포트 4391의 production preview를 촬영했다. 15개 정거장과 별도 `train2` 장치 노선을 포함해 **16개 코스**를 다뤘다.
- 기본 비교는 **S24+ 384×832, Fold6 메인 707×823 × light/dark**, CSS 픽셀 기준 DPR 1이다. 각 코스의 스토리 첫/마지막 대사, 스테이지 선택, 첫 판, 실제 정답 입력 후 클리어를 촬영했다. 첫 판에 실제로 등장하는 장치 인트로도 포함했다.
- lab2는 숨김 `_example`을 제외한 **8게임 전부**의 인트로·선택·첫 판·마지막 판, 목록·평가 화면을 촬영했다. 등불 게임은 실제 클리어도 촬영했다. 차고, 기록 지키기, 오늘의 게시판, 새 저장/진행 저장의 타이틀과 노선도도 포함했다.
- 추가로 두 기본 기기 및 **Fold5 커버 344×882**에서 고밀도 bee/twins/memory/pieces/balance와 cloud 10×10을 확인했다. 확대 버튼이 있는 cloud에서는 확대 화면도 남겼다.
- 파일은 `/data/projects/rt_gfx/shots/before/`, PIL contact sheet는 그 아래 `contact/`에 있다. 같은 이름의 `.json`은 viewport, 가로/세로 스크롤, 보드 크기, 보이는 44px 미만 조작 대상의 DOM 측정이다. 긴 목록의 세로 스크롤은 정상이며, 이 측정만으로 접근성 합격을 판정하지 않는다.
- 스크린샷 명명: `{s24plus-app|fold6-main-app|fold5-cover-app}--{light|dark}--{화면}.png`. 본문에 적은 파일명은 이 디렉터리를 기준으로 한다.
- 정지 비교는 reduced-motion 및 유한 CSS 애니메이션 완료 상태로 찍었다. 별의 지연 등장 중간 상태가 결과물에 섞이지 않도록 촬영 도구를 보완했다. `s24plus-app--motion--*.png` 네 장은 일반 모션의 타이틀/기차 도착 전후다. **프레임 비교와 코드 검토이며 실기기 FPS·배터리·발열 측정은 아니다.**
- Chromium 에뮬레이션이므로 Samsung의 실제 시스템 글꼴·이모지와 같다고 보장하지 않는다. CDP로 타이틀 설명문의 실제 글꼴을 확인했으며, 이 호스트에서는 **로컬 설치 Pretendard Regular**였다. 앱이 해당 웹폰트를 제공하는 상태는 아니다.
- ‘래스터 0개’는 **게임 내 일러스트** 기준으로 맞다. `public/`에는 설치용 PNG 아이콘 4개가 이미 있다. 이것을 신규 일러스트 수량에 포함하지 않는다.
- 기존 e2e는 `npx playwright test --list`로 **26파일, 426개**를 확인했다. 이 감사에서 그 426개와 전체 unit suite를 실행한 것은 아니다. 신규 촬영 시나리오의 통과와 제품 회귀 테스트 통과는 별개의 증거다.

재현 명령:

```sh
cd /data/projects/rt_gfx/wt
npm run build
PW_PORT=4391 SHOTS=/data/projects/rt_gfx/shots/before npx playwright test -c e2e/tools/shots.config.ts gfxShots
```

## A. 화면과 코드 진단

### A1. 가장 큰 공통 문제

1. **모든 화면이 작은 장난감 부품의 확대판처럼 보인다.** 보드용 아이콘을 타이틀·스토리에 다시 쓰면서, 여행지의 넓이·재료·분위기를 보여 주는 큰 그림이 없다. 확대할수록 단순한 원·사각형의 한계가 드러난다.
2. **공통 UI보다 월드별 구현 관습이 앞선다.** 어떤 뒤로 가기는 44px 아이콘, 다른 곳은 긴 문구, 음소거는 스피커/음표/이모지다. `STAGE 1-1`, `1장`, `1/30`, 제목의 크기와 위치도 제각각이다.
3. **디테일 밀도가 뒤집혀 있다.** 레일·기차에는 금속 하이라이트와 그림자가 있지만 큰 배경은 단색이다. 작은 보조 정보는 9–12px까지 내려가고, 큰 화면은 의미 없는 빈 공간이 늘어난다. 풍경은 풍부하게, 조작 주변은 간결하게 재배분해야 한다.
4. **다크모드는 충분히 구현되어 있지만 ‘밤의 아트’는 없다.** UI만 짙은 청회색이 되고 밝은 보드·스토리가 그대로 남는 정책이다. 색 의미 보존에는 유리하지만, 커다란 밝은 사각형이 화면에서 떠 보인다.
5. **보상의 시각적 크기가 작다.** 공통 완료 UI가 별과 두 버튼 중심이고, 여행지와 연결되는 기념품·인물 반응·완료 문구가 약하다. lab2의 등불 꺼짐/달 등장 쪽이 오히려 장면 변화가 뚜렷하다.

### A2. 타이틀·노선도·목록·부가 화면

| 화면 / 실제 증거 파일 | 구체적 관찰 | 개선 판단 |
|---|---|---|
| `s24plus-app--light--00-title-new.png`, `s24plus-app--dark--02-title-resume.png` | 게임 이름과 주황 강조는 읽히지만, 중앙은 6×3 보드 축소판이다. ‘여행’보다 레일 장난감 설명 화면으로 읽힌다. 시작/이어하기의 기본 포커스 테두리는 실제 키보드 상태이므로 장식으로 오인하면 안 된다. | 서사를 담은 역 풍경을 주인공 이미지로 만들고, 현재 꾸민 기차는 그 위에서 벡터로 운행한다. 제목은 HTML로 유지하고 큰 그림·제목·CTA의 세 단계만 강조한다. |
| `s24plus-app--light--01-map-new.png`, `s24plus-app--light--06-map-open-middle.png`, `s24plus-app--dark--07-map-open-bottom.png` | 선로와 둥근 역 디스크는 이해하기 쉽다. 그러나 직각 선로 여러 가닥, 원형 색 번짐, 작은 엠블럼이 반복되어 노선도 도식에 가깝다. 진행 화면은 별 숫자·NEW까지 밀집한다. | 선로 좌표/히트 영역을 유지하고 뒤쪽에 낮은 대비의 세 지역 풍경을 넣는다. 현재 역의 선택 카드에 커버 그림을 쓰고, 지도상의 역은 단순 SVG 엠블럼을 유지한다. |
| `fold6-main-app--light--05-map-open-top.png` | 지도는 왼쪽, 선택 카드는 오른쪽 아래에 있어 정거장 표시 크기는 지킨다. 오른쪽 위는 넓게 비어 있다. | 우측을 선택 여행지 커버와 짧은 소개·진행 정보로 채운다. 지도를 가로로 늘려 역 간격을 과도하게 키우지 않는다. |
| `s24plus-app--light--train-select.png`, `s24plus-app--light--cloud-select.png`, `fold6-main-app--dark--balance-select.png` | 월드의 차이가 제목·챕터 선·배경색에 그친다. 잠긴 카드가 대부분인 첫 방문은 베이지색 숫자표처럼 보인다. 잠김 자체는 정상 규칙이며, 잠긴 문자를 무조건 활성 문자 대비 기준으로 판단하지 않는다. | 제목 옆/아래에 얕은 월드 커버를 넣고 챕터 경계를 또렷하게 한다. 344px에서는 커버 높이 80–96px로 제한하고 첫 플레이 카드/고정 CTA를 밀어내지 않는다. 카드마다 다른 생성 이미지는 넣지 않는다. |
| `s24plus-app--light--train2-select.png` | 상단 코스 선택이 제목보다 먼저 나오고, 보조 설명이 버튼 안에 길게 들어가 첫 화면의 위계를 흐린다. 촬영은 last를 직접 지정했으므로 ‘열려 있는 장치 노선 + 잠김 설명’ 상태는 시딩의 영향이다. | 설명과 선택 상태의 시각적 분리를 계획하되, 이 합성 진행 상태를 제품 잠금 버그라고 기록하지 않는다. |
| `s24plus-app--light--lab-list.png`, `fold6-main-app--dark--lab-list.png` | 8게임마다 큰 이모지 하나와 제목, 얼굴 평가 세 개가 반복된다. 서로 다른 게임 장면보다 평가 얼굴이 시선을 잡는다. | 게임당 커버 한 장, 공통 규격의 평가 표정 SVG, ‘게임 선택 → 해 보기 → 평가’의 강조 순서를 적용한다. |
| `s24plus-app--light--lab-animalsudoku-select.png`, `s24plus-app--light--lab-paint-intro.png` | 한 줄 5개 스테이지 카드의 짧은 제목이 매우 작다. 인트로는 긴 규칙 문장 묶음이며 게임 장면이 없다. | 좁은 폰의 열 수와 제목 가독성을 조정하고, 규칙 요약 1–2줄+벡터 동작 예시를 위에 둔다. 규칙을 생성 그림 안에 쓰지 않는다. |
| `s24plus-app--light--03-garage.png`, `s24plus-app--dark--03-garage.png`, `...--03-garage-full.png` | 직접 꾸민 기차 프리뷰는 장점이다. 다만 넓은 초록 매트 위에 떠 있고, 모든 옵션 카드가 비슷한 부피다. NEW 배지가 많이 쌓이면 빨간 점이 도배된 느낌이다. | 작업대 배경과 기차 접지 그림자를 추가한다. 색/지붕/연기/장식의 표본을 같은 크기와 광원으로 맞춘다. `look.ts`의 실제 조합 프리뷰는 반드시 유지한다. |
| `s24plus-app--light--08-daily-board.png`, `s24plus-app--dark--08-daily-board.png` | 실제 게시판의 시각적 맥락 없이 카드 목록만 있다. 로딩/잠김/완료의 차이는 글과 비활성 정도다. light와 dark에서 일일 퍼즐 완료 로딩 시점이 달라 목록 상태도 다를 수 있다. | 얕은 게시판 헤더 그림과 캘린더/자물쇠/도장 벡터 상태를 사용한다. 일일 생성 지연을 디자인 차이로 해석하지 않는다. |
| `s24plus-app--light--04-save.png`, `s24plus-app--dark--lab-ratings.png` | 저장 화면은 폼이 주인공이어야 한다. 현재 💾/📥/📋 아이콘 언어가 다른 화면과 다르다. 평가 빈 상태는 큰 빈 패널에 작은 한 줄만 있다. | 우체통의 세계관은 작은 SVG 봉투 표식으로만 연결한다. 저장·불러오기 문구와 입력 가독성을 우선한다. 평가 빈 상태는 작은 안내 인물과 한 줄로 충분하다. |

### A3. 모든 월드의 스토리와 보드

아래 표의 플레이 파일과 같은 접두사를 가진 `{world}-story-1.png`, `{world}-story-3.png`, `{world}-select.png`, `{world}-clear-1.png`를 함께 비교했다. 개별 월드에서 느낀 부족함은 난이도나 퍼즐 배치를 바꾸자는 뜻이 아니다.

| 코스 / 플레이 증거 파일 | 스토리·보드 진단 | 보존할 장점 / 개선할 지점 |
|---|---|---|
| 들꽃 기차 `s24plus-app--light--train-play-1.png` | 목재 프레임·레일 금속·열차 음영은 좋다. 잔디 칸이 거의 같은 연두 사각형이며, 보드 아래 상태줄과 하단 도구 사이가 크게 빈다. 스토리는 내려다본 집·나무와 정면 인물이 섞인다. | 기존 열차·레일·잔디의 명료함 보존. 풍경은 원경/중경을 구분하고, 보드의 재질 변화는 아주 약하게 한다. 빈 곳을 장식으로 가득 채우지 말고 도구군을 보드와 연결한다. |
| 장치 노선 `s24plus-app--light--train2-play-1.png` | 작은 차단기·버튼·선로·배경 집의 시선 경쟁이 있다. 강/다리가 있는 스토리는 다른 월드보다 사건은 풍부하지만, 한 평면에 도형이 붙은 느낌이다. | 메커니즘 색·기호·회전 상태 유지. 강 풍경만 래스터로 넓히고, 차단기와 물/열차 애니메이션은 SVG로 남긴다. |
| 얼음 `s24plus-app--dark--ice-play-1.png` | 모든 얼음 칸의 흰 사선이 강하고 반복된다. 밤 UI 안의 매우 밝은 하늘색 판은 섬처럼 분리된다. 펭귄과 방향 안내는 알아보기 쉽다. | 펭귄 스카프/구멍 색 매칭 유지. 얼음 표면의 밝기를 계층화하고, 주변 푸른 그림자와 밤 배경으로 접합한다. |
| 꿀벌 `s24plus-app--light--bee-play-1.png` | 보드의 꽃/벌은 귀엽지만 헤더·벌집 잠금·횟수·별 조건·힌트가 서로 작은 글자로 경쟁한다. `bee-story-1.png`는 균일한 줄기 다섯 개와 엠블럼이라 꽃밭의 풍성함이 없다. | 합법 다음 칸·방문·되짚기 표시 유지. 꽃밭 풍경은 스토리에, 플레이에는 바깥 테두리의 꽃 한두 개로 제한한다. |
| 색실 `s24plus-app--light--flow-play-1.png` | 미세 격자 천, 실 그림자, 단추 기호가 이미 소재를 잘 설명한다. 다만 상태 설명/주의/별 안내가 여러 줄로 흩어져 있고 스풀 캐릭터가 작다. | **보드 재질의 기준 사례**로 삼는다. 이야기의 공방과 직물 깃발을 풍부하게 하고 글자 위계를 정돈한다. |
| 미지의 세계 `s24plus-app--light--memory-play-1.png` | 카드 뒷면은 명료하지만 큰 청록 직사각형 네 장이 화면을 지배한다. 이야기의 탐험 역장님은 대사에만 존재하고 실제 인물이 없다. | 짝 그림은 동일 SVG를 두 번 쓰는 현재 방식 유지. 카드 테두리·뒷면 종이 인쇄감을 다듬고, 발견하는 엽서/연결 지도를 래스터 보상으로 강화한다. |
| 거울 토끼 `s24plus-app--light--twins-play-1.png` | 작은 두 숲 위에 설명·미리보기·확대 토글이 쌓인다. 스토리는 bee와 같은 식물 배치에 엠블럼만 바꾼 수준이다. | 루루/라라의 좌우 관계와 크게 보기 기능 보존. 두 숲에 다른 깊이와 빛을 주되 벽·집·토끼 실루엣은 동일 규칙을 따른다. |
| 차고지 `s24plus-app--light--depot-play-1.png` | 상아색 반복 타일, 두꺼운 갈색 프레임, 고채도 차량이 따로 느껴진다. 옅은 고정 레일과 차량 이동선의 소재 차이가 작다. | 차량 드래그와 출구 표시 유지. 바닥/고정 선로/차량의 명암을 분리하고 조명 방향을 공통화한다. 차고 꾸미기 화면과 같은 재료 체계를 사용한다. |
| 우주 `s24plus-app--dark--space-play-1.png` | 짙은 판·은색 외곽·캡슐 형태는 분명하다. 보드 밖에는 우주라는 맥락이 거의 없다. 방향 안내가 캡슐보다 크고 강하다. | 색+별/달/하트/클로버의 중복 부호 보존. 배경에 아주 약한 별빛, 상태 안내에는 캡슐과 같은 문양을 쓴다. |
| 로봇 공장 `s24plus-app--light--machine-play-1.png` | 네 모서리 리벳이 모든 타일에 반복되고, 거울과 빈 타일의 시각 밀도 차이가 작다. 공장의 재미가 레이저 두 줄과 금속판으로 한정된다. | 레이저 경로와 회전 손잡이는 계속 선명한 벡터. 배경 공장과 로봇 인물을 강화하고 리벳 대비는 줄인다. |
| 시계탑 `s24plus-app--light--clock-play-1.png` | 바닥·벽·프레임이 비슷한 황갈색이고 작은 생쥐보다 안내 표식이 먼저 보인다. 스토리의 노을·시계탑은 환경을 보여 주는 좋은 출발점이다. | 벽은 저채도/어둡게, 통행 바닥은 밝게 유지. 황동은 장치에 집중하고 움직임 타이밍 정보는 장식과 분리한다. |
| 화산 `s24plus-app--light--volcano-play-1.png` | 형광에 가까운 잔디, 검은 바위, 주황 용암의 대비가 다른 월드보다 훨씬 강하다. 작은 단색 집과 분화구가 평면적으로 보인다. | 위험/안전의 구분은 유지하면서 잔디 채도를 낮춘다. 섬 풍경·농부·아기 용 보상을 풍부하게 하고 용암 흐름은 상태 기반 벡터로 유지한다. |
| 조각 `s24plus-app--light--pieces-play-1.png`, `s24plus-app--light--pieces-clear-1.png` | 프레임을 채운 뒤 보이는 물고기가 격자 실루엣 때문에 매우 추상적이다. 스토리에는 모모라는 인물 대신 작은 조각 네 무리가 있다. | 정확한 격자·회전·힌트·완성 실루엣은 유지한다. 별도 축하 카드에 풍성한 완성품 일러스트를 보여 보상의 크기를 늘린다. |
| 산호 `s24plus-app--light--coral-play-1.png` | 주요 면적이 빨강/노랑 카드와 원/마름모여서 산호보다는 색 도형 학습지에 가깝다. 해저 맥락은 얇은 바닥띠뿐이다. | 중앙 기호와 색 의미를 흐리지 않는 얕은 산호 가장자리/부조를 벡터로 준다. 바다 배경은 보드 바깥에 놓는다. |
| 저울 `s24plus-app--light--balance-play-1.png` | 큰 라벤더 직사각형 두 개가 그릇보다 UI 패널처럼 보이고 작은 사탕은 숫자 토큰 같다. 소미는 이야기에서 모습을 갖지 못한다. | 무게 숫자·점·짝꿍 표시 보존. 접시의 림/오목한 내부/바닥 그림자를 정리하고 소미 인물·별사탕 축제 그림을 추가한다. |
| 구름 자수 `s24plus-app--light--cloud-play-1.png`, `s24plus-app--dark--cloud-play-1.png` | 첫 판은 의도된 1×1 수업이라 넓은 화면 가운데 작은 한 칸만 놓인다. 흰/푸른 도구 UI는 다른 월드의 따뜻한 재질과 다르다. 이것만으로 모든 판이 작다고 결론 내리면 안 된다. | 단서/×/칠한 칸은 정확한 벡터·DOM 유지. 1×1에는 주변 자수틀 프레임과 작은 안내 인물을, 큰 판에는 공간을 양보하는 공방 표면만 쓴다. |

스토리의 특히 큰 편차는 `s24plus-app--light--train-story-1.png`와 `s24plus-app--light--balance-story-1.png`/`pieces-story-1.png`를 나란히 보면 분명하다. 전자는 사람과 플랫폼이 있고, 후자는 인물의 이름이 적혀도 화면에는 물건만 있다. `src/ui/story/GardenScene.tsx`, `src/pieces/Art.tsx`, `src/balance/BalanceScene.tsx`, `src/cloud/CloudScene.tsx`의 실제 구현도 이 차이를 뒷받침한다.

### A4. 실험실 8게임

| 게임 / 증거 파일 | 평가와 방향 |
|---|---|
| `s24plus-app--light--lab-lights-play-1.png`, `...--lab-lights-clear-1.png` | 밤 정원이 남는 면적 전체를 감싸고, 빛나는 등불/잠든 등불/달 보상이 연결된다. **분위기와 완료 피드백의 좋은 기준**이다. 고밀도 판의 glow 중첩만 줄인다. |
| `s24plus-app--light--lab-tents-play-1.png`, `fold6-main-app--light--lab-tents-play-last.png` | 풀·나무·텐트 재료는 연결된다. 숫자 단서와 잔디 장식의 중요도가 비슷해질 수 있다. 장식 대비를 낮추고 단서 영역을 단단한 무늬 없는 면으로 유지한다. |
| `s24plus-app--light--lab-animalsudoku-play-1.png`, `fold6-main-app--light--lab-animalsudoku-play-last.png` | 얼굴 SVG는 눈·볼·윤곽의 완성도가 높다. 작은 본편 토끼/꿀벌과는 그림체 밀도가 다르다. 본편의 대형 인물에도 이 정도의 표정 설계를 적용하되 스도쿠 기호는 현행 벡터를 유지한다. |
| `s24plus-app--light--lab-bridges-play-1.png`, `fold6-main-app--light--lab-bridges-play-last.png` | 두 섬짜리 첫 판은 가로 띠이고 주변이 빈다. 마지막 판은 숫자·?·해양 이모지가 섞여 작은 항해 지도처럼 보인다. 배경 바다를 자연스럽게 연장하고, 숫자/다리선에 가장 높은 대비를 준다. |
| `s24plus-app--light--lab-parking-play-1.png`, `fold6-main-app--light--lab-parking-play-last.png` | 첫 판 주차장은 하단에 몰리고 상단이 비어 있다. 마지막 판 차량은 깊이와 색 구분이 좋다. 떠 있는 손가락 이모지는 SVG 유도 손짓으로 통일하고 바닥/차량 그림자를 공통 규칙에 맞춘다. |
| `s24plus-app--dark--lab-treasure-play-1.png`, `fold6-main-app--light--lab-treasure-play-last.png` | 노란 타일 하이라이트와 청록 테두리는 과자 트레이처럼 보인다. 모래 알갱이/보물 X/깃발/외곽 이모지가 다른 그림체다. 모래 표면의 노란 광택을 줄이고 표시의 의미를 벡터 아이콘으로 정돈한다. |
| `s24plus-app--light--lab-paint-play-1.png`, `fold6-main-app--light--lab-paint-play-last.png` | 병 윤곽과 층별 무늬는 읽히지만 긴 빈 공간에 시험관만 떠 있다. 작업대/선반의 약한 접지감을 추가한다. 색+하트/물방울 등의 중복 부호와 붓기 애니메이션을 유지한다. |
| `s24plus-app--dark--lab-stars-play-1.png`, `fold6-main-app--light--lab-stars-play-last.png` | 밤하늘 분위기는 좋다. 모든 점이 같은 별이고 완성 전 연결선이 굵어 천문도보다 그래프처럼 보인다. 시작점/현재점/완성선의 굵기를 분리하고 먼 별은 더 낮은 대비로 둔다. |

### A5. 타이포·색·깊이·다크·피드백의 코드 근거

| 항목 | 확인한 근거 | 판단 |
|---|---|---|
| 토큰 분산 | `styles.css` 3,372줄, `theme.css` 186줄, `phoneLayout.css` 270줄, `coverScreen.css` 263줄. `main.tsx`의 실제 로드 순서는 `styles → coverScreen → phoneLayout → theme`다. `palette.ts` 외에도 `ICE/DP/SP/MC/CK/VO`와 월드 CSS의 개별 팔레트가 있다. | `palette.ts`의 ‘single source’ 주석은 게임 전체를 포괄하지 않는다. 기능색은 별도 유지하되 UI 의미 토큰과 광원·프레임 규칙을 실제 공통 계층으로 만든다. |
| 글꼴 | `styles.css`의 `ui-rounded → SF Pro Rounded → Apple SD Gothic Neo → Pretendard → Malgun Gothic → system-ui`. 별도 font-face 없음. | 삼성 폰과 촬영 호스트에서 글자폭·굵기가 달라질 수 있다. 현재 스크린샷의 Pretendard 모습이 배포 보장 사항이 아니다. |
| 작은 글자 | `phoneLayout.css`에서 bee 상태 10px, 마지막 별 안내 9px, 공통 보조 설명 11–13px. lab2 선택 제목도 작다. | 어린이에게 필요한 목표/상태는 14px 이상을 목표로 하고, 별 기준은 접거나 도움말로 옮긴다. 제목을 모두 800/900으로 굵게 만드는 대신 역할별 크기/행간을 분리한다. |
| 실제 대비 | 라이트 `.primary`는 흰색 `#fff` / `--amber:#ee8e3e`. sRGB 상대 휘도로 계산하면 **2.45:1**. | 일반 텍스트 4.5:1, 큰 텍스트 3:1 어느 쪽에도 못 미친다. 현재 다크의 어두운 글자 방식처럼 라이트 CTA도 어두운 잉크로 바꾼다. |
| 소재/깊이 | `SceneryArt.TileBase`는 윗면/옆면/하이라이트, `TrackArt`는 침목/금속 이중선. `FlowBoard`에는 천 pattern과 실의 아래 그림자. 반면 `CoralScreen`/`BalanceScreen`은 큰 단색 DOM 패널. | 구현 방식의 차이가 곧 그림체 차이가 되었다. 재질 규칙은 공유하고 각 보드의 상태 표현 방식은 그대로 둔다. |
| 이모지 혼용 | `TitleScreen`, `StageSelect`, `RouteMap`, `LabApp`, `LabTool`, 각 화면 헤더에 📖/💡/🎨/🔊/↶ 등이 혼재한다. | OS별 이모지 색과 크기가 달라진다. 기능 아이콘은 공통 SVG로, 평가 표정도 자체 SVG 세 개로 통일한다. 한글 라벨은 유지한다. |
| 다크 정책 | `theme.css`가 `.board/.title-loop/.story-scene/.flow-board/.balance-scale` 등을 ‘light islands’로 명시. cloud는 UI/칸까지 별도 다크 토큰을 사용한다. | 누락 버그로 일괄 반전할 일이 아니다. 배경·프레임·인물 주변의 야간광을 설계하고 퍼즐 색+모양 대응은 유지한다. `ice`, `pieces`, `balance`에서 접합 문제가 가장 크다. |
| 모션 | `TitleLoop`/`RideTrain`은 reduced-motion 분기와 rAF 정리가 있다. `styles.css` 전역 reduce는 duration만 0.01ms로 줄이고 delay는 대부분 남긴다. `ResultOverlay`에는 1,350ms 준비 지연이 있다. | 대응은 이미 존재한다. 하지만 움직임을 줄여도 기다리는 시간은 남는다. reduce에서는 별과 완료 문구를 즉시 보여 주되, 입력 오작동 방지 정책은 별도로 유지해야 한다. |
| 결과 컴포넌트 | 본편은 `StageCompletion`, SVG 코스는 `ResultOverlay`까지 사용. lab2는 별도 clear sheet와 평가 UI. | 컴포넌트가 전혀 없는 상태가 아니다. 공통 의미/문구/버튼 우선순위를 정리하고, 작은 화면의 시트와 큰 화면의 인라인 카드라는 두 표현을 정식으로 정의한다. |
| 크기 조절 | `BoardFirst/BoardMap`, `useFitBoard`, lab2 `LabLayout`이 보드와 도구의 가용 높이를 맞춘다. 드래그 도중 resize를 미루는 보호도 있다. | 새 이미지가 자연 높이를 늦게 만들어 이 측정을 흔들면 안 된다. 이미지 치수를 미리 예약하고 퍼즐 히트 영역과 transform 로직은 보존한다. |

### A6. 결과 화면과 모션에서 보이는 편차

| 증거 파일 | 실제 관찰 / 개선 방향 |
|---|---|
| `s24plus-app--light--train-clear-1.png`, `s24plus-app--light--ice-clear-1.png` | 배경을 누른 뒤 하단의 큰 시트에 별 세 개와 두 버튼이 나온다. 다음 행동은 분명하지만 ‘누구를 도왔는지’나 여행지의 반응은 없다. 패널에 별만 크게 반복하기보다 작은 인물/기념품과 한 줄 성취 문구를 추가한다. |
| `s24plus-app--light--bee-clear-1.png`, `s24plus-app--light--twins-clear-1.png` | 결과가 작은 색 패널로 아래에 붙으며, 위의 조작 설명과 비활성 도구가 그대로 남는다. 같은 성공인데 train보다 축하의 무게가 작다. 완료 상태의 보조 설명은 줄이고 별·성취·다음 행동의 위치를 공통화한다. |
| `fold6-main-app--dark--machine-clear-1.png`, `fold6-main-app--dark--coral-clear-1.png`, `fold6-main-app--dark--cloud-clear-1.png` | 전자는 보드를 덮는 중앙 작은 패널, coral은 화면 폭을 채우는 하단 패널, cloud는 화면 바닥의 가로 바다. 차이가 화면 크기보다 각 월드 구현에서 나온다. 보드 위 중앙 시트/보드 아래 인라인 카드 두 표현의 선택 기준과 최대 폭을 정한다. |
| `s24plus-app--light--memory-clear-1.png`, `s24plus-app--light--pieces-clear-1.png` | 완성된 카드/그림이 남아 있어 무엇을 끝냈는지 이해하기 쉽다. 이 장점은 보존한다. 첫 판에 없는 수집 엽서나 후반 완료 보상까지 이 표본만으로 평가했다고 주장하지 않는다. |
| `s24plus-app--light--lab-lights-clear-1.png` | 등불이 꺼진 장면과 달의 등장이 해결한 결과와 연결된다. 완료 피드백은 모든 게임에 같은 폭죽을 붙이기보다 각 게임의 상태 변화 위에 작은 공통 축하를 더하는 편이 낫다. |
| `s24plus-app--motion--title-t0.png`, `s24plus-app--motion--title-t1.png`, `s24plus-app--motion--train-arriving.png`, `s24plus-app--motion--train-arrived.png` | 실제 기차 이동과 도착 후 대사 전환을 확인했다. 이 생동감은 유지한다. 정지 contact sheet만으로 이징의 부드러움이나 프레임 안정성을 판정하지 않으며, reduced-motion의 남은 delay 문제는 코드 근거로 분리해 기록했다. |

## B. 하나의 아트 디렉션: 들꽃 종이극장

**두꺼운 종이에 과슈로 그린 풍경 속을, 손으로 만든 작은 기차와 퍼즐 장난감이 여행한다.** 풍경은 부드러운 붓 자국과 겹친 종이의 깊이, 조작물은 같은 팔레트의 또렷한 실루엣으로 표현한다. 금속·물·얼음은 작은 하이라이트만 허용한다. 사진풍, 광택 3D 장난감, 픽셀 아트, 유리 UI를 섞지 않는다. 특정 작가·브랜드·기존 게임을 프롬프트에 넣지 않는다.

### B1. 팔레트 계약

아래는 다음 구현의 **제안 토큰**이며 현재 코드에 반영한 값이 아니다. UI 색과 퍼즐 의미 색을 구분한다.

| 의미 토큰 | light | dark | 용도/규칙 |
|---|---|---|---|
| `--surface-page` | `#F4EBDD` | `#1D2730` | 큰 배경, 종이결은 2–3% 수준 |
| `--surface-panel` | `#FFF9EE` | `#26323B` | 카드·대화·숫자 아래 무늬 없는 면 |
| `--surface-raised` | `#FFFFFF` | `#34424B` | 눌리는 조작물/선택 전경 |
| `--text-primary` | `#33423D` | `#EEF2E9` | 본문, 제목; panel 대비 각각 약 10.08 / 11.56 |
| `--text-secondary` | `#687368` | `#BAC6BC` | 실제 필요한 설명; panel 대비 약 4.72 / 7.42 |
| `--action-primary` | `#EE8E3E` | `#F3B573` | 가장 중요한 한 가지 행동 |
| `--on-action-primary` | `#36291F` | `#36291F` | 라이트 대비 약 5.74; 흰 글자 금지 |
| `--action-secondary` | `#2F7169` | `#A4D2BC` | 보조 강조; light 글자는 `#FFF9EE`, dark 글자는 `#24382E` |
| `--outline-functional` | `#768575` | `#9AADA0` | 입력 경계/포커스 등 실제 구분이 필요한 선, 주변 면별 재측정 |
| `--outline-decorative` | `#D6C7AF` | `#465660` | 순수 장식; 기능 경계를 대신하지 않음 |
| `--ink-art` | `#725849` | `#725849` | 종이 그림 윤곽; 작은 기능 아이콘은 text 토큰 사용 |
| `--status-success` | `#376B4A` | `#A4D2AE` | 체크 모양+문구 동반 |
| `--status-danger` | `#AD4939` | `#FFB7A1` | ×/경고 모양+문구 동반 |
| `--world-accent` | 각 월드 기존 hue에서 파생 | 동일 hue의 밝은 UI용 값 | 본문색으로 직접 쓰지 않는다. 재료색·기호색은 별도 계약 |

색의 역할은 ‘배경 70%, 패널/재료 20%, 강조 10%’ 정도로 제한한다. 이 비율은 전체 화면의 목표이며, 색 자체가 정답인 coral/paint 보드에 적용해 정보를 탈색하지 않는다. 채도보다 **밝기·외곽선·패턴을 통한 구분**이 먼저다. 금색 별/주황 CTA/빨강 경고를 무분별하게 배경 장식에 반복하지 않는다.

### B2. 글꼴과 공간

- **본문과 UI는 Pretendard 한 가족**을 자체 호스팅한다. 400/700 두 굵기를 실제 정적 WOFF2로 제공하고 숫자·한글 핵심 문자열을 추출해 subset한다. 제목 전용 한글 장식체는 추가하지 않는다. 현재 설치 글꼴에 우연히 의존하는 상태를 없애는 결정이다.
- 두 파일 합산 **450KiB 이하**를 예산으로 정한다. 이는 실측한 폰트 파일 크기가 아니라 배포 목표다. 한글 전체 가변 폰트 또는 여러 굵기 풀셋을 선탑재하지 않는다. 스테이지 JSON·스토리·날짜·기호까지 추출 범위에 넣고, 누락 문자는 시스템 한글 폰트로 fallback한다. OFL 고지와 라이선스 파일을 함께 보관한다.
- `font-display: swap`, 서브셋 고정 버전, 자체 호스팅, 명시적인 line-height를 사용한다. 핵심 UI 글꼴만 preload하고 모든 unicode-range 파일을 한꺼번에 preload하지 않는다. 구현 시 실제 글자 누락/글꼴 전환 폭/오프라인 첫 진입을 확인한다. Pretendard 공식 배포는 동적 서브셋도 제공하지만, 외부 CDN 의존을 이번 PWA의 기본으로 삼지 않는다. [Pretendard 공식 저장소](https://github.com/orioncactus/pretendard)
- 크기: 브랜드 32/36px, 화면 제목 24/28px, 플레이 제목 20/24px, 본문 16/24px, 핵심 안내 14/20px, 보조 설명 12/18px. 중요한 정보에 9–11px를 쓰지 않는다. 숫자는 tabular-nums, 한글 본문은 자간 0, 제목도 과도한 음수 자간을 피한다.
- 기본 간격은 4/8/12/16/24/32px. S24 좌우 16px, 344px 커버 12px, Fold 메인 24px. 보드의 손실 면적이 커지면 장식 여백부터 줄인다.
- 플레이에는 커다란 커버를 넣지 않는다. 도입/선택/완료에서 풍경을 보여 주고 플레이는 1줄 목표 → 보드 → 상태 → 조작의 연결을 우선한다. 707px 정방형에 무조건 데스크톱 2열을 적용하지 않고 현재 보드 수용 높이를 비교한다.

### B3. 외곽선·그림자·반경

- 광원은 항상 왼쪽 위. 작은 물체에 상단의 짧은 밝은 면, 우하단의 얕은 그림자만 둔다. 모든 타일에 흰 사선을 반복하지 않는다.
- 기능 SVG는 24×24 기준 2px, round cap/join. 보드의 실제 표시 크기 44px에서 주요 윤곽 1.25–1.75px가 보이도록 조절한다. viewBox의 strokeWidth 값을 그대로 모든 크기에 복사하지 않는다.
- 카드 그림자: light `0 2px 0 #8F715326, 0 6px 16px #6A513314`; dark `0 2px 0 #10182066, 0 6px 16px #10182033`. 보드 외곽 한 층은 이보다 강하게, 보드 안은 얕은 접지 그림자만 둔다. blur/drop-shadow를 칸마다 중첩하지 않는다.
- 반경: 조작 아이콘 12px, 일반 버튼 14px, 카드 18px, 대화/결과 패널 24px, 타일은 한 변의 10–14%. pill은 작은 배지에만 사용하고 모든 버튼을 캡슐로 만들지 않는다.
- 표면 질감은 큰 풍경에서만 보인다. 숫자·텍스트·레일·기호 아래에는 grain을 얹지 않는다. SVG `feTurbulence`를 타일 수만큼 실시간 생성하지 않는다.

### B4. 캐릭터와 장면

**새 대표 마스코트를 추가하지 않고 기존 역장님을 안내 얼굴로 승격한다.** 둥근 남색 모자, 청록 스카프, 황동 원형 배지라는 독자적인 세 요소를 고정한다. 표정은 환영/생각/축하 세 가지. 새로운 이름이나 성격 설정을 늘리지 않는다. 플레이 중 매번 말을 걸지 않으며, 첫 안내·도움·결과에만 나온다.

15개 정거장+장치 노선의 기존 친구들은 그대로 유지한다. 지금 이름만 있고 모습이 없는 모모·소미·공방지기·탐험 역장님도 같은 머리/몸 비율과 작은 눈, 둥근 손, 동일한 광원으로 시각화한다. 서로 다른 인물을 동일 캐릭터로 덮어쓰지 않는다. 스토리의 대사·화자·말풍선 꼬리 위치는 이미지 속 인물과 연결한다.

## C. 생성 래스터와 SVG/CSS의 경계

| 영역 | 결정 | 이유와 접합 방식 |
|---|---|---|
| 타이틀 큰 풍경 | 생성 래스터 light/dark | 첫인상과 여행 규모를 만든다. 기차·선로·연기·제목·버튼은 별도 벡터/DOM 레이어. 꾸민 기차와 그림 속 고정 기차가 중복되지 않게 한다. |
| 노선도 배경 | 3개 지역의 생성 풍경 스트립, light/dark | 선로/역/잠금/진행 수치는 현재 SVG. 배경은 낮은 대비로 깔고 노선 좌표에 맞춰 영역을 배치한다. 생성물에 역 위치와 노선 연결을 구워 넣지 않는다. |
| 월드 커버/선택 카드 | 스토리 배경에서 파생 crop | 새 생성 32장을 더 만들지 않아도 같은 장소라는 인상이 생긴다. 서로 다른 15개 그림체가 되는 것을 막는다. |
| 스토리 | 생성 배경 + 투명 인물 + 기존 벡터 사건/열차 | 한 장짜리 스크린샷으로 대사를 대체하지 않는다. `SceneProps.beat/arrived/hurry/onArrive`, 대사 진행, 레일 복구/기차 이동 같은 의미 있는 변화를 보존한다. |
| 완료/작별 | 투명 기념품·작은 축하 그림 | 서사적 보상을 키운다. 별 개수·다음 버튼·기록은 DOM/SVG. 생성 이미지에 별 1/2/3개를 고정하지 않는다. |
| 본편·lab2 보드 전체 | SVG/CSS/DOM 유지 | 회전·슬라이드·선 연결·정답·힌트·기호·색 매칭이 상태와 일치해야 한다. 확대와 폴더블 크기 변화에도 정확해야 한다. |
| 열차·꾸미기·차량 | 벡터 유지 | `look.ts`의 body/roof/smoke/deco 조합, 기차 방향·운행·선로 히트 테스트를 유지해야 한다. 조합마다 래스터를 생성하면 파일 수와 상태 관리가 폭발한다. |
| 기억 카드 얼굴/스도쿠 얼굴 | 벡터 유지 | 작은 크기에서 서로 다른 종/사물의 구분이 핵심이며, 한 쌍은 정확히 같은 그림이어야 한다. 생성형 변형이 퍼즐 규칙을 흐리면 안 된다. |
| 기억 엽서/이어지는 지도 | 생성 래스터 | 실제로 ‘발견한 풍경’을 보상으로 받는다. 2장은 10개 풍경, 3장은 하나의 원본을 2×5 좌표로 잘라 연속성을 보장한다. 현재 수집/가림 상태는 그대로 적용한다. |
| 조각 맞추기 완성 실루엣/자수 정답 작품 | 기존 벡터 유지 | 타깃 격자와 일치해야 하므로 자유 생성 결과를 정답 내부에 씌우지 않는다. 풍성한 완성 일러스트는 보드 밖 결과 영역에 따로 둔다. |
| 재질·아이콘·텍스트·진행 표시 | CSS/자체 SVG | 모든 숫자/한글은 DOM/SVG text로 제어한다. 작은 종이결은 CSS 한 층 또는 기존 pattern. 버튼/힌트/자물쇠/평가 표정은 공통 아이콘 계열. |

장식 이미지는 빈 alt와 `aria-hidden`, 이야기상 정보가 있는 인물/풍경은 장면 단위의 짧은 설명을 둔다. 이미지가 로드되지 않아도 보드와 대사·결과·다음 행동이 완전하게 남아야 한다.

## D. 다음 생성 단계에서 바로 사용할 이미지 명세

### D1. 수량·파일 규약·납품 규격

**생성할 독립 원본은 정확히 100장**, 커버 crop 파생 32종을 더해 **132종**, 각 1x/2x를 납품하므로 **WebP 264파일**이다. 배경의 light/dark는 별개 원본으로 센다. 투명 인물·기념품·엽서는 두 테마에서 공유한다. 생성 원본 PNG, 승인 참조 시트, 재생성 후보는 배포 폴더 밖에 보관한다.

- 배포 기준 경로: `public/art/v1/`. 아래 표의 `@1x.webp`마다 동일한 경로의 `@2x.webp`가 한 개씩 필요하다. 예: `public/art/v1/worlds/train/scene-light@1x.webp`와 `public/art/v1/worlds/train/scene-light@2x.webp`.
- 실제 image_gen 결과의 원본 크기와 포맷이 납품 규격과 같다고 가정하지 않는다. 다음 단계에서 충분한 해상도로 생성 → 승인 → crop/축소 → WebP 인코딩 → 알파/치수/파일 크기 검사 순으로 납품한다. 아래 픽셀 수는 **최종 파일 규격**이다. 화질을 희생하며 업스케일해 숫자만 맞추지 않는다.
- 투명 에셋은 `transparent_background: true`, 배경은 false로 생성한다. 테두리에 흰 매트나 검은 프린지가 남지 않도록 light/dark 위에서 모두 확인한다. WebP lossy RGB+alpha를 기본으로 하되 승인 후 알파 경계가 손상되면 lossless를 검토하고 동일 용량 상한을 지킨다.
- 인물은 몸 전체/모자/손/발을 잘리지 않게 8% 여백, 공통 바닥선 90%. 그림 속 글자·숫자·로고·워터마크·가짜 UI는 모두 금지한다.
- 구조화된 manifest에는 `id, src1x, src2x, width, height, theme, role, byteSize, sha256, fallback, focalPoint`를 담는다. 앱의 URL은 `/art/...`로 하드코딩하지 말고 Vite의 Pages 상대 base에 맞춰 만든다. 이미 배포한 `v1`의 바이트를 덮어쓰지 않고 수정본은 새 버전 경로를 사용한다.

| 규격 키 | 용도 | 1x px → 2x px | alpha | 포맷 | 파일당 상한 1x / 2x | 비고 |
|---|---|---|---|---|---|---|
| T | 타이틀 풍경 | 640×400 → 1280×800 | 없음 | WebP | 120 / 260 KiB | light/dark, 제목과 열차는 별도 |
| M | 노선도 지역 스트립 | 384×512 → 768×1024 | 없음 | WebP | 90 / 210 KiB | light/dark, 노선·역·문자 없음 |
| U | 차고/게시판/실험실 헤더 | 560×280 → 1120×560 | 없음 | WebP | 80 / 180 KiB | light/dark, 폼·목록 바깥 장식 |
| S | 월드 스토리 배경 | 560×300 → 1120×600 | 없음 | WebP | 120 / 280 KiB | 현재 story viewBox와 같은 비율 |
| C | 월드 커버 crop, 생성하지 않음 | 360×180 → 720×360 | 없음 | WebP | 35 / 80 KiB | 각 S의 light/dark에서 crop, 32종 |
| H | 투명 친구/안내 인물 | 256×320 → 512×640 | 있음 | WebP | 25 / 70 KiB | 두 테마 공유, 정확한 게임 말 아님 |
| G | 투명 월드 기념품 | 240×200 → 480×400 | 있음 | WebP | 20 / 55 KiB | 두 테마 공유, 결과/작별 |
| L | lab2 게임 커버 | 320×200 → 640×400 | 없음 | WebP | 35 / 85 KiB | 두 테마 공유, 무늬 없는 패널 위에 배치 |
| P | 기억 2장 엽서 | 320×200 → 640×400 | 없음 | WebP | 40 / 100 KiB | 두 테마 공유, 개별 미리보기 최대 320 CSS px |
| A | 기억 3장 연속 지도 원본 | 640×1000 → 1280×2000 | 없음 | WebP | 160 / 380 KiB | 전체 지도 최대 640 CSS px, 2×5 crop |
| Q | 공통 축하 컷아웃 | 320×240 → 640×480 | 있음 | WebP | 35 / 90 KiB | 별의 개수·등급·숫자를 그리지 않음 |

1x/2x는 최종 CSS 표시 크기를 기준으로 선택한다. 기억 지도의 기존 SVG 좌표계 320×500을 래스터 납품 크기로 그대로 사용하면 Fold에서 흐려지므로 A는 전체 지도 최대 640 CSS px를 기준으로 두 배 크게 잡았다. P 엽서 및 A에서 잘라 보여 주는 한 지역의 상세 미리보기는 최대 320 CSS px로 가운데 정렬한다. 현재 `.memory-postcard-large`처럼 아무 제한 없이 컨테이너 전체 폭으로 확대하지 않는다. 더 큰 상세 보기가 필요해지면 별도의 고해상도 파생물과 용량을 재산정한다.

### D2. 프롬프트 조립 규칙

아래의 **공통 S0 + 규격별 T0 + 명세표 Individual + 테마 문구**를 이어 붙이면 한 장의 영어 프롬프트 초안이 된다. 영어 개별 문구는 결과물에 넣는 문장이 아니라 생성 지시다. 100장을 처음부터 독립적으로 생성하지 말고, 먼저 title/light와 train의 scene/host/gift를 제작해 재료·팔레트·비율을 고정한 뒤 승인된 원본을 후속 생성의 시각 참조로 사용한다. 이 감사 단계에서는 생성하지 않는다.

**S0 — 모든 이미지에 공통**

> Original artwork for a Korean children's railway puzzle adventure, a warm handmade paper theatre painted in soft opaque gouache. Rounded, clear silhouettes, restrained warm brown contours, subtle paper grain visible only in broad quiet areas, layered paper scenery with shallow contact shadows, one soft key light from the upper left. Cream paper (#FFF9EE), sage green, muted teal (#2F7169), apricot (#EE8E3E), warm brown contours (#725849) and small brass accents. Friendly expressions, tangible materials, generous breathing room, coherent proportions. This is an original world: do not imitate any existing game, franchise, artist or recognizable character. No logos, no watermark, no lettering, no numbers, no interface, no screenshot, no photorealism, no shiny plastic, no heavy blur. Match the approved reference palette, lighting and shape language.

| 규격 | T0 — 추가 공통 지시 |
|---|---|
| T | `Wide 8:5 environmental illustration. A small welcoming station forms the middle distance. Keep the upper 18 percent calm for a separate HTML title, and the lower 22 percent clear for a separately rendered miniature railway. No train or rail tracks painted into the image. Keep the main subject within the central 70 percent for mobile crops.` |
| M | `Portrait 3:4 scenic strip, gentle top-down map view. Sparse small landscape details only near the outer left and right edges; the central 60 percent stays quiet for a separate vector route map. No stations, buildings with signs, paths, rail lines, markers or text. Top and bottom edges fade gently into the base paper color; avoid a visible hard horizon.` |
| U | `Wide 2:1 shallow header vignette. Place scenery and props toward the side edges, leaving the central 60 percent calm for a separate live preview or heading. No characters, trains, text, icons or controls.` |
| S | `Wide 28:15 stage backdrop for a paper theatre. Use a gentle frontal three-quarter view with shallow depth and a common ground plane. Keep the bottom 22 percent plain and unobstructed for a separate vector railway and interactive demonstration. Leave the middle foreground clear for a separately composited host. No characters, trains, rail tracks, puzzle grids, symbols or written signs. Put environmental landmarks in the rear third and outer edges.` |
| H | `Single full-body character cutout on a truly transparent background, portrait 4:5 composition, feet at 90 percent height, eight percent clear margin, three-quarter frontal pose, friendly small dark eyes, soft rounded hands and a readable silhouette at 80 pixels tall. Include no scenery or cast shadow outside the cutout. No text or floating symbols. Match the approved character proportions.` |
| G | `One original gift vignette on a truly transparent background, 6:5 composition, centered, shallow three-quarter view, soft hand-painted material, a clear generous silhouette and eight percent margin. No people, train, text, number, rating stars or badges.` |
| L | `Wide 8:5 cover vignette illustrating the idea of a puzzle, not a playable board. Use only a few large readable objects, quiet cream margins and a simple environment. No exact grid, clues, digits, letters, controls or rating stars. Keep all important objects inside the central 75 percent.` |
| P | `Wide 8:5 collectible landscape postcard, no frame or lettering, an inviting location viewed from a gentle elevated angle, three clear depth layers, quiet foreground and a distinctive central landmark. Keep the light and color identical in both app themes.` |
| A | `Portrait 16:25 continuous illustrated exploration world, no text, no grid lines, no roads or rail tracks. Compose ten gentle landscape regions in a two-column, five-row arrangement, with continuous sky, terrain and water across every seam. Landmarks remain well inside each region, away from the horizontal and vertical seams. The app will reveal rectangular portions of this one image.` |
| Q | `One small celebratory paper-theatre vignette on a truly transparent background, 4:3 composition. An open travel case, folded wildflower paper ribbons and a tiny warm lantern. Quiet central composition, no person, train, text, number, medal or rating stars. Preserve empty margins for separate interface elements.` |

테마 지시:

- **light**: `Light UI edition: warm diffuse daylight, soft cream atmosphere and gentle readable shadows. Space locations remain naturally star-lit; do not turn outer space into a blue daytime sky.`
- **dark**: `Night UI edition of the provided approved light image. Preserve the exact camera, objects, shapes, scale and clear foreground. Repaint only ambient illumination with deep muted blue-green surroundings and small warm window or lantern lights; avoid white slabs, neon and pure black. Keep the local material colors recognizable. Do not add a moon to indoor or space scenes unless already present.`
- **shared**: `Theme-neutral asset. Use restrained midtone local colors and clear warm contours so the same asset reads against both cream paper and deep blue-green panels. Do not bake a UI-colored rectangle behind the subject.`

### D3. 100개 원본의 실행 목록

각 행은 **원본 1장 생성**이다. ‘규격’은 위 표의 치수·alpha·포맷·용량·T0를 상속한다. 테마 문구까지 붙여 생성한다. 파일은 1x를 적었으며 2x 파일명은 `@1x`를 `@2x`로 치환한 정확히 같은 이름이다.

| ID | 파일명(1x) | 규격 | 테마 | 용도 | Individual 영어 프롬프트 |
|---|---|---|---|---|---|
| 001 | `public/art/v1/home/title-light@1x.webp` | T | light | 타이틀 | A welcoming wildflower station with a curved teal roof, small brass lamps, layered meadow hills, a distant river and paper clouds. A quiet foreground platform awaits the player’s separately rendered train. |
| 002 | `public/art/v1/home/title-dark@1x.webp` | T | dark | 타이틀 | A welcoming wildflower station with a curved teal roof, small brass lamps, layered meadow hills, a distant river and paper clouds. A quiet foreground platform awaits the player’s separately rendered train. |
| 003 | `public/art/v1/map/meadow-light@1x.webp` | M | light | 노선도 배경 지역 | Wildflower meadows, softly rounded orchard trees, tiny ponds and folded paper hedges. |
| 004 | `public/art/v1/map/meadow-dark@1x.webp` | M | dark | 노선도 배경 지역 | Wildflower meadows, softly rounded orchard trees, tiny ponds and folded paper hedges. |
| 005 | `public/art/v1/map/workshops-light@1x.webp` | M | light | 노선도 배경 지역 | A gentle river landscape, small woodland gardens, stacks of craft materials at the edges and low rolling hills. |
| 006 | `public/art/v1/map/workshops-dark@1x.webp` | M | dark | 노선도 배경 지역 | A gentle river landscape, small woodland gardens, stacks of craft materials at the edges and low rolling hills. |
| 007 | `public/art/v1/map/faraway-light@1x.webp` | M | light | 노선도 배경 지역 | A transition toward rocky islands, a distant observatory landscape and softly scattered star-like specks; no distinct route or destination markers. |
| 008 | `public/art/v1/map/faraway-dark@1x.webp` | M | dark | 노선도 배경 지역 | A transition toward rocky islands, a distant observatory landscape and softly scattered star-like specks; no distinct route or destination markers. |
| 009 | `public/art/v1/shared/garage-light@1x.webp` | U | light | 차고 프리뷰 주변 | A cozy open train workshop with wooden shelves, a soft polishing cloth, small paint tins and brass tools at the edges. Leave the center as a quiet workbench for the actual configurable train. |
| 010 | `public/art/v1/shared/garage-dark@1x.webp` | U | dark | 차고 프리뷰 주변 | A cozy open train workshop with wooden shelves, a soft polishing cloth, small paint tins and brass tools at the edges. Leave the center as a quiet workbench for the actual configurable train. |
| 011 | `public/art/v1/shared/notice-light@1x.webp` | U | light | 오늘의 게시판 헤더 | A handmade station noticeboard made of cork and warm wood, with a few blank paper corners, a small brass clip and wildflowers. Keep the central area empty; no fake notices or letters. |
| 012 | `public/art/v1/shared/notice-dark@1x.webp` | U | dark | 오늘의 게시판 헤더 | A handmade station noticeboard made of cork and warm wood, with a few blank paper corners, a small brass clip and wildflowers. Keep the central area empty; no fake notices or letters. |
| 013 | `public/art/v1/shared/lab-light@1x.webp` | U | light | 실험실 목록 헤더 | A friendly craft laboratory with a few colored glass jars, folded paper tents, a small lantern and a wooden star mobile at the side edges. Curious and welcoming, not a scientific hazard scene. |
| 014 | `public/art/v1/shared/lab-dark@1x.webp` | U | dark | 실험실 목록 헤더 | A friendly craft laboratory with a few colored glass jars, folded paper tents, a small lantern and a wooden star mobile at the side edges. Curious and welcoming, not a scientific hazard scene. |
| 015 | `public/art/v1/worlds/train/scene-light@1x.webp` | S | light | 들꽃 기차 마을 스토리·커버 원본 | A wildflower village station, sage meadow hills, small cream cottages with terracotta roofs, a large rounded tree and a quiet open platform. |
| 016 | `public/art/v1/worlds/train/scene-dark@1x.webp` | S | dark | 들꽃 기차 마을 스토리·커버 원본 | A wildflower village station, sage meadow hills, small cream cottages with terracotta roofs, a large rounded tree and a quiet open platform. |
| 017 | `public/art/v1/worlds/train/host@1x.webp` | H | shared | 들꽃 기차 마을 화자 | The village stationmaster: a friendly adult with a rounded navy cap, teal scarf, cream shirt, navy jacket, a plain round brass badge and warm brown shoes, welcoming with one open hand. |
| 018 | `public/art/v1/worlds/train/gift@1x.webp` | G | shared | 들꽃 기차 마을 완료·작별 보상 | A loosely tied bouquet of white daisies and apricot wildflowers in a folded cream paper wrap. |
| 019 | `public/art/v1/worlds/train2/scene-light@1x.webp` | S | light | 들꽃 장치 노선 스토리·커버 원본 | A river valley with a raised wooden drawbridge in the far background, a small water tower and a riverside cream cottage; the foreground remains clear of mechanisms. |
| 020 | `public/art/v1/worlds/train2/scene-dark@1x.webp` | S | dark | 들꽃 장치 노선 스토리·커버 원본 | A river valley with a raised wooden drawbridge in the far background, a small water tower and a riverside cream cottage; the foreground remains clear of mechanisms. |
| 021 | `public/art/v1/worlds/train2/host@1x.webp` | H | shared | 들꽃 장치 노선 화자 | The river-line engineer: a friendly adult in a muted rust cap, cream shirt, sage work vest and brown boots, holding a small plain brass water flask. |
| 022 | `public/art/v1/worlds/train2/gift@1x.webp` | G | shared | 들꽃 장치 노선 완료·작별 보상 | A polished brass water flask and a folded blue river ribbon, a keepsake of refilling the train at the river tower. |
| 023 | `public/art/v1/worlds/ice/scene-light@1x.webp` | S | light | 펭귄 얼음 나라 스토리·커버 원본 | A calm frozen bay, rounded snow banks, distant low ice cliffs and one small snow hut. Pale blue translucent ice near the edges, a quiet empty foreground, no holes or puzzle tiles. |
| 024 | `public/art/v1/worlds/ice/scene-dark@1x.webp` | S | dark | 펭귄 얼음 나라 스토리·커버 원본 | A calm frozen bay, rounded snow banks, distant low ice cliffs and one small snow hut. Pale blue translucent ice near the edges, a quiet empty foreground, no holes or puzzle tiles. |
| 025 | `public/art/v1/worlds/ice/host@1x.webp` | H | shared | 펭귄 얼음 나라 화자 | The pink-scarf penguin: a small round charcoal penguin with an ivory belly, apricot beak and feet, and a dusty pink knitted scarf, offering a gentle flipper wave. |
| 026 | `public/art/v1/worlds/ice/gift@1x.webp` | G | shared | 펭귄 얼음 나라 완료·작별 보상 | One large friendly-looking silver-blue fish wrapped with a small pink ribbon, a fishing gift without letters. |
| 027 | `public/art/v1/worlds/bee/scene-light@1x.webp` | S | light | 꿀벌의 한붓 꽃길 스토리·커버 원본 | A lush wildflower garden with layered large leaves, gentle flower beds, a distant small beehive and honey-colored afternoon light. No repeated grid of flowers. |
| 028 | `public/art/v1/worlds/bee/scene-dark@1x.webp` | S | dark | 꿀벌의 한붓 꽃길 스토리·커버 원본 | A lush wildflower garden with layered large leaves, gentle flower beds, a distant small beehive and honey-colored afternoon light. No repeated grid of flowers. |
| 029 | `public/art/v1/worlds/bee/host@1x.webp` | H | shared | 꿀벌의 한붓 꽃길 화자 | Bori the honeybee: a small rounded golden bee with two dark body bands, tiny translucent ivory wings, short antennae and a smiling face, floating with a friendly greeting. |
| 030 | `public/art/v1/worlds/bee/gift@1x.webp` | G | shared | 꿀벌의 한붓 꽃길 완료·작별 보상 | A small glass jar of amber honey with a plain cloth lid and one wooden honey dipper, no label. |
| 031 | `public/art/v1/worlds/flow/scene-light@1x.webp` | S | light | 색깔 길 잇기 스토리·커버 원본 | An open village sewing workshop with hanging patchwork flags, rolled fabric, a small wooden table and a breeze moving a few threads; keep the working foreground empty. |
| 032 | `public/art/v1/worlds/flow/scene-dark@1x.webp` | S | dark | 색깔 길 잇기 스토리·커버 원본 | An open village sewing workshop with hanging patchwork flags, rolled fabric, a small wooden table and a breeze moving a few threads; keep the working foreground empty. |
| 033 | `public/art/v1/worlds/flow/host@1x.webp` | H | shared | 색깔 길 잇기 화자 | Solsol the spool friend: a compact wooden spool wrapped in muted teal thread, two small dark eyes, a gentle stitched smile, simple yarn arms and tiny wooden feet, welcoming pose. |
| 034 | `public/art/v1/worlds/flow/gift@1x.webp` | G | shared | 색깔 길 잇기 완료·작별 보상 | A folded handmade patchwork festival banner with sage, apricot and teal cloth pieces joined by visible cream stitches. |
| 035 | `public/art/v1/worlds/memory/scene-light@1x.webp` | S | light | 미지의 세계 스토리·커버 원본 | A quiet explorer station with a postcard shelf, distant misty forest gate, a travel trunk and layered green hills. The shelf contains blank paper backs, no hidden puzzle symbols. |
| 036 | `public/art/v1/worlds/memory/scene-dark@1x.webp` | S | dark | 미지의 세계 스토리·커버 원본 | A quiet explorer station with a postcard shelf, distant misty forest gate, a travel trunk and layered green hills. The shelf contains blank paper backs, no hidden puzzle symbols. |
| 037 | `public/art/v1/worlds/memory/host@1x.webp` | H | shared | 미지의 세계 화자 | The explorer stationmaster: a friendly adult with a soft brown explorer hat, teal waistcoat, cream shirt and a small blank sketchbook, quietly inviting the player to discover a landscape. |
| 038 | `public/art/v1/worlds/memory/gift@1x.webp` | G | shared | 미지의 세계 완료·작별 보상 | A small open travel album with two original landscape miniatures and a folded map corner, no lettering or route labels. |
| 039 | `public/art/v1/worlds/twins/scene-light@1x.webp` | S | light | 거울 토끼의 숲 스토리·커버 원본 | Two welcoming woodland clearings, the left sage-green and the right soft lavender, joined by a quiet central glade. Two small homes sit in the far background, no maze walls or game cells. |
| 040 | `public/art/v1/worlds/twins/scene-dark@1x.webp` | S | dark | 거울 토끼의 숲 스토리·커버 원본 | Two welcoming woodland clearings, the left sage-green and the right soft lavender, joined by a quiet central glade. Two small homes sit in the far background, no maze walls or game cells. |
| 041 | `public/art/v1/worlds/twins/host@1x.webp` | H | shared | 거울 토끼의 숲 화자 | Lulu and Lala together: two small ivory rabbits of equal proportions, one with a sage neckerchief and one with a dusty lavender neckerchief, standing side by side with distinct friendly poses and clear ears. |
| 042 | `public/art/v1/worlds/twins/gift@1x.webp` | G | shared | 거울 토끼의 숲 완료·작별 보상 | Two small warm ceramic teacups beside a tiny moon-shaped biscuit on a wooden tray, a peaceful woodland tea gift. |
| 043 | `public/art/v1/worlds/depot/scene-light@1x.webp` | S | light | 기차 차고지 스토리·커버 원본 | A warm timber engine shed with tall rounded openings, a skylight, small brass lamps and a distant tool shelf. Clear central floor, no vehicles, tracks or signs. |
| 044 | `public/art/v1/worlds/depot/scene-dark@1x.webp` | S | dark | 기차 차고지 스토리·커버 원본 | A warm timber engine shed with tall rounded openings, a skylight, small brass lamps and a distant tool shelf. Clear central floor, no vehicles, tracks or signs. |
| 045 | `public/art/v1/worlds/depot/host@1x.webp` | H | shared | 기차 차고지 화자 | The depot foreperson: a friendly adult with a muted teal work cap, warm ochre overalls and cream sleeves, holding a small polishing cloth and greeting with the other hand. |
| 046 | `public/art/v1/worlds/depot/gift@1x.webp` | G | shared | 기차 차고지 완료·작별 보상 | A folded teal polishing cloth, a small wooden brush and a plain brass oil can arranged as one care-kit gift. |
| 047 | `public/art/v1/worlds/space/scene-light@1x.webp` | S | light | 우주 정거장 스토리·커버 원본 | A friendly orbital station interior with a large rounded window, distant soft planets and restrained star light, cream structural arches and muted blue panels. No spaceships, docking symbols or puzzle grids. |
| 048 | `public/art/v1/worlds/space/scene-dark@1x.webp` | S | dark | 우주 정거장 스토리·커버 원본 | A friendly orbital station interior with a large rounded window, distant soft planets and restrained star light, cream structural arches and muted blue panels. No spaceships, docking symbols or puzzle grids. |
| 049 | `public/art/v1/worlds/space/host@1x.webp` | H | shared | 우주 정거장 화자 | The station astronaut: a small friendly astronaut in a cream fabric suit with muted coral seams, rounded clear helmet, plain brass clasps and a teal utility pouch, waving with one rounded glove. |
| 050 | `public/art/v1/worlds/space/gift@1x.webp` | G | shared | 우주 정거장 완료·작별 보상 | One irregular translucent amber star-stone crystal in a small blue cloth pouch, softly glowing without a rating-star shape. |
| 051 | `public/art/v1/worlds/machine/scene-light@1x.webp` | S | light | 로봇 공장 스토리·커버 원본 | A cozy small robot workshop with rounded machinery silhouettes, brass pipes, hanging unlit bulbs and a soft skylight in the rear. No laser lines or playable mirrors in the background. |
| 052 | `public/art/v1/worlds/machine/scene-dark@1x.webp` | S | dark | 로봇 공장 스토리·커버 원본 | A cozy small robot workshop with rounded machinery silhouettes, brass pipes, hanging unlit bulbs and a soft skylight in the rear. No laser lines or playable mirrors in the background. |
| 053 | `public/art/v1/worlds/machine/host@1x.webp` | H | shared | 로봇 공장 화자 | The factory robot: an original compact cream-and-slate machine with a rounded rectangular head, two small warm light eyes, brass elbow joints, simple mitten-like grippers and short feet, a welcoming open pose. |
| 054 | `public/art/v1/worlds/machine/gift@1x.webp` | G | shared | 로봇 공장 완료·작별 보상 | A single warm glowing bulb with a small brass base, nested in folded soft blue paper, no electric diagram. |
| 055 | `public/art/v1/worlds/clock/scene-light@1x.webp` | S | light | 시계탑 스토리·커버 원본 | Inside a wooden clock tower, softly layered beams, brass gears high in the background and a tall arched window showing a muted sunset. No clock numerals, floor obstacles or interactive clock hands. |
| 056 | `public/art/v1/worlds/clock/scene-dark@1x.webp` | S | dark | 시계탑 스토리·커버 원본 | Inside a wooden clock tower, softly layered beams, brass gears high in the background and a tall arched window showing a muted sunset. No clock numerals, floor obstacles or interactive clock hands. |
| 057 | `public/art/v1/worlds/clock/host@1x.webp` | H | shared | 시계탑 화자 | The clock-tower mouse: a small warm gray mouse with rounded ears, a dusty rose nose, tiny brown shoes and a simple brass bell charm, holding both paws close in a gentle greeting. |
| 058 | `public/art/v1/worlds/clock/gift@1x.webp` | G | shared | 시계탑 완료·작별 보상 | A small polished brass tower bell with a sage ribbon, resting beside one folded cream paper leaf. |
| 059 | `public/art/v1/worlds/volcano/scene-light@1x.webp` | S | light | 화산 섬 스토리·커버 원본 | A friendly volcanic island seen from a safe village edge, a distant rounded volcanic cone, dark basalt outcrops, soft tropical leaves and a blue bay. No flowing hazard paths, panic or destroyed houses. |
| 060 | `public/art/v1/worlds/volcano/scene-dark@1x.webp` | S | dark | 화산 섬 스토리·커버 원본 | A friendly volcanic island seen from a safe village edge, a distant rounded volcanic cone, dark basalt outcrops, soft tropical leaves and a blue bay. No flowing hazard paths, panic or destroyed houses. |
| 061 | `public/art/v1/worlds/volcano/host@1x.webp` | H | shared | 화산 섬 화자 | The island farmer: a friendly adult in a soft straw hat, cream shirt, muted coral vest and sage trousers, holding an empty woven basket and looking hopeful. |
| 062 | `public/art/v1/worlds/volcano/gift@1x.webp` | G | shared | 화산 섬 완료·작별 보상 | A woven basket of tropical fruit with a tiny original green dragon figurine nestled beside it, a warm island keepsake. |
| 063 | `public/art/v1/worlds/pieces/scene-light@1x.webp` | S | light | 조각 맞추기 스토리·커버 원본 | A quiet picture-making studio with wooden frames on the rear wall, stacks of colored paper and a large empty work table. No exact tangram shapes, letters or finished puzzle silhouettes. |
| 064 | `public/art/v1/worlds/pieces/scene-dark@1x.webp` | S | dark | 조각 맞추기 스토리·커버 원본 | A quiet picture-making studio with wooden frames on the rear wall, stacks of colored paper and a large empty work table. No exact tangram shapes, letters or finished puzzle silhouettes. |
| 065 | `public/art/v1/worlds/pieces/host@1x.webp` | H | shared | 조각 맞추기 화자 | Momo the picture-piece friend: an original small rounded wooden artist character with a cream face, muted teal apron, one apricot paper patch on the cap and soft mitten hands, carrying a blank picture frame. |
| 066 | `public/art/v1/worlds/pieces/gift@1x.webp` | G | shared | 조각 맞추기 완료·작별 보상 | A small handmade picture book with layered colorful paper scenes peeking from its pages, no lettering. |
| 067 | `public/art/v1/worlds/coral/scene-light@1x.webp` | S | light | 무지개 산호초 스토리·커버 원본 | A shallow underwater coral garden with layered muted coral branches, soft sun rays, sea grasses and a sandy bottom. Clear central water, no fish characters, game color swatches or grids. |
| 068 | `public/art/v1/worlds/coral/scene-dark@1x.webp` | S | dark | 무지개 산호초 스토리·커버 원본 | A shallow underwater coral garden with layered muted coral branches, soft sun rays, sea grasses and a sandy bottom. Clear central water, no fish characters, game color swatches or grids. |
| 069 | `public/art/v1/worlds/coral/host@1x.webp` | H | shared | 무지개 산호초 화자 | Mulgami the coral friend: a compact original branching coral creature with a warm apricot center, short muted pink and teal branches like arms, small dark eyes and a calm smile, rounded rather than spiky. |
| 070 | `public/art/v1/worlds/coral/gift@1x.webp` | G | shared | 무지개 산호초 완료·작별 보상 | One iridescent scallop shell in restrained apricot, sage and lavender bands, resting on a small folded sea-green cloth. |
| 071 | `public/art/v1/worlds/balance/scene-light@1x.webp` | S | light | 별사탕 저울 스토리·커버 원본 | A cozy starlight candy-festival stall, soft lavender canopy, wooden shelves and small paper lanterns in the back. A quiet cream work area, no scales, numerical labels or puzzle candies in front. |
| 072 | `public/art/v1/worlds/balance/scene-dark@1x.webp` | S | dark | 별사탕 저울 스토리·커버 원본 | A cozy starlight candy-festival stall, soft lavender canopy, wooden shelves and small paper lanterns in the back. A quiet cream work area, no scales, numerical labels or puzzle candies in front. |
| 073 | `public/art/v1/worlds/balance/host@1x.webp` | H | shared | 별사탕 저울 화자 | Somi the star keeper: an original friendly childlike craft character with a soft lavender cap, cream tunic, sage sash and a small plain brass pendant, holding a tiny empty candy pouch, gentle greeting pose. |
| 074 | `public/art/v1/worlds/balance/gift@1x.webp` | G | shared | 별사탕 저울 완료·작별 보상 | A folded cream paper pouch spilling a few pastel jewel-shaped sugar candies, no numbers, symbols or rating stars. |
| 075 | `public/art/v1/worlds/cloud/scene-light@1x.webp` | S | light | 구름 자수 공방 스토리·커버 원본 | A sewing workshop among soft clouds, pale wooden shelves, neatly rolled teal and apricot threads, gentle hanging fabric and a quiet open work table. No stitch chart, clues or finished puzzle picture. |
| 076 | `public/art/v1/worlds/cloud/scene-dark@1x.webp` | S | dark | 구름 자수 공방 스토리·커버 원본 | A sewing workshop among soft clouds, pale wooden shelves, neatly rolled teal and apricot threads, gentle hanging fabric and a quiet open work table. No stitch chart, clues or finished puzzle picture. |
| 077 | `public/art/v1/worlds/cloud/host@1x.webp` | H | shared | 구름 자수 공방 화자 | The cloud workshop keeper: an original small cloud-shaped craft friend with a rounded ivory cloud body, tiny warm gray eyes, an apricot apron and short soft arms, holding a plain wooden embroidery hoop. |
| 078 | `public/art/v1/worlds/cloud/gift@1x.webp` | G | shared | 구름 자수 공방 완료·작별 보상 | A tiny finished embroidered wall hanging with abstract wildflower stitches, a wooden dowel and teal tassels, no lettering or numerical chart. |
| 079 | `public/art/v1/lab/lights-cover@1x.webp` | L | shared | 반딧불 정원 끄기 목록·선택 커버 | Three small handmade lanterns at different gentle brightness levels in a quiet twilight garden, one tiny firefly, warm amber light and a muted blue-green backdrop. |
| 080 | `public/art/v1/lab/tents-cover@1x.webp` | L | shared | 숲속 캠핑 목록·선택 커버 | Two small folded fabric tents beside friendly rounded trees in a soft woodland clearing, a calm camping scene without people, fire, clues or a grid. |
| 081 | `public/art/v1/lab/animalsudoku-cover@1x.webp` | L | shared | 동물 친구 스도쿠 목록·선택 커버 | Four original animal friends, a ginger cat, a brown dog, an ivory rabbit and a yellow chick, peeking over a soft wooden partition, each clearly distinct and equally prominent. |
| 082 | `public/art/v1/lab/bridges-cover@1x.webp` | L | shared | 섬 다리 놓기 목록·선택 커버 | Three small sandy islands with rounded grass tops and two simple wooden bridges over calm teal water, an inviting landscape with no numbers or arrows. |
| 083 | `public/art/v1/lab/parking-cover@1x.webp` | L | shared | 꼬마 주차장 목록·선택 커버 | Three original small wooden toy vehicles in muted coral, teal and ochre beside a tidy miniature garage, with clear different lengths, no arrows or playable grid. |
| 084 | `public/art/v1/lab/treasure-cover@1x.webp` | L | shared | 보물섬 탐험 목록·선택 커버 | A small open wooden treasure chest, a blank folded map, a seashell and a tiny shovel on a soft sandy island, warm inviting exploration without a skull or written markings. |
| 085 | `public/art/v1/lab/paint-cover@1x.webp` | L | shared | 물감 병 정리 목록·선택 커버 | Three squat transparent craft bottles holding neat bands of muted red, blue and yellow paint on a small wooden shelf, one folded cloth, no labels or game symbols. |
| 086 | `public/art/v1/lab/stars-cover@1x.webp` | L | shared | 한붓 별자리 목록·선택 커버 | A handful of larger hand-cut cream paper stars floating over a deep muted blue night sky, a delicate curving thread suggests a constellation without an exact solvable network. |
| 087 | `public/art/v1/memory/postcards/mist-station@1x.webp` | P | shared | 기억 2장 안개 너머 역 | A small cream station with a curved teal roof emerging from soft low mist, a quiet platform and distant sage hills. |
| 088 | `public/art/v1/memory/postcards/forest-gate@1x.webp` | P | shared | 기억 2장 숲의 입구 | A gentle wooden arch between two rounded forest trees, with a quiet sunlit clearing visible beyond it. |
| 089 | `public/art/v1/memory/postcards/sun-clearing@1x.webp` | P | shared | 기억 2장 햇살 공터 | A warm woodland clearing with a broad shaft of soft sunlight, low grass and a few large wildflowers near the edges. |
| 090 | `public/art/v1/memory/postcards/tree-house@1x.webp` | P | shared | 기억 2장 나무 위 쉼터 | A tiny original timber tree house nestled in a broad rounded tree, a short simple ladder and soft cream curtains. |
| 091 | `public/art/v1/memory/postcards/waterfall@1x.webp` | P | shared | 기억 2장 작은 폭포 | A small clear waterfall stepping over rounded mossy stones into a calm blue-green pool, no people. |
| 092 | `public/art/v1/memory/postcards/picnic@1x.webp` | P | shared | 기억 2장 소풍 쉼터 | A folded apricot-and-cream picnic blanket beneath a generous shade tree, a tiny woven basket and empty wooden bench. |
| 093 | `public/art/v1/memory/postcards/river-bridge@1x.webp` | P | shared | 기억 2장 물길 다리 | A low arched wooden footbridge across a slow winding stream, gentle banks, reed grasses and a few distant trees. |
| 094 | `public/art/v1/memory/postcards/rainbow-hill@1x.webp` | P | shared | 기억 2장 비 갠 언덕 | A broad soft hill after rain, a restrained three-color rainbow in the distance and a small reflective pond. |
| 095 | `public/art/v1/memory/postcards/sunset-yard@1x.webp` | P | shared | 기억 2장 노을 뜰 | A quiet miniature station yard at peach sunset with low wooden fences and a large soft sun near the horizon, no rail tracks or trains. |
| 096 | `public/art/v1/memory/postcards/sea-gate@1x.webp` | P | shared | 기억 2장 바다로 가는 문 | A gap between two woodland headlands revealing a peaceful blue bay, pale sand and soft distant islands. |
| 097 | `public/art/v1/memory/atlas@1x.webp` | A | shared | 기억 3장 2×5 연속 지도 | Place these ten regions in reading coordinates: row one, left a quiet shore and right a lighthouse cape; row two, left an observatory and right a sky launch platform; row three, left a cloud footbridge and right a ring-shaped harbor; row four, left a lake valley and right a floating garden; row five, left a starlit field and right a welcoming arrival pavilion. Use one continuous land-and-sky composition, no seams, no route lines and no text. |
| 098 | `public/art/v1/shared/guide-thinking@1x.webp` | H | shared | 역장님 도움말 표정 | The exact same approved village stationmaster, same navy cap, teal scarf, cream shirt, navy jacket and plain round brass badge. A gentle thinking pose with one hand near the chin, calm curious expression, not distressed. Preserve the identity, outfit, proportions and lighting exactly. |
| 099 | `public/art/v1/shared/guide-cheering@1x.webp` | H | shared | 역장님 축하 표정 | The exact same approved village stationmaster, same navy cap, teal scarf, cream shirt, navy jacket and plain round brass badge. A warm happy smile and one raised open hand, relaxed celebratory pose. Preserve the identity, outfit, proportions and lighting exactly. |
| 100 | `public/art/v1/shared/clear-vignette@1x.webp` | Q | shared | 일반 스테이지 완료 공통 | A small open travel case with folded wildflower paper ribbons and a warm miniature lantern, expressing gentle achievement without implying any particular score or ranking. |

### D4. 커버 파생 32종과 기억 지도 crop

커버는 다음 원본에서 생성 없이 추출한다. 각 행의 light와 dark 각각 1x/2x 두 파일을 만든다. S 원본의 중경 랜드마크를 중심으로 2:1 crop하며 인물이 없으므로 잘리는 얼굴이 없어야 한다. 모든 파일을 자동 center-crop한 뒤 끝내지 말고 344px 카드에서 실루엣을 확인한다.

| 원본 월드 | light 파일(1x) | dark 파일(1x) | 규격 |
|---|---|---|---|
| train | `public/art/v1/worlds/train/cover-light@1x.webp` | `public/art/v1/worlds/train/cover-dark@1x.webp` | C; 각 @2x 추가 |
| train2 | `public/art/v1/worlds/train2/cover-light@1x.webp` | `public/art/v1/worlds/train2/cover-dark@1x.webp` | C; 각 @2x 추가 |
| ice | `public/art/v1/worlds/ice/cover-light@1x.webp` | `public/art/v1/worlds/ice/cover-dark@1x.webp` | C; 각 @2x 추가 |
| bee | `public/art/v1/worlds/bee/cover-light@1x.webp` | `public/art/v1/worlds/bee/cover-dark@1x.webp` | C; 각 @2x 추가 |
| flow | `public/art/v1/worlds/flow/cover-light@1x.webp` | `public/art/v1/worlds/flow/cover-dark@1x.webp` | C; 각 @2x 추가 |
| memory | `public/art/v1/worlds/memory/cover-light@1x.webp` | `public/art/v1/worlds/memory/cover-dark@1x.webp` | C; 각 @2x 추가 |
| twins | `public/art/v1/worlds/twins/cover-light@1x.webp` | `public/art/v1/worlds/twins/cover-dark@1x.webp` | C; 각 @2x 추가 |
| depot | `public/art/v1/worlds/depot/cover-light@1x.webp` | `public/art/v1/worlds/depot/cover-dark@1x.webp` | C; 각 @2x 추가 |
| space | `public/art/v1/worlds/space/cover-light@1x.webp` | `public/art/v1/worlds/space/cover-dark@1x.webp` | C; 각 @2x 추가 |
| machine | `public/art/v1/worlds/machine/cover-light@1x.webp` | `public/art/v1/worlds/machine/cover-dark@1x.webp` | C; 각 @2x 추가 |
| clock | `public/art/v1/worlds/clock/cover-light@1x.webp` | `public/art/v1/worlds/clock/cover-dark@1x.webp` | C; 각 @2x 추가 |
| volcano | `public/art/v1/worlds/volcano/cover-light@1x.webp` | `public/art/v1/worlds/volcano/cover-dark@1x.webp` | C; 각 @2x 추가 |
| pieces | `public/art/v1/worlds/pieces/cover-light@1x.webp` | `public/art/v1/worlds/pieces/cover-dark@1x.webp` | C; 각 @2x 추가 |
| coral | `public/art/v1/worlds/coral/cover-light@1x.webp` | `public/art/v1/worlds/coral/cover-dark@1x.webp` | C; 각 @2x 추가 |
| balance | `public/art/v1/worlds/balance/cover-light@1x.webp` | `public/art/v1/worlds/balance/cover-dark@1x.webp` | C; 각 @2x 추가 |
| cloud | `public/art/v1/worlds/cloud/cover-light@1x.webp` | `public/art/v1/worlds/cloud/cover-dark@1x.webp` | C; 각 @2x 추가 |

기억 3장은 `memory/atlas` 한 이미지의 정확한 2×5 영역을 사용한다. 기존 `postcard.map.row/col`을 유지한다. 좌표는 0부터 시작하며 순서대로 `shore(0,0), cape(0,1), launch(1,1), observatory(1,0), sky-bridge(2,0), ring-harbor(2,1), garden(3,1), lake-valley(3,0), star-field(4,0), arrival(4,1)`이다. 하나의 원본을 쓰므로 이음새를 각각 생성해서 맞추는 문제가 없다. 생성 그림의 랜드마크가 지정된 영역 안에 들어가지 않으면 재생성/수정하며 수집 순서나 저장 ID를 그림에 맞춰 바꾸지 않는다. 정확한 연결 경로는 기존과 같이 별도 벡터로 표현한다.

### D5. 총 용량과 제작 순서

모든 상한은 전송/저장되는 WebP 파일의 **KiB(1,024바이트)** 기준이다. 원본 PNG의 용량이나 브라우저 디코딩 메모리가 아니다.

| 묶음 | 독립 생성 원본 | 파생 종류 | 배포 WebP 수 | 1x+2x 전체 상한 |
|---|---:|---:|---:|---:|
| 타이틀 T | 2 | 0 | 4 | 760 KiB |
| 지도 스트립 M | 6 | 0 | 12 | 1,800 KiB |
| 부가 화면 헤더 U | 6 | 0 | 12 | 1,560 KiB |
| 월드 스토리 S | 32 | 0 | 64 | 12,800 KiB |
| 월드 커버 C | 0 | 32 | 64 | 3,680 KiB |
| 인물 H | 18 | 0 | 36 | 1,710 KiB |
| 기념품 G | 16 | 0 | 32 | 1,200 KiB |
| 실험실 커버 L | 8 | 0 | 16 | 960 KiB |
| 기억 엽서 P | 10 | 0 | 20 | 1,400 KiB |
| 기억 지도 A | 1 | 0 | 2 | 540 KiB |
| 공통 축하 Q | 1 | 0 | 2 | 125 KiB |
| **합계** | **100** | **32** | **264** | **26,535 KiB ≈ 25.91 MiB** |

**배포 아트 전체는 여유분을 포함해 28MiB 이내**로 제한한다. 이 수치는 두 테마와 두 해상도를 모두 합친 서버 파일 예산이다. 최초 방문에 28MiB를 다운로드하는 설계가 아니다. 일반 방문은 필요한 테마·크기만 받는다. 기본 아트 캐시는 12MiB, 선택적인 전체 그림 오프라인 팩은 28MiB를 상한으로 삼는다. 앱 코드·글꼴까지 합친 전체 설치 예산은 32MiB 이하를 목표로 한다. 초기 버전에서 ‘전체 그림 저장’ 기능을 반드시 추가할 필요는 없으며, 기본 게임은 그림이 없어도 오프라인 작동해야 한다.

제작 순서는 다음과 같다.

1. **기준 4장**: 001 타이틀 light, 015 train scene-light, 017 train host, 018 train gift. 한 장면에 합성해 SVG 열차·HTML 한글과 함께 비교한다. 독창성·재질·얼굴 비율·투명 경계를 확정한 뒤 확장한다.
2. **대조가 큰 월드**: ice, space, coral, cloud의 light/host/gift를 만들어 같은 스타일이 얼음·우주·수중·천 재료를 수용하는지 확인한다. 동시에 타이틀과 train의 dark를 제작한다.
3. **나머지 월드와 지도/헤더**: 각 월드의 light 승인본을 dark 편집의 참조로 사용한다. 같은 인물의 재등장에는 최초 승인 host를 참조한다. ‘밤’이라는 이유로 다른 집이나 다른 인물을 새로 만들지 않는다.
4. **보상과 목록**: lab 커버, 엽서, 연속 지도, 역장님 두 표정을 만든다. 마지막에 32개 cover를 crop하고 1x/2x를 인코딩한다. 모든 후보·탈락본은 `public/` 밖에 보관한다.

각 묶음의 통과 조건은 ① 스타일/인물 일관성 ② 기존 게임·캐릭터와 혼동되는 외형 없음 ③ 문자·가짜 UI 없음 ④ 작은 폰에서 주요 실루엣 식별 ⑤ 테마 양쪽 알파 프린지 없음 ⑥ 정해진 치수/포맷/용량 ⑦ 이미지 실패 시 SVG/색면 fallback 확인이다. 자동 검사로 독창성을 보장한다고 주장하지 않는다. 100장은 **최종 승인 원본 수**이며 후보·재생성 호출 수는 더 많을 수 있다.

## E. 구현 계획: 검토 가능한 8개 슬라이스

아래는 다음 단계의 변경 계획이다. 현재 수행한 변경이 아니다. 1–3은 공통 기반이며, 4 이후도 한 번에 모든 화면을 갈아엎지 않고 대표 화면을 통과시킨 후 같은 패턴을 적용한다. 각 슬라이스는 독립적으로 빌드 가능해야 한다. 기존 퍼즐 데이터, 저장 키, 정답/별 계산을 바꾸지 않는다.

### 1. 의미 토큰과 한글 가독성

- **파일**: 신규 `src/ui/tokens.css`, `public/fonts/`와 라이선스; 기존 `src/main.tsx`, `src/styles.css`, `src/theme.css`, `src/phoneLayout.css`, `src/coverScreen.css`, `src/ui/art/palette.ts`. `src/ui/look.ts`는 재료색 참조를 검토하되 저장된 꾸미기 ID의 의미를 유지한다.
- **변경**: B의 색/타이포/간격/반경/그림자 토큰을 정의하고 기존 변수에 호환 alias를 둔다. light 주황 CTA 글자를 어둡게 수정한다. 글꼴은 자체 호스팅 400/700 subset, 명시적 행간으로 고정한다. 토큰 CSS는 기초 레이어로 먼저 읽고 현재 `styles → coverScreen → phoneLayout → theme` override 관계를 명시적으로 관리한다.
- **완료 기준**: 기본 본문/CTA 대비 4.5:1 이상, 핵심 안내 14px 이상, 폰트 합계 450KiB 이하. 344px에서 제목/CTA가 잘리지 않고 font swap 전후 보드가 밀리지 않는다. 의미색 매칭 퍼즐은 색 이름·기호·정답과 그대로 대응한다.
- **검증**: build/typecheck, `e2e/theme.e2e.ts`, `e2e/phone-layout.e2e.ts`, `e2e/coverScreen.e2e.ts`. before와 같은 타이틀·bee·cloud·lab 선택 화면을 두 테마로 비교한다. 글꼴 로딩 차단 및 OS fallback에서도 한글이 보이는지 확인한다.

### 2. 버튼·아이콘·패널의 공통 규격

- **파일**: 신규 `src/ui/primitives/{Button,Icon,Panel,GameHeader}.tsx`와 대응 CSS; 기존 `src/ui/TitleScreen.tsx`, `src/ui/StageSelect.tsx`, `src/ui/IntroCard.tsx`, `src/lab2/kit.tsx`, `src/lab2/lab2.css`.
- **변경**: primary/secondary/quiet 버튼, 44px 아이콘 버튼, heading/meta/toolbar의 공통 크기와 배치를 만든다. 테마·소리·뒤로·이야기·다시·힌트·저장·평가 아이콘을 같은 SVG 계열로 바꾼다. `LabTool`의 pointerup 및 click 중복 방지 동작은 그대로 보존한다. 첫 이행은 train 헤더와 lab 목록으로 제한해 크기 규칙을 검토한 뒤 나머지로 확장한다.
- **완료 기준**: 대표 화면의 같은 행동이 같은 아이콘/라벨/터치 크기를 갖는다. 아이콘만 보이는 버튼도 접근 가능한 이름과 focus-visible이 있다. 비활성·pressed·selected를 색 하나로만 구분하지 않는다. HTML button을 장식 div로 바꾸지 않는다.
- **검증**: 기존 role/name 기반 e2e를 유지한다. 라벨을 의도적으로 바꾸면 같은 기능을 검증하는 assertion만 함께 갱신한다. 키보드 탭 순서, 한 번의 터치에 한 번만 실행되는지, 344px 툴바 줄바꿈을 점검한다. 단순 색 변경을 위한 구현 복제 unit test는 추가하지 않는다.

### 3. 이미지 파이프라인과 오프라인 경계

- **파일**: 신규 `src/ui/art/manifest.ts`, `src/ui/art/ArtImage.tsx`, 에셋 치수/해시/용량 검사 스크립트와 승인된 `public/art/v1/`; 기존 `scripts/serviceWorker.ts`, `src/serviceWorker.test.ts`, `e2e/serviceWorker.e2e.ts`, `vite.config.ts`, `src/main.tsx`.
- **변경**: `ArtImage`에 고정 width/height 또는 aspect-ratio, 테마, srcset/sizes, focal point, 오류 fallback을 넣는다. 현재 보이는 타이틀 주인공 그림 **한 장만** eager/high priority 또는 preload한다. 화면 아래 커버는 lazy/async decode, 스토리는 진입 의도가 생긴 다음 현재 배경+인물만 먼저 읽는다. 두 테마·두 크기를 동시에 preload하지 않는다. Playwright DPR 1 성공만으로 실제 DPR 2–3 선명도를 판단하지 않는다.
- **캐시 설계**: 필수 HTML/모든 JS lazy chunk/worker/CSS/필수 글꼴/SVG fallback은 버전별 core cache에 계속 완전 precache한다. 생성 아트는 별도 `rail-art-*` namespace와 manifest를 사용해 요청 성공 시 runtime cache에 넣는다. 현재 activate가 `rail-tiles-*`를 삭제하므로 아트 캐시를 그 접두사에 무심코 넣지 않는다. 12MiB 용량 관리와 최근 사용 정보는 SW 재시작 후에도 유지하고, quota/write failure는 잡아서 온라인 표시 또는 fallback으로 처리한다. Cache API가 자동 LRU를 해 준다고 가정하지 않는다.
- **완료 기준**: 아트 한 파일의 404/중단/저장 실패가 앱 업데이트를 막지 않는다. 구버전 탭은 구버전 코드/worker를 계속 쓴다. 새 워커에 무조건 skipWaiting을 넣지 않는다. 네트워크 없는 상태에서도 방문하지 않은 월드와 lab 게임의 **코드와 플레이**가 열리며, 미저장 아트는 기존 SVG/색면으로 표시된다. `/repository-name/` 하위 배포에서도 URL이 맞는다.
- **검증**: 서비스워커 unit/e2e의 핵심 보장인 버전 일치·전체 실행 코드 오프라인을 유지한다. 기존 ‘모든 public 파일’ assertion은 **필수 파일과 선택 아트의 명시적 분류**를 검증하도록 변경한다. 아트 404, 느린 이미지, offline 재방문, 두 탭 업데이트, 캐시 상한, 테마 전환, base 경로 테스트가 필요하다. 대량 생성물을 추가하기 전에 이 슬라이스를 끝낸다.

### 4. 첫인상: 타이틀·지도·선택·부가 헤더

- **파일**: `src/ui/{TitleScreen,RouteMap,StageSelect,Garage,DailyBoard}.tsx`, `src/lab2/LabApp.tsx`, `src/ui/routeLayout.ts`, `src/styles.css`, `src/phoneLayout.css`, `src/theme.css`.
- **변경**: 타이틀 풍경 위에 현재 꾸민 벡터 기차를 올린다. 지도 뒤에 세 구간 풍경을 넣고 Fold 우측 선택 카드에 여행지 커버를 넣는다. 스테이지 선택은 얕은 커버, 차고/게시판/실험실은 U 헤더, lab 목록은 L 커버를 사용한다. 지도 좌표/역 히트 영역은 현재 계약을 유지한다. 미선택 16개 월드의 스토리 원본을 한꺼번에 불러오지 않는다.
- **완료 기준**: 이미지가 있는 곳만 보고도 현재 여행지를 구분할 수 있다. 344px에서는 주요 행동이 장식 아래로 밀리지 않고, 707px 지도 우측 빈 공간이 선택 역 설명으로 쓰인다. 꾸민 기차와 고정 그림 기차가 중복되지 않는다. 지도 scroll restoration/잠금/이어하기 동작은 유지된다.
- **검증**: `routeLayout.test.ts`, `routeMap.e2e.ts`, `theme.e2e.ts`, 가족 viewport 레이아웃 테스트. 새 저장/진행 저장 타이틀, 지도 상·중·하, 선택, 차고, 게시판, lab 목록을 light/dark로 촬영한다. 이미지 차단 상태도 대표 2화면에서 확인한다.

### 5. 스토리 무대와 수집 보상

- **파일**: `src/ui/WorldStory.tsx`, `src/ui/stories.tsx`, `src/ui/story/kit.tsx`, `src/ui/story/*Scene.tsx`, `src/ui/story/story.css`, `src/pieces/Art.tsx`, `src/balance/BalanceScene.tsx`, `src/cloud/CloudScene.tsx`, `src/memory/PostcardArt.tsx`, `src/memory/MemoryCollection.tsx`.
- **변경**: 배경/인물/사건/대사의 네 레이어를 표준화한다. 먼저 train+cloud로 평면/공방 양쪽 합성을 확인하고 나머지 월드로 확대한다. 16 host와 gift, 기억 엽서/연속 지도를 연결한다. `beat/arrived/hurry/onArrive`와 서사에 필요한 장치 변화는 벡터로 유지한다. 인물 위치를 말풍선 화자와 맞춘다.
- **완료 기준**: 이름만 있던 화자가 실제 모습으로 등장하고, 같은 인물의 크기/눈/조명이 일관된다. 세 대사를 진행해도 인물이 불필요하게 교체되지 않는다. 열차 도착을 기다리는 로직이 이미지 decode와 결합되지 않는다. 기억 지도 수집 순서·가림·해금은 현재와 동일하다. 전체 지도는 최대 640 CSS px, 엽서/지역 상세는 최대 320 CSS px로 표시하며 펼쳐 보지 않은 수집 그림은 미리 decode하지 않는다.
- **검증**: `src/ui/stories.test.ts`, `e2e/memory.e2e.ts`, 관련 월드 e2e. 16코스 story-1/story-3, 전체 모은 기억 지도, 이미지 실패 장면을 S24/Fold light/dark로 비교한다. 일반/축소 모션 두 상태에서 출발 버튼 활성화와 대사 진행을 확인한다.

### 6. SVG 보드 재료 정리

- **파일**: `src/ui/{Board,BoardFirst}.tsx`, `src/ui/art/{palette,SceneryArt,TrackArt,TrainArt,Season2Art}`, `src/penguin/{IceBoard,IceArt}.tsx`, `src/depot/{DepotBoard,DepotArt}.tsx`, `src/space/{SpaceBoard,SpaceArt}.tsx`, `src/machine/{MachineScreen,MachineArt}.tsx`, `src/clock/{ClockBoard,ClockArt}.tsx`, `src/volcano/{VolcanoScreen,VolcanoArt}.tsx`와 각 CSS. 확장자가 생략된 art 항목은 기존 `.ts`/`.tsx` 파일을 가리킨다.
- **변경**: 바닥·고정 구조·움직이는 말·상태 표시의 네 명도 계층과 공통 광원을 적용한다. 얼음 사선/공장 리벳/화산 잔디의 과한 대비를 낮춘다. 먼저 train/ice 두 코스에서 수치화하고 동일 규칙을 다른 SVG 보드에 적용한다. 큰 배경 한 장 외에는 타일별 래스터를 넣지 않는다.
- **완료 기준**: 의미 있는 말/경로가 장식보다 먼저 보인다. `viewBox`, 셀 좌표, pointer transform, 회전 중심, 레일 연결, 힌트 강조는 그대로다. DOM/SVG 노드 수와 필터 수가 재질 변경만으로 크게 늘지 않는다. 다크에서도 빈 칸·벽·출구를 구분할 수 있다.
- **검증**: 기존 월드 model/unit, `legacyCompletion.e2e.ts`, 가족 viewport e2e. 첫 판뿐 아니라 좁은 셀·여러 장치가 겹친 후반 판을 촬영한다. drag/rotate/undo/hint/complete를 기존 helper로 검증하고 `look.ts`의 지붕/연기/장식 조합도 대표 프리뷰를 확인한다.

### 7. DOM 보드와 실험실의 소재·밀도

- **파일**: `src/lab/LabBoard.tsx`와 CSS, `src/flow/{FlowBoard,FlowArt}.tsx`, `src/memory/{MemoryScreen,MemoryBoard,MemoryArt}.tsx`, `src/pieces/{PiecesScreen,Art}.tsx`, `src/coral/CoralScreen.tsx`, `src/balance/BalanceScreen.tsx`, `src/cloud/{CloudScreen,Artwork}.tsx`, 각 월드 CSS, `src/lab2/games/*/{Screen.tsx,*.css,art.tsx}`의 존재하는 파일.
- **변경**: flow의 얕은 천/실 그림자를 재료 기준으로 삼아 카드·산호·접시·자수틀을 정리한다. 실험실은 각 소재를 유지하면서 헤더/도구/표시 아이콘만 공통화한다. cloud 밀집 판에는 기존 확대/이동을 더 명확하게 제공하고, 작은 단서의 입력 방식과 coral 규칙 버튼 폭을 해결한다. 보드 위 배경 이미지가 숫자/색 정보를 가리지 않게 한다.
- **완료 기준**: 색+기호 중복 표시는 모두 유지된다. 카드 짝과 동물 스도쿠 얼굴은 동일 벡터를 재사용한다. 344px의 고밀도 cloud가 확대 상태에서 44px 이상의 칸과 조작 영역을 제공하고 확대/축소 전환을 찾을 수 있다. 작은 dpad로 조작하는 twins의 비상호작용 그림 칸을 억지로 44px로 키우지 않는다.
- **검증**: `flow`, `memory`, `pieces`, `coral`, `balance`, `cloud`, `bee50`, `compactBee`, `lab`, `lab2-*` 관련 e2e 및 해당 model unit. 이번 dense 샘플을 같은 조건으로 다시 찍는다. 숫자/모양 읽기, 한 손 드래그, 확대 상태의 내부 스크롤, 선택/오류/완료 피드백을 확인한다.

### 8. 결과와 모션, 전체 회귀 마감

- **파일**: `src/ui/{StageCompletion,ResultOverlay}.tsx`, `src/ui/art/Ceremony.tsx`, `src/ui/story/kit.tsx`, `src/ui/TitleScreen.tsx`, `src/lab2/kit.tsx`, 각 결과 연결부와 CSS, `e2e/assertCompletion.ts`, `e2e/tools/gfxShots.shot.ts`.
- **변경**: 일반 스테이지에는 작은 공통 축하 Q, 챕터/월드 완료에는 해당 G와 인물 반응을 넣는다. 별은 실제 점수만큼 기존 SVG로 표시한다. 피드백은 눌림 80–120ms, 선택/되돌리기 120–180ms, 패널 등장 180–240ms 범위로 정리한다. 축하 입자는 최대 24개·1회·1초 내, transform/opacity 위주로 제한한다. reduced-motion에서는 이동/입자/지연 순차 등장을 없애고 결과 정보는 즉시 보인다. pointerup 방지와 필수 게임 순서 지연은 별도로 검증한다.
- **완료 기준**: 결과의 주인공은 성취·기념품·다음 행동이며 장식이 버튼을 가리지 않는다. 344px에서 결과 문구와 다음/다시 버튼이 사용 가능하다. 숨겨진 탭에서 장식 rAF가 계속 돌지 않는다. 일반/축소 모션에서 결과 상태와 별 개수는 같다.
- **검증**: 전체 `npm run build`, `npm test`, `npx playwright test`로 현재 426개 e2e와 추가된 회귀 항목을 통과시킨다. 같은 촬영 명령으로 `shots/after`를 만들고 본 문서의 before와 비교한다. 실제 가족 폰에서 설치/오프라인/라이트·다크/접었다 펼치기/소리·모션 전환을 최종 확인한다. 성능·레이아웃·캐시 예산은 F의 조건을 적용한다.

## F. 제약·위험과 수용 기준

### F1. 현행 번들과 서비스워커가 가장 큰 선행 조건

현재 build의 메인 JS는 **871.30kB, gzip 266.29kB**, 메인 CSS는 **141.51kB, gzip 29.67kB**, 전체 `dist/` 파일 합계는 **1,439,006바이트(약 1.37MiB)**였다. Vite는 메인 chunk 500kB 초과 경고를 냈다. 이 수치들은 정적 파일 용량이며 실제 첫 화면 전송량·실행 시간 측정값은 아니다. `lab2/registry.ts`는 진입 시 여러 게임 index를 읽고 화면 chunk를 지연 로드한다. 그림 도입을 핑계로 모든 게임 화면/에셋을 eager import하지 않는다.

`serviceWorker.ts`는 현재 **모든 build/public 파일을 열거·해시한 뒤 install에서 cache.addAll**한다. 생성 이미지 264개를 그냥 public에 넣으면 1x/2x와 light/dark가 전부 설치 다운로드에 붙는다. 한 파일의 다운로드 실패도 설치 실패로 이어지고, 아트 수정만으로 새 캐시가 생긴다. 현행 fetch의 cache miss는 네트워크로 읽기만 하며 새 응답을 runtime cache에 넣지 않는다. 따라서 ‘precache 목록에서 이미지만 빼기’만 하면 방문한 그림조차 오프라인에 남지 않는다. [Cache.addAll 동작](https://developer.mozilla.org/en-US/docs/Web/API/Cache/addAll)

**필수 코드의 원자적 설치와 버전 일치 보장은 보존하면서 아트만 선택 캐시로 분리**해야 한다. 오프라인 보장은 성공적인 첫 온라인 설치 이후다. 한 번도 방문하지 않은 사이트의 완전한 오프라인 첫 설치를 약속하지 않는다. 기존 `rail-tiles:progress` schemaVersion 2, stories/last/stars, train look, lab 평가/수집 기록은 캐시 정책과 별개이며 삭제·마이그레이션하지 않는다.

### F2. 전송·디코딩·저사양 폰 예산

아래는 **앞으로 측정할 수용 목표**이며 이번 감사에서 달성했다고 측정한 결과가 아니다.

| 항목 | 목표 / 확인 방법 |
|---|---|
| core precache | 코드·CSS·worker·fallback·필수 폰트 합산 3MiB 이내를 1차 목표로 한다. 파일 분류별 바이트를 build 보고서로 검사한다. |
| 첫 화면 신규 아트 | 현재 테마/현재 크기의 주인공 그림+필요한 컷아웃 합산 400KiB 이내. 타이틀만 열었는데 다른 15개 월드 그림이 내려오면 실패다. |
| 아트 저장 공간 | 기본 runtime cache 12MiB, 배포 전체 아트 28MiB, 선택 전체 팩+core 32MiB 목표. 구버전 탭과 새 버전이 공존하는 동안 일시적으로 합계가 증가함을 고려한다. |
| 해상도 선택 | 최대 납품 2x를 사용한다. DPR 3 폰에서도 무조건 3x를 추가하지 않는다. srcset/sizes로 렌더 크기에 맞게 선택하고 save-data 환경은 가능한 경우 1x를 우선한다. 브라우저 지원 여부에 기대어 유일한 최적화로 삼지 않는다. |
| 디코딩 메모리 | 1120×600 배경 하나는 RGBA 약 2.56MiB, 1280×800 타이틀은 약 3.91MiB다. 압축 200KiB가 메모리 200KiB를 뜻하지 않는다. A의 2x 연속 지도는 약 9.77MiB이므로 수집 패널을 펼쳐 지도에 접근할 때 로드한다. 현재 화면의 래스터 RGBA 합계는 16MiB 이내를 목표로 하며 실제 GPU/복사본 메모리는 별도로 관찰한다. |
| 동시 요청/해제 | 현재 장면을 우선하고 다음 장면 예비 로드는 한 묶음까지만. 떠난 화면의 디코딩 이미지와 canvas 참조를 해제한다. 100장을 숨겨 놓고 CSS로만 가리지 않는다. |
| 프레임/입력 | 장식으로 새로 생기는 50ms 이상 main-thread long task를 없애는 것을 목표로 trace를 비교한다. 실제 S24+/Fold와 CPU slowdown 4× 보조 측정에서 드래그·카드 뒤집기·힌트 입력이 밀리지 않는지 본다. 에뮬레이션 FPS만으로 실기기 합격을 선언하지 않는다. |
| 레이아웃 안정성 | 이미지/폰트의 늦은 로드가 보드 hit test/가용 높이를 바꾸지 않도록 치수를 예약한다. 이미지 로드 시 사용자 입력 위치가 이동하면 실패다. |

### F3. 344px 커버·폴더블에서 이미 관찰된 문제

- `fold5-cover-app--light--cloud-play-10x10.png`의 10×10 칸은 약 **29px**였다. 같은 JSON에서 작은 입력 대상 120개가 잡히며 단서도 작다. `...--cloud-play-10x10-zoom.png`에서는 확대/내부 이동으로 보이는 작은 대상 문제가 줄었다. 큰 칸과 단서를 한 화면에 모두 넣을 수 없으므로 기존 확대 방식의 발견성과 단서 조작 방식을 개선한다. 서로 겹치는 투명 hitbox만 확대하는 방식은 쓰지 않는다.
- `s24plus-app--light--cloud-play-1.json`에서 열 단서 버튼은 **88×32px**, 행 단서는 **20×88px**였다. 첫 판도 단서의 한 변이 44px 미만이다. `s24plus-app--light--coral-play-1.json`의 규칙 버튼은 **41×44px**, 344px dense memory의 소리 버튼은 **43×44px**였다. 1px 차이는 치명적 오류로 과장하지 않되 공통 버튼 규격에서 해결한다.
- 이번 344px 표본에는 **문서 전체의 가로 넘침이 없었다**. 이는 타이틀/지도/선정한 밀집 판에서 확인한 결과이며 모든 스테이지/모달/글꼴 크기를 검증했다는 뜻은 아니다. cloud 확대의 보드 내부 스크롤은 의도된 동작이다.
- `coverScreen.css`의 주 대상은 높이 480px 이하의 낮은 화면이다. 파일명만 보고 Fold 344px 세로 커버 대응이라고 판단하면 안 된다. 세로 폰 규칙은 `phoneLayout.css`와 각 월드 CSS도 함께 본다.
- Fold 메인 707px은 지도에서 2열이지만, 일반 플레이의 넓은 2열 조건인 min-width 760px에 못 미친다. 그래서 큰 보드 위/아래 빈 공간이 남는 화면이 있다. 화면 폭만으로 새 고정 2열을 강제하지 말고 사용 가능한 세로 높이와 최대 보드 크기를 비교한다.
- 새로운 인물/커버 때문에 보드나 다음 버튼이 작아지는 것을 허용하지 않는다. 344px에서는 장식 높이부터 줄이고 안내는 접을 수 있게 한다. 접기/펼치기 도중 드래그 좌표가 바뀌는 기존 보호도 유지한다.

### F4. 접근성과 어린이 조작

일반 텍스트 4.5:1, 큰 텍스트 3:1, 필요한 기능 경계/기호는 주변과 3:1을 목표로 측정한다. B의 예시 대비는 명시된 두 단색 간 계산이며 사진 위/disabled/pressed/hover 등 모든 상태의 합격을 대신하지 않는다. 이미지 위 글자는 안정된 단색 패널에 둔다. [WCAG 텍스트 대비 설명](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), [비텍스트 대비 설명](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)

**44×44 CSS px는 이 프로젝트의 어린이 터치 목표**다. 이를 WCAG AA의 일률적인 필수값이라고 표현하지 않는다. 실제 WCAG의 44px 기준은 강화된 target-size 기준이다. 더 작은 퍼즐 칸에는 겹치지 않는 확대/대체 조작을 제공한다. 화면의 비상호작용 그림까지 터치 대상으로 간주하지 않는다. [WCAG Target Size (Enhanced)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html)

키보드 focus-visible, 버튼 이름, 선택/눌림 상태, 결과의 알림과 다음 행동을 유지한다. 색만으로 정답·짝·위험을 표시하지 않는다. 생성 인물 alt를 모든 버튼에서 반복해 읽히게 하지 않는다. 장식 이미지는 숨기고 장면 정보는 짧고 중복 없이 제공한다. 이 감사는 전체 WCAG 적합성 심사가 아니며 스크린리더·200% 글자 확대·실제 아이의 조작성은 구현 후 확인 범위다.

### F5. 생성물·회귀·배포 위험

- **스타일 편차**: 100장에 같은 문구를 붙이는 것만으로 동일 인물이 보장되지 않는다. 승인 참조, 표정 시트, 광원/팔레트 비교, 실제 화면 합성을 묶음마다 실시한다. 재생성 후보는 배포에 포함하지 않는다.
- **퍼즐 정보 변질**: 생성 그림에 임의의 레일·시계 숫자·기호·추가 별을 넣으면 정답 힌트나 점수로 오해될 수 있다. 배경의 장식과 실제 상태는 레이어와 대비로 분리한다.
- **테스트 축소 금지**: 426개 기존 e2e와 unit suite를 유지한다. 스냅샷만 새 이미지로 덮어쓰며 통과시키지 않는다. 시각 변경 때문에 role/name을 바꿔야 하면 동일한 행동/상태 검증을 보존한다. SW 파일 분류처럼 실제 설계가 바뀐 계약은 새 의미를 검사하도록 명시적으로 수정한다.
- **전환 시 안전한 실패**: 아트 404·느린 네트워크·잘못된 테마 이미지·스토리지 부족에서도 텍스트/보드/다음 버튼은 정상이어야 한다. 다크에서는 `filter: invert()`로 밝은 그림을 반전하지 않는다.
- **배포**: main push가 실제 가족용 GitHub Pages 배포다. 이미지 파일 검토와 테스트 완료 전에는 병합/배포하지 않는다. 이 감사에서는 어떠한 커밋·푸시도 하지 않았다.

## G. 체감 효과 순 Top 10

| 순위 | 개선 | 왜 먼저 체감되는가 | 관련 슬라이스 |
|---:|---|---|---|
| 1 | **타이틀을 역 풍경과 움직이는 맞춤 기차로 구성** | 실행 직후 ‘그림책 여행 게임’이라는 인상을 만든다. 현재 작은 보드의 확대판에서 가장 크게 달라진다. | 3, 4 |
| 2 | **16코스 스토리 배경+화자 인물 통일** | 지금 사물만 보이는 스토리에 실제 친구와 장소가 생긴다. 많은 화면에 반복 적용되는 효과가 크다. | 3, 5 |
| 3 | **노선도 세 지역 풍경과 Fold 선택 카드 강화** | 15정거장이 숫자 도식에서 여행 세계로 연결된다. Fold 우측 빈 공간을 유용하게 쓴다. | 4 |
| 4 | **한글 폰트·크기·CTA 대비·여백 통일** | 모든 화면에서 즉시 읽기 편해진다. 흰 글자/주황 배경 2.45:1 문제도 함께 해결한다. | 1, 2 |
| 5 | **월드 선택과 실험실 목록에 커버 이미지** | 제목과 이모지만으로 구분하던 장소·게임을 한눈에 고르게 된다. 스토리 원본을 재사용해 비용도 낮다. | 4 |
| 6 | **기념품과 인물 반응이 있는 완료 화면** | 별 숫자 외에 ‘이번 여행에서 얻은 것’을 남긴다. 다음 판으로 가는 동기도 커진다. | 5, 8 |
| 7 | **보드 바닥·말·경로의 재질과 광원 통일** | 게임을 하는 가장 긴 시간에 접하는 표면 품질을 높인다. 큰 단색 저울/산호와 반복 얼음/금속부터 개선한다. | 6, 7 |
| 8 | **UI와 자연스럽게 이어지는 야간 아트** | 밝은 사각형이 떠 있는 느낌을 줄이고 다크를 별도의 완성된 분위기로 만든다. | 1, 3–7 |
| 9 | **기능 이모지를 공통 SVG 아이콘으로 교체** | 화면마다 다른 이모지 크기·색·스타일을 없애고 조작을 예측 가능하게 한다. | 2, 7 |
| 10 | **기억 엽서·연속 지도와 차고 작업대 강화** | 모으기와 꾸미기가 실제 그림 보상으로 남아 반복 방문의 가치가 높아진다. | 4, 5 |

위 순위는 **체감 효과** 순서다. 실제 작업에서는 폰트/대비·이미지 로딩/캐시를 먼저 마련해야 큰 그림 도입이 안정적이다. 대량 생성의 기준은 ‘얼마나 많이 만들었나’가 아니라 같은 세계·명확한 조작·작은 폰에서의 읽기 품질이다.

## 증거와 실행 결과

- production build: 성공. 메인 chunk 크기 경고는 F1에 기록했다.
- 새 촬영 도구: **111개 시나리오 통과, 3.7분**. 최종 로그: `/data/projects/rt_gfx/shots-gfx-final.log`.
- 화면 원본: **568 PNG**와 동일 이름의 DOM 측정 JSON. S24 light/dark 각 137장, Fold6 main light/dark 각 136장, Fold5 cover light/dark 각 9장, 일반 모션 4장.
- PIL contact sheet: [비교 묶음 디렉터리](/data/projects/rt_gfx/shots/before/contact/). 대표: [S24 라이트 본편 플레이 1](/data/projects/rt_gfx/shots/before/contact/s24plus-app--light--play-1-1.jpg), [S24 다크 부가 화면](/data/projects/rt_gfx/shots/before/contact/s24plus-app--dark--extras.jpg), [Fold6 라이트 스토리 1](/data/projects/rt_gfx/shots/before/contact/fold6-main-app--light--story-1-1.jpg), [344px 고밀도 화면](/data/projects/rt_gfx/shots/before/contact/fold5-cover-app--light--dense.jpg).
- 기존 제품 e2e: 목록에서 **426개/26파일** 확인. 전체 실행하지 않았다. 전체 unit suite도 실행하지 않았다. 제품 구현을 변경하지 않은 감사의 한계이며, 변경 후 실행 계획은 E에 적었다.
- 저장소 변경은 [gfxShots.shot.ts](e2e/tools/gfxShots.shot.ts) 추가뿐이다. 제품 코드·CSS·이미지·설정 변경, 커밋, 푸시는 없다.
