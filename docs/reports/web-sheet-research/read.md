# 읽기·메모리·멈춤 조사 보고 (`@dg-design/sheet` 구현 계획용)

- 날짜: 2026-12-25
- 스펙: `docs/specs/2026-12-24-web-sheet.md`
- 작업 폴더: `/tmp/claude-501/dds-review/sheet/read/` (레포는 읽기만 했다. `git status`는 시작 때와 같다)
- DDS 부품·토큰은 쓰지 않았다. 이 조사는 파일 읽기·문서 모델·스레드만 다루므로 "DDS 제외" 결정과 부딪히는 곳이 없다.

## 0. 결론

| 항목 | 권고 | 근거(직접 잰 값) |
| --- | --- | --- |
| 읽기 방식 | 시트·공유 문자열 모두 **바이트(Uint8Array)를 스트림으로 훑는다**. DOMParser는 쓰지 않는다 | 72MB 시트: 바이트 0.30초·최대 RSS 192MB, DOMParser 4.74초·1,417MB (Chromium) |
| 저장 구조 | **열 단위 typed array** (값 Float64Array + 종류 Uint8Array + 서식 번호 Uint16Array). 글자는 문자열 표 번호를 값 칸에 넣는다 | 200만 칸 27.5MiB. 셀 객체 60.7~117.7MB, 행 병렬 37.0~60.4MB |
| 스레드 | 1차는 **메인 스레드 + MessageChannel 양보(8ms)**. Worker는 싣지 않는다 | 긴 일감 0건, rAF 최대 간격 24.9ms(1배)·32.6ms(CPU 4배 느림). `scheduler.yield()`는 쓰지 않는다(타이머가 347ms 굶었다) |
| 풀린 크기 한계 | 압축 입력을 **16KB씩 다시 나눠** 넣고, 풀린 바이트를 세다가 넘으면 스트림을 끊는다. ZIP의 크기 표기는 미리 거르는 데만 쓴다 | 1GiB 폭탄: 그대로 흘리면 한계를 걸어도 최대 RSS 1,149MB(Chromium)·1,324MB(WebKit), 다시 나누면 285MB·345MB |
| 무결성 | 중앙 디렉터리의 **CRC32를 직접 맞춰 본다** | 2바이트를 뒤집은 파일을 세 엔진 모두 오류 없이 풀었다(670,902 → 670,931바이트) |
| 수치 | 열기 20초 → **3초**, 받기 30초 → **5초** (이 Mac, Chromium) | 열기 0.60초·받기 1.10초. CPU 4배 느림에서 2.56초·4.63초 |

## 1. 환경과 한계

- Apple M4, 10코어, 16GB. Node v24.22.1. Playwright 1.65.2의 Chromium 159(headless shell), WebKit 2413(UA `Version/27.2`). Vite 8.4.2.
- 측정하는 동안 다른 작업이 같은 컴퓨터에서 돌았다. 그래서 주요 값은 3~5번 돌린 중앙값이다. 한 번만 돌린 값은 표에 "1회"라고 적었다.
- "최대 RSS"는 렌더러(WebKit은 WebContent) 프로세스의 RSS를 50ms마다 `ps`로 잰 최대값이다. 아직 수거되지 않은 쓰레기가 들어 있어 실제 필요량보다 크다. "남는 힙"은 Chromium의 `performance.memory.usedJSHeapSize`(`gc()` 뒤, typed array 포함)다.
- **실제 휴대폰으로는 재지 못했다.** CPU 4배 느림은 Chromium의 CDP `Emulation.setCPUThrottlingRate`로만 쟀다. WebKit에는 이 기능이 없다.
- 시험용 훑개는 시험 파일에 필요한 것만 읽는다. 실제 구현에 더 들어갈 것은 8장에 적었다.

## 2. 시험 파일

`gen.mjs`가 만든다. 20열: 번호(숫자), 이름·주문 코드·전화(고유 문자열), 부서·상태·지역·등급·담당자·메모(반복 문자열), 날짜·날짜시각·금액·비율·단가(서식 번호 1~5), 참거짓, 수식 결과(`<f>` + `<v>`), 빈 칸(메모 30%, 비고 90%), 서식만 있는 빈 칸(5%). 머리글 행은 굵게+배경 서식. macOS `zip -X -r`(deflate)로 묶었다.

