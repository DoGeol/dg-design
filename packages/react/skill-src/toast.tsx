/**
 * @title Toast
 * @summary 행동 결과를 잠깐 알리는 알림 — Provider 하나와 `useToast()` 훅.
 *
 * ## 언제 쓰나
 *
 * - 저장·삭제·복사 같은 행동의 결과를 흐름을 막지 않고 알린다.
 * - 되돌리기 같은 짧은 행동 하나는 `action`으로 붙인다.
 * - 업로드처럼 오래 걸리는 일은 `loading`으로 띄우고 끝나면 같은 토스트를 `update`로 바꾼다.
 * - 앱 루트에 `Toast.Provider`를 한 번만 둔다(viewport는 Provider가 만든다).
 * - 휴대폰에서도 쓰는 앱이면 Provider에 `placement="auto"`를 준다. 기본 자리는 오른쪽 아래인데, 휴대폰에서는 폭을 거의 다 차지해 아래에 고정한 버튼을 모두 가린다.
 * - 데스크톱에서는 오른쪽 아래에 고정한 버튼을 닫힐 때까지 가린다. 선택 막대 같은 것은 화면 아래가 아니라 위(표 앞)에 둔다.
 *
 * ## 쓰지 말 때
 *
 * - 꼭 읽거나 처리해야 하는 내용 — 토스트는 5초 뒤 사라진다. `Dialog`나 페이지 안 `Alert`.
 * - 폼 필드 오류 — `Field`의 오류 문구.
 * - 토스트의 `action`은 같은 일을 하는 다른 경로가 화면에 있어야 한다(WCAG 2.2.1).
 * - 퍼센트 진행률 — 갱신할 때마다 글 전체가 읽힌다. 화면의 `Progress`로 보인다.
 *
 * ## 핵심 API
 *
 * | 부품 | 주요 prop | 메모 |
 * | --- | --- | --- |
 * | `Toast.Provider` | `closeLabel`·`max`·`placement` | `placement`는 `bottom-end`(기본) · `top`(위쪽 가운데) · `auto`(루트가 `data-dds-density="mobile"`일 때만 `top`). `closeLabel` 기본 "닫기", `max` 기본 3 — 넘치면 오래된 것부터 밀려난다(포인터·포커스가 있는 토스트는 건너뛴다) |
 * | `useToast()` | 반환: `(options) => ToastHandle` | Provider 밖에서 부르면 에러 |
 * | `ToastHandle` | `update(options)`·`close()` | `update`는 앞 옵션과 합치지 않고 통째로 바꾸고 5초를 다시 센다. 이미 닫힌 뒤의 결과는 새 토스트로 뜨고 `loading: true` 갱신은 무시된다 |
 * | options | `title`(필수)·`description`·`intent`·`icon`·`loading`·`action: { label, onClick }` | `intent`: `neutral`(기본)·`brand`·`positive`·`warning`·`informative`·`critical`. `icon`은 생략하면 상태 4종(`positive`·`warning`·`informative`·`critical`)의 아이콘이고 `null`로 끈다. `loading`은 아이콘 자리에 `Spinner`를 보이고 자동으로 닫지 않는다 |
 * | `Toast.View` | `intent`·`icon`·`title`·`description`·`action`(ReactNode)·`onClose`·`closeLabel`·`live` | 타이머 없는 정적 표시(문서·시안용). 닫기 버튼은 `onClose`가 있을 때만 |
 *
 * ### 여러 개가 뜨면
 *
 * - 둘 이상이면 맨 앞의 최근 것만 읽히고 나머지는 뒤에 겹친다. 마우스를 올리거나, 포커스가 들어가거나, 손가락으로 두드리면 펼친다. 펼친 동안에는 닫히지 않는다.
 * - `action`이 있거나 `critical`인 것이 하나라도 있으면 겹치지 않고 모두 펼쳐 보인다. 놓치면 안 되는 알림이면 둘 중 하나를 쓴다.
 * - 한 번의 행동에 토스트를 여러 개 띄우지 않는다. "3건을 지웠습니다"처럼 하나로 모은다.
 *
 * ### 진행 중 토스트
 *
 * - `loading`으로 띄웠으면 성공·실패 양쪽에서 `update`나 `close`를 꼭 부른다. 부르지 않으면 사용자가 닫을 때까지 남는다.
 * - 닫기 버튼은 알림만 치우고 작업을 취소하지 않는다. "취소"는 `action`으로 주고, 요청을 중단했으면 `signal.aborted`를 보고 갱신하지 않는다 — 그러지 않으면 취소한 일이 실패로 다시 뜬다.
 * - `action`을 누르면 그 토스트는 닫힌다. "다시 시도"는 `update`가 아니라 `toast()`를 새로 부른다.
 *
 * ## 접근성
 *
 * - `critical`만 `role="alert"`(즉시 읽음), 나머지는 `role="status"`(차분히 읽음). `aria-live`는 얹지 않는다. role은 글 영역에 있어 닫기 버튼은 그 밖이다.
 * - 포인터를 올리거나 포커스가 있는 동안, 다른 탭을 보는 동안 자동 닫힘이 멈춘다.
 * - 키보드로 닫으면 포커스가 남은 토스트로, 없으면 토스트로 들어오기 전 요소로 돌아간다.
 * - `icon`은 장식이라 읽히지 않는다 — 결과는 `title`에 적는다.
 * - 모달이 열려 있어도 토스트는 inert되지 않는다.
 */
