/**
 * @title Sortable
 * @summary 끌거나 버튼·키보드로 순서를 바꾸는 세로 목록. 목록 사이로도 옮긴다(칸반 보드). 외부 라이브러리 없음.
 *
 * ## 언제 쓰나
 *
 * - 사람이 정한 순서를 저장하는 목록. 이력서 항목, 메뉴 순서, 즐겨찾기.
 * - 카드를 칸 사이로 옮기는 칸반 보드. `Sortable.Group`으로 묶는다.
 *
 * ## 쓰지 말 때
 *
 * - 이름·날짜 같은 값으로 줄 세우면 `DataTable`의 정렬이나 `Select`.
 * - 가로 목록과 격자는 지원하지 않는다.
 * - 안 보이는 행을 그리지 않는 가상 목록. 그려진 항목만 센다.
 *
 * ## 핵심 API
 *
 * | 부품 | 주요 prop | 메모 |
 * | --- | --- | --- |
 * | `Sortable.Root` | `onMove(from, to)`(필수) · `disabled` · `motion`(`none` 기본 · `auto`) · `messages` | `<ul>`. 놓거나 화살표·버튼을 누를 때마다 한 번 부른다. 둘 다 0부터 센다 |
 * | `Sortable.Item` | `label`(필수) | `<li>`. 손잡이와 버튼의 이름, 옮긴 뒤 안내에 쓰인다. **`key`는 항목의 id로 준다.** 순번을 주면 놓은 뒤 엉뚱한 항목이 움직인다 |
 * | `Sortable.Handle` | `Button`의 속성 | 끄는 손잡이. 마우스·손가락으로 끌고, 포커스가 있으면 ↑↓로 옮긴다 |
 * | `Sortable.MoveButtons` | | 위로·아래로 버튼 두 개 |
 * | `moveItem(items, from, to)` | | 옮긴 새 배열 |
 * | `messages` | `{ handle, hint, up, down, moved }`, 목록 사이로 옮길 때 `groupHint`·`movedTo`, 메뉴에 `moveUp`·`moveDown`·`moveTo` | 문구를 일부만 바꾼다 |
 * | `Sortable.Group` | `onMove(from, to)`(필수) · `messages` | 목록 사이로 옮기게 묶는다. `from`과 `to`는 `{ list, index }`. 요소를 만들지 않으므로 칸의 배치는 앱이 한다 |
 * | `Sortable.Root`의 `list` | `Group` 안에서 이 목록을 가리키는 값 | 주면 `Root`의 `onMove` 대신 `Group`의 `onMove`가 불린다 |
 * | `moveBetween(lists, from, to)` | | `{ [list]: 항목[] }`에서 옮긴 새 묶음 |
 * | `useSortableMoves()` | `{ key, label, disabled, move }[]` | 항목 메뉴에 넣을 이동 목록. `Sortable.Item` 안에서 부른다 |
 *
 * - 항목을 더하고 지우는 목록이면 `Root`에 `motion="auto"`를 준다. 나머지가 새 자리로 옮겨 간다. 순서를 바꿀 때의 움직임은 이것과 상관없이 늘 있다.
 * - `onMove` 안에서 바로 상태를 바꾼다. 서버 응답을 기다렸다가 바꾸면 놓은 항목이 제자리로 돌아갔다가 다시 움직인다. 먼저 바꾸고, 저장에 실패하면 되돌리고 `Toast`로 알린다.
 * - 끄는 중 Escape를 누르거나 항목이 늘고 줄면 옮기지 않고 그만둔다.
 * - 항목은 가로로 놓인 flex다. 모양은 `className`·`style`로 바꾸거나 안에 `Card`를 넣는다. 끄는 동안에는 그림자가 저절로 깔리고, 비치는 항목에는 떠 있는 면도 깔린다. 칠한 색과 모서리, 테두리는 그대로 남으니 끄는 모양을 따로 만들지 않는다. 항목에 준 `transition`은 끄는 동안 쉰다.
 *
 * ### 목록 사이로 옮길 때
 *
 * - **마우스는 카드 어디든, 손가락은 손잡이로만 끈다.** 손가락으로 카드 전체를 끌게 하면 화면을 넘기다 카드가 움직인다. 그래서 `Handle`은 늘 둔다. 카드 안의 링크와 버튼은 끌지 않고 누르면 그대로 눌린다.
 * - 손잡이에서 ↑↓는 순서를, ←→는 이웃 목록으로 바꾼다. 목록의 순서는 화면에 그린 순서다.
 * - 목록마다 `aria-label`이나 `aria-labelledby`로 이름을 준다. 메뉴의 "‘진행 중’ 목록으로 이동"과 옮긴 뒤 안내에 쓰인다.
 * - 다른 목록으로 옮긴 항목은 React가 새로 만든다. 카드 안의 상태(열린 입력 칸 같은 것)는 앱이 위에서 들고 있는다.
 * - 빈 목록에도 놓을 수 있게 `minHeight`를 준다. 손이 올라간 목록에는 `data-over`가 붙는다.
 * - 받지 않을 목록은 `disabled`를 준다. 거기서 꺼내지도 못한다.
 *
 * ## 접근성
 *
 * - **`Sortable.MoveButtons`를 손잡이와 함께 늘 둔다.** 스크린리더는 버튼 위에서 화살표를 넘겨주지 않고, 끌기가 어려운 사람도 있다(WCAG 2.5.7). 빼려면 항목 메뉴에 `useSortableMoves()`가 주는 항목을 넣는다. 칸반 보드는 다른 목록으로도 옮겨야 하니 이 메뉴를 늘 둔다.
 * - `Sortable.Root`에 `aria-label`이나 `aria-labelledby`로 무엇의 순서인지 적는다.
 * - 옮긴 결과는 부품이 화면에 안 보이는 `role="status"`로 알린다. 앱이 순서를 바꾸지 않았으면 알리지 않는다.
 */
