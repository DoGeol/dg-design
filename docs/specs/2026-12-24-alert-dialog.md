# Dialog의 삭제 확인(alertdialog) 동작 스펙

- 상태: **구현 완료(2026-12-24)**
- 날짜: 2026-12-24
- 대상: `@dg-design/react` minor. 새 prop·부품·의존성·토큰 없음
- 규모: 작음. 소스 3개 약 30줄, 테스트와 예제

## 문제

삭제 확인은 바깥을 눌러 닫히면 안 되고, 처음 포커스가 안전한 쪽에 있어야 하며, 스크린리더가 경고로 알려야 한다. 이미 되는 것부터 확인했다.

| 필요한 동작 | 지금 되는가 | 방법 |
| --- | --- | --- |
| `role="alertdialog"` | 된다 | Content의 `role`이 기본값을 덮는다(`dialog/Dialog.tsx:111`·`:118`) |
| 바깥을 눌러도 안 닫힘 | 된다 | Root `closeOnOverlayClick={false}`(`internal/use-modal-root.ts:21`) |
| 처음 포커스가 취소 버튼 | 된다 | 취소 버튼의 `autoFocus`, 또는 Root `initialFocusRef` |
| Escape로 취소 | 된다 | 기본값. 막으려면 `closeOnEscape={false}` |
| 제목·설명 연결 | 된다 | Title·Description을 넣으면 자동 연결 |
| 닫은 뒤 포커스 복귀 | 된다 | 메뉴 항목에서 열어도 메뉴 트리거로 돌아간다 |

예제(`packages/react/skill-src/dialog.tsx`의 `ConfirmDelete`)와 테스트(`internal/panel-parts.test.tsx`)도 있다. **새 컴포넌트나 부품은 필요 없다.** 남은 문제는 둘이다.

1. `role`만 주고 `closeOnOverlayClick={false}`를 빠뜨리면 바깥을 눌러 닫힌다. 같은 뜻을 Content와 Root 두 곳에 적어야 해 놓치기 쉽고, 놓쳐도 알 수 없다.
2. 안 닫히는 창의 바깥을 누르면 창은 남지만 포커스가 취소 버튼에서 `body`로 빠진다. 이어서 Enter를 눌러도 취소되지 않는다.

둘 다 레포 밖 임시 복사본에서 재현했다. 위 표와 두 문제는 구현 전 상태다.

구성 규칙 판별: 기존 compound의 속성 하나로 표현된다(6번). `AlertDialog`를 따로 만들지 않는다. `Dialog.Root alert` 같은 새 prop도 두지 않는다. 역할을 정하는 길이 `role`과 둘이 된다.

## 가장 작은 API

이미 있는 `role`이 뜻을 정하게 한다. Content가 `alertdialog`이면 `closeOnOverlayClick`의 기본값이 `false`가 된다.

```tsx
<Dialog.Root>
  <Dialog.Trigger asChild><Button intent="critical" variant="weak">문서 삭제</Button></Dialog.Trigger>
  <Dialog.Overlay />
  <Dialog.Content role="alertdialog">
    <Dialog.Title>문서를 삭제할까요?</Dialog.Title>
    <Dialog.Description>삭제하면 되돌릴 수 없습니다.</Dialog.Description>
    <Dialog.Close asChild><Button autoFocus intent="neutral" variant="weak">취소</Button></Dialog.Close>
    <Dialog.Close asChild><Button intent="critical" onClick={remove}>삭제</Button></Dialog.Close>
  </Dialog.Content>
</Dialog.Root>
```

| prop | 지금 | 바뀐 뒤 |
| --- | --- | --- |
| `Content role` | 역할 이름만 바뀐다 | `"alertdialog"`면 바깥 누름으로 닫히지 않는 것이 기본이다 |
| `Root closeOnOverlayClick` | 기본 `true` | 기본은 일반 창 `true`, alertdialog `false`. 직접 준 값이 항상 이긴다 |
| `closeOnEscape` · `initialFocusRef` · `open` 등 | — | 그대로 |

