import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button, Field, MultiSelect, Select } from "@dg-design/react";
import * as React from "react";

// Select와 같은 이유로 component를 지정하지 않는다 — barrel엔 MultiSelect 객체 하나뿐이라
// 개별 compound의 컴포넌트 타입에 이름을 붙일 수 없다(TS4023). 모든 스토리가 render를 쓴다.
const meta = {
  title: "MultiSelect",
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;

/** functional·state-matrix 스토리가 공유하는 옵션 구성 — Select DemoOptions와 동형. */
function DemoOptions() {
  return (
    <>
      <MultiSelect.Group>
        <MultiSelect.Label>과일</MultiSelect.Label>
        <MultiSelect.Option value="apple">Apple</MultiSelect.Option>
        <MultiSelect.Option value="banana">Banana</MultiSelect.Option>
        <MultiSelect.Option value="cherry">Cherry</MultiSelect.Option>
        <MultiSelect.Option value="durian" disabled>
          Durian (품절)
        </MultiSelect.Option>
      </MultiSelect.Group>
      <MultiSelect.Option value="melon">Melon</MultiSelect.Option>
      <MultiSelect.Option value="peach">Peach</MultiSelect.Option>
    </>
  );
}

/**
 * 기본 데모. 기능 테스트(Playwright)가 이 스토리 id(`multiselect--functional-demo`)를 쓴다 —
 * 옵션 6개·disabled 1개·Group 구성은 Select와 맞춘다.
 * 닫힌 채로 빈 선택에서 시작한다 — 기능 테스트가 "열기 → 2개 선택 → 요약 문구" 흐름을
 * 처음부터 검증한다. 선택 상태별 외관의 VR은 StateMatrix가 맡는다.
 */
export const FunctionalDemo: StoryObj<typeof meta> = {
  name: "Functional demo",
  render: () => (
    <div style={{ padding: 24, maxWidth: 320 }}>
      <MultiSelect.Root
        name="fruit"
      >
        <MultiSelect.Trigger placeholder="과일을 고르세요" />
        <MultiSelect.Content>
          <DemoOptions />
        </MultiSelect.Content>
      </MultiSelect.Root>
    </div>
  ),
};

/**
 * `search="trigger"` 기능 데모. Playwright가 `multiselect--search-trigger-demo`를 쓴다.
 * 닫힌 채로 시작한다 — 열린 패널이 트리거를 덮으면 키보드 흐름 검증이 막힌다.
 * onCreate는 잠깐 뒤 resolve해서 보류(Spinner) 표시가 실제로 잡히도록 한다.
 */
export const SearchTriggerDemo: StoryObj<typeof meta> = {
  name: "Search trigger demo",
  render: () => (
    <div style={{ padding: 24, maxWidth: 360 }}>
      <MultiSelect.Root
        search="trigger"
        searchProps={{ "aria-label": "과일 검색" }}
        createLabel={(query) => `"${query}" 만들기`}
        createErrorLabel={() => "만들지 못했습니다."}
        onCreate={(query) =>
          new Promise((resolve) => {
            setTimeout(() => resolve({ value: query, label: query }), 400);
          })
        }
      >
        <MultiSelect.Trigger placeholder="과일을 고르세요" />
        <MultiSelect.Content>
          <DemoOptions />
        </MultiSelect.Content>
      </MultiSelect.Root>
    </div>
  ),
};

/** 만들기가 없는 검색. 비활성 항목만 남으면 고를 것이 하나도 없다(`multiselect--search-only-demo`). */
export const SearchOnlyDemo: StoryObj<typeof meta> = {
  name: "Search only demo",
  render: () => (
    <div style={{ padding: 24, maxWidth: 360 }}>
      <MultiSelect.Root search="trigger" searchProps={{ "aria-label": "과일 검색" }}>
        <MultiSelect.Trigger placeholder="과일을 고르세요" />
        <MultiSelect.Content>
          <DemoOptions />
        </MultiSelect.Content>
      </MultiSelect.Root>
    </div>
  ),
};

/** `search="content"` 기능 데모. Playwright가 `multiselect--search-content-demo`를 쓴다. */
export const SearchContentDemo: StoryObj<typeof meta> = {
  name: "Search content demo",
  render: () => (
    <div style={{ padding: 24, maxWidth: 360 }}>
      <MultiSelect.Root
        search="content"
        searchProps={{ "aria-label": "과일 검색", placeholder: "검색" }}
      >
        <MultiSelect.Trigger placeholder="과일을 고르세요" />
        <MultiSelect.Content>
          <DemoOptions />
        </MultiSelect.Content>
      </MultiSelect.Root>
    </div>
  ),
};

function SheetCreate() {
  const [tags, setTags] = React.useState(["주말", "주말 등산", "평일 저녁"]);
  const failed = React.useRef(false);
  return (
    <MultiSelect.Root
      presentation="sheet"
      search="content"
      searchProps={{ "aria-label": "태그 검색", placeholder: "검색 또는 추가" }}
      createLabel={(query) => `"${query}" 추가`}
      createErrorLabel={(_, query) => `${query} 태그를 추가하지 못했습니다. 다시 누르세요.`}
      onCreate={async (query) => {
        await new Promise((resolve) => setTimeout(resolve, 300));
        if (query === "실패" && !failed.current) {
          failed.current = true;
          throw new Error("서버");
        }
        setTags((prev) => [...prev, query]);
        return { value: query, label: query };
      }}
    >
      <MultiSelect.Trigger aria-label="태그" placeholder="태그 고르기" />
      <MultiSelect.Content title="태그">
        {tags.map((tag) => (
          <MultiSelect.Option key={tag} value={tag}>
            {tag}
          </MultiSelect.Option>
        ))}
      </MultiSelect.Content>
    </MultiSelect.Root>
  );
}

/** Sheet에서 새 옵션 만들기. "실패"는 처음 한 번 실패한다. Playwright가 `multiselect--sheet-create-demo`를 쓴다. */
export const SheetCreateDemo: StoryObj<typeof meta> = {
  name: "Sheet create demo",
  render: () => (
    <div style={{ padding: 24, maxWidth: 360 }}>
      <SheetCreate />
    </div>
  ),
};

function MatrixCell({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{ display: "flex", flexDirection: "column", gap: 8, width: 220 }}
    >
      <span style={{ font: "500 12px sans-serif", color: "#666" }}>
        {label}
      </span>
      {children}
    </div>
  );
}

