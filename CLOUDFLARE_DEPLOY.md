# Cloudflare Workers 자동 배포 (GitHub Secrets 불필요)

이 저장소는 Cloudflare Workers Builds의 GitHub 연동으로 배포할 수 있습니다.
GitHub Actions의 검증 워크플로는 테스트와 빌드만 수행하며, 배포 인증정보를 GitHub Secrets로 보관하지 않습니다.

## 최초 1회 연결

1. https://dash.cloudflare.com/ 에 로그인합니다.
2. **Workers & Pages**에서 기존 Worker **abyss-run**을 엽니다.
3. **Settings → Builds → Connect**에서 GitHub를 선택하고 `nyoonsung/Project-Sim` 저장소 접근을 승인합니다.
4. Production branch를 `main`으로 설정합니다.
5. Root directory는 저장소 루트(`/` 또는 빈 값)로 둡니다.
6. Build command는 `npm run build:cf`로 설정합니다.
7. Deploy command는 `npx wrangler deploy`로 설정합니다.

Workers Builds가 의존성을 설치하고, Build command가 `cf-dist`를 생성한 뒤 Deploy command가 Worker와 정적 자산을 게시합니다. Worker 이름은 `abyss-run`이어야 합니다. Cloudflare Workers Builds는 기본적으로 자체 배포 토큰을 관리하므로 GitHub Secrets에 Cloudflare 토큰이나 계정 ID를 넣을 필요가 없습니다.

## 이후 배포

연결이 끝나면 `main` 브랜치에 새 커밋이 푸시될 때마다 Cloudflare Workers Builds가 자동으로 빌드하고 배포합니다. 게임 코드뿐 아니라 저장소 문서·설정 변경도 push 이벤트를 발생시킵니다. 배포 기록과 로그는 Cloudflare 대시보드의 해당 Worker → **Deployments / Build history**에서 확인할 수 있습니다.

## 주의

- 이 저장소 변경만으로 Cloudflare 계정에 자동으로 연결되지는 않습니다. 최초 GitHub 연결과 권한 승인은 Cloudflare 계정 소유자가 직접 해야 합니다.
- Worker 이름은 `wrangler.toml`의 `name = "abyss-run"`과 대시보드의 Worker 이름이 일치해야 합니다.
- GitHub Secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`는 필요하지 않습니다.


## 2026-11-30 디자인 업데이트

- 일반 장비 아이콘을 32px 픽셀 아트 렌더링으로 개선했습니다.
- 보스 유니크 66종 각각에 전용 아트 문양 데이터를 연결했습니다.
- 보스 유니크 장착 시 무기·방패·투구·갑옷·장신구 외형과 문양이 캐릭터에 표시됩니다.
- `npm test`, `npm run build:cf`, Wrangler dry-run 검증을 통과한 소스입니다.