| 이름 | 행 × 열 | 쓰인 칸 | sheet1.xml | sharedStrings.xml | 고유 문자열 | 풀린 합계 | xlsx(압축) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| r100k | 100,001 × 20 | 1,880,041 | 72,051,200 B | 9,561,665 B | 302,484 | 81,616,185 B | 14,765,947 B |
| r10k | 10,001 × 20 | 188,033 | 6,949,071 B | 1,186,630 B | 32,476 | — | 1,491,891 B |
| r1k | 1,001 × 20 | 18,834 | 670,902 B | 177,059 B | 3,922 | — | 154,669 B |

r100k의 칸 구성: 숫자 894,892(수식 결과 100,000 포함), 문자열 880,041, 참거짓 100,000, 서식만 있는 빈 칸 5,108. 압축률은 5.5배다.

모든 읽기 방식은 칸 수·종류별 수·숫자 합(127122638087023.39)·문자열 번호 합·서식 번호 합이 생성기의 기대값과 **완전히 같은지** 확인했다(`ok: true`).

## 3. 읽기 후보

### 3.1 시트 XML(72MB) 훑기만 — 양보 없음, 3회 중앙값

| 엔진 | 풀기만 (sheet+sst) | (다) 바이트 | (나) 글자 조각 | (가) DOMParser |
| --- | --- | --- | --- | --- |
| Node 24 | 120ms | 280ms · 최대 RSS 69MB | 274ms · 66MB | DOMParser 없음 |
| Chromium 159 | 66ms | 296ms · 192MB | 279ms · 232MB | **4,738ms · 1,417MB** (1회) |
| WebKit 2413 | 50ms | 228ms · 257MB | 181ms · 330MB | **3,095ms · 1,879MB** (1회) |

- 기준 RSS: Node 47MB, Chromium 96MB, WebKit 110MB.
- DOMParser 내역(Chromium): 풀기+글자 만들기 111ms, `parseFromString` 2,118ms, 순회 2,509ms. `parseFromString`은 동기 호출이라 중간에 양보할 수 없다(긴 일감 4,633ms). 1만 행 파일도 344ms·284MB였다(1회).
- 실패는 없었다. 세 방식 모두 200만 칸을 끝까지 읽었다. 다만 DOMParser의 1.4~1.9GB는 휴대폰 탭이 버티기 어려운 크기다(추정).
- (나)와 (다)의 속도 차는 작다(V8에서는 같고 WebKit에서는 글자 쪽이 47ms 빠르다). 최대 RSS는 바이트 쪽이 40~73MB 낮다. CRC를 맞추려면 어차피 바이트를 만져야 하므로 바이트를 권한다.
- 숫자는 바이트에서 직접 읽는다. 유효 숫자 15자리 이하는 정수로 모아 10의 거듭제곱으로 나누면 IEEE에서 정확히 반올림되고, 그보다 길면 `Number()`로 넘긴다. 합이 기대값과 끝자리까지 같았다.

### 3.2 공유 문자열(9.56MB, 302,484개) — 3회 중앙값

| 엔진 | 글자 조각 | 바이트(`<t>`마다 `TextDecoder.decode`) | DOMParser(1회) |
| --- | --- | --- | --- |
| Node | 59ms | 85ms | — |
| Chromium | 47ms · 남는 힙 25.2MB | 118ms · 남는 힙 **12.7MB** | 307ms · 13.1MB · 최대 RSS 302MB |
| WebKit | 35ms | 78ms | 258ms |

글자 조각 방식은 빠르지만 Chromium에서 힙이 두 배 남는다. 13자 이상인 `slice()` 결과가 원본 조각 문자열(64KB)을 붙잡는 것으로 보인다(원인은 추정, 힙 수치는 실측). 전체 열기에서도 같은 차이가 났다: 남는 힙 52.8MB → 40.2MB, 대신 60ms 느려진다. **메모리를 고르기를 권한다.**

### 3.3 ZIP 목록과 풀기

- 중앙 디렉터리 읽기(11개 항목): Node 0.3~0.6ms, Chromium 0.7~3ms, WebKit 1~8ms. 파일 꼬리(최대 65,557바이트)와 목록만 `arrayBuffer()`로 읽고 본문은 `blob.slice().stream()`으로 읽는다. 압축된 파일 전체를 메모리에 올리지 않는다.
- `DecompressionStream('deflate-raw')`가 내놓는 조각 크기는 엔진마다 다르다: Node 16,384바이트, Chromium 65,536바이트, **WebKit 최대 2,873,927바이트**(72MB가 26조각). 조각 경계에만 기대면 WebKit에서 양보 간격이 벌어진다.
- 메인 스레드에서 양보하지 않으면 스트림을 `await`으로 읽어도 **전체가 긴 일감 하나**가 된다(Chromium 329ms, 4배 느림에서 1,432ms).

