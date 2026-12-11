# Growit 앱 리캡 진입

Growit 모바일 앱의 `develop` 브랜치는 네이티브 로그인 뒤 `EXPO_PUBLIC_WEB_URL/home`을 엽니다. 앱 웹뷰에서 처음 `/home/`에 도착하면 `/recap/index.html?intro=1`로 이동합니다. 리캡 첫 화면의 **건너뛰기**를 탭하면 기존 홈이 열리고 같은 웹뷰 세션에서 새로고침해도 홈으로 돌아갑니다. 일반 브라우저의 기존 라우팅은 그대로입니다.

`public/recap`의 원본은 `JSL107/growit-recap@9160d78`의 `room-app/public`입니다. S3에서 새로고침과 공유 링크가 동작하도록 방 주소는 `/recap/index.html?room=방ID`를 사용합니다. 초대 링크 입력에는 기존 `/r/방ID` 주소도 붙여넣을 수 있습니다.

## 배포

1. 리캡 API의 `https://grow-it.me` 및 `https://dev.grow-it.me` CORS 변경을 배포합니다. `https://growit-room-app.vercel.app/api/room`에 JSON POST preflight를 보내면 각 Growit 출처에 `204`와 일치하는 `Access-Control-Allow-Origin`을 반환해야 합니다.
2. FE GitHub Actions의 환경별 저장소 변수 `DEV_RECAP_ENTRY_ENABLED` 또는 `PROD_RECAP_ENTRY_ENABLED`를 `true`로 설정한 다음 FE를 빌드·배포합니다. 플래그를 내린 후 다시 배포하면 앱에서 기존 홈으로 바로 진입합니다. 웹 브라우저에서 직접 방문할 수 있는 리캡 경로는 `/recap/index.html`입니다.
3. 대상 모바일 빌드의 웹뷰가 위 FE 주소의 `/home`을 여는지 확인합니다. 기존 Growit 로그인과 홈은 Growit BE를 사용합니다. 리캡 방·영상·알림은 리캡 API를 사용합니다. Growit 로그인 토큰은 리캡 API로 보내지 않습니다.

기존 리캡 사이트에만 저장된 브라우저 데이터와 방 로그인 상태는 Growit 출처의 저장소로 자동 이전되지 않습니다. 기존 방에는 초대 링크로 다시 들어갈 수 있습니다. 이 경로는 회고 방의 웹 기능을 포함합니다. 별도 데이터 연동 페이지의 Google OAuth와 네이티브 PhotoKit·HealthKit는 각 서버 및 앱 브리지 배포가 필요합니다.

## 로컬 확인

리캡 저장소의 `room-app`에서 `PORT=3012 RECAP_FE_LOCAL=1 npm run dev`를 실행합니다. FE에서 `NEXT_PUBLIC_RECAP_ENTRY_ENABLED=true yarn dev --port 3011`을 실행합니다. `http://localhost:3011/recap/index.html`에서 리캡을 열 수 있습니다. 리캡 첫 진입 전환은 `window.ReactNativeWebView`가 제공되는 앱 웹뷰에서 동작합니다.
