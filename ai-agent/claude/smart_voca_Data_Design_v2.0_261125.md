# smart-voca 데이터 설계서

**파일 위치**: `ai-agent/claude/smart_voca_Data_Design_v2.0_261125.md` (초안, 승인 후 docs 반영)
**작성일**: 2026-11-25
**버전**: v2.0 (초안)
**설명**: SQLite 테이블 구조, 키와 관계, 데이터 규칙을 정의한다. `app/src/db.js`의 스키마와 일치해야 한다.

---

## 1. 개요

- DB: SQLite 3 (`node:sqlite`), 파일 경로는 `DB_PATH` (기본 `/data/voca.db`).
- 외래키를 켠다 (`PRAGMA foreign_keys = ON`). 파일 DB는 WAL 모드를 쓴다.
- 시각은 `datetime('now', 'localtime')` 문자열로 저장한다 (`YYYY-MM-DD HH:MM:SS`).
- 처음 실행 때 `CREATE TABLE IF NOT EXISTS`로 테이블을 만든다 (VOCA-NFR-003).

## 2. 테이블 목록

| 테이블 | 역할 | 주요 요구사항 |
| :--- | :--- | :--- |
| `users` | 사용자 (게스트 포함) | FR-041~043 |
| `sessions` | 로그인 세션 (토큰 HMAC) | FR-041 |
| `user_settings` | 사용자별 설정과 공개 여부 | FR-052, 061, 062 |
| `words` | 단어 사전 (전체 공용) | FR-001~004 |
| `study_log` | 암기 이력 (일차 단위) | FR-011~014 |
| `quizzes` | 시험 한 회차 | FR-021~025, 031~033 |
| `quiz_items` | 시험 문항별 이력 | FR-026 |

## 3. 관계

```
users 1 ── 1 user_settings
users 1 ── N sessions
users 1 ── N study_log  N ── 1 words
users 1 ── N quizzes 1 ── N quiz_items  N ── 0..1 words
```

- 사용자를 지우면 설정, 세션, 암기 이력, 시험 이력이 함께 지워진다 (CASCADE).
- 단어를 지우면 암기 이력은 함께 지워지고(CASCADE), 시험 문항은 단어 번호만 비워진다(SET NULL). 단어 이름과 뜻은 문항에 복사되어 있으므로 시험 기록은 남는다.

## 4. 테이블 정의

### 4.1 users

| 열 | 형식 | 제약 | 설명 |
| :--- | :--- | :--- | :--- |
| id | INTEGER | PK, AUTOINCREMENT | 사용자 번호 |
| username | TEXT | UNIQUE, NULL 허용 | 아이디 (게스트는 NULL). 영문·숫자·_ 3~20자 |
| password_hash | TEXT | NULL 허용 | `scrypt$salt$hash` (게스트는 NULL) |
| is_guest | INTEGER | NOT NULL, 기본 0 | 1이면 게스트 |
| created_at | TEXT | NOT NULL, 현재 시각 | 생성 시각 |

### 4.2 sessions

| 열 | 형식 | 제약 | 설명 |
| :--- | :--- | :--- | :--- |
| token | TEXT | PK | 쿠키 토큰의 HMAC-SHA256 (원본 토큰은 저장하지 않음) |
| user_id | INTEGER | NOT NULL, FK → users.id, CASCADE | 세션의 사용자 |
| created_at | TEXT | NOT NULL, 현재 시각 | 생성 시각 |

### 4.3 user_settings

| 열 | 형식 | 제약 | 기본값 | 허용 범위 |
| :--- | :--- | :--- | :--- | :--- |
| user_id | INTEGER | PK, FK → users.id, CASCADE | | |
| daily_count | INTEGER | NOT NULL | 20 | 1~100 |
| review_percent | INTEGER | NOT NULL | 30 | 0~100 |
| quiz_count | INTEGER | NOT NULL | 10 | 1~100 |
| quiz_direction | TEXT | NOT NULL | 'mix' | eng2kor, kor2eng, mix |
| quiz_format | TEXT | NOT NULL | 'choice' | choice, short |
| is_public | INTEGER | NOT NULL | 0 | 0 또는 1 |

- 사용자를 만들 때 기본 행을 함께 만든다.
- 허용 범위는 DB 제약이 아니라 `services/settings.js`에서 검증한다.

### 4.4 words

| 열 | 형식 | 제약 | 설명 |
| :--- | :--- | :--- | :--- |
| id | INTEGER | PK, AUTOINCREMENT | 단어 번호. 일차 순서의 기준 |
| word | TEXT | NOT NULL | 표시용 영단어 (처음 입력한 대소문자 유지) |
| norm | TEXT | NOT NULL, UNIQUE | 중복 판정 키: 앞뒤 공백 제거, 연속 공백 1칸, 소문자 |
| meaning | TEXT | NOT NULL | 뜻. 여러 개는 `; `로 구분 |
| created_at | TEXT | NOT NULL, 현재 시각 | |
| updated_at | TEXT | NOT NULL, 현재 시각 | 수정·뜻 합치기 시 갱신 |

- 단어는 전체가 공용이다. 사용자별 단어 목록은 없다.
- 현재 샘플 CSV 2,000행을 가져오면 중복(`Peck`/`peck`) 때문에 1,999개가 된다.

### 4.5 study_log

