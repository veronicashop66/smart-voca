# smart-voca 아키텍처 설계서

**파일 위치**: `ai-agent/claude/smart_voca_Architecture_Design_v2.0_261125.md` (초안, 승인 후 docs 반영)
**작성일**: 2026-11-25
**버전**: v2.0 (초안)
**설명**: 웹 앱의 계층, 모듈 책임, 요청 흐름, 보안, 배포 구조를 정의한다. 구현 파일 기준으로 작성했다.

---

## 1. 개요

- 단일 Node.js 프로세스가 API와 정적 화면을 함께 제공한다.
- 외부 패키지를 쓰지 않는다. HTTP는 `node:http`, DB는 `node:sqlite`를 쓴다 (ADR-007).
- 화면은 빌드 없이 ES 모듈로 로드한다. 서버와 화면은 JSON API로만 통신한다.

## 2. 배포 구성

```
[브라우저]
   │  https://<학교>/2026/voca-<학번>/...
   ▼
[학교 프록시]  접두사 /2026/voca-<학번> 제거, HTML·CSS·JS 안의 "/..." 주소에 접두사 추가
   │  http://<컨테이너>:8080/...
   ▼
[컨테이너: node:24.11.0-slim, UID 10001]
   │  server.js (0.0.0.0:8080)
   │     ├─ /api/*  → API 모듈
   │     └─ 그 밖의 GET → public/ 정적 파일
   ▼
[SQLite]  DB_PATH = /data/voca.db (WAL 파일 포함, /data에만 쓰기)
```

| 항목 | 값 | 근거 |
| :--- | :--- | :--- |
| 베이스 이미지 | `node:24.11.0-slim` | 규칙 조건 1 |
| 포트 | 8080, 바인드 0.0.0.0 | 조건 2, `server.js` |
| 실행 사용자 | UID 10001 (`voca` 그룹·사용자 생성) | 조건 4, `Dockerfile` |
| 쓰기 위치 | `/data`, `/tmp` | 조건 5 |
| 환경변수 | `PORT`, `HOST`, `DB_PATH`, `SECRET_KEY`, `NODE_ENV` | `server.js`, `accounts.js`, `Dockerfile` |
| 실행 명령 | `["node", "server.js"]` | 조건 8 |

## 3. 계층 구조

| 계층 | 파일 | 책임 | 의존 |
| :--- | :--- | :--- | :--- |
| 진입점 | `server.js` | 환경변수 읽기, DB 열기, HTTP 서버 시작 | `db`, `app` |
| 라우팅 | `src/app.js` | `/api/*`를 경로와 메서드로 매칭, 세션 확인, 에러 응답, 정적 파일 위임 | `http`, `services/accounts`, `api/*` |
| API | `src/api/auth.js` | 가입, 로그인, 로그아웃, 내 정보 | `services/accounts` |
| API | `src/api/words.js` | 단어 목록·등록·수정·삭제, CSV 가져오기 | `logic/text`, `logic/csv` |
| API | `src/api/study.js` | 오늘 일차 목록, 완료 기록 | `logic/study`, `logic/random`, `services/settings` |
| API | `src/api/quiz.js` | 시험 출제, 제출·채점 | `logic/quiz`, `logic/random`, `services/settings` |
| API | `src/api/stats.js` | 내 통계, 설정 조회·저장, 공개 사용자 목록·통계 | `services/settings`, `logic/study` |
| 서비스 | `src/services/accounts.js` | 비밀번호 해시, 세션 생성·조회·삭제, 게스트 생성 | `http`, `crypto` |
| 서비스 | `src/services/settings.js` | 설정 검증과 저장 | `http` |
| 순수 로직 | `src/logic/text.js` | 단어 정규화, 뜻 나누기·합치기, 보기 비교 조각 | 없음 |
| 순수 로직 | `src/logic/csv.js` | CSV 파싱(따옴표, BOM, CRLF), 단어 행 검증 | `logic/text` |
| 순수 로직 | `src/logic/quiz.js` | 가중치, 4지선다 보기, 정답 판정 | `logic/text`, `logic/random` |
| 순수 로직 | `src/logic/study.js` | 일차 계산, 복습 목표 수, 복습 후보 선택 | `logic/random` |
| 순수 로직 | `src/logic/random.js` | 셔플, 가중치 추출 (주입 가능한 난수) | 없음 |
| 공통 | `src/http.js` | JSON 응답, 본문 읽기(크기 제한), 쿠키 파싱, 정적 파일(경로 검사) | `fs`, `path` |
| 저장 | `src/db.js` | SQLite 열기, 외래키 켜기, 테이블 생성 | `node:sqlite` |
| 화면 | `public/js/app.js` | 탭 라우팅, 사용자 표시, 탭 재클릭 갱신 | `api.js`, `views/*` |
| 화면 | `public/js/views/*.js` | 암기, 시험, 단어, 통계, 다른 사용자, 설정, 계정 | `dom.js`, `api.js` |
| 화면 | `public/js/api.js`, `dom.js` | `fetch` 호출(주소는 `/api/...` 문자열), DOM 생성 | 없음 |

