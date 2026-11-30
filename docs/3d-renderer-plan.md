# 「Abyss Run」 3D 렌더러 설계 (HD-2D)

## 1. 왜 이렇게 하는가

기존 게임은 `G.renderer.frame()` 한 번 호출로 화면 전체를 그린다. 판정·프로토콜·UI는 렌더러와
완전히 분리되어 있으므로, **같은 공개 메서드를 가진 다른 렌더러를 끼우는 것**만으로 화면을
바꿀 수 있다. 그래서 3D는 "새 렌더러 추가"로 만들고, 2D는 한 줄도 지우지 않는다.

## 2. 구조

```
main.js ──(동적 import)──> render3d/Renderer3D ──> three.js (/vendor/three/three.module.js)
   │  G.renderer = 2D Renderer | Renderer3D          (esbuild external → 난독화/번들 제외)
   └─ game.js: onMap / fx / zone / zoneEnd / statusFx / frame 만 호출

render3d/
  index.js        Renderer3D 파사드 — 2D Renderer와 같은 공개 API
  engine.js       three 씬·카메라·렌더러·후처리·품질 반영·컨텍스트 손실 처리
  materials.js    구역 팔레트 → 재질(절차적 픽셀 텍스처, 캔버스 생성 → CSP 안전)
  map3d.js        타일맵(TileMap 읽기 전용) → 바닥/벽/문/물/구멍 지오메트리 합치기
  props3d.js      G.objects(마을 소품·던전 소품) → 로우폴리 입체 소품
  units.js        유닛 빌보드(기존 dt2/looks 픽셀 스프라이트 → CanvasTexture)
  fx3d.js         pixelfx 구운 프레임 → 바닥 데칼/빌보드/투사체/텔레그래프
  overlay2d.js    기존 2D 그리기 코드(이름표·체력바·데미지 숫자·미니맵 연동) 재사용
  weather3d.js    3D 파티클 날씨(비·눈·재·별가루·빛줄기)
```

### 좌표계 (호환의 핵심)

| 세계 | 값 |
|---|---|
| 서버 월드 | px, y 아래로 증가, 1타일 = 32px |
| three | X = 월드 x / 32, Z = 월드 y / 32, Y = 높이(타일) |

카메라가 3/4 탑다운이므로 **바닥 평면 Y=0 위의 점은 화면에서도 정확히 같은 상대 위치**에 있다.
조준은 화면 픽셀 → NDC → 레이 → Y=0 평면 교차 → 월드 px 로 계산해 `G.mouse.wx/wy`에 넣는다.
`G.cam`은 "카메라가 보고 있는 월드 px(좌상단)"의 기존 의미를 유지하도록
카메라 타깃에서 역산해 채운다.

## 3. 렌더러 공개 인터페이스 (2D Renderer에서 확인한 목록)

`constructor(canvas)`, `setView(w,h,focusY)`, `frame()`, `onMap()`, `fx(id,x,y,o)`,
`zone(e)`, `zoneEnd(id)`, `statusFx(ent,s,d)`, `maxHoles`, `fps`, `focusY`, `cv`, `ctx`.
그 밖에 `G.map.reveal`, `G.cam`, `G.crowdN/K`, `G.titleMarks`, `G.hurtFlash`, `G.shake`는
게임 코드가 읽고 쓰므로 3D에서도 같은 의미로 갱신한다.

## 4. 단계

1. 설정에 「그래픽 모드: 3D / 2D」 + 자동 폴백(WebGL2 없음·초기화 실패·컨텍스트 손실·이전 실패 기억)
2. 맵: 모든 구역 바닥/벽/문/물, 마을 소품·던전 소품, 맵 전환 시 GPU 자원 해제
3. 유닛: 기존 픽셀 스프라이트 빌보드, 방향/애니메이션/색/그림자, 보스 크기
4. 이펙트: pixelfx 구운 프레임 텍스처, 바닥 데칼과 빌보드, 예고(텔레그래프) 3D 데칼
5. 조명·날씨·후처리(블룸·틸트시프트·비네트·안개) 품질 3단계
6. 오버레이(이름표·데미지 숫자) + 모바일 레이아웃 유지
7. 성능·호환성 점검

## 5. 위험 요소와 대응

- **번들 크기/속도**: three는 vendor로 두고 esbuild `external`. 게임 코드만 난독화.
- **CSP**: 셰이더는 인라인 문자열로 컴파일(스크립트 아님). 워커·blob·CDN 사용 안 함.
- **텍스처 갱신 비용**: 스프라이트는 키 단위로 캔버스에 한 번 그리고 `CanvasTexture` 재사용.
  이펙트는 미리 구운 pixelfx 프레임을 아틀라스 텍스처로 올려 재사용.
- **판정 불일치**: 그리기는 전부 서버 좌표를 그대로 쓰고, 반지름/각도도 기존 2D 코드의 값을
  그대로 읽어 쓴다. 3D에서 새로 계산한 판정은 없다.
- **PvP 시야**: 결투장에서는 2D와 같은 월드 범위(640×360)가 보이도록 카메라 거리를 고정.
