# Growit 앱 리캡 진입

리캡 진입을 활성화한 FE 배포에서는 브라우저의 `/`가 로그인 없이 `/recap/index.html?intro=1`로 이동합니다. 기존 모바일 앱은 네이티브 로그인 이후 웹뷰의 `/home/`에서 리캡을 먼저 엽니다. 저장된 초대나 참여 방이 있으면 방 목록을 표시합니다. 브라우저에서 기존 Growit 로그인 화면은 `/login/`과 `/login/email/`에 있습니다.

`public/recap`의 원본은 `JSL107/growit-recap@9160d78`의 `room-app/public`입니다. S3에서 새로고침과 공유 링크가 동작하도록 방 주소는 `/recap/index.html?room=방ID`를 사용합니다. 초대 링크 입력에는 기존 `/r/방ID` 주소도 붙여넣을 수 있습니다.

## 배포

1. FE GitHub Actions의 환경별 저장소 변수 `DEV_RECAP_ENTRY_ENABLED` 또는 `PROD_RECAP_ENTRY_ENABLED`를 `true`로 설정하고 FE를 빌드·배포합니다.
2. 리캡의 **My → 설정**에서 브라우저 사용자는 **그로잇 로그인**, 이미 네이티브에서 로그인한 앱 사용자는 **그로잇 홈**을 열 수 있습니다.
3. Growit BE의 `/externals/recap` 경로에서 방 저장·영상·알림 API를 제공합니다. 운영 FE의 `PROD_RECAP_API_ORIGIN`에 `https://api.grow-it.me`를 지정한 후 배포합니다. 개발 서버도 같은 경로를 제공할 때 `DEV_RECAP_API_ORIGIN`을 지정합니다. 서버는 환경별 FE 출처를 CORS에 허용해야 합니다.

기존 리캡 사이트에만 저장된 브라우저 데이터와 방 로그인 상태는 Growit 출처의 저장소로 자동 이전되지 않습니다. 기존 방에는 초대 링크로 다시 들어갈 수 있습니다. 이 경로는 회고 방의 웹 기능을 포함합니다. 별도 데이터 연동 페이지의 Google OAuth와 네이티브 PhotoKit·HealthKit는 각 서버 및 앱 브리지 배포가 필요합니다.

## 로컬 확인

리캡 저장소의 `room-app`에서 `PORT=3012 RECAP_FE_LOCAL=1 npm run dev`를 실행합니다. FE에서 `yarn dev --port 3011`을 실행하면 `http://localhost:3011/recap/index.html`에서 리캡을 열 수 있습니다. 웹 시작 주소 전환을 확인하려면 `NEXT_PUBLIC_RECAP_ENTRY_ENABLED=true yarn build`로 생성한 `out/`을 3011 포트에서 제공합니다.