### 3.1 순수 로직 분리 이유

- 난수, DB, HTTP와 분리하면 규칙을 단위 테스트로 확인할 수 있다 (`test/logic.test.js`).
- 난수는 인자로 받아 테스트에서 값을 고정한다.

## 4. API 목록

| 메서드 | 경로 | 설명 | 요구사항 |
| :--- | :--- | :--- | :--- |
| GET | `/api/auth/me` | 현재 사용자 (게스트 여부 포함) | FR-041 |
| POST | `/api/auth/register` | 회원 가입 (현재 게스트 세션은 교체) | FR-041 |
| POST | `/api/auth/login` | 로그인 | FR-041 |
| POST | `/api/auth/logout` | 로그아웃 후 새 게스트 세션 | FR-041 |
| GET | `/api/words?q=&offset=&limit=` | 단어 목록·검색 (최대 100개씩) | FR-002, 004 |
| POST | `/api/words` | 단어 등록 (중복 409) | FR-001 |
| PUT | `/api/words/:id` | 단어 수정 | FR-002 |
| DELETE | `/api/words/:id` | 단어 삭제 | FR-002 |
| POST | `/api/words/import` | CSV 텍스트 가져오기 (본문 5MB까지) | FR-003 |
| GET | `/api/study/today` | 다음 일차의 새 단어와 복습 단어 | FR-011~013 |
| POST | `/api/study/complete` | 오늘 일차 완료 기록 | FR-014 |
| POST | `/api/quiz/start` | 시험 출제 (문항·보기 저장) | FR-021~024 |
| POST | `/api/quiz/:id/submit` | 답 제출, 채점, 이력 저장 (한 번만) | FR-025, 026 |
| GET | `/api/stats/me` | 내 진도, 시험 기록, 자주 틀린 단어 | FR-031~034 |
| GET | `/api/settings` | 설정 조회 | FR-061 |
| PUT | `/api/settings` | 설정 저장 (보낸 항목만 검증·변경) | FR-061, 062 |
| GET | `/api/users` | 공개 사용자 목록 | FR-051 |
| GET | `/api/users/:id/stats` | 공개 사용자 통계 (읽기 전용, 비공개는 404) | FR-051~053 |

- 응답은 `{ error }` 또는 객체다. 주소(URL)는 응답 본문에 넣지 않는다 (배포 규칙).
- 쓰기 요청은 `Content-Type: application/json`만 받는다 (415로 거절).

## 5. 요청 처리 흐름

1. `server.js`가 `createApp`으로 만든 핸들러에 요청을 넘긴다.
2. `/api/`가 아니면 GET·HEAD만 정적 파일로 처리한다. 그 밖의 메서드는 404다.
3. `/api/`이면 경로와 메서드를 매칭한다. 경로만 맞고 메서드가 틀리면 405다.
4. `ensureUser`가 쿠키의 세션을 찾는다. 없으면 게스트를 만들고 쿠키를 보낸다.
5. 핸들러가 `{ status, body }`를 돌려주면 `sendJson`으로 응답한다.
6. `HttpError`는 해당 상태 코드와 메시지로, 그 밖의 예외는 500으로 응답하고 로그를 남긴다.

