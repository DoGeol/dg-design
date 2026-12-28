import type { Meta, StoryObj } from "@storybook/react-vite";
import { Calendar, parseDate, RangeCalendar, type CalendarDate, type CalendarProps, type CalendarRange } from "@dg-design/react/calendar";
import * as React from "react";

import { Caption, DensityColumns } from "./new-kinds-frame";

const meta = { title: "Calendar" } satisfies Meta;
export default meta;

const range = (start: string, end: string | null): CalendarRange => ({ start: parseDate(start), end: end ? parseDate(end) : null });
const note = (date: CalendarDate) => ([3, 10, 17, 24].includes(date.day) ? "일정 2건" : undefined);
const common = { locale: "ko-KR", timeZone: "Asia/Seoul" };

const Single = (props: Partial<CalendarProps>) => {
  const [value, setValue] = React.useState<CalendarDate | null>(parseDate("2026-09-24"));
  return <Calendar {...common} aria-label="방문일" value={value} onValueChange={setValue} {...props} />;
};

/** Playwright가 쓴다. 두 달력의 값이 아래에 글로 보인다. */
export const FunctionalDemo: StoryObj<typeof meta> = {
  name: "Functional demo",
  render: function Demo() {
    const [date, setDate] = React.useState<CalendarDate | null>(null);
    const [days, setDays] = React.useState<CalendarRange | null>(null);
    return (
      <div style={{ display: "flex", flexWrap: "wrap", gap: 32, padding: 24 }}>
        <div style={{ maxWidth: "100%" }}>
          <Calendar {...common} aria-label="방문일" minValue={parseDate("2026-09-07")} maxValue={parseDate("2026-10-20")} getDayNote={note}
            isDateUnavailable={(day) => day.day === 15} value={date ?? parseDate("2026-09-10")} onValueChange={setDate} />
          <p data-testid="date">{String(date)}</p>
        </div>
        <div style={{ maxWidth: "100%" }}>
          <RangeCalendar {...common} aria-label="쉬는 날" value={days ?? range("2026-09-01", "2026-09-02")} onValueChange={setDays} />
          <p data-testid="range">{days ? `${days.start}~${days.end}` : "null"}</p>
        </div>
      </div>
    );
  },
};

/** 폭 240px 부모와 오른쪽에서 왼쪽으로 쓰는 화면. */
export const NarrowAndRtl: StoryObj<typeof meta> = {
  name: "Narrow and RTL",
  render: () => (
    <div style={{ display: "flex", gap: 32, padding: 24 }}>
      <div data-testid="narrow" data-dds-density="mobile" style={{ width: 240 }}><Single /></div>
      <div data-testid="rtl" dir="rtl"><Single locale="ar-EG" aria-label="تاريخ" /></div>
    </div>
  ),
};

export const StateMatrix: StoryObj<typeof meta> = {
  name: "State matrix",
  render: () => (
    <DensityColumns>
      {() => (
        <>
          <Caption>고른 날, 점, 고를 수 없는 날, 한계 밖</Caption>
          <Single getDayNote={note} isDateUnavailable={(day) => day.day === 15 || day.day === 16} minValue={parseDate("2026-09-07")} />
          <Caption>기간</Caption>
          <RangeCalendar {...common} aria-label="쉬는 날" getDayNote={note} value={range("2026-09-15", "2026-09-24")} onValueChange={() => {}} />
          <Caption>빈 값, readOnly</Caption>
          <Single value={null} minValue={parseDate("2026-08-01")} maxValue={parseDate("2026-08-31")} readOnly />
        </>
      )}
    </DensityColumns>
  ),
};
