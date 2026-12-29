/**
 * @title DatePicker
 * @summary 날짜(또는 날짜+시간) 하나를 입력·선택하는 필드. 기간은 DateRangePicker.
 *
 * ## 언제 쓰나
 *
 * - 마감일, 예약일처럼 날짜 하나. 시각이 필요하면 `kind="local-date-time"`, 시간대가 있으면 `"zoned-date-time"`.
 * - 시작~종료 기간은 `DateRangePicker`(같은 subpath).
 * - 오늘·내일 같은 빠른 선택은 `presets`.
 *
 * ## 쓰지 말 때
 *
 * - 목록에서 고르는 값은 `Select`.
 * - 날짜 없이 시각만 받으면 `TimeField`.
 * - 달력을 화면에 늘 펼쳐 두거나 날마다 점을 찍으려면 `Calendar`·`RangeCalendar`.
 * - 자체 `label`·`description`·`error`를 가지므로 `Field.Root`로 감싸지 않는다. 이미 감싼 화면이면 바깥 라벨·설명·오류가 닫힌 버튼에 이어지고 필수 별표는 바깥 라벨에만 붙는다.
 *
 * ## 핵심 API
 *
 * 값은 `@internationalized/date` 객체다. 값을 만드는 함수는 이 subpath에서 가져오고 그 패키지를 따로 설치하지 않는다. 이미 설치한 앱도 여기서 가져온다. 패키지가 두 벌 깔리면 피커가 다른 벌로 만든 값을 거부한다.
 *
 * | 하려는 것 | 방법 |
 * | --- | --- |
 * | 저장 | `value.toString()`. `name`으로 제출되는 글자도 같다 |
 * | 되살리기 | `kind` 순서대로 `parseDate` · `parseDateTime` · `parseZonedDateTime`. 형식이 다르면 예외를 던진다 |
 * | UTC 시각(`…Z`, `…+09:00`)으로 주고받기 | `zoned-date-time`에서 `parseAbsolute(text, timeZone)`으로 되살리고 `value.toAbsoluteString()`으로 저장한다. `[시간대]`가 없는 글자는 `parseZonedDateTime`이 읽지 못한다 |
 * | 오늘·지금 | `today(getLocalTimeZone())`, `now(getLocalTimeZone())` |
 * | 지금 이후만(`local-date-time`) | `minValue`에 `toCalendarDateTime(now(getLocalTimeZone())).set({ second: 0, millisecond: 0 })` |
 * | 상태의 타입 | `DatePickerValueMap["date"]`, 기간은 `DatePickerRange<DatePickerValueMap["date"]>`. 키는 `kind`와 같다 |
 *
 * 시각은 분까지만 받는다. 초나 밀리초가 0이 아니면 값도 `minValue`·`maxValue`도 거부한다. 서버 컴포넌트에서는 이 함수를 부를 수 없고 값 객체를 prop으로 넘길 수도 없다. 문자열을 넘기고 클라이언트 컴포넌트에서 되살린다.
 *
 * | prop | 값 | 메모 |
 * | --- | --- | --- |
 * | `kind` | `date` · `local-date-time` · `zoned-date-time` (필수) | 값 타입이 정해진다. `zoned-date-time`은 `timeZone` 필수 |
 * | `value`·`defaultValue`·`onValueChange` | `@internationalized/date` 객체 또는 `null` | `CalendarDate` 등. controlled/uncontrolled 중 하나만 |
 * | `open`·`defaultOpen`·`onOpenChange` | boolean, `(open: boolean) => void` | 창의 열림. `open`을 주면 앱이 `onOpenChange`를 받아 바꿔야 열리고 닫힌다. 휴대폰의 뒤로 가기로 창만 닫을 때 쓴다 |
 * | `label`·`description`·`locale`·`name` | `locale`은 기본 `ko-KR` | `name`을 주면 폼 제출에 실린다 |
 * | `id` | | 닫힌 버튼에 붙는다. 밖에 둔 `<label htmlFor>`와 앵커가 닿는다 |
 * | `size` | `xsmall` · `small` · `medium`(기본) · `large` | 트리거만. 높이는 TextField의 같은 이름 크기와 같다(28·32·40·48, 모바일 밀도에서 앞의 둘은 `medium`) |
 * | `hourCycle` | `12` · `24` | 시간 입력과 표시. 넘기지 않으면 `locale`을 따른다 |
 * | `required` | | 라벨 옆 별표와 스크린리더용 "필수"를 붙이고, 창 안에서 빈 값을 확정하지 못하게 한다. 빈 채로 폼을 제출하는 것은 막지 않으니 앱에서 검증해 `error`로 알린다. 바깥 `Field.Root`의 `required`도 똑같이 받는다 |
 * | `minValue`·`maxValue`·`isDateUnavailable` | | 제약. 위반하면 열린 패널에, 바깥을 눌러 닫혀 입력이 버려지면 닫힌 필드에 이유를 보인다 |
 * | `error` | `ReactNode` | 앱 검증 오류. 닫힌 필드에 critical 테두리와 문구를 그리고 트리거 설명으로 잇는다 |
 * | `presets` | `{ id, label, getValue }[]` | 빠른 선택 버튼 |
 * | `errorMessages` | 오류 코드별 문구 | 기본 문구를 앱 말투로 바꿀 때 |
 * | `messages` | `{ title, empty, date, time, clear, cancel, apply, … }` | 버튼·이동·빈 값 같은 고정 문구를 일부만 바꾼다. 기본은 한국어·영어뿐이라 다른 언어면 채운다. 날짜는 어느 언어든 서력으로 보인다 |
 * | `DateRangePicker` | `startName`·`endName`·`startLabel`·`endLabel` | 값은 `{ start, end }` |
 *
 * ## 입력 방식
 *
 * - 날짜는 표시 형식 외에 구분자 없는 8자리(`20260927`)와 `2026-9-27`도 받는다. 시간은 오전·오후 표기가 없으면 13~23시와 0시만 24시간제로 읽고, 1~12시는 오전·오후를 묻는다. 한국어에서는 `19시`, `오후 3시`, `오후 7시 30분`도 읽는다.
 * - 날짜만 받는 단일 피커는 달력 클릭·Enter·바깥 클릭·Tab에서 확정하고 Escape는 취소한다. 기간과 시간이 있는 피커는 `적용`을 눌러야 확정한다.
 * - 달력은 날짜만 바꾼다. 시간이 비어 있으면 자정을 채우지 않고 적용할 때 시간을 묻는다. 기간은 시작과 종료를 모두 골라야 적용된다. 적용이 막히면 첫 틀린 칸으로 포커스가 가고 이유가 그 칸에 보인다.
 * - 달력에서 오늘은 굵은 숫자와 점으로 보인다. `zoned-date-time`은 `timeZone`의 오늘이다.
 * - 종료를 시작보다 이르게 치면 순서를 바꾸지 않고 종료 칸에 오류를 보인다. 달력에서 거꾸로 누른 두 날은 순서대로 맞춘다.
 * - 화면 폭이 48rem 미만이면 하단 Sheet, 아니면 Popover다. `Select`·`MultiSelect`의 `presentation="auto"`는 폭이 아니라 모바일 밀도(`data-dds-density="mobile"`)를 따르므로, 밀도를 켜지 않은 좁은 화면이나 밀도를 켠 태블릿에서는 두 필드가 다르게 열린다.
 * - `disabled`면 폼에 실리지 않고, 폼을 reset하면 비제어 값이 `defaultValue`로 돌아간다.
 *
 * ## 접근성
 *
 * - 닫힌 상태는 값 요약 버튼이다. 누르면 `dialog`(좁은 화면은 하단 Sheet)가 열리고, 그 안에서 직접 타이핑하거나 달력으로 고른다. 키보드만으로 달력 이동이 가능하다.
 * - `label`을 항상 준다. 없으면 기본 제목이 쓰이지만 폼에서는 의미 있는 라벨이 필요하다. 시간이 있는 `DatePicker`는 창 안 날짜 칸을 "날짜"로 부르고 `messages.date`로 바꾼다.
 * - 형식 오류·범위 위반은 컴포넌트가 오류 문구로 알린다.
 * - 닫힌 버튼은 오류일 때 `aria-invalid`가 아니라 `data-invalid`를 갖는다. 제출이 막혀 첫 오류 칸으로 포커스를 옮길 때 함께 찾거나 `id`로 찾는다.
 */