## 6. 보안 설계

| 위협 | 대응 | 위치 |
| :--- | :--- | :--- |
| 비밀번호 유출 | scrypt + 무작위 salt (`scrypt$salt$hash`) | `services/accounts.js` |
| 세션 토큰 유출 (DB) | 토큰 대신 `SECRET_KEY` 기반 HMAC-SHA256만 저장 | `accounts.js` `hashToken` |
| 세션 키 노출 | 환경변수로만 받음, 없으면 시작 때 무작위 생성 (재시작하면 로그인 풀림) | `accounts.js` |
| 쿠키 탈취(스크립트) | `HttpOnly`, `SameSite=Lax` | `setSessionCookie` |
| 교차 사이트 요청 | JSON 본문만 받음 (`Content-Type` 검사) | `http.js` `readJson` |
| XSS | 화면은 `textContent`만 사용, 사용자 입력을 HTML로 넣지 않음 | `dom.js`, 화면 전체 |
| 경로 탈출 | 정적 파일 경로를 `public/` 안에서만 해석 | `http.js` `serveStatic` |
| 계정 존재 노출 | 비공개와 없는 사용자는 같은 404 메시지 | `api/stats.js` |
| 과도한 요청 크기 | JSON 1MB, CSV 가져오기 5MB 제한 | `http.js` |
| 설정 값 오류 | 범위·열거형 검증 (400) | `services/settings.js` |
| 공개 사용자의 수정 | 상세 API는 GET만 허용 (405) | `api/stats.js` |

## 7. 화면 구조

- `index.html` 하나에 `<nav>`와 `<main>`만 둔다. 탭은 `#study`, `#quiz`, `#words`, `#stats`, `#users`, `#settings`, `#account` 해시로 나눈다.
- 같은 탭을 다시 누르면 해시가 같아서 `route()`를 직접 호출해 다시 그린다.
- 로그인, 가입, 로그아웃 뒤에는 사용자 정보를 다시 읽고 `#study`로 이동한다.
- 주소는 상대 경로 `api/...`로 쓴다 (서브 경로 배포 규칙, 2026-12-09 배포 확인: 절대 경로 `/api/...`는 프록시가 바꾸지 않아 404). 페이지 내부 파일도 상대 경로(`style.css`, `js/app.js`)다.

## 8. 테스트 구조

| 파일 | 범위 | 개수 |
| :--- | :--- | :--- |
| `test/logic.test.js` | 순수 로직 (CSV, 중복, 가중치, 보기, 채점, 복습) | 12 |
| `test/api.test.js` | API 통합 (메모리 DB, 임시 서버) | 11 |

- 테스트 정의서는 `ai-agent/claude/smart_voca_Test_Spec_v0.1_261125.md`를 본다.
- 화면은 헤드리스 Edge로 확인한다 (`ai-agent/claude/261125_화면확인/`).

## 9. 알려진 제약과 향후 과제

| 항목 | 내용 | 대응 |
| :--- | :--- | :--- |
| 쿠키 경로 | `Path=/`라서 같은 호스트의 다른 앱과 충돌 가능 | 학교 서버에 접두사 헤더 제공 여부 확인 |
| 세션 저장 | 게스트 세션과 계정이 계속 쌓임 | 필요 시 정리 작업 추가 |
| 단일 프로세스 | 동시 쓰기는 SQLite 잠금에 의존 | 수업 규모에서는 충분 |
| 실험 기능 | `node:sqlite`는 실행 시 경고가 출력됨 | Node 버전 24로 고정 |
| 공개 사용자 목록 | 전체 목록 반환 (페이지네이션 없음) | 사용자 수가 많아지면 추가 |

## 10. 관련 ADR

- ADR-006: 퀴즈를 웹 앱으로 대체
- ADR-007: Node 내장 모듈로 서버와 DB 구현
- ADR-008: 중복, 일차, 복습, 가중치 규칙
- ADR-009: 시험 형식
- ADR-010: 세션, 해시, SECRET_KEY (정정 반영)
- ADR-011: Docker 이미지와 DB 경로 (정정 반영)
