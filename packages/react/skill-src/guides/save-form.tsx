/**
 * @title 폼 저장하기
 * @summary 저장 버튼이 있는 폼의 흐름 — 틀린 칸 알리기, 저장 중 고친 글자, 실패, 성공 뒤 이동, 저장하지 않고 나가기.
 *
 * 고칠 때마다 저절로 저장하는 화면은 [자동 저장하기](auto-save.md)를 따른다. 한 화면에 둘을 섞지 않는다.
 *
 * ## 규칙
 *
 * - 저장 버튼은 `disabled`로 끄지 않는다. 틀린 칸이 있으면 누를 때 문구를 모두 보이고 첫 칸으로 포커스를 옮긴다.
 * - 폼에 `noValidate`를 주고 필수 칸마다 문구를 준다. 빈 `DatePicker`는 브라우저가 막지 못한다. `DatePicker`에는 `ref`가 없으니 `id`로 찾아 포커스를 준다.
 * - 저장 중에도 칸을 잠그지 않는다. `Select`·`Checkbox`에는 `readOnly`가 없고 `disabled`는 포커스를 잃는다.
 *   대신 저장하는 동안 고친 것이 있으면 화면을 닫지 않고 버튼 위 `Alert`로 알린다. Toast는 버튼을 가린다. 새로 만드는 폼은 이때 받은 id로 다음 저장을 수정으로 보낸다.
 * - 저장 중 다시 누르기는 `loading`이 막는다. 취소는 `disabled`로 끈다.
 * - 실패하면 저장 버튼 바로 위에 `Alert intent="critical"`을 보이고 친 글자를 그대로 둔다. 포커스는 옮기지 않는다. 누르던 저장이 다시 시도가 된다.
 *   안내가 버튼을 화면 밖으로 밀지 않게 둘을 묶어 함께 보이게 스크롤한다. 다른 칸을 치고 있으면 그대로 둔다.
 *   시간제한으로 끊은 요청도 서버에는 닿았을 수 있다. 새로 만드는 폼은 같은 요청 번호를 함께 보내 서버가 두 번 만들지 않게 한다.
 *   서버가 칸 하나를 지적했으면 그 칸의 `Field.ErrorMessage`로 보이고 포커스를 옮긴다.
 * - 성공하면 Toast로 알리고 이동한다.
 *
 * ## 변경됨
 *
 * - 값을 비교하지 않고 고친 횟수를 센다. `NumberField`·`ColorField`는 치는 동안 `onValueChange`를 부르지 않으므로 폼의 `onChange`로도 센다.
 *   `NumberField`의 ↑↓는 `onChange`도 부르지 않으므로 `onKeyDown`에서 센다.
 * - `Select`·`DatePicker`에서 고른 값은 폼의 `onChange`에 오지 않는다. `onValueChange`에서 센다.
 *   그 창의 검색 칸과 날짜 입력에 친 글자는 폼의 `onChange`에 온다. 폼 밖에 그려진 것은 세지 않게 거른다.
 * - 저장 단축키는 `flushSync(() => input.blur())`로 치던 숫자를 확정하고 포커스를 되돌린 뒤 `form.requestSubmit()`을 부른다. `blur()`만 하면 옛 숫자가 나간다.
 *
 * ## 저장하지 않고 나가기
 *
 * - 앱의 취소·뒤로 버튼은 확인 창으로, 새로 고침과 탭 닫기는 `beforeunload`로 막는다. 휴대폰에서는 오지 않을 수 있다.
 * - 링크와 브라우저의 뒤로 가기는 라우터가 막는다. React Router(data·framework 모드)와 TanStack Router는 `useBlocker`에 `isDirty`를 주고 같은 확인 창을 연다.
 *   Next.js의 `Link onNavigate`는 링크만 막는다.
 * - 저장 중에 온 뒤로 가기는 묻지 않고 막은 채 기다린다. "나가기"를 골라도 저장된다.
 * - 부품은 뒤로 가기를 모른다. 휴대폰에서 Sheet·Dialog·메뉴를 연 채 뒤로 가면 화면이 바뀐다. 라우터로 막고 열린 것부터 닫는다.
 *   앱의 첫 화면에서는 라우터가 막지 못해 앱을 벗어난다. 열 때 같은 주소를 기록에 하나 쌓고, 뒤로 가지 않고 닫으면 그 기록을 뺀다.
 *   `Select.Root`·`MultiSelect.Root`·`DatePicker`·`Dialog.Root`·`Sheet.Root`·`DropdownMenu.Root`의 `open`·`onOpenChange`로 한다.
 */
import { Alert } from "@dg-design/react/alert";
import { Button } from "@dg-design/react/button";
import { Dialog } from "@dg-design/react/dialog";
import { Field } from "@dg-design/react/field";
import { NumberField } from "@dg-design/react/number-field";
import { TextField } from "@dg-design/react/text-field";
import { Toast, useToast } from "@dg-design/react/toast";
import * as React from "react";
import { flushSync } from "react-dom";

interface Meetup {
  name: string;
  capacity: number | null;
}

interface MeetupFormProps {
  initialMeetup?: Meetup;
  /** 실패하면 던진다 */
  saveMeetup?: (meetup: Meetup) => Promise<void>;
  /** 앞 화면으로 이동한다 */
  onLeave?: () => void;
}

const sample: Meetup = { name: "디자인 시스템 모임", capacity: 20 };

