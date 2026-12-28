import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "@dg-design/react/button";
import { Chip } from "@dg-design/react/chip";
import { List } from "@dg-design/react/list";
import { useListMotion } from "@dg-design/react/list-motion";
import { moveItem, Sortable } from "@dg-design/react/sortable";
import * as React from "react";

const meta = { title: "List Motion" } satisfies Meta;
export default meta;

const START = ["하나", "둘", "셋", "넷", "다섯", "여섯", "일곱", "여덟"];
const withoutSecond = (items: string[]) => items.filter((_, index) => index !== 1);

/** 항목이 늘고 줄 때의 움직임. 부품 둘과 직접 만든 상자 하나가 같은 항목을 그린다. */
export const FunctionalDemo: StoryObj<typeof meta> = {
  render: function ListMotionStory() {
    const [items, setItems] = React.useState(START);
    const [on, setOn] = React.useState(true);
    const chips = useListMotion<HTMLDivElement>();
    const made = React.useRef(0);
    const remove = (item: string) => setItems((prev) => prev.filter((name) => name !== item));
    const motion = on ? "auto" : "none";
    return (
      <div style={{ display: "grid", gap: "var(--dds-dimension-x4)", maxWidth: 480 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--dds-dimension-x2)" }}>
          <Button size="small" onClick={() => setItems((prev) => [...prev.slice(0, 1), `새 항목 ${++made.current}`, ...prev.slice(1)])}>둘째에 더하기</Button>
          <Button size="small" onClick={() => setItems(withoutSecond)}>둘째 지우기</Button>
          <Button size="small" onClick={() => setItems((prev) => [...withoutSecond(prev), `새 항목 ${++made.current}`])}>지우며 더하기</Button>
          <Button size="small" onClick={() => setItems((prev) => prev.slice(6))}>여섯 개 지우기</Button>
          <Button size="small" onClick={() => setItems((prev) => [...prev].reverse())}>순서만 바꾸기</Button>
          <Button size="small" onClick={() => setItems(START)}>처음으로</Button>
          <Button size="small" variant="weak" onClick={() => setOn(!on)}>{on ? "부품의 움직임 끄기" : "부품의 움직임 켜기"}</Button>
        </div>
        <div ref={chips} data-testid="chips" style={{ display: "flex", flexWrap: "wrap", gap: "var(--dds-dimension-x2)", maxWidth: 320 }}>
          {items.map((item) => (
            <Chip key={item} id={`chip-${item}`} removeLabel={`${item} 빼기`} onRemove={() => remove(item)}>{item}</Chip>
          ))}
        </div>
        <div data-testid="scroll" style={{ height: 180, overflow: "auto" }}>
          <List.Root motion={motion} aria-label="목록">
            {items.map((item) => (
              <List.Item key={item}>
                <List.Title>{item}</List.Title>
              </List.Item>
            ))}
          </List.Root>
        </div>
        <Sortable.Root motion={motion} aria-label="순서 목록" onMove={(from, to) => setItems(moveItem(items, from, to))}>
          {items.map((item) => (
            <Sortable.Item key={item} label={item}>
              <Sortable.Handle />
              {item}
            </Sortable.Item>
          ))}
        </Sortable.Root>
      </div>
    );
  },
};