배선을 Sheet와 나눠 쓰므로(`use-modal-root`) `Sheet.Content role="alertdialog"`도 같은 기본값을 갖는다. `Sheet.Handle`은 앱이 끌어서 닫으라고 넣는 부품이라 그대로 닫힌다. 확인 창에는 넣지 않는다고 문서에 적는다.

## 동작 계약

### 닫기

- 바깥 누름: 닫히지 않는다. `closeOnOverlayClick`을 직접 `true`로 주면 닫힌다.
- Escape: 닫힌다. 취소와 같은 뜻이고 아무 일도 실행하지 않는다. 막으면 취소 버튼까지 가야만 나올 수 있어 기본으로 막지 않는다. APG도 모달의 키보드 규칙을 그대로 쓴다.
- 위에 메뉴나 목록이 열려 있으면 바깥 누름과 Escape는 지금처럼 그것만 닫는다.
- 입력기: 한글 조합을 취소하는 Escape로는 닫히지 않는다(`internal/dialog-stack.ts:149`).

### 포커스

- 처음 포커스는 **앱이 취소 버튼에 `autoFocus`를 줘서 정한다.** 취소와 삭제가 둘 다 `Dialog.Close`일 수 있어 라이브러리가 취소를 가려낼 수 없다. 첫 버튼으로 추측하면 버튼 순서를 바꾼 화면에서 삭제에 포커스가 간다.
- `autoFocus`는 마운트 때만 동작한다. 퇴장 애니메이션 중에 다시 열면 창 자체가 포커스를 받는다. 그때도 취소 버튼이어야 하면 `initialFocusRef`를 쓴다. 이미 `initialFocusRef`를 쓰는 앱은 바꿀 것이 없다.
- 지정하지 않으면 지금처럼 창 자체가 포커스를 받는다. Enter를 눌러도 아무 일이 없어 안전하다.
- **닫히지 않는 누름에서는** 포커스가 있던 곳에 남는다. Overlay의 `mousedown` 기본 동작을 막는다. 위에 열린 목록만 닫는 누름도 같다. 일반 창에 `closeOnOverlayClick={false}`를 준 경우에도 적용되며, 휴대폰에서 바깥을 눌러도 화면 키보드가 내려가지 않는다.
- **창이 닫히는 누름에서는 막지 않는다.** 막으면 입력의 `blur`보다 `onOpenChange(false)`가 먼저 온다. blur에서 값을 확정하고 닫힐 때 저장하는 폼이 마지막 입력을 잃는다. Chromium과 WebKit에서 확인했다.
- 닫으면 트리거로 돌아가고, 삭제로 트리거가 사라졌으면 `body`로 간다(지금 동작).

### 설명

- `alertdialog`에는 Description을 넣는다. APG가 경고 문구를 `aria-describedby`로 연결하라고 한다.
- 타입으로는 강제할 수 없다. 개발 경고도 넣지 않는다. 문서와 예제에 필수라고 적는다.

### 그 밖

- 제어·비제어: 지금과 같다. 메뉴 항목에서 열 때는 `open`·`onOpenChange`를 쓴다.
- 로딩·오류: 삭제 요청이 끝날 때까지 열어 두려면 제어 모드로 닫힘을 막고 삭제 버튼에 `loading`을 준다(`skill-src/dialog.tsx`의 `Controlled`). 실패 문구는 창 안의 `Alert intent="critical"`이 맡는다.
- 터치·모바일 밀도: 치수는 기존 Dialog 그대로다. 탭도 같은 바깥 누름 규칙을 따른다.
- SSR: 열릴 때만 그려지고 역할은 누르는 순간 읽어 hydration과 무관하다.
- 접근성 이름: Title이 이름, Description이 설명이다. 여는 버튼의 `aria-haspopup="dialog"`는 그대로 둔다.

## 구현

| 재사용 | 쓰임 |
| --- | --- |
| `internal/use-modal-root.ts` | `initialFocusRef` → 안쪽 `autoFocus` → 창 순서의 처음 포커스, 위에 열린 목록만 닫는 판정 |
| `internal/dialog-stack.ts` | Escape를 최상단 하나로 보내기 |

