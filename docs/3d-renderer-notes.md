# 3D 렌더러 작업 노트 (feature/3d-renderer)

계획 문서는 `docs/3d-renderer-plan.md`에 있다. 이 문서는 **실제로 구현한 내용과 검증 결과,
그리고 아직 남은 일**을 기록한다. 판정·밸런스·프로토콜은 손대지 않았다.

## 1. 파일 지도

| 파일 | 역할 |
| --- | --- |
| `public/js/render3d/index.js` | `Renderer3D` 파사드. 2D `Renderer`와 같은 공개 API. 프레임 루프·카메라 배치·오버레이 합성 |
| `public/js/render3d/engine.js` | three 씬·카메라·조명·안개·날씨 파티클·컨텍스트 손실 처리. `placeCamera` |
| `public/js/render3d/map3d.js` | `TileMap` → 3D 지형. 바닥/벽/물/구멍 병합 메시, 소품, `blockedTile` |
| `public/js/render3d/textures.js` | 절차적 텍스처(석판·벽돌·물·룬·바닥 데칼·그림자·빛 번짐) |
| `public/js/render3d/units.js` | `drawDT`를 오프스크린에 그려 만든 빌보드 유닛. 크리처는 `baked_`/`bakedFrame` |
| `public/js/render3d/fx3d.js` | 3D 이펙트 레이어 |
| `public/js/render3d/overlay2d.js` | 이름표·체력바·데미지 숫자·칭호·말풍선·예고 장판. 지면 아핀 변환 |
| `public/js/render3d/app.js` | `globalThis.__ABYSS_APP` 어댑터(상태 복제 없이 게임 객체 참조) |
| `public/vendor/three/` | three.js 0.180.0 + LICENSE (npm 설치 후 저장소 포함) |

## 2. 2D/3D 전환과 폴백

- 설정 창(`ui/windows.js`)에 「그래픽 모드: 3D / 2D(가벼움)」 선택 버튼을 넣었다.
- `main.js`의 `createRenderer()`가 선택값과 `canWebGL()`을 보고 2D/3D를 고른다.
- WebGL 미지원·초기화 실패·`webglcontextlost` 시 `markRender3dFailed()`로 **localStorage에 실패를
  기록**하고 2D로 전환한다. 다음 접속에서도 2D로 시작한다(`clearRender3dFailed()`로 해제 가능).
- 3D 코드는 `import("./render3d/index.js")` 동적 로딩이다. 2D만 쓰는 사용자는 3D 청크를
  내려받지 않는다(배포 빌드에서 `js/render3d/index.js` 별도 파일).
- `#view3d`(WebGL) + `#view2d`(오버레이) 두 캔버스를 `#view` 앞에 두고, `body.mode3d #view`는
  투명 처리해 입력 전용으로만 쓴다. 2D 렌더러(`render/world.js`)는 삭제하지 않았다.

## 3. 좌표·카메라

- 3D 좌표: `X = 월드x/32`, `Z = 월드y/32`, `Y = 높이`. 1타일 = 1유닛.
- `G.cam`은 2D와 같은 의미(좌상단 월드 px)로 유지한다. 3D 카메라는 그 중앙점을 비추도록 역산한다.
- 마우스/터치 조준은 `engine.unproject()`로 지면을 레이캐스트해 `G.mouse.wx/wy`를 갱신한다.
- 시점은 **숄더뷰**: 기본 피치 55°, FOV 34°. `placeCamera(tx, tz, viewH, focusY, shake, blocked)`가
  `blocked(x,z)` 콜백으로 막힌 칸을 확인하고, (각도, 거리) 후보 조합을 점수화해
  벽을 통과하지 않으면서 가장 숄더뷰다운 위치를 고른다. 벽 앞에서는 거리를 당기고,
  너무 가까워지면 각도를 올려 벽 너머를 본다.
- `map3d.js`의 `blockedTile(map,x,y)`는 벽·물·구멍·맵 밖을 막힌 칸으로 판정한다.

## 4. 오버레이

- 이름표·체력바·데미지 숫자·칭호(이미지 포함)·말풍선·보스 HP·미니맵은 `overlay2d.js`가
  `project()`로 3D 화면 좌표를 받아 그린다.
- 붐빌 때 이름표 축약 규칙은 `G.crowdK`를 그대로 읽어 2D와 동일하게 동작한다.
- 스킬 연출·투사체는 2D `drawSkillFx`를 지면 아핀 변환(`setGround`/`applyGround`/`drawSkillLayer`)으로
  3D 바닥에 눕혀 그린다. 판정은 2D와 같은 서버 좌표를 쓴다.

## 5. 품질·성능

- 품질 프리셋(`Q`)과 연동. DPR은 최대 2, 「낮음」은 1.
- 지형은 타일 단위로 병합 메시를 만든다. 유닛 스프라이트는 모습 키 단위로 캔버스 텍스처를 재사용한다.
- 매 프레임 새 객체 생성을 피하려고 `Vector3`·출력 객체를 재사용한다.
- 탭이 숨겨지면(`visibilitychange`) 렌더 루프를 멈춘다.

## 6. 검증한 것

| 항목 | 방법 | 결과 |
| --- | --- | --- |
| 마을 3D | `/__demo/` 로그인 후 마을 | 지형·건물·캐릭터·이름표·HUD 표시, pageErrors/consoleErrors 없음 |
| 던전 3D | `/__demo/?enter=1` | 1층 이끼 낀 지하묘지 지형·벽·장판 표시, 몬스터 3종(슬라임·박쥐·해골) 빌보드 표시 |
| 숄더뷰 | 위 화면 캡처 | 캐릭터가 화면 중앙에 충분한 크기로 보이고 벽이 화면을 덮지 않음 |
| 2D 폴백 | `/__demo/?gfx=2d` | 2D 렌더러로 시작(확인 필요) |
| 404/오류 | `check_preview`의 `pageErrors`/`consoleErrors` | 없음 |

## 7. 알려진 문제 / 남은 일

1. **2D↔3D 전환 왕복 확인**: `?gfx=2d` 시작과 설정 창에서 3D 복귀는 아직 화면으로 확인하지 못했다.
2. **컨텍스트 손실 자동 폴백**: `webglcontextlost` 이벤트 처리 코드는 있으나 실제 손실을
   재현해 확인하지 못했다.
3. **성능 수치**: `tools/perf-3d.mjs`(추가 예정)로 FPS·프레임 시간을 재고 표를 채워야 한다.
4. **오클루전 페이드**: 벽에 가려진 캐릭터의 반투명 페이드는 부분 구현. 복도에서 벽이
   캐릭터를 가릴 때의 최종 확인이 필요하다.
5. **던전 소품 다양성**: 구역별 소품이 일부만 3D로 옮겨졌다.
6. **모바일 터치**: 터치 조작은 2D 경로를 그대로 쓰지만 3D 화면에서의 체감 확인이 남았다.
7. **데모 산출물**: `public/__demo/`는 검증용이며 최종 제출 전 삭제한다.
