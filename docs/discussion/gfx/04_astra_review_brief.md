# astra 최종 리뷰 지시문 (노트북에서 실행)
실행 예: 저장소 루트에서 `codex exec -m gpt-6-astra -c model_reasoning_effort=xhigh -s danger-full-access - < docs/discussion/gfx/04_astra_review_brief.md`

과제: rail-tiles 그래픽 개선(이미 main 에 푸시됨) 최종 리뷰 + 수정.
- 기준: 그래픽 작업 전 커밋 `d3a0d47`, 이후 main HEAD. `git diff d3a0d47..HEAD`.
- 자료: docs/discussion/gfx/01_astra_audit.md(설계), 02_art_report.md(이미지), 03_impl_report.md(구현). 문서 속 /data/projects/rt_gfx/... 경로의 스크린샷은 다른 PC에 있으므로 새로 찍는다:
  `npm ci && npm run build`, after: `PW_PORT=4393 SHOTS=/tmp/gfx/after npx playwright test -c e2e/tools/shots.config.ts gfxShots`,
  before: `git worktree add /tmp/gfx/base d3a0d47` 에 e2e/tools/gfxShots.shot.ts 를 복사해 같은 방식으로 /tmp/gfx/before 촬영.
1. after 스크린샷을 직접 보고 설계 의도 대비 품질(일관성, 어색한 이미지, 대비, 다크모드, 커버 344px 레이아웃)을 평가.
2. diff 리뷰: 버그, 성능(public/art 14MB 로딩·캐시), 서비스워커 업그레이드 시 백지화 위험, 접근성, 테스트.
3. P1/P2 는 직접 고치고 커밋(git -c user.name=jslee -c user.email=jslee@plaif.com commit, Co-Authored-By 등 트레일러 금지). 필요하면 이미지 재생성(imagegen).
4. `npm run typecheck && npm test && PW_PORT=4393 npm run test:browser` 전부 통과 확인.
5. docs/discussion/gfx/04_astra_final.md 작성: 점수(전/후, 10점), 남은 문제, 마지막 줄에 `VERDICT: PUSH OK` 또는 `VERDICT: NO PUSH (이유)`.
