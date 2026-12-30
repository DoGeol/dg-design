/**
 * @title Dialog
 * @summary 화면 위에 띄우는 모달 — 짧은 확인(기본)과 편집·검토 같은 작업형 패널(Toolbar·Body·Aside·Footer).
 *
 * ## 언제 쓰나
 *
 * - 삭제·나가기처럼 계속하기 전에 한 번 확인받는다 — `Title` + `Description` + 행동 버튼.
 * - 현재 화면을 막고 끝내야 하는 작업(편집, 검토)은 `Dialog.Content size="large"` 또는 `"full"`과 작업형 부품.
 * - 되돌릴 수 없는 일을 확인받을 때는 Content에 `role="alertdialog"`를 준다. 바깥을 눌러도 닫히지 않는 것이
 *   기본이 된다. 취소 버튼(대상 이름을 입력받는 창이면 입력 칸)에 `autoFocus`를 주고 `Description`을 반드시 넣는다. Esc는 취소와 같다.
 * - 삭제 요청을 기다려야 하면 [행 삭제하기](guides/delete-row.md)를 따른다. 요청 중 닫힘 막기, 실패, 포커스가 들어 있다.
 * - 크기를 바꿔도 같은 요소라 입력값·포커스가 남는다. 단계별 확장은 `size`만 바꾼다.
 *
 * ## 쓰지 말 때
 *
 * - 화면 옆에 붙는 상세·보조 패널(side view)은 `Sheet`(`side="right"`)를 쓴다.
 * - 트리거 바로 옆의 작은 인터랙티브 영역은 `Popover`.
 * - 결과 알림은 `Toast`, 페이지 안 안내는 `Alert`.
 *
 * ## 핵심 API
 *
 * | 부품 | 주요 prop | 메모 |
 * | --- | --- | --- |
 * | `Dialog.Root` | `open`·`defaultOpen`·`onOpenChange`·`initialFocusRef`·`closeOnEscape`·`closeOnOverlayClick`·`presentation` | 기본은 uncontrolled. `closeOnOverlayClick` 기본값은 `true`, `alertdialog`면 `false` |
 * | `Dialog.Trigger` | `asChild` | 자식(Button)에 동작만 얹는다 |
 * | `Dialog.Close` | `asChild` | 내용 없이 `<Dialog.Close />`로 두면 X 단추(이름 "닫기")다. `Toolbar` 끝이나 제목 옆에 둔다. 이름은 `aria-label`로 바꾼다. 내용이나 `asChild`를 주면 닫는 동작만 얹는다 |
 * | `Dialog.Overlay` | — | 뒤 배경. Content와 함께 둔다 |
 * | `Dialog.Content` | `role`(`dialog` · `alertdialog`), `size`: `default`(확인형) · `large`(작업형) · `full` | 열리면 안쪽 `autoFocus` 요소가, 없으면 Content가 포커스를 받는다 |
 * | `Dialog.Title` · `Dialog.Description` | — | 있으면 `aria-labelledby`·`aria-describedby`가 자동 연결(`id`를 직접 줘도 된다) |
 * | `Dialog.Actions` | — | 짧은 확인의 버튼 줄. 배치를 바꾸지 않는다. 작업형이면 `Footer`를 쓴다 |
 * | `Dialog.Toolbar` · `Body` · `Aside` · `Footer` | — | Content 직속. 하나라도 쓰면 작업형 배치, Body만 스크롤. Toolbar 없이 Title·Description을 바로 둬도 된다 |
 *
 * ## 휴대폰에서 아래 창으로
 *
 * - `Dialog.Root`에 `presentation="auto"`를 주면 루트가 `data-dds-density="mobile"`일 때 화면 아래에서 올라오는 창이 된다. 창을 두 벌 만들지 않는다. 앱이 폭으로 정하면 `"sheet"`나 `"dialog"`를 직접 준다.
 * - 열려 있는 동안에는 바뀌지 않는다. 휴대폰을 돌려도 적던 내용이 남고, 다음에 열 때 반영한다.
 * - 아래 창에서는 `size="full"`만 화면 전체고 나머지는 내용 높이다. `Dialog.Actions`의 버튼은 폭을 나눠 채운다.
 * - 끌어서 닫는 손잡이는 저절로 붙는다. 바깥을 눌러 닫히지 않는 창(`alertdialog`, `closeOnOverlayClick={false}`)에는 붙지 않는다.
 *
 * ## 열기와 포커스
 *
 * - 메뉴 항목이나 코드에서 열 때는 `Trigger` 없이 `Root`에 `open`과 `onOpenChange`만 준다.
 * - 닫히면 열기 전에 포커스가 있던 요소로 돌아간다. 그 요소가 사라졌으면(행 삭제) 포커스가 body로 가므로 앱이 옮긴다.
 *
 * ## 작업형에서 폼과 긴 글
 *
 * - 부품을 `<form>`으로 감싸면 Content 직속이 아니게 돼 배치가 무너진다. `<form id>`는 Body 안에 두고
 *   Footer의 저장 버튼에 `type="submit"`과 `form`을 준다.
 * - 약관처럼 글만 있는 창은 Body에 `tabIndex={0}`과 이름을 주고 `initialFocusRef`로 지정한다.
 *   그래야 열자마자 PageDown·화살표로 읽을 수 있다. 입력이 있는 창에는 Tab 자리만 늘어나므로 넣지 않는다.
 *
 * ## 외부 라이브러리와 함께 쓸 때
 *
 * - 열리면 body의 다른 자식은 전부 inert다. 페이지에 미리 둔 portal 노드(`#modal-root` 등)에 목록을 띄우는
 *   외부 자동완성을 Dialog·Sheet 안에서 쓰려면 body 직속인 그 노드에 `data-dds-inert-exempt`를 단다.
 *   단 노드는 모달이 열려도 눌리고 읽히므로 앱 전체를 감싼 노드에는 달지 않는다.
 * - 전체 화면 요소(`requestFullscreen()`)나 네이티브 `<dialog>`(`showModal()`) 안에서 열면 그 안에 붙는다. 넘길
 *   prop은 없다. 네이티브 dialog에 `transform`·`filter`가 있으면 화면이 아니라 그 상자를 채운다.
 *
 * ## 접근성
 *
 * - 항상 `Dialog.Title`을 둔다. 이름 없는 모달은 스크린리더가 무엇인지 알리지 못한다.
 * - 모달이라 배경은 inert이고 Tab은 창 안(과 떠 있는 `Toast`)에서만 돈다. Esc·Overlay 클릭(`alertdialog` 제외)으로 닫힌다.
 * - 서버 컴포넌트 파일에서는 객체 속성(`Dialog.Content`) 대신 named export(`DialogContent`)를 쓴다.
 */
