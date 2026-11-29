# 3D 렌더러 에셋 출처·라이선스

`public/js/render3d/`가 사용하는 모든 시각 자산의 출처를 기록한다.
이 디렉터리의 3D 렌더러는 **외부 이미지·모델 파일을 하나도 쓰지 않는다.** 모든 텍스처·지형·소품은
코드가 실행 중에 절차적으로 생성한다. 따라서 라이선스가 걸린 리소스는 라이브러리뿐이다.

## 1. 라이브러리: three.js

| 항목 | 내용 |
| --- | --- |
| 이름 | three.js |
| 버전 | 0.180.0 (npm `three`) |
| 라이선스 | MIT |
| 원본 | https://github.com/mrdoob/three.js |
| 포함 위치 | `public/vendor/three/three.module.js`, `three.core.js` |
| 라이선스 전문 | `public/vendor/three/LICENSE` |

- `npm`으로 설치한 뒤 빌드 산출물을 그대로 저장소에 넣었다(외부 CDN 금지 규칙 준수).
- `three.module.js`는 `three.core.js`를 상대 경로로 import 한다. 두 파일을 같은 폴더에 둬야 한다.
- esbuild에서 `external`로 두어 난독화 대상에서 제외한다(`tools/build-cf.mjs`).

## 2. 절차적 생성 텍스처

`public/js/render3d/textures.js` — 전부 `OffscreenCanvas`(없으면 `<canvas>`)에 그린 뒤
`CanvasTexture`로 감싼다. 파일 입출력이 없으므로 출처 표기 대상이 없다.

| 함수 | 만드는 것 | 근거 |
| --- | --- | --- |
| `stoneFloor` | 구역 팔레트 4색으로 만든 석판 바닥(타일 이음매·마모) | 자체 코드 |
| `stoneWall` | 벽돌 쌓기 + 균열 + 이끼 | 자체 코드 |
| `ground` | 잔디·길·모래·눈 바닥 노이즈 | 자체 코드 |
| `waterTex` | 물결 굴절(사인 합성) | 자체 코드 |
| `emissiveTex` | 용암·수정 발광 그라데이션 | 자체 코드 |
| `softShadow` | 유닛 발밑 그림자 원반 | 자체 코드 |
| `glowSprite` | 가산 합성 빛 번짐 | 자체 코드 |
| `smokeSprite` | 안개·연기 얼룩 | 자체 코드 |
| `runeTex` | 룬 마법진(이중 원 + 다섯 갈래 표식 + 눈금) | 자체 코드 |
| `floorDecalTex` | 구역별 바닥 얼룩·균열(이끼·용암·서리·산성·공허·성광·기계) | 자체 코드 |

## 3. 캐릭터·몬스터 그림

3D 빌보드는 **기존 2D 렌더러가 쓰는 픽셀 아트를 그대로 재사용**한다.
`public/js/render/looks.js`의 `drawDT()`가 그리는 도형과 `shared/zones.js`의 크리처 정의
(`look.critter` / `look.palette`)를 오프스크린 캔버스에 그려 텍스처로 쓴다.

- 2D 모드와 3D 모드의 캐릭터 그림이 완전히 동일하다(같은 코드가 그린다).
- 새로 만든 픽셀 아트 파일은 없다. 기존 `public/assets/dt2.json`·`town.json`의 출처는
  `DT2-LICENSE.md`·`TOWN-LICENSE.md`를 따른다.

## 4. 제3자 이미지·모델·사운드

없음. 3D 렌더러는 `.glb`/`.gltf`/`.obj`/`.fbx` 모델과 외부 이미지 파일을 사용하지 않는다.
