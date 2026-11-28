# rail-tiles 아트 제작 결과

내장 image_gen으로 독립 원본 100종을 만들고, 스토리 배경에서 테마별 커버 32종을 추출했다. 총 132종의 1x·2x WebP 264개를 [public/art/v1](public/art/v1)에 넣었다. WebP는 **13,825,142 B (13.18 MiB)**, manifest 포함 배포 크기는 **13,905,945 B (13.26 MiB)**다. 모든 파일이 개별 상한을 지켰다.

- 승인 원본과 후보 PNG 125개를 [art/raw](/data/projects/rt_gfx/art/raw)에 보관했다.
- 동일한 변환과 검수 시트를 다시 생성할 수 있도록 [process.py](/data/projects/rt_gfx/art/process.py)와 [원본 선택·커버 구도](/data/projects/rt_gfx/art/selections.json)를 남겼다.
- [배포 manifest](public/art/v1/manifest.json)는 상대 URL, 치수, 테마와 역할, 바이트 수, SHA-256, fallback, 초점 좌표를 담는다.
- 내장 image_gen 호출 125회 중 최초 생성 100회, 재생성 **25회**, 도구 실패 0회. 실제 영어 프롬프트, 후보 경로와 호출 결과는 [생성 기록](/data/projects/rt_gfx/art/generation.jsonl)에 있다.
- 재생성 항목은 015(1회), 019(1회), 021(1회), 022(1회), 023(1회), 026(1회), 037(1회), 045(1회), 049(2회), 050(1회), 057(1회), 061(1회), 070(1회), 074(1회), 075(1회), 076(1회), 081(1회), 086(1회), 087(1회), 089(1회), 096(1회), 097(2회), 099(1회)이다. 밝은 하늘에 섞인 야간 효과, 참조 이미지에서 옮겨온 인물·장식, 랜드마크 배치와 표정을 수정했다.

## 검수

- B의 들꽃 종이극장 기준으로 과슈 종이 질감, 따뜻한 윤곽, 좌상단 광원과 작은 화면 실루엣을 비교했다. 완성 WebP의 주야간 장면, 344px 월드 커버와 투명 컷아웃을 contact sheet로 직접 열어 확인했다.
- 투명 에셋 35종·70개 파일은 내장 알파를 사용했다. 아주 낮은 알파 노이즈를 제거하고 밝은 크림·어두운 청회색 배경 위에서 프린지와 잘림을 확인했다. 인물은 발밑 기준선을 약 90%에 맞췄다.
- 별도 344px Chromium 미리보기에서 기존 SVG 열차와 한글 제목·대사를 합성했다. 이미지가 없는 열에는 단색면과 기존 SVG 열차, 텍스트를 표시했다.
- WebP 디코딩, D의 264개 정확한 경로, 실제 픽셀 치수, 파일별 바이트 상한, 알파, SHA-256과 28 MiB 전체 제한을 배포 경로에서 검사했다.
- [contact-A-01](/data/projects/rt_gfx/art/contact-A-01.png) · [contact-C-01](/data/projects/rt_gfx/art/contact-C-01.png) · [contact-C-02](/data/projects/rt_gfx/art/contact-C-02.png) · [contact-C-03](/data/projects/rt_gfx/art/contact-C-03.png) · [contact-C-04](/data/projects/rt_gfx/art/contact-C-04.png) · [contact-G-01](/data/projects/rt_gfx/art/contact-G-01.png) · [contact-G-02](/data/projects/rt_gfx/art/contact-G-02.png) · [contact-H-01](/data/projects/rt_gfx/art/contact-H-01.png) · [contact-H-02](/data/projects/rt_gfx/art/contact-H-02.png) · [contact-L-01](/data/projects/rt_gfx/art/contact-L-01.png) · [contact-M-01](/data/projects/rt_gfx/art/contact-M-01.png) · [contact-P-01](/data/projects/rt_gfx/art/contact-P-01.png) · [contact-Q-01](/data/projects/rt_gfx/art/contact-Q-01.png) · [contact-S-01](/data/projects/rt_gfx/art/contact-S-01.png) · [contact-S-02](/data/projects/rt_gfx/art/contact-S-02.png) · [contact-S-03](/data/projects/rt_gfx/art/contact-S-03.png) · [contact-S-04](/data/projects/rt_gfx/art/contact-S-04.png) · [contact-T-01](/data/projects/rt_gfx/art/contact-T-01.png) · [contact-U-01](/data/projects/rt_gfx/art/contact-U-01.png) · [contact-atlas-cells](/data/projects/rt_gfx/art/contact-atlas-cells.png) · [contact-composite-344](/data/projects/rt_gfx/art/contact-composite-344.png)