### 3.4 전체 열기 (공유 문자열 + 시트 → 열 typed array)

| 구성 | Node | Chromium | WebKit | Chromium 4배 느림 |
| --- | --- | --- | --- | --- |
| 양보 없음, 검사 없음 | 440ms (최대 RSS 245MB) | 396ms (323MB) | 304ms (399MB) | 1,689ms |
| **권고 구성**: 입력 16KB 재분할 + 한계 256MB + CRC + 양보 8ms + 문자열 바이트 디코드 | — | **600ms** · 남는 힙 40.2MB · 최대 RSS 362MB | **508ms** · 최대 RSS 283MB | **2,562ms** |
| 같은 구성에서 문자열만 글자 조각 | — | 525~540ms · 남는 힙 52.8MB | 459ms | 2,052ms |

작은 파일(양보 8ms, 재분할·CRC 없음, 1회): 1만 행 45ms(Chromium)·43ms(WebKit), 1천 행 11ms.

## 4. 저장 구조

10만 행 × 20열을 같은 내용으로 채우고 쟀다(`lib/store.js`, `lib/store-bench.js`). 세 구조의 합계가 연산마다 같은지 확인했다. 표의 값은 Node / Chromium / WebKit 순이고 각 1회다.

| | A. 행마다 셀 객체 | B. 행마다 병렬 배열 | C. 열 단위 typed array |
| --- | --- | --- | --- |
| 메모리(Node) | 힙 117.7MB | 힙 56.6MB + typed 3.8MB | typed 27.5MiB, 힙 0.14MB |
| 메모리(Chromium) | 힙 60.7MB | 힙 33.2MB + typed 3.8MB | 27.5MiB |
| 채우기 | 114 / 31 / 34ms | 47 / 26 / 30ms | 35 / 23 / 31ms |
| 임의 읽기(칸당) | 39 / 34 / 38ns | 34 / 25 / 36ns | **8 / 9 / 11ns** |
| 임의 쓰기(칸당) | 96 / 52 / 95ns | 42 / 31 / 60ns | **3.5 / 3.0 / 9.5ns** |
| 전체 훑기(200만 칸) | 3~10ms | 2.2~10ms | 3.2~5.8ms |
| 가운데 행 넣기·지우기(1줄) | 0.01~0.03ms | 0.01~0.03ms | 0.19ms |
| 5만 행 한 번에 지우기 / 되돌리기 | 0.08~0.2 / 0.1ms | 0.08~0.2 / 0.1ms | 1.2~2.0 / 0.7~1.0ms |
| 흩어진 1,000행 한 번에 지우기 | 1.0~1.1ms | 1.1ms | 8.0~8.5ms |
| 흩어진 100행을 한 줄씩 지우기 | 0.6~2ms | 0.6~2ms | **39~46ms** |
| 열 넣기 | 2.2~11ms | 14~34ms | **0.02~0.04ms** |
| 열 지우기 / 되돌리기 | 2.8~13 / 2.5~9.7ms | 13~36 / 11~33ms | **0.006 / 0.035ms 이하** |
| 시험 중 최대 RSS(Chromium) | 264MB | 525MB | 199MB |

- C의 27.5MiB는 용량을 2배씩 늘린 결과(131,072행)다. 딱 맞추면 100,001 × 20 × 11B = 22.0MB다(산술).
- 글자 번호를 별도 `Uint32Array`에 두면 칸당 4B가 더 든다(200만 칸에 8MB, 산술). Float64는 2^53까지 정수를 정확히 담으므로 **값 배열에 번호를 함께 넣는 쪽**을 권한다.
- 서식 번호는 `Uint16Array`로 충분하다. Excel의 셀 서식 한계가 65,490개라는 것은 기억에 기댄 값이므로(확인 필요), 65,535를 넘는 파일은 열 때 막는다.
- C의 약점은 행을 한 줄씩 여러 번 지우는 경우뿐이다. **여러 행 지우기는 한 번에 당기는 함수 하나로 처리**해야 한다(1,000행 8ms).

### 실행 취소와의 궁합

| 동작 | A·B의 되돌림 조각 | C의 되돌림 조각 |
| --- | --- | --- |
| 칸 하나 고치기 | 옛 값 하나 | (종류, 값, 서식) 11B |
| 5만 행 지우기 | 떼어 낸 행 배열 참조(복사 없음) | 열마다 잘라 낸 typed array 사본 = 50,000 × 20 × 11B = **11MB**, 만들기 1.2~2.0ms |
| 열 지우기 | 10만 칸을 모아야 한다(2.8~36ms) | 열 객체 참조(복사 없음) |
| 1,000 × 20 붙여넣기 | 옛 칸 2만 개 | 220KB 사본 |

