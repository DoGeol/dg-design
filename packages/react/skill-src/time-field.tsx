/**
 * @title TimeField
 * @summary 시각을 치거나 목록에서 고르는 칸. 끝 시각에는 걸리는 시간이 함께 보인다.
 *
 * ## 언제 쓰나
 *
 * - 날짜 없이 시각만 받을 때. 회의 시작과 끝, 예약 시각, 영업 시간.
 * - 날짜는 다른 칸(`DatePicker kind="date"`)에서 받고 시각을 옆에 둘 때.
 *
 * ## 쓰지 말 때
 *
 * - 날짜와 시각이 한 값이면 `DatePicker kind="local-date-time"`.
 * - 고를 수 있는 시각이 몇 개뿐이면(오전 10시·오후 2시 방문) `RadioGroup`이나 `Select`.
 * - 걸리는 시간(1시간 30분)을 받는 칸은 `NumberField`나 `Select`.
 *
 * ## 핵심 API
 *
 * | prop | 값 | 메모 |
 * | --- | --- | --- |
 * | `value`·`defaultValue`·`onValueChange` | `"14:30"` 또는 `null` | 늘 24시간으로 적은 다섯 글자다. 화면에 보이는 "오후 2:30"이 아니다 |
 * | `step` | 분, 기본 30 | 목록의 간격. 치는 값은 간격과 상관없다 |
 * | `min`·`max` | `"09:00"` | 벗어난 시각을 치면 고치지 않고 오류를 보인다 |
 * | `startTime` | `"14:15"` | 끝 시각 칸에 준다. 그보다 늦은 시각만 받고, 목록에 "45분", "1시간 15분"이 붙는다 |
 * | `locale`·`hourCycle` | 기본 `ko-KR` · `12`·`24` | DatePicker와 같다 |
 * | `messages` | `{ invalid, required, range, afterStart, list, duration }` | 준 것만 바뀐다 |
 *
 * 나머지(`size`·`variant`·`prefix`·`suffix`·`placeholder`·`name`)는 `TextField`와 같다. `name`을 주면 폼에 `14:30`으로 나간다.
 *
 * - `930`, `1417`, `14:17`, `오후 3시`, `3시 반`, `3pm`을 읽는다. 오전·오후를 빼면 24시간으로 읽는다. 그 시각을 고를 수 없고 열두 시간 다른 쪽을 고를 수 있으면 그쪽이다(시작이 오후 2시인 칸의 `3:30`은 오후 3:30).
 * - `onValueChange`는 치는 동안 불리지 않는다. 목록에서 고르거나 Enter를 누르거나 칸을 떠날 때 한 번이다.
 * - 읽을 수 없는 글자, 빈 필수 칸, 범위를 벗어난 시각의 오류는 부품이 보인다. 앱이 다시 만들지 않는다.
 * - 저장 단축키로 보낼 때는 [NumberField](number-field.md)의 `SaveShortcut`처럼 친 글자를 먼저 확정한다.
 * - **시작을 바꾸면 끝도 앱이 옮긴다.** 그대로 두면 끝이 시작보다 빨라질 수 있다. 아래 예제처럼 걸리는 시간을 지킨다.
 * - 자정을 넘기는 끝 시각은 받지 않는다. 밤을 새우는 일정은 끝 날짜를 함께 받는다.
 *
 * ## 접근성
 *
 * - `Field.Label`이나 `aria-label`로 이름을 준다. 시작과 끝을 따로 부른다.
 * - 포커스는 늘 칸에 있다. ↓를 누르면 목록이 열리고, 이어 누르면 옮긴다. Escape는 친 글자를 버리고 목록만 닫는다.
 */
import { Field } from "@dg-design/react/field";
import { TimeField } from "@dg-design/react/time-field";
import * as React from "react";

/** 시각 하나. 영업 시간 안에서 10분 간격 */
export function PickupTime() {
  return (
    <Field.Root required>
      <Field.Label>찾으러 올 시각</Field.Label>
      <TimeField name="pickup" step={10} min="09:00" max="18:00" placeholder="오전 9:00" />
      <Field.Description>오전 9시부터 오후 6시까지입니다.</Field.Description>
    </Field.Root>
  );
}

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const time = (total: number) => `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;

/** 시작과 끝. 시작을 바꾸면 걸리는 시간을 지켜 끝도 옮긴다. 하루를 넘기지는 않는다 */
export function MeetingTime() {
  const [start, setStart] = React.useState("14:00");
  const [end, setEnd] = React.useState("15:00");
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, maxWidth: 360 }}>
      <Field.Root required>
        <Field.Label>시작</Field.Label>
        <TimeField
          max="23:30"
          value={start}
          onValueChange={(next) => {
            if (!next) return;
            setStart(next);
            setEnd(time(Math.min(23 * 60 + 59, minutes(next) + minutes(end) - minutes(start))));
          }}
        />
      </Field.Root>
      <Field.Root required>
        <Field.Label>끝</Field.Label>
        <TimeField startTime={start} value={end} onValueChange={(next) => next && setEnd(next)} />
      </Field.Root>
    </div>
  );
}
