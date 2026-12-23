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
 * - 자체 `label`·`description`·`error`를 가지므로 `Field.Root`로 감싸지 않는다. 이미 감싼 화면이면 바깥 라벨·설명·오류가 닫힌 버튼에 이어지고 필수 별표는 바깥 라벨에만 붙는다.
 *
 * ## 핵심 API
 *
 * 값은 `@internationalized/date` 객체다. 소비 앱이 값을 만들려면 그 패키지를 직접 설치한다(`pnpm add @internationalized/date`, `^3.12.4`). 버전이 갈려 패키지가 두 벌 깔리면 피커가 다른 벌로 만든 값을 거부한다.
 *
 * | prop | 값 | 메모 |
 * | --- | --- | --- |
 * | `kind` | `date` · `local-date-time` · `zoned-date-time` (필수) | 값 타입이 정해진다. `zoned-date-time`은 `timeZone` 필수 |
 * | `value`·`defaultValue`·`onValueChange` | `@internationalized/date` 객체 또는 `null` | `CalendarDate` 등. controlled/uncontrolled 중 하나만 |
 * | `label`·`description`·`locale`·`name` | | `name`을 주면 폼 제출에 실린다 |
 * | `id` | | 닫힌 버튼에 붙는다. 밖에 둔 `<label htmlFor>`와 앵커가 닿는다 |
 * | `size` | `xsmall` · `medium`(기본) · `large` | 트리거만. `xsmall`은 28(모바일 밀도에서는 `medium`), `large`는 TextField large와 같다 |
 * | `hourCycle` | `12` · `24` | 시간 입력과 표시. 넘기지 않으면 `locale`을 따른다 |
 * | `required` | | 라벨 옆 별표와 스크린리더용 "필수"를 붙이고, 창 안에서 빈 값을 확정하지 못하게 한다. 빈 채로 폼을 제출하는 것은 막지 않으니 앱에서 검증해 `error`로 알린다. 바깥 `Field.Root`의 `required`도 똑같이 받는다 |
 * | `minValue`·`maxValue`·`isDateUnavailable` | | 제약. 위반하면 열린 패널에, 바깥을 눌러 닫혀 입력이 버려지면 닫힌 필드에 이유를 보인다 |
 * | `error` | `ReactNode` | 앱 검증 오류. 닫힌 필드에 critical 테두리와 문구를 그리고 트리거 설명으로 잇는다 |
 * | `presets` | `{ id, label, getValue }[]` | 빠른 선택 버튼 |
 * | `errorMessages` | 오류 코드별 문구 | 기본 문구를 앱 말투로 바꿀 때 |
 * | `messages` | `{ title, empty, time, clear, cancel, apply, … }` | 버튼·이동·빈 값 같은 고정 문구를 일부만 바꾼다. 기본은 한국어·영어뿐이라 다른 언어면 채운다. 날짜는 어느 언어든 서력으로 보인다 |
 * | `DateRangePicker` | `startName`·`endName`·`startLabel`·`endLabel` | 값은 `{ start, end }` |
 *
 * ## 입력 방식
 *
 * - 날짜는 표시 형식 외에 구분자 없는 8자리(`20260927`)와 `2026-9-27`도 받는다. 시간은 오전·오후 표기가 없으면 13~23시와 0시만 24시간제로 읽고, 1~12시는 오전·오후를 묻는다.
 * - 날짜만 받는 단일 피커는 달력 클릭·Enter·바깥 클릭·Tab에서 확정하고 Escape는 취소한다. 기간과 시간이 있는 피커는 `적용`을 눌러야 확정한다.
 * - 달력은 날짜만 바꾼다. 시간이 비어 있으면 자정을 채우지 않고 적용할 때 시간을 묻는다. 기간은 시작과 종료를 모두 골라야 적용된다.
 * - 달력에서 오늘은 굵은 숫자와 점으로 보인다. `zoned-date-time`은 `timeZone`의 오늘이다.
 * - 종료를 시작보다 이르게 치면 순서를 바꾸지 않고 종료 칸에 오류를 보인다. 달력에서 거꾸로 누른 두 날은 순서대로 맞춘다.
 * - 화면 폭이 48rem 미만이면 하단 Sheet, 아니면 Popover다. `Select`·`MultiSelect`의 `presentation="auto"`는 폭이 아니라 모바일 밀도(`data-dds-density="mobile"`)를 따르므로, 밀도를 켜지 않은 좁은 화면이나 밀도를 켠 태블릿에서는 두 필드가 다르게 열린다.
 * - `disabled`면 폼에 실리지 않고, 폼을 reset하면 비제어 값이 `defaultValue`로 돌아간다.
 *
 * ## 접근성
 *
 * - 닫힌 상태는 값 요약 버튼이다. 누르면 `dialog`(좁은 화면은 하단 Sheet)가 열리고, 그 안에서 직접 타이핑하거나 달력으로 고른다. 키보드만으로 달력 이동이 가능하다.
 * - `label`을 항상 준다. 없으면 기본 제목이 쓰이지만 폼에서는 의미 있는 라벨이 필요하다.
 * - 형식 오류·범위 위반은 컴포넌트가 오류 문구로 알린다. 날짜 값은 `@internationalized/date`로 만든다.
 */
import { CalendarDate, CalendarDateTime } from "@internationalized/date";
import { DatePicker, DateRangePicker } from "@dg-design/react/date-picker";
import * as React from "react";

/** 날짜 하나 — controlled, 범위 제한과 빠른 선택 */
export function SingleDate() {
  const [due, setDue] = React.useState<CalendarDate | null>(new CalendarDate(2026, 10, 9));
  return (
    <DatePicker
      kind="date"
      locale="ko-KR"
      label="마감일"
      description="오늘 이후만 고를 수 있습니다."
      name="due"
      value={due}
      onValueChange={setDue}
      minValue={new CalendarDate(2026, 10, 9)}
      presets={[{ id: "week", label: "일주일 뒤", getValue: () => new CalendarDate(2026, 10, 16) }]}
    />
  );
}

/** 날짜 + 시간(24시간제), 앱 검증 오류 */
export function DateAndTime() {
  const [start, setStart] = React.useState<CalendarDateTime | null>(null);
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

/** 기간 — 시작~종료 */
export function Range() {
  return (
    <DateRangePicker
      kind="date"
      locale="ko-KR"
      label="조회 기간"
      startName="from"
      endName="to"
      defaultValue={{ start: new CalendarDate(2026, 10, 1), end: new CalendarDate(2026, 10, 31) }}
    />
  );
}
