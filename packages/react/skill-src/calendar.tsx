/**
 * @title Calendar · RangeCalendar
 * @summary 화면에 늘 펼쳐 두는 달력. 하루는 Calendar, 기간은 RangeCalendar.
 *
 * ## 언제 쓰나
 *
 * - 예약·일정·휴가 신청처럼 달력이 화면의 중심일 때. 날마다 무엇이 있는지 점으로 보일 때.
 *
 * ## 쓰지 말 때
 *
 * - 폼 안의 날짜 칸, 목록 거르기의 기간은 `DatePicker`·`DateRangePicker`. 닫혀 있고, 글자로 칠 수 있고, 시간도 받는다.
 * - 날짜 칸 안에 일정 막대를 그리는 월간·주간 일정판은 이 부품이 아니다. 앱이 만든다.
 *
 * ## 핵심 API
 *
 * 값은 `CalendarDate`다. `parseDate("2026-12-24")`로 만들고 `value.toString()`으로 저장한다. 오늘은 `today(getLocalTimeZone())`. 셋 다 이 subpath에서 가져오고 `@internationalized/date`를 따로 설치하지 않는다.
 *
 * | prop | 값 | 메모 |
 * | --- | --- | --- |
 * | `value` | `CalendarDate \| null` (필수) | 앱이 갖는다. 밖에서 다른 날로 바꾸면 그 달을 보인다 |
 * | `value`(`RangeCalendar`) | `{ start, end } \| null` | `end`가 `null`이면 끝나는 날을 고르는 중이다 |
 * | `onValueChange` | `(value) => void` (필수) | 기간은 첫 날에 `{ start, end: null }`, 두 번째에 둘 다 채워 부른다. 거꾸로 골라도 순서를 맞춘다 |
 * | `locale` | 기본 `en-US` | 한국어 화면이면 `ko-KR`. 한 주의 첫 요일도 이것이 정한다 |
 * | `timeZone` | `Asia/Seoul` 등 | "오늘"을 정한다. **서버 렌더링을 하면 적는다.** 없으면 서버와 첫 화면은 UTC의 오늘이다 |
 * | `minValue`·`maxValue` | `CalendarDate` | 밖은 흐리고 포커스가 가지 않는다 |
 * | `isDateUnavailable` | `(date) => boolean` | 취소선. 포커스는 가지만 고를 수 없고, 기간은 이 날을 넘어갈 수 없다 |
 * | `getDayNote` | `(date) => string \| undefined` | 점을 찍고, 돌려준 글을 날짜 이름 뒤에 붙여 읽는다. 글은 화면에 보이지 않는다 |
 * | `readOnly` | | 고르기만 막는다. 달은 넘길 수 있다 |
 * | `messages` | `Partial<CalendarMessages>` | 이동 버튼과 화면 낭독기가 읽는 말. **한국어와 영어만 들어 있다.** 다른 언어는 영어로 읽히니 넘긴다 |
 *
 * - 화살표로 옮기는 것만으로는 값이 바뀌지 않는다. Enter·Space나 클릭이 고른다.
 * - 폭은 일곱 칸이다(데스크톱 224px, 터치 기기와 모바일 밀도 308px). 부모를 채우려면 `style={{ inlineSize: "100%" }}`.
 * - 테두리와 배경이 없다. 틀이 필요하면 `Card`에 넣는다.
 * - `value`를 `minValue`·`maxValue` 밖으로 주면 칠하지 않는다. 값을 검사하는 것은 앱 몫이다.
 *
 * ## 접근성
 *
 * - `Field.Label` 안에 두거나 `aria-label`을 준다.
 * - 점의 뜻은 화면 어딘가에 글로도 적는다. 고른 날의 일정 목록을 옆에 두면 그것으로 된다.
 * - `required`는 라벨의 별표만 붙인다. 읽혀야 하면 `Field.Description`에 적는다.
 */
import { Calendar, parseDate, RangeCalendar, type CalendarDate, type CalendarRange } from "@dg-design/react/calendar";
import { Field } from "@dg-design/react/field";
import * as React from "react";

const VISITS: Record<string, string[]> = { "2026-12-24": ["오전 10시 상담", "오후 3시 점검"], "2026-12-28": ["오후 1시 상담"] };

/** 날마다 점으로 보이고, 고른 날의 일정을 옆에 적는다 */
export function VisitCalendar() {
  const [date, setDate] = React.useState<CalendarDate | null>(parseDate("2026-12-24"));
  const visits = date ? VISITS[date.toString()] ?? [] : [];
  return (
    <section>
      <Calendar
        aria-label="방문 일정"
        locale="ko-KR"
        timeZone="Asia/Seoul"
        value={date}
        onValueChange={setDate}
        getDayNote={(day) => {
          const count = VISITS[day.toString()]?.length;
          return count ? `일정 ${count}건` : undefined;
        }}
      />
      {visits.length > 0 ? <ul>{visits.map((visit) => <li key={visit}>{visit}</li>)}</ul> : <p>일정이 없습니다.</p>}
    </section>
  );
}

/** 휴가 기간. 끝나는 날을 고르기 전에는 신청할 수 없다 */
export function LeaveRange({ firstDay = parseDate("2026-12-01") }: { firstDay?: CalendarDate }) {
  const [range, setRange] = React.useState<CalendarRange | null>(null);
  return (
    <Field.Root>
      <Field.Label>쉬는 날</Field.Label>
      <RangeCalendar locale="ko-KR" timeZone="Asia/Seoul" minValue={firstDay} value={range} onValueChange={setRange} />
      <Field.Description>
        {!range ? "시작하는 날을 고르세요." : !range.end ? "끝나는 날을 고르세요. 하루만 쉬면 같은 날을 한 번 더 고릅니다." : `${range.start} ~ ${range.end}`}
      </Field.Description>
    </Field.Root>
  );
}
