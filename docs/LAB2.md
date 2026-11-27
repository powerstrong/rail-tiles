# 실험실 (lab2)

새 게임은 정식 월드가 되기 전에 실험실에서 먼저 놀아 봅니다. 고은이가 얼굴(😄 😐 🙁)과 한 줄 메모로 평가하고, 재밌는 게임만 정식 월드로 올립니다.

- 입구: 노선도 위쪽 줄의 `🧪 실험실` 버튼 (한 번 누르면 들어감).
- 실험실 코드는 `src/lab2/` 에만 있고, `App.tsx` 는 `lazy(() => import('./lab2/LabApp'))` 한 줄로 엽니다. 실험실을 열기 전에는 내려받지 않습니다.
- 정식 월드 진행(`rail-tiles:progress`)과 기록 내보내기는 건드리지 않습니다.

## 파일 구조

```
src/lab2/
  types.ts        LabGame 계약 (아래)
  registry.ts     import.meta.glob('./games/*/index.ts') 로 게임 폴더 찾기
  storage.ts      실험실 별·평가·규칙 본 기록 (localStorage)
  kit.tsx         게임 화면용 레이아웃: LabLayout, LabTool
  LabApp.tsx      목록 → 스테이지 고르기 → 플레이 → 완료 카드, 평가 모아 보기
  lab2.css        실험실 공통 스타일
  games/<id>/     게임 하나 = 폴더 하나
    index.ts      default export: LabGame (메타데이터 + 스테이지만, 무거운 코드 금지)
    Screen.tsx    default export: 플레이 화면 (lazy 로 따로 내려받음)
    model.ts      순수 규칙 + 풀이기 (React 없이)
    model.test.ts vitest
    <id>.css      게임 전용 스타일 (클래스 이름은 게임 id 로 시작)
e2e/lab2-<id>.e2e.ts  게임마다 Playwright e2e 하나
```

## 계약 (`src/lab2/types.ts`)

```ts
export type LabStars = 1 | 2 | 3;
export interface LabStage { id: string; title: string; chapter: string }
export interface LabScreenProps<S extends LabStage = LabStage> {
  stage: S;
  onCleared: (stars: LabStars, cardDelayMs?: number) => void; // 풀린 순간 한 번 (별은 바로 저장, 카드만 늦게)
  onNext: () => void;
  onBack: () => void;
  hasNext: boolean;
}
export interface LabGame<S extends LabStage = LabStage> {
  id: string;        // 폴더 이름과 같아야 함. '_' 로 시작하면 숨김 (?labdev=1 에서만 보임)
  title: string; blurb: string; color: string; emoji: string; order: number;
  stages: readonly S[];
  Screen: LazyExoticComponent<ComponentType<LabScreenProps<S>>>; // lazy(() => import('./Screen'))
  intro?: string;    // 규칙 설명. 처음 한 번 + "?" 버튼으로 보여 줌
}
```

스테이지에 퍼즐 데이터를 붙이려면 `interface MyStage extends LabStage { ... }` 를 만들고 `LabGame<MyStage>` 로 씁니다.

## 게임 추가하는 법

1. `src/lab2/games/_example/` 를 `src/lab2/games/<id>/` 로 복사합니다. `<id>` 는 영문 소문자·숫자·`-` (예: `nonogram`).
2. `index.ts` 의 `id`, 제목, 한 줄 소개, 색, 이모지, `order`, 스테이지, `intro` 를 바꿉니다.
3. `Screen.tsx` 에서 `LabLayout` 으로 화면을 만듭니다: `status`(한 줄), `board`, `controls`(`LabTool` 들), `aspect`(판의 가로/세로).
   풀리는 순간 `onCleared(별, 카드지연ms)` 을 **한 번** 부릅니다 (setTimeout 으로 늦추지 말 것: 축하 중에 ← 를 누르면 별이 사라집니다. 축하 연출 시간은 두 번째 인자로). 완료 카드(다시 / 목록 / 다음, 얼굴 평가)·별 소리·기록은 실험실이 합니다.
4. 공유 파일(`App.tsx`, `worlds.tsx`, `registry.ts`, `lab2.css` 등)은 고치지 않습니다. 폴더만 추가하면 목록에 나옵니다.
5. 소리는 `src/ui/sound.ts` 의 `play()`, 색은 테마 토큰(`--bg`, `--card`, `--ink`, `--ink-soft`, `--line`, `--lab2-color`)을 써서 어두운 화면에서도 읽히게 합니다.

## 화면 규칙 (모든 폰)

- 플레이 중 쓰는 것은 스크롤 없이 한 화면에: 판은 최대한 크게, 되돌리기·처음부터·힌트·모드 버튼이 늘 보임. 완료 카드는 화면 아래에 고정.
- 규칙·긴 이야기는 `intro`("?" 버튼) 로. 판이나 버튼을 밀어내지 않습니다.
- 넓은 화면(펼친 폴드, 가로)에서는 `LabLayout` 이 판을 왼쪽, 버튼을 오른쪽에 둡니다.
- 누르는 곳은 44px 이상. 판이 정말 안 들어갈 때만 칸을 ~32px 까지 줄입니다.
- 확인할 화면: S24+ 384×832, Fold5 접음 344×882, 펼침 690×829 / 829×690, Fold6 접음 369×905, 펼침 707×823 / 823×707, 각각 높이 90px 짧은 브라우저 화면, Flip 커버 360×300.

## 스테이지 검증

- `model.ts` 에 규칙과 풀이기를 두고, `model.test.ts` 에서 **모든 스테이지가 풀리는지**, 답이 하나여야 하는 퍼즐은 답이 하나인지, 별 기준(par)이 실제 풀이로 도달 가능한지 확인합니다.
- 난이도는 앞 스테이지부터 쉬운 순서로. 첫 스테이지는 규칙만 알면 바로 풀리게.
- 생성기를 쓰면 결과를 고정 데이터(`stages.ts` 또는 JSON)로 저장해 매번 같은 판이 나오게 합니다.

## 필수 테스트

- `npm test`: `src/lab2/games/<id>/model.test.ts` (규칙·풀이기·모든 스테이지 풀림). `src/lab2/registry.test.ts` 가 모든 게임 폴더가 올바른 LabGame 인지 확인합니다.
- `npm run test:browser`: `e2e/lab2-<id>.e2e.ts` 하나. `e2e/lab2-_example.e2e.ts` 처럼 위 폰 크기마다 플레이 화면이 스크롤 없이 들어가는지, 판 크기, 버튼이 화면 안에 있는지, 실제로 한 판을 풀고 완료 카드 버튼이 보이는지 확인합니다.
- 브라우저 테스트는 `export PW_PORT=5310` 처럼 다른 포트로 돌리면 여러 작업이 동시에 돌 수 있습니다.

## 평가 모으기

실험실 아래 `📋 평가 모아 보기` 에서 모든 평가를 글로 보고 `복사하기` 로 복사해 Claude 에게 붙여 넣습니다. 평가는 게임 전체(목록 카드) 하나, 스테이지(완료 카드)마다 하나씩, 새로 누르면 바뀝니다.

## 정식 월드로 올리기

재밌다는 평가를 받은 게임은 `src/<world>/` 로 옮겨 `worlds.tsx` 에 월드로 등록하고(별·해금·이어하기·기록 내보내기), 실험실 폴더는 지웁니다.