## 남은 사항

- 연속 기억 지도는 내장 도구가 제공한 **1003×1568** PNG 한 장을 사용했다. 1x는 원본에서 바로 축소했고, 지정한 1280×2000 2x는 같은 PNG를 Lanczos로 약 1.28배 확대했다. 전체 640px 미리보기와 정확한 2×5 공개 영역의 320px 미리보기에서 열 개 랜드마크를 확인했다. 다른 에셋은 원본 크기 내에서 crop·축소했다.
- 야간본의 카메라와 주요 랜드마크는 승인 주간본을 따르며 구름, 풀, 창의 불빛에는 생성 편집에 따른 세부 편차가 있다.
- 작업 트리에 추가한 자료는 WebP와 manifest다. 실제 앱 fallback, 캐시 및 화면 회귀는 이미지 연결 단계에서 검증할 항목이다.

## 규격별 합계

| D 규격 | WebP 파일 | 바이트 | KiB |
|---|---:|---:|---:|
| T | 4 | 494,916 | 483.3 |
| M | 12 | 575,772 | 562.3 |
| U | 12 | 718,332 | 701.5 |
| S | 64 | 5,561,650 | 5,431.3 |
| C | 64 | 2,505,616 | 2,446.9 |
| H | 36 | 1,155,538 | 1,128.5 |
| G | 32 | 793,256 | 774.7 |
| L | 16 | 512,988 | 501.0 |
| P | 20 | 886,586 | 865.8 |
| A | 2 | 537,120 | 524.5 |
| Q | 2 | 83,368 | 81.4 |
| 합계 | 264 | 13,825,142 | 13,501.1 |

## 배포 파일 목록

각 크기는 실제 픽셀과 인코딩 후 바이트 수다. 커버는 같은 번호의 스토리 원본을 crop했다.