| 고친 코드 | 내용 |
| --- | --- |
| `internal/use-modal-root.ts` | 기본값 `true`를 없애고 누를 때 `closeOnOverlayClick ?? contentRef의 role이 alertdialog가 아님`으로 판정한다(`closesOnPress`). 같은 판정으로 안 닫힐 때만 막는 `onOverlayMouseDown` |
| `dialog/Dialog.tsx` · `sheet/Sheet.tsx` | Overlay `onMouseDown`에서 앱 핸들러를 부른 뒤 `context.onOverlayMouseDown(event)`. `pointerdown`에서 막으면 `mousedown`이 오지 않아 위에 열린 목록이 닫히지 않는다 |
| `skill-src/dialog.tsx` · `skill-src/sheet.tsx` | `ConfirmDelete`에서 `closeOnOverlayClick={false}`와 ref를 빼고 `autoFocus`로. 설명 문구 갱신 |
| `docs/decisions/2026-08-15-dialog-implementation.md` | `closeOnOverlayClick` 기본값 `true` 결정에 alertdialog 예외를 적는다 |

## 하지 않는 것

- `AlertDialog` 컴포넌트, `Dialog.Cancel`·`Dialog.Action` 부품, 확인 문구를 받아 창을 띄우는 `confirm()` 함수
- 취소 버튼 추측, 설명 누락 경고, Escape 막기 기본값
- 삭제할 이름을 입력해야 버튼이 켜지는 확인. 앱의 조합이다.
- 확인 창 전용 버튼 배치 부품. 지금 예제처럼 앱이 놓는다.

## 합격 조건

vitest (`use-modal-root.test.tsx`, Dialog·Sheet 둘 다)

- [x] `role="alertdialog"`만 준 창은 바깥을 눌러도 열려 있고 `onOpenChange`가 불리지 않는다.
- [x] 같은 창에 `closeOnOverlayClick`을 직접 주면 닫힌다.
- [x] `role`이 없는 창은 지금처럼 바깥 누름으로 닫히고, `closeOnOverlayClick={false}`면 남는다.
- [x] 취소 버튼의 `autoFocus`가 처음 포커스를 받고, 바깥을 누른 뒤에도 남아 Enter로 닫힌다.
- [x] 닫히는 창에서 입력에 글자를 치고 바깥을 누르면 입력의 `onBlur`가 `onOpenChange(false)`보다 먼저 불린다.
- [x] Escape는 닫기만 하고 삭제 콜백을 부르지 않는다.
- [x] 제목이 이름, 설명이 접근성 설명으로 읽힌다(`getByRole("alertdialog", { name, description })`).
- [x] DropdownMenu 항목에서 열고 닫으면 메뉴 트리거로 돌아간다.

Playwright (`overlay-container.spec.ts`, 닫힌 상태의 삭제 확인 스토리 `dialog--confirm-demo`)

- [x] 마우스 클릭과 `hasTouch` 탭으로 바깥을 눌러도 열려 있고 취소 버튼이 포커스를 유지한다.
- [x] 안에서 연 Select 목록이 떠 있을 때 바깥을 누르면 목록만 닫히고 포커스는 Select 트리거에 남는다.

changeset에 "이미 `role="alertdialog"`를 쓰던 창은 바깥 누름으로 닫히지 않는다. 예전처럼 닫으려면 `closeOnOverlayClick`을 준다"를 적는다. 스크린리더 청취는 후속 QA에 넣는다.

## 결정

**`Dialog.Content role="alertdialog"`가 바깥 누름 닫기까지 끈다**(2026-12-24 사용자 결정). 새 prop이 없고 한 곳에만 적어 빠뜨릴 일이 없다. `Sheet.Content`도 같다. 이미 이 role만 쓰던 앱은 동작이 바뀌므로 changeset에 적는다.

동작을 그대로 두고 조합을 문서로만 안내하는 안은 role만 준 창이 바깥 누름으로 닫히는 실수가 남아 고르지 않았다.