import { Button } from "@dg-design/react/button";
import { DropdownMenu } from "@dg-design/react/dropdown-menu";
import { MoreIcon } from "@dg-design/react/icon";
import { moveBetween, moveItem, Sortable, useSortableMoves } from "@dg-design/react/sortable";
import { TextField } from "@dg-design/react/text-field";
import { Toast, useToast } from "@dg-design/react/toast";
import * as React from "react";

type Skill = { id: string; name: string };
const SKILLS: Skill[] = [
  { id: "s1", name: "TypeScript" },
  { id: "s2", name: "React" },
  { id: "s3", name: "접근성" },
];

type Save = (ids: string[]) => Promise<void>;

/** 순서를 먼저 바꾸고 저장한다. 실패하면 되돌린다. Toast.Provider는 앱 루트에 한 번만 둔다 */
export function SkillOrder({ save = async () => {} }: { save?: Save }) {
  return (
    <Toast.Provider>
      <SkillList save={save} />
    </Toast.Provider>
  );
}

function SkillList({ save }: { save: Save }) {
  const [skills, setSkills] = React.useState(SKILLS);
  const toast = useToast();
  return (
    <section>
      <h2 id="skills">기술</h2>
      <Sortable.Root
        aria-labelledby="skills"
        onMove={(from, to) => {
          const next = moveItem(skills, from, to);
          setSkills(next);
          save(next.map((skill) => skill.id)).catch(() => {
            setSkills(skills);
            toast({ intent: "critical", title: "순서를 저장하지 못했습니다" });
          });
        }}
      >
        {skills.map((skill) => (
          <Sortable.Item key={skill.id} label={skill.name}>
            <Sortable.Handle />
            <span style={{ flex: 1 }}>{skill.name}</span>
            <Sortable.MoveButtons />
          </Sortable.Item>
        ))}
      </Sortable.Root>
    </section>
  );
}

/** 항목을 고치고 지우는 편집 목록. 이름이 비면 순번으로 부른다 */
export function EditableSkills() {
  const [skills, setSkills] = React.useState(SKILLS);
  return (
    <Sortable.Root aria-label="기술 편집" onMove={(from, to) => setSkills(moveItem(skills, from, to))}>
      {skills.map((skill, index) => (
        <Sortable.Item key={skill.id} label={skill.name || `기술 ${index + 1}`}>
          <Sortable.Handle />
          <Sortable.MoveButtons />
          <TextField
            aria-label={`기술 ${index + 1} 이름`}
            value={skill.name}
            onChange={(event) => setSkills(skills.map((item) => (item.id === skill.id ? { ...item, name: event.target.value } : item)))}
          />
          <Button
            size="small"
            intent="critical"
            variant="ghost"
            aria-label={`${skill.name || `기술 ${index + 1}`} 삭제`}
            onClick={() => setSkills(skills.filter((item) => item.id !== skill.id))}
          >
            삭제
          </Button>
        </Sortable.Item>
      ))}
    </Sortable.Root>
  );
}

type Task = { id: string; title: string };
type Board = Record<"todo" | "doing" | "done", Task[]>;
const COLUMNS = { todo: "할 일", doing: "진행 중", done: "끝남" };
const BOARD: Board = {
  todo: [{ id: "t1", title: "로그인 화면 문구" }, { id: "t2", title: "비밀번호 규칙" }],
  doing: [{ id: "t3", title: "결제 오류 안내" }],
  done: [],
};

/** 카드를 칸 사이로 옮기는 보드. 저장과 실패 처리는 위의 `SkillOrder`와 같다 */
export function TaskBoard() {
  const [board, setBoard] = React.useState(BOARD);
  return (
    <div style={{ display: "flex", gap: 12, alignItems: "flex-start", overflowX: "auto" }}>
      <Sortable.Group onMove={(from, to) => setBoard(moveBetween(board, from, to))}>
        {(["todo", "doing", "done"] as const).map((column) => (
          <section key={column} style={{ flex: "0 0 240px" }}>
            <h3 id={`column-${column}`}>{COLUMNS[column]}</h3>
            <Sortable.Root list={column} aria-labelledby={`column-${column}`} style={{ minHeight: 120 }}>
              {board[column].map((task) => (
                <Sortable.Item key={task.id} label={task.title}>
                  <Sortable.Handle />
                  <a href={`/tasks/${task.id}`} style={{ flex: 1 }}>{task.title}</a>
                  <TaskMenu title={task.title} />
                </Sortable.Item>
              ))}
            </Sortable.Root>
          </section>
        ))}
      </Sortable.Group>
    </div>
  );
}

function TaskMenu({ title }: { title: string }) {
  const moves = useSortableMoves();
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button size="xsmall" intent="neutral" variant="ghost" iconOnly aria-label={`${title} 메뉴`}>
          <MoreIcon size={16} />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content>
        {moves.map(({ key, label, disabled, move }) => (
          <DropdownMenu.Item key={key} disabled={disabled} onSelect={move}>
            {label}
          </DropdownMenu.Item>
        ))}
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  );
}
