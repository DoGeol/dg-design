<!-- 생성 파일 — packages/react/skill-src/guides/auto-save.tsx에서 만든다. 직접 고치지 않는다. -->

# 자동 저장하기

고치면 저절로 저장하는 설정 화면 — 모아 보내기, 요청 순서, 실패와 다시 시도, 떠날 때.

저장 버튼이 있는 폼은 [폼 저장하기](save-form.md)를 따른다. 이름·주소처럼 여러 칸이 함께 맞아야 하는 값은 저장 버튼을 둔다.

## 규칙

- 마지막으로 고친 뒤 잠깐 기다렸다가 한 번에 보낸다. `ColorField`는 고르는 동안 수십 번 바뀐다.
- 요청은 한 번에 하나만 보내고 다음 것은 앞의 응답을 기다린다. 겹쳐 보내면 늦게 닿은 옛 값이 새 값을 덮는다.
  기다리다 멈추지 않게 요청에는 시간제한을 둔다.
- 바뀐 칸만이 아니라 값 전체를 보낸다. 실패한 변경이 다음 저장에 함께 실린다.
- 서버의 응답으로 칸을 다시 채우지 않는다. 그 사이 친 글자를 덮는다.
- 잘못된 값은 보내지 않고 그 칸에 오류를, 상태는 "변경됨"으로 보인다. 기다리거나 보내던 앞의 값도 버린다. 두면 지우다 만 글자가 저장된다.
  그 칸이 다른 탭에 있으면 [그 탭에도 표시한다](../tabs.md).
- 대상을 지우면 `change(null)`로 남은 저장을 버린다. 두면 없는 대상에 저장한다. "변경됨"은 남으니 화면을 떠나거나 `key`를 바꿔 새로 만든다.
- `ColorField`·`NumberField`는 치는 동안 `onValueChange`를 부르지 않는다. 치는 중도 "변경됨"으로 보인다.
- 따로 저장할 묶음마다 훅을 쓴다. `SaveStatus`는 화면에 하나만, 탭 밖에 두고 오류·저장 중·변경됨 순으로 먼저인 것을 보인다. 저장할 때마다 Toast를 띄우지 않는다.
- 상태 문구는 짧게 쓰고 줄 높이를 버튼에 맞춰 둔다. 두 줄이 되거나 버튼이 나타나면 치던 칸이 밀린다.
- 실패하면 상태 옆에 "다시 시도"를 다시 보낼 때까지 둔다. 누르면 사라지므로 포커스를 먼저 상태 문구로 옮긴다.

## 떠날 때

- 화면을 떠나거나 앱이 가려지면 바로 보낸다. 휴대폰은 `beforeunload` 없이 앱을 닫는다.
- "저장됨"이 아니면 `beforeunload`로 묻는다.
- 앱 안의 이동은 저장에 실패했거나, 잘못된 칸이나 치는 중인 색이 있을 때 막는다. 잘못된 칸이 있으면 함께 고친 다른 칸도 보내지지 않는다. 막는 방법은 폼 저장하기와 같다.
- 떠난 뒤 실패하면 `onSaveLost`에서 앱 루트의 Toast로 알린다.
- 시간제한으로 끊은 요청도 서버에는 닿았을 수 있다. 여럿이 고치는 값이면 버전을 함께 보내 서버가 옛 요청을 거절하게 한다.

## 예제