| D 번호 | 규격 | 1x | 2x | 재생성 |
|---|---|---|---|---:|
| 001 | T | `public/art/v1/home/title-light@1x.webp` · 640×400 · 61,650 B | `public/art/v1/home/title-light@2x.webp` · 1280×800 · 211,876 B | 0 |
| 002 | T | `public/art/v1/home/title-dark@1x.webp` · 640×400 · 49,822 B | `public/art/v1/home/title-dark@2x.webp` · 1280×800 · 171,568 B | 0 |
| 003 | M | `public/art/v1/map/meadow-light@1x.webp` · 384×512 · 26,040 B | `public/art/v1/map/meadow-light@2x.webp` · 768×1024 · 82,160 B | 0 |
| 004 | M | `public/art/v1/map/meadow-dark@1x.webp` · 384×512 · 23,820 B | `public/art/v1/map/meadow-dark@2x.webp` · 768×1024 · 74,726 B | 0 |
| 005 | M | `public/art/v1/map/workshops-light@1x.webp` · 384×512 · 22,436 B | `public/art/v1/map/workshops-light@2x.webp` · 768×1024 · 72,230 B | 0 |
| 006 | M | `public/art/v1/map/workshops-dark@1x.webp` · 384×512 · 18,246 B | `public/art/v1/map/workshops-dark@2x.webp` · 768×1024 · 57,222 B | 0 |
| 007 | M | `public/art/v1/map/faraway-light@1x.webp` · 384×512 · 24,896 B | `public/art/v1/map/faraway-light@2x.webp` · 768×1024 · 77,148 B | 0 |
| 008 | M | `public/art/v1/map/faraway-dark@1x.webp` · 384×512 · 24,036 B | `public/art/v1/map/faraway-dark@2x.webp` · 768×1024 · 72,812 B | 0 |
| 009 | U | `public/art/v1/shared/garage-light@1x.webp` · 560×280 · 32,486 B | `public/art/v1/shared/garage-light@2x.webp` · 1120×560 · 107,522 B | 0 |
| 010 | U | `public/art/v1/shared/garage-dark@1x.webp` · 560×280 · 29,346 B | `public/art/v1/shared/garage-dark@2x.webp` · 1120×560 · 96,534 B | 0 |
| 011 | U | `public/art/v1/shared/notice-light@1x.webp` · 560×280 · 27,072 B | `public/art/v1/shared/notice-light@2x.webp` · 1120×560 · 86,166 B | 0 |
| 012 | U | `public/art/v1/shared/notice-dark@1x.webp` · 560×280 · 23,966 B | `public/art/v1/shared/notice-dark@2x.webp` · 1120×560 · 78,300 B | 0 |
| 013 | U | `public/art/v1/shared/lab-light@1x.webp` · 560×280 · 29,112 B | `public/art/v1/shared/lab-light@2x.webp` · 1120×560 · 93,944 B | 0 |
| 014 | U | `public/art/v1/shared/lab-dark@1x.webp` · 560×280 · 25,720 B | `public/art/v1/shared/lab-dark@2x.webp` · 1120×560 · 88,164 B | 0 |
| 015 | S | `public/art/v1/worlds/train/scene-light@1x.webp` · 560×300 · 35,374 B | `public/art/v1/worlds/train/scene-light@2x.webp` · 1120×600 · 125,330 B | 1 |
| 016 | S | `public/art/v1/worlds/train/scene-dark@1x.webp` · 560×300 · 29,444 B | `public/art/v1/worlds/train/scene-dark@2x.webp` · 1120×600 · 105,162 B | 0 |
| 017 | H | `public/art/v1/worlds/train/host@1x.webp` · 256×320 · 17,458 B | `public/art/v1/worlds/train/host@2x.webp` · 512×640 · 44,616 B | 0 |
| 018 | G | `public/art/v1/worlds/train/gift@1x.webp` · 240×200 · 16,538 B | `public/art/v1/worlds/train/gift@2x.webp` · 480×400 · 43,156 B | 0 |
| 019 | S | `public/art/v1/worlds/train2/scene-light@1x.webp` · 560×300 · 39,756 B | `public/art/v1/worlds/train2/scene-light@2x.webp` · 1120×600 · 126,172 B | 1 |
| 020 | S | `public/art/v1/worlds/train2/scene-dark@1x.webp` · 560×300 · 33,170 B | `public/art/v1/worlds/train2/scene-dark@2x.webp` · 1120×600 · 111,840 B | 0 |
| 021 | H | `public/art/v1/worlds/train2/host@1x.webp` · 256×320 · 16,306 B | `public/art/v1/worlds/train2/host@2x.webp` · 512×640 · 40,408 B | 1 |
| 022 | G | `public/art/v1/worlds/train2/gift@1x.webp` · 240×200 · 10,120 B | `public/art/v1/worlds/train2/gift@2x.webp` · 480×400 · 23,864 B | 1 |
| 023 | S | `public/art/v1/worlds/ice/scene-light@1x.webp` · 560×300 · 22,200 B | `public/art/v1/worlds/ice/scene-light@2x.webp` · 1120×600 · 73,206 B | 1 |
| 024 | S | `public/art/v1/worlds/ice/scene-dark@1x.webp` · 560×300 · 22,198 B | `public/art/v1/worlds/ice/scene-dark@2x.webp` · 1120×600 · 70,336 B | 0 |
| 025 | H | `public/art/v1/worlds/ice/host@1x.webp` · 256×320 · 17,278 B | `public/art/v1/worlds/ice/host@2x.webp` · 512×640 · 45,976 B | 0 |
| 026 | G | `public/art/v1/worlds/ice/gift@1x.webp` · 240×200 · 12,130 B | `public/art/v1/worlds/ice/gift@2x.webp` · 480×400 · 32,260 B | 1 |
| 027 | S | `public/art/v1/worlds/bee/scene-light@1x.webp` · 560×300 · 52,410 B | `public/art/v1/worlds/bee/scene-light@2x.webp` · 1120×600 · 183,866 B | 0 |
| 028 | S | `public/art/v1/worlds/bee/scene-dark@1x.webp` · 560×300 · 42,990 B | `public/art/v1/worlds/bee/scene-dark@2x.webp` · 1120×600 · 141,606 B | 0 |
| 029 | H | `public/art/v1/worlds/bee/host@1x.webp` · 256×320 · 17,176 B | `public/art/v1/worlds/bee/host@2x.webp` · 512×640 · 43,096 B | 0 |
| 030 | G | `public/art/v1/worlds/bee/gift@1x.webp` · 240×200 · 12,280 B | `public/art/v1/worlds/bee/gift@2x.webp` · 480×400 · 29,998 B | 0 |
| 031 | S | `public/art/v1/worlds/flow/scene-light@1x.webp` · 560×300 · 50,926 B | `public/art/v1/worlds/flow/scene-light@2x.webp` · 1120×600 · 172,292 B | 0 |
| 032 | S | `public/art/v1/worlds/flow/scene-dark@1x.webp` · 560×300 · 41,940 B | `public/art/v1/worlds/flow/scene-dark@2x.webp` · 1120×600 · 141,158 B | 0 |
| 033 | H | `public/art/v1/worlds/flow/host@1x.webp` · 256×320 · 20,636 B | `public/art/v1/worlds/flow/host@2x.webp` · 512×640 · 51,278 B | 0 |
| 034 | G | `public/art/v1/worlds/flow/gift@1x.webp` · 240×200 · 15,894 B | `public/art/v1/worlds/flow/gift@2x.webp` · 480×400 · 40,918 B | 0 |
| 035 | S | `public/art/v1/worlds/memory/scene-light@1x.webp` · 560×300 · 51,740 B | `public/art/v1/worlds/memory/scene-light@2x.webp` · 1120×600 · 174,090 B | 0 |
| 036 | S | `public/art/v1/worlds/memory/scene-dark@1x.webp` · 560×300 · 38,798 B | `public/art/v1/worlds/memory/scene-dark@2x.webp` · 1120×600 · 131,356 B | 0 |
| 037 | H | `public/art/v1/worlds/memory/host@1x.webp` · 256×320 · 15,646 B | `public/art/v1/worlds/memory/host@2x.webp` · 512×640 · 37,048 B | 1 |
| 038 | G | `public/art/v1/worlds/memory/gift@1x.webp` · 240×200 · 15,156 B | `public/art/v1/worlds/memory/gift@2x.webp` · 480×400 · 38,942 B | 0 |
| 039 | S | `public/art/v1/worlds/twins/scene-light@1x.webp` · 560×300 · 48,406 B | `public/art/v1/worlds/twins/scene-light@2x.webp` · 1120×600 · 162,808 B | 0 |
| 040 | S | `public/art/v1/worlds/twins/scene-dark@1x.webp` · 560×300 · 36,598 B | `public/art/v1/worlds/twins/scene-dark@2x.webp` · 1120×600 · 132,334 B | 0 |
| 041 | H | `public/art/v1/worlds/twins/host@1x.webp` · 256×320 · 21,398 B | `public/art/v1/worlds/twins/host@2x.webp` · 512×640 · 50,026 B | 0 |
| 042 | G | `public/art/v1/worlds/twins/gift@1x.webp` · 240×200 · 14,590 B | `public/art/v1/worlds/twins/gift@2x.webp` · 480×400 · 36,804 B | 0 |
| 043 | S | `public/art/v1/worlds/depot/scene-light@1x.webp` · 560×300 · 49,780 B | `public/art/v1/worlds/depot/scene-light@2x.webp` · 1120×600 · 157,566 B | 0 |
| 044 | S | `public/art/v1/worlds/depot/scene-dark@1x.webp` · 560×300 · 35,430 B | `public/art/v1/worlds/depot/scene-dark@2x.webp` · 1120×600 · 118,874 B | 0 |
| 045 | H | `public/art/v1/worlds/depot/host@1x.webp` · 256×320 · 17,552 B | `public/art/v1/worlds/depot/host@2x.webp` · 512×640 · 44,622 B | 1 |
| 046 | G | `public/art/v1/worlds/depot/gift@1x.webp` · 240×200 · 15,492 B | `public/art/v1/worlds/depot/gift@2x.webp` · 480×400 · 40,106 B | 0 |
| 047 | S | `public/art/v1/worlds/space/scene-light@1x.webp` · 560×300 · 52,612 B | `public/art/v1/worlds/space/scene-light@2x.webp` · 1120×600 · 170,946 B | 0 |
| 048 | S | `public/art/v1/worlds/space/scene-dark@1x.webp` · 560×300 · 45,080 B | `public/art/v1/worlds/space/scene-dark@2x.webp` · 1120×600 · 132,636 B | 0 |
| 049 | H | `public/art/v1/worlds/space/host@1x.webp` · 256×320 · 18,634 B | `public/art/v1/worlds/space/host@2x.webp` · 512×640 · 45,690 B | 2 |
| 050 | G | `public/art/v1/worlds/space/gift@1x.webp` · 240×200 · 11,388 B | `public/art/v1/worlds/space/gift@2x.webp` · 480×400 · 28,878 B | 1 |
| 051 | S | `public/art/v1/worlds/machine/scene-light@1x.webp` · 560×300 · 49,836 B | `public/art/v1/worlds/machine/scene-light@2x.webp` · 1120×600 · 167,462 B | 0 |
| 052 | S | `public/art/v1/worlds/machine/scene-dark@1x.webp` · 560×300 · 34,876 B | `public/art/v1/worlds/machine/scene-dark@2x.webp` · 1120×600 · 108,776 B | 0 |
| 053 | H | `public/art/v1/worlds/machine/host@1x.webp` · 256×320 · 20,728 B | `public/art/v1/worlds/machine/host@2x.webp` · 512×640 · 51,454 B | 0 |
| 054 | G | `public/art/v1/worlds/machine/gift@1x.webp` · 240×200 · 11,328 B | `public/art/v1/worlds/machine/gift@2x.webp` · 480×400 · 28,020 B | 0 |
| 055 | S | `public/art/v1/worlds/clock/scene-light@1x.webp` · 560×300 · 42,204 B | `public/art/v1/worlds/clock/scene-light@2x.webp` · 1120×600 · 137,896 B | 0 |
| 056 | S | `public/art/v1/worlds/clock/scene-dark@1x.webp` · 560×300 · 33,124 B | `public/art/v1/worlds/clock/scene-dark@2x.webp` · 1120×600 · 101,952 B | 0 |
| 057 | H | `public/art/v1/worlds/clock/host@1x.webp` · 256×320 · 17,048 B | `public/art/v1/worlds/clock/host@2x.webp` · 512×640 · 42,282 B | 1 |
| 058 | G | `public/art/v1/worlds/clock/gift@1x.webp` · 240×200 · 13,694 B | `public/art/v1/worlds/clock/gift@2x.webp` · 480×400 · 34,532 B | 0 |
| 059 | S | `public/art/v1/worlds/volcano/scene-light@1x.webp` · 560×300 · 46,008 B | `public/art/v1/worlds/volcano/scene-light@2x.webp` · 1120×600 · 156,952 B | 0 |
| 060 | S | `public/art/v1/worlds/volcano/scene-dark@1x.webp` · 560×300 · 33,296 B | `public/art/v1/worlds/volcano/scene-dark@2x.webp` · 1120×600 · 113,112 B | 0 |
| 061 | H | `public/art/v1/worlds/volcano/host@1x.webp` · 256×320 · 17,346 B | `public/art/v1/worlds/volcano/host@2x.webp` · 512×640 · 45,438 B | 1 |
| 062 | G | `public/art/v1/worlds/volcano/gift@1x.webp` · 240×200 · 19,526 B | `public/art/v1/worlds/volcano/gift@2x.webp` · 480×400 · 52,162 B | 0 |
| 063 | S | `public/art/v1/worlds/pieces/scene-light@1x.webp` · 560×300 · 39,028 B | `public/art/v1/worlds/pieces/scene-light@2x.webp` · 1120×600 · 136,952 B | 0 |
| 064 | S | `public/art/v1/worlds/pieces/scene-dark@1x.webp` · 560×300 · 31,474 B | `public/art/v1/worlds/pieces/scene-dark@2x.webp` · 1120×600 · 113,982 B | 0 |
| 065 | H | `public/art/v1/worlds/pieces/host@1x.webp` · 256×320 · 20,322 B | `public/art/v1/worlds/pieces/host@2x.webp` · 512×640 · 50,428 B | 0 |
| 066 | G | `public/art/v1/worlds/pieces/gift@1x.webp` · 240×200 · 15,056 B | `public/art/v1/worlds/pieces/gift@2x.webp` · 480×400 · 39,502 B | 0 |
| 067 | S | `public/art/v1/worlds/coral/scene-light@1x.webp` · 560×300 · 50,150 B | `public/art/v1/worlds/coral/scene-light@2x.webp` · 1120×600 · 171,158 B | 0 |
| 068 | S | `public/art/v1/worlds/coral/scene-dark@1x.webp` · 560×300 · 43,602 B | `public/art/v1/worlds/coral/scene-dark@2x.webp` · 1120×600 · 135,970 B | 0 |
| 069 | H | `public/art/v1/worlds/coral/host@1x.webp` · 256×320 · 21,842 B | `public/art/v1/worlds/coral/host@2x.webp` · 512×640 · 57,476 B | 0 |
| 070 | G | `public/art/v1/worlds/coral/gift@1x.webp` · 240×200 · 12,288 B | `public/art/v1/worlds/coral/gift@2x.webp` · 480×400 · 30,272 B | 1 |
| 071 | S | `public/art/v1/worlds/balance/scene-light@1x.webp` · 560×300 · 44,766 B | `public/art/v1/worlds/balance/scene-light@2x.webp` · 1120×600 · 139,054 B | 0 |
| 072 | S | `public/art/v1/worlds/balance/scene-dark@1x.webp` · 560×300 · 37,850 B | `public/art/v1/worlds/balance/scene-dark@2x.webp` · 1120×600 · 122,042 B | 0 |
| 073 | H | `public/art/v1/worlds/balance/host@1x.webp` · 256×320 · 18,336 B | `public/art/v1/worlds/balance/host@2x.webp` · 512×640 · 47,096 B | 0 |
| 074 | G | `public/art/v1/worlds/balance/gift@1x.webp` · 240×200 · 11,832 B | `public/art/v1/worlds/balance/gift@2x.webp` · 480×400 · 29,486 B | 1 |
| 075 | S | `public/art/v1/worlds/cloud/scene-light@1x.webp` · 560×300 · 38,938 B | `public/art/v1/worlds/cloud/scene-light@2x.webp` · 1120×600 · 117,710 B | 1 |
| 076 | S | `public/art/v1/worlds/cloud/scene-dark@1x.webp` · 560×300 · 38,544 B | `public/art/v1/worlds/cloud/scene-dark@2x.webp` · 1120×600 · 114,506 B | 1 |
| 077 | H | `public/art/v1/worlds/cloud/host@1x.webp` · 256×320 · 18,482 B | `public/art/v1/worlds/cloud/host@2x.webp` · 512×640 · 45,718 B | 0 |
| 078 | G | `public/art/v1/worlds/cloud/gift@1x.webp` · 240×200 · 15,132 B | `public/art/v1/worlds/cloud/gift@2x.webp` · 480×400 · 41,912 B | 0 |
| 079 | L | `public/art/v1/lab/lights-cover@1x.webp` · 320×200 · 19,666 B | `public/art/v1/lab/lights-cover@2x.webp` · 640×400 · 63,450 B | 0 |
| 080 | L | `public/art/v1/lab/tents-cover@1x.webp` · 320×200 · 16,372 B | `public/art/v1/lab/tents-cover@2x.webp` · 640×400 · 52,182 B | 0 |
| 081 | L | `public/art/v1/lab/animalsudoku-cover@1x.webp` · 320×200 · 16,322 B | `public/art/v1/lab/animalsudoku-cover@2x.webp` · 640×400 · 50,080 B | 1 |
| 082 | L | `public/art/v1/lab/bridges-cover@1x.webp` · 320×200 · 17,122 B | `public/art/v1/lab/bridges-cover@2x.webp` · 640×400 · 53,890 B | 0 |
| 083 | L | `public/art/v1/lab/parking-cover@1x.webp` · 320×200 · 14,094 B | `public/art/v1/lab/parking-cover@2x.webp` · 640×400 · 39,882 B | 0 |
| 084 | L | `public/art/v1/lab/treasure-cover@1x.webp` · 320×200 · 18,050 B | `public/art/v1/lab/treasure-cover@2x.webp` · 640×400 · 55,956 B | 0 |
| 085 | L | `public/art/v1/lab/paint-cover@1x.webp` · 320×200 · 9,612 B | `public/art/v1/lab/paint-cover@2x.webp` · 640×400 · 31,174 B | 0 |
| 086 | L | `public/art/v1/lab/stars-cover@1x.webp` · 320×200 · 12,106 B | `public/art/v1/lab/stars-cover@2x.webp` · 640×400 · 43,030 B | 1 |
| 087 | P | `public/art/v1/memory/postcards/mist-station@1x.webp` · 320×200 · 18,922 B | `public/art/v1/memory/postcards/mist-station@2x.webp` · 640×400 · 53,146 B | 1 |
| 088 | P | `public/art/v1/memory/postcards/forest-gate@1x.webp` · 320×200 · 22,518 B | `public/art/v1/memory/postcards/forest-gate@2x.webp` · 640×400 · 69,230 B | 0 |
| 089 | P | `public/art/v1/memory/postcards/sun-clearing@1x.webp` · 320×200 · 20,956 B | `public/art/v1/memory/postcards/sun-clearing@2x.webp` · 640×400 · 68,088 B | 1 |
| 090 | P | `public/art/v1/memory/postcards/tree-house@1x.webp` · 320×200 · 19,566 B | `public/art/v1/memory/postcards/tree-house@2x.webp` · 640×400 · 60,158 B | 0 |
| 091 | P | `public/art/v1/memory/postcards/waterfall@1x.webp` · 320×200 · 23,414 B | `public/art/v1/memory/postcards/waterfall@2x.webp` · 640×400 · 74,078 B | 0 |
| 092 | P | `public/art/v1/memory/postcards/picnic@1x.webp` · 320×200 · 21,256 B | `public/art/v1/memory/postcards/picnic@2x.webp` · 640×400 · 67,072 B | 0 |
| 093 | P | `public/art/v1/memory/postcards/river-bridge@1x.webp` · 320×200 · 20,236 B | `public/art/v1/memory/postcards/river-bridge@2x.webp` · 640×400 · 62,622 B | 0 |
| 094 | P | `public/art/v1/memory/postcards/rainbow-hill@1x.webp` · 320×200 · 23,804 B | `public/art/v1/memory/postcards/rainbow-hill@2x.webp` · 640×400 · 79,344 B | 0 |
| 095 | P | `public/art/v1/memory/postcards/sunset-yard@1x.webp` · 320×200 · 21,392 B | `public/art/v1/memory/postcards/sunset-yard@2x.webp` · 640×400 · 69,274 B | 0 |
| 096 | P | `public/art/v1/memory/postcards/sea-gate@1x.webp` · 320×200 · 21,322 B | `public/art/v1/memory/postcards/sea-gate@2x.webp` · 640×400 · 70,188 B | 1 |
| 097 | A | `public/art/v1/memory/atlas@1x.webp` · 640×1000 · 160,886 B | `public/art/v1/memory/atlas@2x.webp` · 1280×2000 · 376,234 B | 2 |
| 098 | H | `public/art/v1/shared/guide-thinking@1x.webp` · 256×320 · 15,982 B | `public/art/v1/shared/guide-thinking@2x.webp` · 512×640 · 39,850 B | 0 |
| 099 | H | `public/art/v1/shared/guide-cheering@1x.webp` · 256×320 · 17,396 B | `public/art/v1/shared/guide-cheering@2x.webp` · 512×640 · 43,470 B | 1 |
| 100 | Q | `public/art/v1/shared/clear-vignette@1x.webp` · 320×240 · 21,724 B | `public/art/v1/shared/clear-vignette@2x.webp` · 640×480 · 61,644 B | 0 |
| 015 파생 | C | `public/art/v1/worlds/train/cover-light@1x.webp` · 360×180 · 16,474 B | `public/art/v1/worlds/train/cover-light@2x.webp` · 720×360 · 52,714 B | — |
| 016 파생 | C | `public/art/v1/worlds/train/cover-dark@1x.webp` · 360×180 · 13,590 B | `public/art/v1/worlds/train/cover-dark@2x.webp` · 720×360 · 44,828 B | — |
| 019 파생 | C | `public/art/v1/worlds/train2/cover-light@1x.webp` · 360×180 · 16,974 B | `public/art/v1/worlds/train2/cover-light@2x.webp` · 720×360 · 53,156 B | — |
| 020 파생 | C | `public/art/v1/worlds/train2/cover-dark@1x.webp` · 360×180 · 15,022 B | `public/art/v1/worlds/train2/cover-dark@2x.webp` · 720×360 · 46,942 B | — |
| 023 파생 | C | `public/art/v1/worlds/ice/cover-light@1x.webp` · 360×180 · 10,502 B | `public/art/v1/worlds/ice/cover-light@2x.webp` · 720×360 · 31,296 B | — |
| 024 파생 | C | `public/art/v1/worlds/ice/cover-dark@1x.webp` · 360×180 · 10,752 B | `public/art/v1/worlds/ice/cover-dark@2x.webp` · 720×360 · 31,666 B | — |
| 027 파생 | C | `public/art/v1/worlds/bee/cover-light@1x.webp` · 360×180 · 23,000 B | `public/art/v1/worlds/bee/cover-light@2x.webp` · 720×360 · 77,056 B | — |
| 028 파생 | C | `public/art/v1/worlds/bee/cover-dark@1x.webp` · 360×180 · 19,596 B | `public/art/v1/worlds/bee/cover-dark@2x.webp` · 720×360 · 61,798 B | — |
| 031 파생 | C | `public/art/v1/worlds/flow/cover-light@1x.webp` · 360×180 · 22,534 B | `public/art/v1/worlds/flow/cover-light@2x.webp` · 720×360 · 74,600 B | — |
| 032 파생 | C | `public/art/v1/worlds/flow/cover-dark@1x.webp` · 360×180 · 20,370 B | `public/art/v1/worlds/flow/cover-dark@2x.webp` · 720×360 · 62,714 B | — |
| 035 파생 | C | `public/art/v1/worlds/memory/cover-light@1x.webp` · 360×180 · 23,282 B | `public/art/v1/worlds/memory/cover-light@2x.webp` · 720×360 · 75,216 B | — |
| 036 파생 | C | `public/art/v1/worlds/memory/cover-dark@1x.webp` · 360×180 · 18,486 B | `public/art/v1/worlds/memory/cover-dark@2x.webp` · 720×360 · 57,438 B | — |
| 039 파생 | C | `public/art/v1/worlds/twins/cover-light@1x.webp` · 360×180 · 21,478 B | `public/art/v1/worlds/twins/cover-light@2x.webp` · 720×360 · 73,768 B | — |
| 040 파생 | C | `public/art/v1/worlds/twins/cover-dark@1x.webp` · 360×180 · 17,188 B | `public/art/v1/worlds/twins/cover-dark@2x.webp` · 720×360 · 55,830 B | — |
| 043 파생 | C | `public/art/v1/worlds/depot/cover-light@1x.webp` · 360×180 · 23,798 B | `public/art/v1/worlds/depot/cover-light@2x.webp` · 720×360 · 76,422 B | — |
| 044 파생 | C | `public/art/v1/worlds/depot/cover-dark@1x.webp` · 360×180 · 17,944 B | `public/art/v1/worlds/depot/cover-dark@2x.webp` · 720×360 · 54,646 B | — |
| 047 파생 | C | `public/art/v1/worlds/space/cover-light@1x.webp` · 360×180 · 24,078 B | `public/art/v1/worlds/space/cover-light@2x.webp` · 720×360 · 74,390 B | — |
| 048 파생 | C | `public/art/v1/worlds/space/cover-dark@1x.webp` · 360×180 · 21,034 B | `public/art/v1/worlds/space/cover-dark@2x.webp` · 720×360 · 60,982 B | — |
| 051 파생 | C | `public/art/v1/worlds/machine/cover-light@1x.webp` · 360×180 · 24,280 B | `public/art/v1/worlds/machine/cover-light@2x.webp` · 720×360 · 74,844 B | — |
| 052 파생 | C | `public/art/v1/worlds/machine/cover-dark@1x.webp` · 360×180 · 17,658 B | `public/art/v1/worlds/machine/cover-dark@2x.webp` · 720×360 · 52,798 B | — |
| 055 파생 | C | `public/art/v1/worlds/clock/cover-light@1x.webp` · 360×180 · 21,454 B | `public/art/v1/worlds/clock/cover-light@2x.webp` · 720×360 · 63,814 B | — |
| 056 파생 | C | `public/art/v1/worlds/clock/cover-dark@1x.webp` · 360×180 · 17,240 B | `public/art/v1/worlds/clock/cover-dark@2x.webp` · 720×360 · 50,136 B | — |
| 059 파생 | C | `public/art/v1/worlds/volcano/cover-light@1x.webp` · 360×180 · 20,030 B | `public/art/v1/worlds/volcano/cover-light@2x.webp` · 720×360 · 67,774 B | — |
| 060 파생 | C | `public/art/v1/worlds/volcano/cover-dark@1x.webp` · 360×180 · 15,126 B | `public/art/v1/worlds/volcano/cover-dark@2x.webp` · 720×360 · 46,408 B | — |
| 063 파생 | C | `public/art/v1/worlds/pieces/cover-light@1x.webp` · 360×180 · 18,696 B | `public/art/v1/worlds/pieces/cover-light@2x.webp` · 720×360 · 60,208 B | — |
| 064 파생 | C | `public/art/v1/worlds/pieces/cover-dark@1x.webp` · 360×180 · 16,034 B | `public/art/v1/worlds/pieces/cover-dark@2x.webp` · 720×360 · 49,684 B | — |
| 067 파생 | C | `public/art/v1/worlds/coral/cover-light@1x.webp` · 360×180 · 21,746 B | `public/art/v1/worlds/coral/cover-light@2x.webp` · 720×360 · 73,654 B | — |
| 068 파생 | C | `public/art/v1/worlds/coral/cover-dark@1x.webp` · 360×180 · 19,560 B | `public/art/v1/worlds/coral/cover-dark@2x.webp` · 720×360 · 62,032 B | — |
| 071 파생 | C | `public/art/v1/worlds/balance/cover-light@1x.webp` · 360×180 · 19,818 B | `public/art/v1/worlds/balance/cover-light@2x.webp` · 720×360 · 63,346 B | — |
| 072 파생 | C | `public/art/v1/worlds/balance/cover-dark@1x.webp` · 360×180 · 17,964 B | `public/art/v1/worlds/balance/cover-dark@2x.webp` · 720×360 · 54,374 B | — |
| 075 파생 | C | `public/art/v1/worlds/cloud/cover-light@1x.webp` · 360×180 · 19,660 B | `public/art/v1/worlds/cloud/cover-light@2x.webp` · 720×360 · 56,920 B | — |
| 076 파생 | C | `public/art/v1/worlds/cloud/cover-dark@1x.webp` · 360×180 · 19,776 B | `public/art/v1/worlds/cloud/cover-dark@2x.webp` · 720×360 · 59,018 B | — |