import { Button } from "@dg-design/react/button";
import { Toast, useToast } from "@dg-design/react/toast";

function SaveButton() {
  const toast = useToast();
  return <Button onClick={() => toast({ intent: "positive", title: "저장했습니다" })}>저장</Button>;
}

/** 앱 루트 — Provider 하나로 감싼다 */
export function AppRoot() {
  return (
    <Toast.Provider>
      <SaveButton />
    </Toast.Provider>
  );
}

function DeleteButton() {
  const toast = useToast();
  return (
    <Button
      intent="neutral"
      variant="weak"
      onClick={() =>
        toast({
          title: "문서를 삭제했습니다",
          description: "휴지통에서 복구할 수 있습니다.",
          action: { label: "되돌리기", onClick: () => {} },
        })
      }
    >
      삭제
    </Button>
  );
}

/** 되돌리기 action이 붙은 토스트 */
export function WithUndo() {
  return (
    <Toast.Provider>
      <DeleteButton />
    </Toast.Provider>
  );
}

function FailButton() {
  const toast = useToast();
  return (
    <Button
      intent="critical"
      onClick={() => toast({ intent: "critical", title: "저장하지 못했습니다", description: "잠시 뒤 다시 시도하세요." })}
    >
      저장 실패 보기
    </Button>
  );
}

/** 오류 토스트 — critical은 role="alert"로 바로 읽힌다 */
export function ErrorToast() {
  return (
    <Toast.Provider max={2}>
      <FailButton />
    </Toast.Provider>
  );
}

async function sendFile(signal: AbortSignal) {
  const response = await fetch("/api/files", { method: "POST", signal });
  if (!response.ok) throw new Error(String(response.status));
}

function UploadButton() {
  const toast = useToast();
  const upload = async () => {
    const controller = new AbortController();
    const status = toast({
      loading: true,
      title: "파일을 올리는 중입니다",
      action: { label: "취소", onClick: () => controller.abort() },
    });
    try {
      await sendFile(controller.signal);
      status.update({ intent: "positive", title: "파일을 올렸습니다" });
    } catch {
      if (controller.signal.aborted) return;
      status.update({
        intent: "critical",
        title: "파일을 올리지 못했습니다",
        action: { label: "다시 시도", onClick: () => void upload() },
      });
    }
  };
  return <Button onClick={() => void upload()}>파일 올리기</Button>;
}

/** 진행 중 → 결과 — 같은 토스트가 바뀐다 */
export function UploadFlow() {
  return (
    <Toast.Provider>
      <UploadButton />
    </Toast.Provider>
  );
}

/** 정적 표시 — 문서·시안에서 live region 없이 */
export function StaticView() {
  return <Toast.View live={false} intent="informative" title="새 버전이 있습니다" description="새로 고치면 적용됩니다." />;
}