```tsx
import { Button } from "@dg-design/react/button";
import { ColorField } from "@dg-design/react/color-field";
import { Field } from "@dg-design/react/field";
import { SaveStatus, type SaveStatusValue } from "@dg-design/react/save-status";
import { TextField } from "@dg-design/react/text-field";
import * as React from "react";

interface Team {
  name: string;
  accent: string | null;
}

interface AutoSaveProps {
  initialTeam?: Team;
  /** 실패하면 던진다 */
  saveTeam?: (team: Team) => Promise<void>;
  /** 화면을 떠난 뒤 저장이 실패하면 부른다 */
  onSaveLost?: () => void;
}

const LABELS: Record<SaveStatusValue, string> = {
  saved: "저장됨",
  dirty: "변경됨",
  saving: "저장 중",
  error: "저장 실패",
};

async function requestSave(team: Team) {
  const response = await fetch("/api/team", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(team),
    // 페이지가 닫혀도 보내던 요청을 마친다. 본문이 64KB를 넘으면 브라우저가 거절하니 긴 글을 저장할 때는 뺀다.
    keepalive: true,
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(String(response.status));
}

function useAutoSave<T>(save: (value: T) => Promise<void>, onLost?: () => void) {
  const [status, setStatus] = React.useState<SaveStatusValue>("saved");
  /** 아직 저장하지 못한 마지막 값. 없으면 `undefined`, 잘못된 값이라 버렸으면 `null` */
  const waiting = React.useRef<{ value: T } | null>(undefined);
  const queue = React.useRef(Promise.resolve());
  const queued = React.useRef(false);
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const left = React.useRef(false);
  const latest = React.useRef({ save, onLost });
  React.useEffect(() => {
    latest.current = { save, onLost };
  });

  /** 기다리지 않고 보낸다. 다시 시도에도 쓴다. */
  const flush = React.useCallback(() => {
    clearTimeout(timer.current);
    // 앞의 응답을 기다리는 저장은 하나면 된다. 더 쌓이면 실패한 값을 곧바로 다시 보낸다.
    if (queued.current) return;
    queued.current = true;
    queue.current = queue.current.then(async () => {
      queued.current = false;
      const sent = waiting.current;
      if (!sent) return;
      waiting.current = undefined;
      setStatus("saving");
      try {
        await latest.current.save(sent.value);
        setStatus(waiting.current === undefined ? "saved" : "dirty");
      } catch {
        // 보내는 동안 버렸으면 보낸 값도 되살리지 않는다.
        if (waiting.current === null) return setStatus("dirty");
        // 보내는 동안 새로 고친 값이 있으면 그것이 우선한다.
        waiting.current ??= sent;
        setStatus("error");
        // 뒤에 기다리는 저장이 있으면 그것이 이 값을 다시 보낸다.
        if (left.current && !queued.current) latest.current.onLost?.();
      }
    });
  }, []);

  /** 잘못된 값이면 `null`을 준다. 앞의 값을 버린다. */
  const change = (value: T | null) => {
    waiting.current = value === null ? null : { value };
    // 실패 표시는 다시 보낼 때까지 둔다. 색 칸을 떠나는 순간 "다시 시도"가 사라지면 누르던 클릭을 놓친다.
    setStatus((prev) => (value !== null && prev === "error" ? prev : "dirty"));
    clearTimeout(timer.current);
    if (waiting.current) timer.current = setTimeout(flush, 800);
  };

  React.useEffect(() => {
    left.current = false;
    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      left.current = true;
      flush();
    };
  }, [flush]);

  return { status, change, flush };
}

/** 팀 설정 */
export function AutoSave({
  initialTeam = { name: "디자인팀", accent: null },
  saveTeam = requestSave,
  onSaveLost,
}: AutoSaveProps) {
  const [team, setTeam] = React.useState(initialTeam);
  const [typingColor, setTypingColor] = React.useState(false);
  const { status, change, flush } = useAutoSave(saveTeam, onSaveLost);
  const statusRef = React.useRef<HTMLSpanElement>(null);

  const invalid = !team.name.trim();
  const shown = status === "saved" && typingColor ? "dirty" : status;

  const checkColor = (text: string) => setTypingColor(text !== (team.accent ?? ""));
  const update = (patch: Partial<Team>) => {
    const next = { ...team, ...patch };
    setTeam(next);
    const name = next.name.trim();
    change(name ? { ...next, name } : null);
  };

  React.useEffect(() => {
    if (shown === "saved") return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [shown]);

  return (
    <section style={{ display: "grid", gap: "var(--dds-space-field-gap)" }}>
      {/* 앱에서는 CSS 파일에 둔다 */}
      <style>{`
        .team-header { display: flex; align-items: center; gap: var(--dds-dimension-x2); min-height: var(--dds-dimension-x10); }
        .team-header h2 { flex: 1; margin: 0; }
        .team-status:focus-visible {
          outline: var(--dds-dimension-x0_5) solid var(--dds-color-stroke-focus-ring);
          outline-offset: var(--dds-dimension-x0_5);
        }
      `}</style>
      <header className="team-header">
        <h2>팀 설정</h2>
        <SaveStatus ref={statusRef} className="team-status" tabIndex={-1} status={shown}>
          {LABELS[shown]}
        </SaveStatus>
        {shown === "error" && (
          <Button
            intent="neutral"
            variant="weak"
            size="small"
            onClick={() => {
              statusRef.current?.focus();
              flush();
            }}
          >
            다시 시도
          </Button>
        )}
      </header>
      <Field.Root required>
        <Field.Label>팀 이름</Field.Label>
        <TextField value={team.name} onChange={(event) => update({ name: event.target.value })} />
        {invalid && <Field.ErrorMessage>팀 이름을 입력하세요.</Field.ErrorMessage>}
      </Field.Root>
      <Field.Root>
        <Field.Label>팀 색</Field.Label>
        <ColorField
          placeholder="#2b7fff"
          value={team.accent}
          onChange={({ target }) => checkColor(target.value)}
          // Esc로 되돌리거나 같은 색을 Enter로 확정하면 onChange도 onValueChange도 오지 않는다. 칸의 글자는 키를 뗄 때 바뀌어 있다.
          onKeyUp={({ key, currentTarget }) => (key === "Escape" || key === "Enter") && checkColor(currentTarget.value)}
          onValueChange={(accent) => {
            setTypingColor(false);
            update({ accent });
          }}
          onBlur={({ target }) =>
            // 다른 창으로 옮긴 것은 칸을 떠난 것이 아니다. 떠났으면 읽지 못한 글자만 남는다.
            document.activeElement !== target && setTypingColor(target.validity.customError)
          }
        />
        <Field.Description>비워 두면 기본색 #2b7fff를 씁니다.</Field.Description>
      </Field.Root>
    </section>
  );
}
```