/**
 * StateMatrix 전용 — DemoOptions 래퍼 컴포넌트는 collectOptions가 안쪽을 읽지 못해(select-core 주석)
 * 닫힌 트리거에 라벨 대신 값이 나온다. 엘리먼트를 직접 두어 닫힌 상태에서도 라벨이 보이게 한다.
 */
const matrixOptions = (
  <>
    <MultiSelect.Group>
      <MultiSelect.Label>과일</MultiSelect.Label>
      <MultiSelect.Option value="apple">Apple</MultiSelect.Option>
      <MultiSelect.Option value="banana">Banana</MultiSelect.Option>
      <MultiSelect.Option value="cherry">Cherry</MultiSelect.Option>
      <MultiSelect.Option value="durian" disabled>
        Durian (품절)
      </MultiSelect.Option>
    </MultiSelect.Group>
    <MultiSelect.Option value="melon">Melon</MultiSelect.Option>
    <MultiSelect.Option value="peach">Peach</MultiSelect.Option>
  </>
);

const longOptions = Array.from({ length: 60 }, (_, index) => (
  <MultiSelect.Option key={index} value={`${index + 1}`}>
    {`옵션 ${index + 1}`}
  </MultiSelect.Option>
));

/** 폼·긴 목록·좁은 폭 데모. Playwright가 `multiselect--form-demo`를 쓴다(닫힌 채로 시작). */
function FormDemoExample() {
  const [submitted, setSubmitted] = React.useState("");
  return (
    <form
      style={{ display: "grid", gap: 16, padding: 24, maxWidth: 320 }}
      onSubmit={(event) => {
        event.preventDefault();
        setSubmitted(new FormData(event.currentTarget).getAll("tag").join(","));
      }}
    >
      <Field.Root required>
        <Field.Label>태그</Field.Label>
        <MultiSelect.Root search="trigger" name="tag">
          <MultiSelect.Trigger placeholder="태그를 고르세요" />
          <MultiSelect.Content>{matrixOptions}</MultiSelect.Content>
        </MultiSelect.Root>
      </Field.Root>
      <Field.Root>
        <Field.Label>오류 태그</Field.Label>
        <MultiSelect.Root search="trigger">
          <MultiSelect.Trigger />
          <MultiSelect.Content>{matrixOptions}</MultiSelect.Content>
        </MultiSelect.Root>
        <Field.ErrorMessage>태그를 고르세요.</Field.ErrorMessage>
      </Field.Root>
      <Select.Root>
        <Select.Trigger size="large" aria-label="큰 단일" />
      </Select.Root>
      <MultiSelect.Root search="trigger" searchProps={{ "aria-label": "큰 태그" }}>
        <MultiSelect.Trigger size="large" />
      </MultiSelect.Root>
      <div style={{ width: 220 }}>
        <MultiSelect.Root search="trigger" defaultValue={["apple", "banana"]} searchProps={{ "aria-label": "좁은 태그" }}>
          <MultiSelect.Trigger />
          <MultiSelect.Content>{matrixOptions}</MultiSelect.Content>
        </MultiSelect.Root>
      </div>
      <MultiSelect.Root search="content" searchProps={{ "aria-label": "긴 목록 검색" }}>
        <MultiSelect.Trigger aria-label="긴 목록" />
        <MultiSelect.Content>
          <MultiSelect.Group>
            <MultiSelect.Label>숫자</MultiSelect.Label>
            {longOptions}
          </MultiSelect.Group>
          <MultiSelect.Group>
            <MultiSelect.Label>글자</MultiSelect.Label>
            <MultiSelect.Option value="word">가나다</MultiSelect.Option>
          </MultiSelect.Group>
        </MultiSelect.Content>
      </MultiSelect.Root>
      <MultiSelect.Root presentation="sheet" search="trigger" searchProps={{ "aria-label": "시트 검색" }}>
        <MultiSelect.Trigger aria-label="시트 목록" />
        <MultiSelect.Content title="고르기">
          {longOptions}
          <MultiSelect.Option value="long">
            아주 긴 이름을 가진 옵션은 좁은 화면에서 줄이 바뀌고 다음 옵션과 겹치지 않는다 아주 긴 이름을 가진 옵션
          </MultiSelect.Option>
        </MultiSelect.Content>
      </MultiSelect.Root>
      <MultiSelect.Root>
        <MultiSelect.Trigger aria-label="팀" placeholder="팀" />
        <MultiSelect.Content>
          <MultiSelect.Group>
            <MultiSelect.Label>우리 팀</MultiSelect.Label>
            불러오는 중
          </MultiSelect.Group>
        </MultiSelect.Content>
      </MultiSelect.Root>
      <Button type="submit">제출</Button>
      <output>{submitted}</output>
    </form>
  );
}