async function requestSave(meetup: Meetup) {
  const response = await fetch("/api/meetups/1", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(meetup),
    // 응답이 없으면 끊어야 다시 시도하거나 나갈 수 있다.
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(String(response.status));
}

function MeetupForm({ initialMeetup = sample, saveMeetup = requestSave, onLeave }: MeetupFormProps) {
  const toast = useToast();
  const [meetup, setMeetup] = React.useState(initialMeetup);
  const [checked, setChecked] = React.useState(false);
  const [status, setStatus] = React.useState<"idle" | "pending" | "failed" | "partial">("idle");
  const [leaving, setLeaving] = React.useState(false);

  const nameRef = React.useRef<HTMLInputElement>(null);
  const capacityRef = React.useRef<HTMLInputElement>(null);
  const footerRef = React.useRef<HTMLDivElement>(null);
  /** 고친 횟수와 그중 저장한 데까지. 다르면 저장하지 않은 것이 있다 */
  const edits = React.useRef(0);
  const savedEdits = React.useRef(0);
  const isDirty = () => edits.current !== savedEdits.current;
  const countEdit = () => {
    edits.current += 1;
  };
  const change = (patch: Partial<Meetup>) => {
    countEdit();
    setMeetup((prev) => ({ ...prev, ...patch }));
  };

  React.useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (edits.current !== savedEdits.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  const leave = () => {
    // 라우터의 이동 막기가 다시 묻지 않게 먼저 맞춘다.
    savedEdits.current = edits.current;
    onLeave?.();
  };

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === "pending") return;
    const form = event.currentTarget;
    setChecked(true);
    // validity는 NumberField가 읽지 못한 글자와 빈 필수 칸을 함께 찾는다.
    const wrong = [
      { input: nameRef.current, ok: Boolean(meetup.name.trim()) },
      { input: capacityRef.current, ok: capacityRef.current?.validity.valid },
    ].find((field) => !field.ok);
    if (wrong) {
      wrong.input?.focus();
      return;
    }
    const sent = edits.current;
    const focused = document.activeElement;
    const tell = (result: "failed" | "partial") => {
      // 안내가 그려진 뒤에 스크롤한다.
      flushSync(() => setStatus(result));
      // 치고 있으면 화면이 튀니 그대로 둔다. body는 빈 곳을 눌러 포커스가 풀린 것이다.
      const now = document.activeElement;
      if (now === document.body || (now === focused && edits.current === sent)) {
        footerRef.current?.scrollIntoView({ block: "nearest" });
      }
    };
    setStatus("pending");
    try {
      await saveMeetup(meetup);
    } catch {
      return tell("failed");
    }
    savedEdits.current = sent;
    if (form.isConnected && isDirty()) return tell("partial");
    setStatus("idle");
    toast({ intent: "positive", title: "모임을 저장했습니다" });
    // 저장 중에 다른 화면으로 떠났으면 다시 옮기지 않는다.
    if (form.isConnected) leave();
  };

  return (
    <>
      <form
        noValidate
        style={{ display: "grid", gap: "var(--dds-space-field-gap)" }}
        onChange={(event) => {
          if (event.currentTarget.contains(event.target as Node)) countEdit();
        }}
        onSubmit={(event) => void save(event)}
      >
        <Field.Root required>
          <Field.Label>모임 이름</Field.Label>
          <TextField
            ref={nameRef}
            value={meetup.name}
            onChange={(event) => change({ name: event.target.value })}
          />
          {checked && !meetup.name.trim() && <Field.ErrorMessage>모임 이름을 입력하세요.</Field.ErrorMessage>}
        </Field.Root>
        <Field.Root required>
          <Field.Label>최대 인원</Field.Label>
          <NumberField
            ref={capacityRef}
            min={2}
            suffix="명"
            value={meetup.capacity}
            onValueChange={(capacity) => change({ capacity })}
            onKeyDown={(event) => {
              if (event.key === "ArrowUp" || event.key === "ArrowDown") countEdit();
            }}
          />
          {checked && meetup.capacity === null && <Field.ErrorMessage>최대 인원을 입력하세요.</Field.ErrorMessage>}
        </Field.Root>
        <div ref={footerRef} style={{ display: "grid", gap: "var(--dds-space-field-gap)" }}>
          {status === "failed" && (
            <Alert
              intent="critical"
              title="모임을 저장하지 못했습니다"
              description="입력한 내용은 그대로 있습니다. 잠시 뒤 다시 저장하세요."
            />
          )}
          {status === "partial" && (
            <Alert
              intent="informative"
              title="모임을 저장했습니다"
              description="저장하는 동안 고친 내용은 아직 저장하지 않았습니다."
            />
          )}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: "var(--dds-dimension-x2)" }}>
            <Button
              type="button"
              intent="neutral"
              variant="weak"
              disabled={status === "pending"}
              onClick={() => (isDirty() ? setLeaving(true) : leave())}
            >
              취소
            </Button>
            <Button type="submit" loading={status === "pending"}>
              저장
            </Button>
          </div>
        </div>
      </form>

      <Dialog.Root open={leaving} onOpenChange={setLeaving}>
        <Dialog.Overlay />
        <Dialog.Content role="alertdialog">
          <Dialog.Title>저장하지 않고 나갈까요?</Dialog.Title>
          <Dialog.Description>고친 내용이 사라집니다.</Dialog.Description>
          <Dialog.Actions>
            <Dialog.Close asChild>
              <Button autoFocus intent="neutral" variant="weak">
                계속 작성
              </Button>
            </Dialog.Close>
            <Dialog.Close asChild>
              <Button intent="critical" onClick={leave}>
                나가기
              </Button>
            </Dialog.Close>
          </Dialog.Actions>
        </Dialog.Content>
      </Dialog.Root>
    </>
  );
}

/** 모임 수정 — `Toast.Provider`는 앱 루트에 하나만 둔다 */
export function SaveForm(props: MeetupFormProps) {
  return (
    <Toast.Provider>
      <MeetupForm {...props} />
    </Toast.Provider>
  );
}