import { Button } from "@dg-design/react/button";
import {
  DialogActions,
  DialogAside,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogOverlay,
  DialogRoot,
  DialogTitle,
  DialogToolbar,
  DialogTrigger,
} from "@dg-design/react/dialog";
import { Field } from "@dg-design/react/field";
import { TextField } from "@dg-design/react/text-field";
import * as React from "react";

/** 삭제 확인 — 바깥을 눌러도 닫히지 않고, 처음 포커스는 안전한 취소에 둔다 */
export function ConfirmDelete({ onConfirm }: { onConfirm?: () => void }) {
  return (
    <DialogRoot>
      <DialogTrigger asChild>
        <Button intent="critical" variant="weak">
          문서 삭제
        </Button>
      </DialogTrigger>
      <DialogOverlay />
      <DialogContent role="alertdialog">
        <DialogTitle>문서를 삭제할까요?</DialogTitle>
        <DialogDescription>삭제하면 되돌릴 수 없습니다.</DialogDescription>
        <DialogActions>
          <DialogClose asChild>
            <Button autoFocus intent="neutral" variant="weak">
              취소
            </Button>
          </DialogClose>
          <DialogClose asChild>
            <Button intent="critical" onClick={onConfirm}>
              삭제
            </Button>
          </DialogClose>
        </DialogActions>
      </DialogContent>
    </DialogRoot>
  );
}