C는 행을 크게 지울 때 조각이 크다. 되돌림 기록에 **바이트 예산**(예: 64MB)을 두고 오래된 것부터 버리면 된다. 조각은 typed array라 GC가 따라다닐 객체가 없다.

수식이 있던 칸을 세려면(받기 전 "수식 14개" 알림) 종류 `Uint8Array`의 남는 비트 하나를 표시로 쓰면 된다(제안).

## 5. 멈춤

`browser/main.js`의 monitor가 잰다: `longtask`(Chromium만), rAF 최대 간격, `setInterval(4ms)` 최대 간격, MessageChannel 일감 최대 간격(React 스케줄러와 같은 종류).

### 5.1 메인 스레드에서 양보하는 방법 (Chromium, r100k 전체 열기, 각 1회)

| 방법(8ms마다) | 전체 | 긴 일감 최대 | rAF 최대 간격 | 타이머 최대 간격 | MessageChannel 최대 간격 |
| --- | --- | --- | --- | --- | --- |
| 양보 없음 | 399ms | 329ms | 332ms | 332ms | — |
| `scheduler.yield()` | 424ms | 0 | **107ms** | **347ms** | **357ms** |
| **MessageChannel** | 417ms | 0 | 24.7ms | 26.9ms | 35.1ms |
| `scheduler.postTask()` | 407ms | 0 | 19.9ms | 24.7ms | 35.0ms |
| `setTimeout(0)` | 537ms | 0 | 35.5ms | 22.7ms | 30.6ms |
| rAF 뒤 MessageChannel | 636ms | 0 | 23.2ms | 19.8ms | 27.5ms |
| MessageChannel, 16ms마다 | 397ms | 0 | 33.9ms | 38.1ms | 54.5ms |

- **`scheduler.yield()`는 긴 일감은 없애지만 다른 일감을 굶긴다.** 타이머와 MessageChannel 일감이 열기가 끝날 때까지 한 번도 돌지 못했다. MDN은 `yield()`의 이어받기가 같은 우선순위의 `postTask()`보다 앞선 대기열에 들어간다고 적는다. React가 그리는 진행 표시는 MessageChannel 일감이므로 그대로 멈춘다. WebKit에는 `scheduler.yield`가 없다(실측: `schedulerYield: false`).
- `setTimeout(0)`은 최소 지연 때문에 30% 느리다.
- 권고: **MessageChannel, 8ms**. 두 브라우저에 다 있고 전체 시간 손실이 5% 안쪽이다.

### 5.2 권고 구성의 반복 측정

| 조건 | 횟수 | 전체(중앙) | 긴 일감 | rAF 최대 간격(최소~최대) | 타이머 최대 간격 |
| --- | --- | --- | --- | --- | --- |
| Chromium 1배 | 3 | 600ms | 0건 | 24.7~25.1ms | 18.3~21.7ms |
| Chromium CPU 4배 느림 | 3 | 2,562ms | 0건 | 32.2~39.9ms | 39.2~42.2ms |
| WebKit | 3 | 508ms | 측정 불가 | 24~36ms | 9~14ms |

문자열을 글자 조각으로 읽는 구성에서는 WebKit의 rAF 간격이 44~60ms였다(5회). 타이머 간격은 16ms 이하라 메인 스레드가 막힌 것은 아니다. 원인은 확인하지 못했다.

### 5.3 Web Worker (같은 코드를 Worker에서 돌리고 typed array는 transfer, 문자열 배열은 복제)

| 조건 | 전체 | 긴 일감 | rAF 최대 간격 | 메인에서 문자열 30만 개 받기 |
| --- | --- | --- | --- | --- |
| Chromium 1배 (2회) | 416~420ms | 0건 | 19.7~23.1ms | 9.8~10.9ms |
| Chromium, 메인만 4배 느림 | 469ms | 0건 | 48.6ms | 36.2ms |
| WebKit, http 출처 (복제 2회, 바이트로 넘기기 1회) | 367~407ms | — | 25~47ms | 측정 안 됨 |
| WebKit, `file://` 출처 | **실패**: `NotReadableError: The I/O read operation failed.` | | | |

