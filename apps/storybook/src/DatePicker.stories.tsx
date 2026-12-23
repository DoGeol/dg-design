import { CalendarDate, CalendarDateTime, parseZonedDateTime } from "@internationalized/date";
import { DatePicker, Field } from "@dg-design/react";
import type { Meta, StoryObj } from "@storybook/react-vite";

const meta = { title: "DatePicker", parameters: { layout: "padded" } } satisfies Meta;
export default meta;

export const FunctionalDemo: StoryObj<typeof meta> = {
  name: "Functional demo",
  render: () => <DatePicker kind="date" locale="ko-KR" label="방문 날짜"
    defaultValue={new CalendarDate(2026, 9, 27)} name="visitDate"
    minValue={new CalendarDate(2026, 9, 1)} maxValue={new CalendarDate(2026, 10, 31)}
    presets={[{ id: "today", label: "9월 27일", getValue: () => new CalendarDate(2026, 9, 27) }]} />,
};

export const LocalDateTime: StoryObj<typeof meta> = {
  name: "Local date and time",
  render: () => <DatePicker kind="local-date-time" locale="en-US" label="Meeting time"
    defaultValue={new CalendarDateTime(2026, 9, 27, 10, 30)} name="meetingTime" />,
};

export const ZonedDateTime: StoryObj<typeof meta> = {
  name: "Zoned date and time",
  render: () => <DatePicker kind="zoned-date-time" locale="en-US" label="New York meeting"
    timeZone="America/New_York" defaultValue={parseZonedDateTime("2026-11-01T01:30:00-05:00[America/New_York]")} />,
};

/** 앱 오류, 24시간제, 바꾼 문구를 함께 쓴 빈 날짜·시간 필드. */
export const EntryOptions: StoryObj<typeof meta> = {
  name: "Error, 24-hour cycle and messages",
  render: () => <DatePicker kind="local-date-time" locale="ko-KR" label="회의 시작" name="meetingStart"
    defaultValue={null} hourCycle={24} error="회의 시작 시각을 고르세요."
    messages={{ empty: "아직 정하지 않음", time: "시각" }} />,
};

/** 필수·읽기 전용 필드와, 바깥 Field가 라벨·오류를 맡은 필드. */
export const FieldStates: StoryObj<typeof meta> = {
  name: "Required, read only and inside Field",
  render: () => <div style={{ display: "grid", gap: 24, maxWidth: 400 }}>
    <DatePicker kind="date" locale="ko-KR" label="마감일" description="영업일만 고를 수 있습니다." required defaultValue={null} />
    <DatePicker kind="date" locale="ko-KR" label="접수일" readOnly defaultValue={new CalendarDate(2026, 9, 27)} />
    <Field.Root required>
      <Field.Label>정산일</Field.Label>
      <DatePicker kind="date" locale="ko-KR" label="날짜" required defaultValue={null} />
      <Field.ErrorMessage>정산일을 고르세요.</Field.ErrorMessage>
    </Field.Root>
  </div>,
};

export const StateMatrix: StoryObj<typeof meta> = {
  name: "State matrix",
  render: () => <div style={{ display: "grid", gap: 24, maxWidth: 600 }}>
    <DatePicker kind="date" locale="ko-KR" label="빈 날짜" defaultValue={null} />
    <DatePicker kind="date" locale="ko-KR" label="선택한 날짜" defaultValue={new CalendarDate(2026, 9, 27)} />
    <DatePicker kind="local-date-time" locale="en-US" label="Date and time" defaultValue={new CalendarDateTime(2026, 9, 27, 10, 30)} />
    <DatePicker kind="date" locale="en-US" label="Disabled date" defaultValue={null} disabled />
  </div>,
};