/** 작업형 패널 — Toolbar·Body·Aside·Footer, Body만 스크롤된다. size만 바꾸면 입력값·포커스가 남는다 */
export function WorkPanel() {
  const [full, setFull] = React.useState(false);
  return (
    <DialogRoot>
      <DialogTrigger asChild>
        <Button intent="neutral" variant="weak">
          항목 검토
        </Button>
      </DialogTrigger>
      <DialogOverlay />
      <DialogContent size={full ? "full" : "large"}>
        <DialogToolbar>
          <DialogTitle>프로젝트 검토</DialogTitle>
          <Button intent="neutral" variant="ghost" size="small" onClick={() => setFull((v) => !v)}>
            {full ? "줄이기" : "전체 화면"}
          </Button>
          <DialogClose />
        </DialogToolbar>
        <DialogBody>
          <p>검토할 내용이 여기에 길게 이어집니다.</p>
        </DialogBody>
        <DialogAside>
          <p>활동 기록·참고 자료</p>
        </DialogAside>
        <DialogFooter>
          <Button>승인</Button>
        </DialogFooter>
      </DialogContent>
    </DialogRoot>
  );
}

/** 작업형 폼 — 폼은 Body 안에 두고 Footer의 저장 버튼을 `form`으로 잇는다 */
export function FormPanel({ onSave }: { onSave?: (name: string) => void }) {
  const [open, setOpen] = React.useState(false);
  const formId = React.useId();
  const nameRef = React.useRef<HTMLInputElement>(null);
  return (
    <DialogRoot open={open} onOpenChange={setOpen} initialFocusRef={nameRef}>
      <DialogTrigger asChild>
        <Button>멤버 추가</Button>
      </DialogTrigger>
      <DialogOverlay />
      <DialogContent size="large">
        <DialogTitle>멤버 추가</DialogTitle>
        <DialogDescription>저장하면 초대 메일이 나갑니다.</DialogDescription>
        <DialogBody>
          <form
            id={formId}
            onSubmit={(event) => {
              event.preventDefault();
              onSave?.(String(new FormData(event.currentTarget).get("name")));
              setOpen(false);
            }}
          >
            <Field.Root required>
              <Field.Label>이름</Field.Label>
              <TextField ref={nameRef} name="name" />
            </Field.Root>
          </form>
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button intent="neutral" variant="weak">
              취소
            </Button>
          </DialogClose>
          <Button type="submit" form={formId}>
            저장
          </Button>
        </DialogFooter>
      </DialogContent>
    </DialogRoot>
  );
}

/** 읽기 전용 긴 글 — 본문이 포커스를 받아 열자마자 키보드로 스크롤된다 */
export function ReadOnlyTerms() {
  const bodyRef = React.useRef<HTMLDivElement>(null);
  return (
    <DialogRoot initialFocusRef={bodyRef}>
      <DialogTrigger asChild>
        <Button intent="neutral" variant="weak">
          약관 보기
        </Button>
      </DialogTrigger>
      <DialogOverlay />
      <DialogContent size="large">
        <DialogToolbar>
          <DialogTitle>이용 약관</DialogTitle>
        </DialogToolbar>
        <DialogBody ref={bodyRef} tabIndex={0} role="region" aria-label="약관 본문">
          {Array.from({ length: 30 }, (_, i) => (
            <p key={i}>제{i + 1}조. 약관 내용이 길게 이어집니다.</p>
          ))}
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button>확인</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </DialogRoot>
  );
}