- **CDP의 CPU 조절은 Worker에 걸리지 않는다.** 고정 일감이 메인은 674 → 2,791ms(4.1배)였고 Worker는 881 → 926ms였다. Worker 대상에 직접 걸면 `Operation is only supported for pages, not workers`가 돌아온다. 그래서 "느린 기기의 Worker" 수치는 재지 못했다. 4배 느린 기기에서 Worker 열기는 약 1.7초로 추정한다(추정).
- Worker는 메인 스레드보다 프레임이 조금 더 고르지만(rAF 20ms 대 25ms) 차이가 작다. 전체 시간은 같다.
- WebKit의 `file://` 실패는 시험 환경(Playwright) 문제일 수 있다. http(s) 출처에서는 된다.

### 5.4 Worker를 라이브러리에 싣는 방법 (Vite 8.4.2 lib + preserveModules로 직접 빌드, `wk-lib/`)

| 소스에 쓴 것 | lib 빌드 결과(`dist`) | 쓰는 앱(Vite build)에서 |
| --- | --- | --- |
| `new Worker(new URL('./parse.worker.js', import.meta.url), { type: 'module' })` | `new Worker(new URL(/* @vite-ignore */ "/assets/parse.worker-Do-IHpBu.js", "" + import.meta.url), …)` — **사이트 루트 절대 경로** | **404** (Chromium·WebKit). 앱 출력에 Worker 파일이 없다 |
| `import W from './parse.worker.js?worker'` | `new Worker("/assets/parse.worker-Do-IHpBu.js")` | **404** |
| `import W from './parse.worker.js?worker&inline'` | Worker 코드를 **JS 문자열로 넣고 Blob URL**로 띄운다(실패하면 `data:` URL) | 동작 |
| 위 셋 + lib에 `base: './'` | `new URL("assets/parse.worker-….js", import.meta.url).href` — 모듈 기준 상대 경로 | 셋 다 동작(`new URL` 쪽은 `data:` URL로 들어가고 `?worker` 쪽은 파일로 나왔다) |

공식 문서에서 확인한 것:

