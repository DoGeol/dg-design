import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { Button, Dialog, Field, MultiSelect, Select } from "@dg-design/react";

// DropdownMenu와 같은 이유로 component를 지정하지 않는다 — barrel엔 Select 객체 하나뿐이라
// 개별 compound의 컴포넌트 타입에 이름을 붙일 수 없다(TS4023). 모든 스토리가 render를 쓴다.
const meta = {
  title: "Select",
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;

/** functional·VR 스토리가 공유하는 옵션 구성 — 6개 + disabled 1 + Group 1. */
function DemoOptions() {
  return (
    <>
      <Select.Group>
        <Select.Label>과일</Select.Label>
        <Select.Option value="apple">Apple</Select.Option>
        <Select.Option value="banana">Banana</Select.Option>
        <Select.Option value="cherry">Cherry</Select.Option>
        <Select.Option value="durian" disabled>
          Durian (품절)
        </Select.Option>
      </Select.Group>
      <Select.Option value="melon">Melon</Select.Option>
      <Select.Option value="peach">Peach</Select.Option>
    </>
  );
}

/**
 * 기본 데모. 기능 테스트(Playwright)가 이 스토리 id(`select--functional-demo`)를 쓴다 —
 * 옵션 6개·disabled 1개·Group 구성을 바꾸지 않는다.
 */
export const FunctionalDemo: StoryObj<typeof meta> = {
  name: "Functional demo",
  render: () => (
    <div style={{ padding: 24, maxWidth: 320 }}>
      <Select.Root name="fruit" onValueChange={(value) => console.log(value)}>
        <Select.Trigger placeholder="과일을 고르세요" />
        <Select.Content>
          <DemoOptions />
        </Select.Content>
      </Select.Root>
    </div>
  ),
};

/**
 * Field 조합 데모. 기능 테스트가 `select--with-field-demo`로 라벨 클릭 포커스와
 * ErrorMessage에 따른 invalid 표시를 검증한다.
 */
export const WithFieldDemo: StoryObj<typeof meta> = {
  name: "Field composition",
  render: () => (
    <div style={{ display: "flex", flexDirection: "column", gap: 24, padding: 24, maxWidth: 320 }}>
      <Field.Root>
        <Field.Label>좋아하는 과일</Field.Label>
        <Select.Root defaultValue="banana">
          <Select.Trigger placeholder="과일을 고르세요" />
          <Select.Content>
            <DemoOptions />
          </Select.Content>
        </Select.Root>
        <Field.Description>하나만 고를 수 있습니다.</Field.Description>
      </Field.Root>
      <Field.Root>
        <Field.Label>배송 과일</Field.Label>
        <Select.Root>
          <Select.Trigger size="large" placeholder="과일을 고르세요" />
          <Select.Content>
            <DemoOptions />
          </Select.Content>
        </Select.Root>
        <Field.ErrorMessage>과일을 골라주세요.</Field.ErrorMessage>
      </Field.Root>
    </div>
  ),
};

const LONG_OPTIONS = Array.from({ length: 100 }, (_, index) => `옵션 ${index + 1}`);

/**
 * 트리거가 화면 중간에 있는 긴 목록. 기능 테스트가 `select--long-list-demo`로 목록이 남은 공간
 * 안으로 줄어드는지 본다. 트리거를 옮겨 가며 재도록 페이지가 스크롤된다. 닫힌 상태로 시작.
 */
export const LongListDemo: StoryObj<typeof meta> = {
  name: "Long list demo",
  render: () => (
    <div style={{ minHeight: "200vh", padding: "45vh 24px 0", boxSizing: "border-box" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 8, maxWidth: 320 }}>
        <Select.Root defaultValue="옵션 60">
          <Select.Trigger aria-label="긴 목록" />
          <Select.Content>
            {LONG_OPTIONS.map((option) => (
              <Select.Option key={option} value={option}>
                {option}
              </Select.Option>
            ))}
          </Select.Content>
        </Select.Root>
        <MultiSelect.Root search="trigger" searchProps={{ "aria-label": "긴 목록 검색" }}>
          <MultiSelect.Trigger placeholder="검색" />
          <MultiSelect.Content>
            {LONG_OPTIONS.map((option) => (
              <MultiSelect.Option key={option} value={option}>
                {option}
              </MultiSelect.Option>
            ))}
          </MultiSelect.Content>
        </MultiSelect.Root>
        <Dialog.Root>
          <Dialog.Trigger asChild>
            <Button>다이얼로그 열기</Button>
          </Dialog.Trigger>
          <Dialog.Overlay />
          <Dialog.Content>
            <Dialog.Title>담당자 지정</Dialog.Title>
            <Select.Root>
              <Select.Trigger aria-label="다이얼로그 안 긴 목록" placeholder="고르세요" />
              <Select.Content>
                {LONG_OPTIONS.map((option) => (
                  <Select.Option key={option} value={option}>
                    {option}
                  </Select.Option>
                ))}
              </Select.Content>
            </Select.Root>
          </Dialog.Content>
        </Dialog.Root>
      </div>
    </div>
  ),
};

const LONG_NAME = "공백없이길게이어지는상품이름".repeat(4);

/**
 * 폼 안의 긴 이름 옵션·필수·늦게 오는 옵션. 기능 테스트가 `select--form-demo`로 화면 폭 안에서 줄이 바뀌는지,
 * 빈 필수 칸이 제출을 막는지, 옵션이 도착한 뒤에도 키보드가 이어지는지 본다. 닫힌 상태로 시작.
 */
function FormDemoContent() {
  const [items, setItems] = React.useState<string[]>([]);
  const [submitted, setSubmitted] = React.useState("");
  return (
    <form
      style={{ display: "flex", flexDirection: "column", gap: 16, padding: 24 }}
      onSubmit={(event) => {
        event.preventDefault();
        setSubmitted(new URLSearchParams(new FormData(event.currentTarget) as unknown as Record<string, string>).toString());
      }}
    >
      <div style={{ width: 160, marginInlineStart: "auto" }}>
        <Select.Root>
          <Select.Trigger aria-label="상품" placeholder="상품" />
          <Select.Content>
            <Select.Option value="short">짧은 이름</Select.Option>
            <Select.Option value="long">{LONG_NAME}</Select.Option>
          </Select.Content>
        </Select.Root>
      </div>
      <Field.Root required>
        <Field.Label>크기</Field.Label>
        <Select.Root name="size">
          <Select.Trigger placeholder="고르세요" />
          <Select.Content>
            <Select.Option value="s">S</Select.Option>
            <Select.Option value="m">M</Select.Option>
          </Select.Content>
        </Select.Root>
      </Field.Root>
      <Select.Root onOpenChange={(open) => open && setTimeout(() => setItems(["사과", "바나나"]), 100)}>
        <Select.Trigger aria-label="늦게 오는 옵션" placeholder="열면 불러옵니다" />
        <Select.Content emptyText="불러오는 중">
          {items.map((item) => (
            <Select.Option key={item} value={item}>
              {item}
            </Select.Option>
          ))}
        </Select.Content>
      </Select.Root>
      <Select.Root presentation="sheet">
        <Select.Trigger aria-label="긴 시트" placeholder="긴 시트" />
        <Select.Content>
          {Array.from({ length: 30 }, (_, index) => (
            <Select.Option key={index} value={String(index)}>
              {`${index + 1} ${LONG_NAME} ${LONG_NAME}`}
            </Select.Option>
          ))}
        </Select.Content>
      </Select.Root>
      <Button type="submit">제출</Button>
      <output>{submitted}</output>
    </form>
  );
}

export const FormDemo: StoryObj<typeof meta> = {
  name: "Form demo",
  render: () => <FormDemoContent />,
};

const PEOPLE = [
  { id: "kim", name: "김철수", team: "플랫폼" },
  { id: "lee", name: "이영희", team: "디자인" },
  { id: "park", name: "박철민", team: "플랫폼" },
  { id: "choi", name: "최철호", team: "데이터" },
  { id: "jung", name: "정하늘", team: "디자인" },
  { id: "han", name: "한지민", team: "데이터" },
];

const TIME_ZONES = {
  아시아: ["Asia/Seoul", "Asia/Tokyo", "Asia/Shanghai", "Asia/Singapore", "Asia/Bangkok", "Asia/Kolkata", "Asia/Dubai", "Asia/Jakarta", "Asia/Manila", "Asia/Taipei"],
  유럽: ["Europe/London", "Europe/Paris", "Europe/Berlin", "Europe/Madrid", "Europe/Rome", "Europe/Amsterdam", "Europe/Stockholm", "Europe/Athens", "Europe/Istanbul", "Europe/Lisbon"],
  아메리카: ["America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "America/Toronto", "America/Vancouver", "America/Mexico_City", "America/Bogota", "America/Sao_Paulo", "America/Santiago"],
};

/** 서버 검색. 검색어가 바뀌는 순간 옵션을 비워야 Enter가 옛 옵션을 고르지 않는다. */
function ServerSearch() {
  const [people, setPeople] = React.useState<typeof PEOPLE | undefined>(PEOPLE);
  const [person, setPerson] = React.useState("kim");
  const [name, setName] = React.useState("김철수");
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  return (
    <Select.Root
      search="content"
      filter={null}
      value={person}
      onValueChange={(next) => {
        setPerson(next);
        setName(people?.find(({ id }) => id === next)?.name ?? next);
      }}
      onSearchChange={(query) => {
        setPeople(undefined);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setPeople(PEOPLE.filter((item) => item.name.includes(query))), 300);
      }}
    >
      <Select.Trigger>{name}</Select.Trigger>
      <Select.Content emptyText={people ? undefined : "불러오는 중…"}>
        {people?.map((item) => (
          <Select.Option key={item.id} value={item.id}>
            {item.name}
          </Select.Option>
        ))}
      </Select.Content>
    </Select.Root>
  );
}

/**
 * 패널 안 검색(`search="content"`). 기능 테스트가 `select--search-demo`로 화면 아래쪽 긴 목록의 스크롤,
 * 모바일 밀도 Sheet, 서버 검색, Tab 이동을 본다. 닫힌 상태로 시작.
 */
export const SearchDemo: StoryObj<typeof meta> = {
  name: "Search demo",
  render: () => (
    <form
      onSubmit={(event) => event.preventDefault()}
      style={{ display: "flex", flexDirection: "column", justifyContent: "flex-end", gap: 16, minHeight: "100vh", maxWidth: 320, padding: 24, boxSizing: "border-box" }}
    >
      <Field.Root>
        <Field.Label>담당자</Field.Label>
        <Select.Root name="assignee" search="content" presentation="auto" searchProps={{ placeholder: "이름·팀 검색" }}>
          <Select.Trigger placeholder="선택하세요" />
          <Select.Content title="담당자">
            {PEOPLE.map((item) => (
              <Select.Option key={item.id} value={item.id} label={item.name} textValue={`${item.name} ${item.team}`}>
                {item.name} · {item.team}
              </Select.Option>
            ))}
          </Select.Content>
        </Select.Root>
      </Field.Root>
      <Field.Root>
        <Field.Label>검토자(서버 검색)</Field.Label>
        <ServerSearch />
      </Field.Root>
      <Field.Root>
        <Field.Label>시간대</Field.Label>
        <Select.Root name="timezone" search="content" defaultValue="America/Bogota">
          <Select.Trigger />
          <Select.Content>
            {Object.entries(TIME_ZONES).map(([region, zones]) => (
              <Select.Group key={region}>
                <Select.Label>{region}</Select.Label>
                {zones.map((zone) => (
                  <Select.Option key={zone} value={zone}>
                    {zone}
                  </Select.Option>
                ))}
              </Select.Group>
            ))}
          </Select.Content>
        </Select.Root>
      </Field.Root>
      <Button type="submit">저장</Button>
    </form>
  ),
};

/**
 * 바깥 `fieldset`이 끈 것과 `disabled`를 직접 준 것이 같은 모양인지 기능 테스트가
 * `select--fieldset-disabled-demo`로 비교한다. 닫힌 상태로 시작.
 */
function FieldsetDisabledContent() {
  const [locked, setLocked] = React.useState(true);
  const tags = (label: string, disabled?: boolean) => (
    <MultiSelect.Root search="trigger" disabled={disabled} searchProps={{ "aria-label": label }}>
      <MultiSelect.Trigger placeholder="태그" />
      <MultiSelect.Content>
        <MultiSelect.Option value="a">접근성</MultiSelect.Option>
        <MultiSelect.Option value="b">토큰</MultiSelect.Option>
      </MultiSelect.Content>
    </MultiSelect.Root>
  );
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 16, padding: 24, maxWidth: 320 }}>
      <fieldset disabled={locked} style={{ width: "100%", margin: 0, padding: 0, border: 0 }}>
        {tags("fieldset 태그")}
      </fieldset>
      {tags("disabled 태그", true)}
      <Button onClick={() => setLocked(!locked)}>잠금 바꾸기</Button>
    </div>
  );
}