export const FormDemo: StoryObj<typeof meta> = {
  name: "Form demo",
  render: () => <FormDemoExample />,
};

/**
 * 트리거 요약 문구 3분기(0개→placeholder·1개→라벨·2개+→"n개 선택됨") + disabled·invalid를
 * 닫힌 트리거 5개로 한 장에 늘어놓는다. Content는 닫혀 있어도(마운트되지 않아도) collectOptions가
 * Root children 엘리먼트 트리를 읽어 라벨을 채우므로 요약 문구는 그대로 나온다.
 */
function StateMatrixGrid() {
  return (
    <div style={{ display: "flex", gap: 24, padding: 24, flexWrap: "wrap" }}>
      <MatrixCell label="0개 선택">
        <MultiSelect.Root>
          <MultiSelect.Trigger placeholder="과일을 고르세요" />
          <MultiSelect.Content>
            {matrixOptions}
          </MultiSelect.Content>
        </MultiSelect.Root>
      </MatrixCell>
      <MatrixCell label="1개 선택">
        <MultiSelect.Root defaultValue={["apple"]}>
          <MultiSelect.Trigger placeholder="과일을 고르세요" />
          <MultiSelect.Content>
            {matrixOptions}
          </MultiSelect.Content>
        </MultiSelect.Root>
      </MatrixCell>
      <MatrixCell label="다수 선택">
        <MultiSelect.Root defaultValue={["apple", "banana", "cherry"]}>
          <MultiSelect.Trigger placeholder="과일을 고르세요" />
          <MultiSelect.Content>
            {matrixOptions}
          </MultiSelect.Content>
        </MultiSelect.Root>
      </MatrixCell>
      <MatrixCell label="disabled">
        <MultiSelect.Root defaultValue={["apple"]}>
          <MultiSelect.Trigger placeholder="과일을 고르세요" disabled />
          <MultiSelect.Content>
            {matrixOptions}
          </MultiSelect.Content>
        </MultiSelect.Root>
      </MatrixCell>
      <MatrixCell label="search 0개">
        <MultiSelect.Root search="trigger" searchProps={{ "aria-label": "과일 검색" }}>
          <MultiSelect.Trigger placeholder="과일을 고르세요" />
          <MultiSelect.Content>
            {matrixOptions}
          </MultiSelect.Content>
        </MultiSelect.Root>
      </MatrixCell>
      <MatrixCell label="search 칩 2개">
        <MultiSelect.Root
          search="trigger"
          defaultValue={["apple", "banana"]}
          searchProps={{ "aria-label": "과일 검색" }}
        >
          <MultiSelect.Trigger placeholder="과일을 고르세요" />
          <MultiSelect.Content>
            {matrixOptions}
          </MultiSelect.Content>
        </MultiSelect.Root>
      </MatrixCell>
      <MatrixCell label="search disabled">
        <MultiSelect.Root
          search="trigger"
          defaultValue={["apple"]}
          searchProps={{ "aria-label": "과일 검색" }}
        >
          <MultiSelect.Trigger placeholder="과일을 고르세요" disabled />
          <MultiSelect.Content>
            {matrixOptions}
          </MultiSelect.Content>
        </MultiSelect.Root>
      </MatrixCell>
      <MatrixCell label="invalid">
        <Field.Root>
          <MultiSelect.Root defaultValue={["apple"]}>
            <MultiSelect.Trigger placeholder="과일을 고르세요" />
            <MultiSelect.Content>
              {matrixOptions}
            </MultiSelect.Content>
          </MultiSelect.Root>
          <Field.ErrorMessage>과일을 골라주세요.</Field.ErrorMessage>
        </Field.Root>
      </MatrixCell>
    </div>
  );
}

export const StateMatrix: StoryObj<typeof meta> = {
  name: "State matrix",
  render: () => <StateMatrixGrid />,
};

/** presentation="sheet" + search="trigger" — 검색 입력이 Sheet 안으로 오고 트리거는 요약 버튼이 된다. */
export const SheetStateMatrix: StoryObj<typeof meta> = {
  name: "Sheet state matrix",
  render: () => (
    <div style={{ minHeight: "100vh", padding: 24, boxSizing: "border-box", maxWidth: 320 }}>
      <MultiSelect.Root open defaultValue={["apple", "melon"]} presentation="sheet" search="trigger" searchProps={{ "aria-label": "과일 검색", placeholder: "검색" }}>
        <MultiSelect.Trigger placeholder="과일을 고르세요" aria-label="과일" />
        <MultiSelect.Content title="과일 고르기">
          <MultiSelect.Option value="apple">Apple</MultiSelect.Option>
          <MultiSelect.Option value="banana">Banana</MultiSelect.Option>
          <MultiSelect.Option value="melon">Melon</MultiSelect.Option>
        </MultiSelect.Content>
      </MultiSelect.Root>
    </div>
  ),
};
