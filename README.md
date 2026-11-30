# 통합 작업실 UI 검토본

실제 화면 구조를 가상 프로젝트·세션·스킬로 재현한 독립 React/Vite 프로젝트입니다. 운영 서버, 맥미니, SSH, API, 계정 없이 실행할 수 있습니다. 실제 세션을 열거나 데이터를 동기화하지 않습니다.

## 실행

Node.js 22.12 이상(22 LTS 권장)에서:

```sh
npm ci
npm run dev
```

터미널에 나온 주소를 브라우저에서 엽니다. `npm test`는 가상 목록 구조를 확인하며, `npm run build`는 정적 결과물을 생성합니다.

## 수정할 곳

- `src/main.jsx`: 화면 구성, 사이드바, 세션 상세, 검색과 필터
- `src/style.css`, `src/sidebar-variants.css`, `src/project-page.css`: 스타일
- `catalog/*.md`: 가상 데이터만 수정합니다. `exampleAgeDays`는 현재로부터 며칠 전인지 나타냅니다.

검토 포인트: 기기별 위치와 상태 구분, 최근/이전 기록 전환, 번호 검색, 목록과 상태 보드, 좁은 화면에서 사이드바 사용성.