- Vite는 `new URL()`이 `new Worker()` 안에 직접 있을 때만 Worker로 알아보고, 옵션은 정적 값이어야 한다. Worker 번들의 기본 형식은 `iife`다. `?worker&inline`은 Worker를 base64 문자열로 넣는다. ([Features — Web Workers](https://vite.dev/guide/features), [Worker Options](https://vite.dev/config/worker-options))
- Vite는 `node_modules` 밖에서 풀리는 연결된 의존성(모노레포)을 미리 묶지 않고 **소스로 다룬다**. Storybook은 Vite 빌더이고 패키지를 `workspace:*`로 가져오므로 이 경로다. ([Dependency Pre-Bundling](https://vite.dev/guide/dep-pre-bundling))
- `base: './'`는 만들어진 URL을 각 파일 기준 상대 경로로 만든다. ([Building for Production](https://vite.dev/guide/build))
- webpack 5는 `new Worker(new URL('./worker.js', import.meta.url))`를 로더 없이 지원한다. URL을 변수에 담아 넘기면 지원하지 않는다. ([Web Workers](https://webpack.js.org/guides/web-workers/))
- Next.js의 Turbopack 문서는 매직 코멘트가 `new Worker()`·`new URL()`에 적용된다고 적고 `turbopackWorkerAssetPrefix` 옵션을 둔다. ([Turbopack](https://nextjs.org/docs/app/api-reference/turbopack))
- `scheduler.yield()`의 이어받기 우선순위. ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Scheduler/yield))

확인하지 못한 것(추정):

- webpack·Next.js에서 실제로 빌드해 보지 않았다(이 컴퓨터에 설치돼 있지 않고 설치는 금지다).
- Vite 개발 서버가 `node_modules` 안의 의존성을 미리 묶을 때 `new URL(…, import.meta.url)`의 상대 경로가 깨진다는 보고가 있다([vitejs/vite#10839](https://github.com/vitejs/vite/issues/10839) — 검색 요약만 봤고 본문은 읽지 않았다). 개발 서버를 띄울 수 없어 재현하지 못했다.
- 함수 소스를 `toString()`으로 Blob에 넣는 방식은 시험하지 않았다. 함수가 바깥 이름을 하나라도 참조하면 깨지고, 빌드가 끼워 넣는 도우미 함수도 같은 문제를 만든다(추정). Vite의 `?worker&inline`이 같은 일을 빌드 때 문자열로 해 주므로 직접 만들 이유가 없다.
- Blob URL Worker는 CSP에 `worker-src blob:`가 필요하다(추정).

**판단**: 1차는 Worker를 싣지 않는다. 메인 스레드 양보만으로 긴 일감이 0건이고, Worker 포장은 기본 설정에서 깨지는 것이 확인됐다. 읽기 함수를 "Blob을 받아 비동기로 문서를 돌려주고 진행을 알리는" 순수 함수로 두면 나중에 그대로 Worker에 옮길 수 있다(이번 시험이 같은 함수를 두 곳에서 돌렸다). 열 typed array는 transfer로 복사 없이 넘어간다. 나중에 넣는다면 `?worker&inline`이 번들러를 가리지 않는다.

## 6. 악의적 파일

`mk-bad.mjs`가 만든다. 폭탄은 0으로 찬 1GiB를 deflate한 것이다(압축 1,043,638바이트, 1,029배).

### 6.1 ZIP의 크기 표기는 믿을 수 없다

| 파일 | 표기 | Node | Chromium | WebKit |
| --- | --- | --- | --- | --- |
| 푼 크기를 100바이트로 속임(실제 670,902) | usize=100 | 오류 없이 670,902바이트 | 같음 | 같음 |
| 압축 크기를 64 늘림 | csize+64 | `Trailing junk found after the end of the compressed stream` | `Junk found after end of compressed data.` | `Extra bytes past the end.` |
| 압축 크기를 64 줄임 | csize−64 | `Z_BUF_ERROR` | `Compressed input was truncated.` | `Incomplete compressed input.` |
| 본문 2바이트를 뒤집음 | 그대로 | **오류 없이 670,931바이트** | **같음** | **같음** |

- 푼 크기 표기(usize)는 풀기에 아무 영향이 없다. 거짓말을 해도 통과한다. **미리 거르는 데만 쓴다**(정직한 큰 파일은 풀지 않고 바로 알릴 수 있다).
- `deflate-raw`에는 검사합이 없다. 깨진 파일이 오류 없이 다른 내용으로 풀린다. **CRC32를 직접 계산해 중앙 디렉터리 값과 맞춰야** "깨진 파일"을 구분할 수 있다. 비용은 72MB에 140ms(Node)이고, Chromium 전체 열기에서는 양보·재분할 구성 391ms에 CRC를 더해 525ms가 됐다.

### 6.2 풀린 크기 한계를 거는 곳 — 한계 256MB, 폭탄 1GiB

| 엔진 | 넣는 방법 | 멈춘 곳 | 시간 | 긴 일감 / rAF 간격 | 최대 RSS |
| --- | --- | --- | --- | --- | --- |
| Node | 그대로 | 268,451,840 | 143~153ms | — | 100MB |
| Chromium | `blob.stream()`을 그대로 `pipeThrough` | 268,489,912 | 159~164ms | 145~159ms | **1,148MB** |
| Chromium | **입력을 16KB로 다시 나눔** | 268,446,600 | 34.5ms | 0 / 18.9ms | **285MB** |
| Chromium | 64KB로 다시 나눔 | 268,470,328 | 34.2ms | 0 / 16.9ms | 301MB |
| WebKit | 그대로 | **539,412,728** (한계의 2배) | 281~368ms | — / 281~369ms | **1,236~1,324MB** |
| WebKit | **16KB로 다시 나눔** | 269,705,720 | 85ms | — / 27ms | **345MB** |
| WebKit | 64KB로 다시 나눔 | 269,705,720 | 103ms | — / 55ms | 439MB |

- **풀린 바이트를 세는 것만으로는 메모리를 막지 못한다.** 브라우저의 `DecompressionStream`은 입력 조각 하나를 통째로 풀어 내놓는다. `Blob.stream()`의 조각은 Chromium에서 65,536~131,072바이트, WebKit에서 524,288바이트였다. WebKit은 첫 출력 조각이 이미 539MB였다.
- 입력을 16KB로 다시 나누면 한 번에 풀리는 양이 최대 16.9MB(16,384 × 1,029)로 묶인다. WebKit에서 본 가장 큰 출력 조각이 16,856,688바이트였다. 정상 파일의 열기 시간은 느려지지 않았다(Chromium, 각 1회: 다시 나누지 않음 417ms, 16KB 391ms, 64KB 369ms).
- 한계를 넘으면 `reader.cancel()`로 끊는다. 끊은 뒤 더 풀리지 않는 것을 시간으로 확인했다(1GiB 전체는 136ms, 256MB에서 끊으면 34.5ms).

### 6.3 크기 말고 걸어야 할 것

- **칸 범위**: 열 typed array는 (가장 큰 행 번호 + 1) × (가장 큰 열 번호 + 1)만큼 메모리를 잡는다. 칸 하나가 `XFD1048576`에 있는 1KB 파일이면 188GB를 잡으려 한다(산술). 훑는 도중 이 곱이 한계를 넘으면 스트림을 끊는다. `<dimension>`과 `uniqueCount`는 파일이 적은 값이라 미리 잡는 크기에 쓰지 않는다.
- **`<!DOCTYPE`**: 직접 훑으면 엔티티를 펼치지 않으므로 엔티티 폭탄이 통하지 않는다. 보이면 깨진 파일로 처리한다(시험 코드에 넣었다).
- **Zip64**: 시험 코드는 목록이 `0xFFFF`/`0xFFFFFFFF`면 거절한다. 목표 크기(풀어서 100MB 안팎)에는 Zip64가 필요 없다. .NET 계열이 만든 파일이 로컬 머리글에만 Zip64 표기를 넣는다는 것은 기억에 기댄 정보다(추정). 크기와 위치는 로컬 머리글이 아니라 **중앙 디렉터리 값**으로 읽는다.
- 겹친 항목(같은 본문을 여러 이름이 가리키는 폭탄)은 필요한 항목만 이름으로 읽고 **전체 합계**에 한계를 걸면 막힌다(추정, 시험하지 않음).

## 7. 한계 값과 스펙 수치 제안

### 한계(옵션으로 바꿀 수 있게)

| 이름 | 기본값 | 근거 |
| --- | --- | --- |
| 압축된 파일 크기 | 100MB | 목표 파일이 14.8MB. 읽기 전에 `file.size`로 바로 알린다 |
| 풀린 바이트 합계 | **256MB** | 목표 파일이 81.6MB(3.1배 여유). 먼저 표기 합계로 거르고, 푸는 동안 실제 바이트로 다시 건다 |
| 칸 범위(행 × 열) | **400만** | 목표 200만의 2배. 열 typed array 44MB |
| 행 / 열 | 1,048,576 / 16,384 | Excel 한계. 넘으면 깨진 파일 |
| 압축 입력 조각 | 16KB | 한 번에 풀리는 양 ≤ 16.9MB |
| 양보 간격 | 8ms, 풀린 조각은 64KB씩 잘라 시계를 본다 | rAF 간격 25~40ms |

### 스펙의 "크기와 속도" 고칠 값

| 스펙 문구 | 지금 제안값 | 잰 값 | 고칠 값 |
| --- | --- | --- | --- |
| 10만 × 20 파일을 이 Mac의 Chromium에서 열어 첫 화면까지 | 20초 | 읽기 0.60초(화면 그리기 제외) | **3초** |
| 같은 문서 받기 | 30초 | 1.04~1.10초(시트+공유 문자열 압축과 CRC, 되읽어 합 확인) | **5초** |
| 여는 동안 진행 표시가 멈추지 않는다 | 기준 없음 | 긴 일감 0건, rAF 간격 ≤ 40ms | **50ms 넘는 긴 일감 0건, 프레임 간격 100ms 이하** |
| (추가) CPU 4배 느림 | 없음 | 열기 2.56초, 받기 4.63초(rAF 44ms, 긴 일감 51ms 1건) | **열기 10초, 받기 15초** |

- 20초·30초는 실제보다 30배쯤 느슨하다. 이 값으로는 DOMParser 방식(4.7초, 1.4GB)도 통과한다.
- 3초·5초는 잰 값의 4~5배다. 시험이 뺀 것(서식·병합·행 높이 읽기, 숫자 형식, React 첫 그리기, ZIP 조립)을 위한 여유다.
- 받기 측정은 `styles.xml`과 ZIP 머리글 쓰기를 뺐다. 받기 중 최대 RSS는 478~539MB(Chromium), 623MB(WebKit)였고 열린 문서가 포함된 값이다.
- **휴대폰 메모리**(추정): 권고 구성은 열린 뒤 40MB가 남고 여는 동안 렌더러 RSS가 190~270MB 늘었다. DOMParser는 1.3~1.8GB가 늘었다. 권고 구성은 휴대폰에서 열릴 가능성이 높지만 실제 기기로 확인하지 못했다.

## 8. 남은 위험과 재지 않은 것

- **시험 훑개에 없는 것**: 네임스페이스 접두사(`<x:c>`), `t="inlineStr"`·`t="str"`·`t="e"`·`t="d"`, 행 속성(높이·숨김), `<mergeCell>`·`<col>`, 속성 값 안의 `>`, CDATA·주석, `r` 속성이 없는 칸의 행 번호 검증. 넣으면 느려진다. 얼마나인지는 재지 않았다(10~50%로 추정).
- **시험 파일은 만든 것이다.** Excel이 쓴 실제 파일이 없다. 한국어 Excel의 공유 문자열에 들어가는 `<rPh>`는 건너뛰게 짰지만 실제 파일로 확인하지 못했다.
- **jsdom에는 `Blob.prototype.stream`과 `DecompressionStream`이 없다**(레포의 jsdom 30.1.3에서 확인). 읽기·쓰기 시험은 vitest의 node 환경에서 돌려야 한다.
- 실제 휴대폰, Firefox, 헤드 있는 Chrome/Safari에서는 재지 않았다. rAF 간격은 headless 값이다.
- WebKit의 Worker가 `file://`에서 File을 읽지 못한 원인은 확인하지 못했다.
- CPU 4배 느림에서 권고 구성이 아닌 조합(재분할 없음)에 50~53ms 긴 일감이 1건 남았다. 권고 구성 3회에서는 0건이었다. 원인은 확인하지 못했다.
- 고친 글자를 문자열 표에 어떻게 넣을지(중복 제거 Map의 메모리)는 재지 않았다.
- 쓰기는 "5초가 현실적인가"를 보려는 어림이다. 쓰기 구조는 따로 조사해야 한다.

## 9. 재현

```sh
cd /tmp/claude-501/dds-review/sheet/read

# 시험 파일
node gen.mjs 100000 r100k && node gen.mjs 10000 r10k && node gen.mjs 1000 r1k
node mk-bad.mjs                       # 폭탄, 크기 표기를 고친 파일, 깨진 파일

# Node: 읽기 방식(한 방식 = 한 프로세스)
node bench-node.mjs r100k bytes-parse # inflate | bytes-parse | text-parse | bytes-store | text-store | sst-text | sst-bytes | open
node --expose-gc store-node.mjs colTyped   # cellObjects | rowParallel | colTyped
node bomb-node.mjs bomb-lie 268435456
node crc-node.mjs

# 브라우저(샌드박스 밖에서만 뜬다). 인자: <cr|wk> <파일> <동작> [JSON 인자] [CPU 배율]
node build.mjs
node run-browser.mjs cr r100k read '["dom-parse","$expect"]'
node run-browser.mjs cr r100k read '["open","$expect",{"yieldMs":8,"slice":65536,"yielder":"mc"}]'      # yielder: sched | mc | timeout | postTask | rafmc
node run-browser.mjs cr r100k readWorker '["$expect",{}]'
node run-browser.mjs cr r100k calib '[]' 4                                # CPU 조절이 Worker에 걸리는지
node run-browser.mjs cr r1k storeBench '["colTyped",100000,20]'
node run-browser.mjs cr r100k write '["$expect",{"yieldMs":8}]' 4
node run-browser.mjs wk bomb-lie bomb '[268435456,"xl/worksheets/sheet1.xml",16384]'   # 마지막 인자 0 = 다시 나누지 않음
zsh rep.sh cr 3 "" ',"sstBytes":true'   # 권고 구성 3번. 둘째 인자 뒤에 4를 주면 CPU 4배 느림

# Worker 포장
cd wk-lib && node build.mjs && BASE=./ OUT=dist-rel node build.mjs
node app-build.mjs dist app-out-abs && node app-build.mjs dist-rel app-out-rel
node app-run.mjs app-out-abs && node app-run.mjs app-out-rel
```

결과 원본은 같은 폴더의 `res-*.jsonl`에 있다.

| 파일 | 내용 |
| --- | --- |
| `res-node-3x.jsonl`, `res-browser-3x.jsonl` | 읽기 방식 3회 |
| `res-cr-dom.jsonl`, `res-wk-dom.jsonl` | DOMParser |
| `res-cr-yielders.jsonl`, `res-cr-yield.jsonl`, `res-cr-4x.jsonl`, `res-wk-yield.jsonl` | 양보·Worker·CPU 조절 |
| `res-final.jsonl`, `res-final-sstbytes.jsonl`, `res-final-wk-alt.jsonl` | 권고 구성 반복 |
| `res-store-browser.jsonl` | 저장 구조(브라우저) |
| `res-write-small.jsonl` | 받기 어림, 작은 파일 |
| `res-bomb-node.jsonl`, `res-bomb-browser.jsonl`, `res-rechunk.jsonl` | 악의적 파일 |

코드: `lib/zip.js`(목록·풀기·재분할·CRC), `lib/scan.js`(훑개 셋과 공유 문자열), `lib/store.js`(저장 구조 셋), `lib/runners.js`(읽기 흐름·양보·한계), `lib/write.js`(받기 어림), `browser/`(측정 페이지와 Worker).