| 열 | 형식 | 제약 | 설명 |
| :--- | :--- | :--- | :--- |
| id | INTEGER | PK, AUTOINCREMENT | |
| user_id | INTEGER | NOT NULL, FK → users.id, CASCADE | 학습자 |
| word_id | INTEGER | NOT NULL, FK → words.id, CASCADE | 단어 |
| day | INTEGER | NOT NULL | 일차 번호 (1부터) |
| studied_at | TEXT | NOT NULL, 현재 시각 | 기록 시각 |
| | | UNIQUE (user_id, word_id, day) | 같은 날 같은 단어는 한 번만 |

- 인덱스: `(user_id, day)`.
- 암기 완료를 누르면 그날 목록(새 단어와 복습 단어)을 모두 기록한다.

### 4.6 quizzes

| 열 | 형식 | 제약 | 설명 |
| :--- | :--- | :--- | :--- |
| id | INTEGER | PK, AUTOINCREMENT | 시험 번호 |
| user_id | INTEGER | NOT NULL, FK → users.id, CASCADE | 응시자 |
| direction | TEXT | NOT NULL | 요청한 방향 (mix 포함) |
| format | TEXT | NOT NULL | choice 또는 short |
| total | INTEGER | NOT NULL | 문항 수 |
| correct | INTEGER | NULL 허용 | 정답 수 (제출 후 채워짐) |
| created_at | TEXT | NOT NULL, 현재 시각 | 출제 시각 |
| submitted_at | TEXT | NULL 허용 | 제출 시각. NULL이면 미제출 |

- 제출된 시험(`submitted_at` 있음)만 통계와 가중치에 쓴다.
- 한 시험은 한 번만 제출된다 (두 번째는 409).

### 4.7 quiz_items

| 열 | 형식 | 제약 | 설명 |
| :--- | :--- | :--- | :--- |
| id | INTEGER | PK, AUTOINCREMENT | |
| quiz_id | INTEGER | NOT NULL, FK → quizzes.id, CASCADE | 시험 |
| idx | INTEGER | NOT NULL | 문항 순서 (0부터) |
| word_id | INTEGER | NULL 허용, FK → words.id, SET NULL | 단어 번호 (단어가 지워지면 NULL) |
| word_text | TEXT | NOT NULL | 출제 당시 영단어 (복사본) |
| meaning_text | TEXT | NOT NULL | 출제 당시 뜻 (복사본) |
| direction | TEXT | NOT NULL | eng2kor 또는 kor2eng (섞기는 문항마다 정함) |
| format | TEXT | NOT NULL | choice 또는 short |
| choices_json | TEXT | NULL 허용 | 4지선다 보기 4개 (JSON 배열 문자열) |
| user_answer | TEXT | NULL 허용 | 제출한 답 |
| is_correct | INTEGER | NULL 허용 | 1 정답, 0 오답, NULL 미제출 |

- 인덱스: `word_id`.
- 단어와 뜻을 복사해 두는 이유: 단어를 고치거나 지워도 과거 시험의 문제와 정답이 바뀌지 않게 하기 위해서다.

## 5. 데이터 규칙

| 규칙 | 내용 | 위치 |
| :--- | :--- | :--- |
| 단어 중복 | `norm`이 같으면 같은 단어. CSV에서는 뜻만 합친다 (`;`, 같은 뜻은 한 번만) | `logic/text.js`, `api/words.js` |
| 일차 번호 | 단어 id 순서로 `daily_count`개씩. 현재 일차 = 마지막으로 기록한 `day` + 1 | `api/study.js` |
| 일차 구간 변화 | 하루 학습량을 바꾸면 같은 번호의 구간이 다른 단어가 된다 | 설계 한계, 기획서 위험 항목 |
| 복습 후보 | 직전 일차 단어 → 제출 시험에서 틀린 단어 중 이미 외운 단어 → 이미 외운 나머지 단어 | `logic/study.js` |
| 복습 수 | `floor(daily_count × review_percent / 100)` | `logic/study.js` |
| 시험 가중치 | 제출된 시험에서 한 번도 안 나온 단어 3, 틀린 적 있는 단어 2, 나머지 1 | `logic/quiz.js`, `api/quiz.js` |
| 시험 보기 | 정답 뜻과 조각이 겹치는 보기는 제외 (영단어 보기는 소문자 비교) | `logic/quiz.js` |
| 정답 판정 | 4지선다: 보기 문자열 일치. 단답형: 영→한은 뜻 조각 중 하나, 한→영은 영단어 (대소문자 무시) | `logic/quiz.js` |
| 통계 계산 | 정답률 = 제출 시험의 정답 합 ÷ 문항 합 (소수 첫째 자리 반올림) | `api/stats.js` |
| 자주 틀린 단어 | 제출 시험의 오답을 뜻·단어 쌍으로 묶어 많은 순 10개 | `api/stats.js` |

## 6. 저장 용량 가정

- 단어 2,000개 × 뜻 평균 짧음 → 수 MB 이내.
- 시험 기록은 한 번에 최대 100문항. 사용자 수가 적으므로 인덱스는 `word_id`, `(user_id, day)`만 둔다.

## 7. 스키마 변경 이력

| 버전 | 날짜 | 내용 |
| :--- | :--- | :--- |
| v1.0 (퀴즈) | 2026-11-18 | localStorage 기반, 데이터 설계서 v0.1은 `docs/old/`에 보관 |
| v2.0 | 2026-11-25 | SQLite 전환, 7개 테이블 (초안) |