export const FieldsetDisabledDemo: StoryObj<typeof meta> = {
  name: "Fieldset disabled demo",
  render: () => <FieldsetDisabledContent />,
};

/**
 * VR용 열림 고정 스토리. 패널은 body 직속 portal이라 `#storybook-root` 스크린샷 안에 들어오도록
 * 래퍼를 뷰포트 높이로 채운다(DropdownMenu StateMatrixStory와 같은 이유).
 */
export const StateMatrixStory: StoryObj<typeof meta> = {
  name: "Open state (VR)",
  render: () => (
    <div style={{ minHeight: "100vh", padding: 24, boxSizing: "border-box", maxWidth: 320 }}>
      <Select.Root open defaultValue="cherry">
        <Select.Trigger placeholder="과일을 고르세요" />
        <Select.Content>
          <DemoOptions />
        </Select.Content>
      </Select.Root>
    </div>
  ),
};

/**
 * 칩 모양 트리거(필터 도구의 고정 필터). 꺼짐·켜짐·비활성·모바일 밀도, 그리고 열린 패널 —
 * 패널이 칩 폭(약 90px)이 아니라 최소 12rem으로 열리는지 본다.
 */
export const ChipStateMatrix: StoryObj<typeof meta> = {
  name: "Chip trigger state matrix",
  render: () => (
    <div style={{ minHeight: "100vh", padding: 24, boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
        <Select.Root defaultValue="all">
          <Select.Trigger variant="chip" aria-label="상태">상태: 전체</Select.Trigger>
          <Select.Content>
            <Select.Option value="all">전체</Select.Option>
          </Select.Content>
        </Select.Root>
        <Select.Root defaultValue="published">
          <Select.Trigger variant="chip" active aria-label="상태">상태: 발행됨</Select.Trigger>
          <Select.Content>
            <Select.Option value="published">발행됨</Select.Option>
          </Select.Content>
        </Select.Root>
        <Select.Root defaultValue="all">
          <Select.Trigger variant="chip" disabled aria-label="상태">상태: 전체</Select.Trigger>
          <Select.Content>
            <Select.Option value="all">전체</Select.Option>
          </Select.Content>
        </Select.Root>
      </div>
      <div data-dds-density="mobile" style={{ display: "flex", gap: 6, alignItems: "center" }}>
        <Select.Root defaultValue="published">
          <Select.Trigger variant="chip" active aria-label="상태">상태: 발행됨</Select.Trigger>
          <Select.Content>
            <Select.Option value="published">발행됨</Select.Option>
          </Select.Content>
        </Select.Root>
      </div>
      <div>
        <Select.Root open defaultValue="published">
          <Select.Trigger variant="chip" active aria-label="상태">상태: 발행됨</Select.Trigger>
          <Select.Content>
            <Select.Option value="all">전체</Select.Option>
            <Select.Option value="published">발행됨</Select.Option>
            <Select.Option value="draft">초안·예약 포함</Select.Option>
          </Select.Content>
        </Select.Root>
      </div>
    </div>
  ),
};

/** presentation="sheet" — 목록이 하단 Sheet(모달)로 열린다. 모바일 밀도 앱은 presentation="auto"로 같은 모양을 얻는다. */
export const SheetStateMatrix: StoryObj<typeof meta> = {
  name: "Sheet state matrix",
  render: () => (
    <div style={{ minHeight: "100vh", padding: 24, boxSizing: "border-box", maxWidth: 320 }}>
      <Select.Root open defaultValue="cherry" presentation="sheet">
        <Select.Trigger placeholder="과일을 고르세요" aria-label="과일" />
        <Select.Content title="과일 고르기">
          <DemoOptions />
        </Select.Content>
      </Select.Root>
    </div>
  ),
};