import {
  DatePicker,
  DateRangePicker,
  getLocalTimeZone,
  parseDate,
  today,
  type DatePickerRange,
  type DatePickerValueMap,
} from "@dg-design/react/date-picker";
import * as React from "react";

type DateValue = DatePickerValueMap["date"];

/** 날짜 하나 — 저장한 문자열을 되살리고 오늘 이후만 받는다 */
export function SingleDate({ savedDue = "2099-10-09" }: { savedDue?: string | null }) {
  const [due, setDue] = React.useState<DateValue | null>(savedDue ? parseDate(savedDue) : null);
  return (
    <DatePicker
      kind="date"
      locale="ko-KR"
      label="마감일"
      description="오늘 이후만 고를 수 있습니다."
      name="due"
      value={due}
      onValueChange={setDue}
      minValue={today(getLocalTimeZone())}
      presets={[{ id: "week", label: "일주일 뒤", getValue: () => today(getLocalTimeZone()).add({ days: 7 }) }]}
    />
  );
}

/** 날짜 + 시간(24시간제), 앱 검증 오류 */
export function DateAndTime() {
  const [start, setStart] = React.useState<DatePickerValueMap["local-date-time"] | null>(null);
  return (
    <DatePicker
      kind="local-date-time"
      locale="ko-KR"
      hourCycle={24}
      label="회의 시작"
      name="meeting"
      required
      value={start}
      onValueChange={setStart}
      error={start ? undefined : "회의 시작 시각을 고르세요."}
      messages={{ empty: "아직 정하지 않음" }}
    />
  );
}

/** 기간 — 최근 7일 빠른 선택. 거를 때는 시간대를 맞춘 `YYYY-MM-DD` 글자를 `range.start.toString()`·`range.end.toString()`과 견준다. 시각이 붙은 글자를 견주면 마지막 날이 빠진다. */
export function Range() {
  const [range, setRange] = React.useState<DatePickerRange<DateValue> | null>(null);
  return (
    <DateRangePicker
      kind="date"
      locale="ko-KR"
      label="조회 기간"
      startName="from"
      endName="to"
      value={range}
      onValueChange={setRange}
      presets={[
        {
          id: "last-7-days",
          label: "최근 7일",
          getValue: () => {
            const end = today(getLocalTimeZone());
            return { start: end.subtract({ days: 6 }), end };
          },
        },
      ]}
    />
  );
}
