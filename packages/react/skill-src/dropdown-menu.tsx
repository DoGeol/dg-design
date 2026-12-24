/**
 * @title DropdownMenu
 * @summary 버튼을 눌러 여는 행동(명령) 목록 — 항목, 항목 아이콘, 체크, 라디오, 하위 메뉴, 단축키 표시.
 *
 * ## 언제 쓰나
 *
 * - "더 보기(⋯)" 버튼 뒤에 숨기는 보조 행동들(이름 바꾸기, 복제, 삭제).
 * - 설정을 이어서 바꾸는 체크·라디오 항목 — 고른 뒤 메뉴가 닫히지 않는다.
 * - 목록이나 표의 행 안에서 역할이나 상태처럼 값 하나를 바꿀 때 — `DropdownMenu.RadioGroup`. 버튼에 지금 값을 보이고, 고르면 메뉴를 닫는다(아래 `MemberRole` 예제).
 * - 삭제 같은 파괴적 행동은 `intent="critical"`.
 * - "이동 → 폴더 고르기"처럼 항목 하나가 다시 짧은 목록을 여는 하위 메뉴(`Sub`).
 * - 다른 화면으로 가는 항목은 `asChild`로 링크를 감싼다 — 새 탭 열기와 주소 복사가 된다.
 *
 * ## 쓰지 말 때
 *
 * - 폼의 칸에서 값 하나 고르기 — `Select`. 여러 값은 `MultiSelect`.
 * - 주 행동 — 메뉴에 숨기지 말고 `Button`.
 * - 우클릭으로 여는 메뉴 — `ContextMenu`.
 * - 주 행동에 붙인 "더 보기" 버튼 — `ButtonGroup`으로 묶고 그 안에 `DropdownMenu.Trigger asChild`를 둔다. 폼 안에서는 메뉴 버튼에 `type="button"`을 적는다. 없으면 메뉴를 열 때 폼이 제출된다.
 * - 입력·버튼이 섞인 패널 — `Popover`.
 * - 고를 것이 수십 개라 찾아야 하는 하위 메뉴 — `Item`으로 `Dialog`를 열고 그 안에 검색되는 선택을 둔다.
 *
 * ## 핵심 API
 *
 * | 부품 | 주요 prop | 메모 |
 * | --- | --- | --- |
 * | `DropdownMenu.Root` | `open`·`defaultOpen`·`onOpenChange`·`placement`·`closeOnEscape`·`closeOnOutsideClick` | `placement` 기본 `bottom-start` |
 * | `DropdownMenu.Trigger` | `asChild` | |
 * | `DropdownMenu.Content` | — | `role="menu"` |
 * | `DropdownMenu.Item` | `onSelect`·`intent`(`neutral`·`critical`)·`disabled`·`asChild` | 선택하면 `onSelect` 뒤 **메뉴가 항상 닫힌다**. `onClick`에서 `preventDefault()`하면 닫히지 않는다 |
 * | `DropdownMenu.CheckboxItem` | `checked`·`defaultChecked`·`onCheckedChange` | 메뉴가 닫히지 않는다 |
 * | `DropdownMenu.RadioGroup` · `RadioItem` | `value`·`defaultValue`·`onValueChange` / `value` | 메뉴가 닫히지 않는다. 고를 때 닫으려면 `Root`의 `open`을 들고 `RadioItem`의 `onClick`에서 끈다 |
 * | `DropdownMenu.Sub` | — | 하위 메뉴 하나를 묶는다. 안에 또 넣을 수 있다 |
 * | `DropdownMenu.SubTrigger` | `disabled` | 하위 메뉴를 여는 항목. 끝의 `>` 표시는 자동이다 |
 * | `DropdownMenu.SubContent` | — | `Content`와 같은 항목을 넣는다. 안의 `Item`을 고르면 메뉴 전체가 닫힌다. 옆에 자리가 없으면 `SubTrigger` 아래에 겹쳐 연다 |
 * | `DropdownMenu.ItemIcon` | — | 항목 맨 앞 아이콘 자리. 장식(`aria-hidden`)이고 안의 아이콘을 16으로 맞춘다 — `Icon`에 `label`을 주지 않는다 |
 * | `DropdownMenu.Separator` · `Label` · `Shortcut` | — | `Shortcut`은 표시용 글자(키 바인딩은 앱이 건다) |
 *
 * ## 접근성
 *
 * - 열면 첫 항목에 포커스, 화살표·Home·End로 이동(타이핑 검색은 없다), Esc로 닫고 트리거로 복귀 — 컴포넌트가 처리한다.
 * - 하위 메뉴는 →·Enter로 들어가고 ←·Esc로 한 단계만 닫는다(RTL은 좌우 반대). 마우스는 올리면, 터치는 누르면 열린다.
 * - 하위 메뉴의 목록은 메뉴를 열기 전에 불러온다 — 연 뒤 도착한 항목은 스크린리더에 알려지지 않는다.
 * - Tab은 메뉴를 닫고 트리거 다음(Shift+Tab은 이전) 요소로 간다.
 * - `asChild`의 자식은 `<a href>`나 라우터 `Link` 하나다. 비활성이면 `disabled`를 자식이 아니라 Item에 준다.
 * - 아이콘만 있는 트리거는 `aria-label`을 준다.
 * - 서버 컴포넌트 파일에서는 named export(`DropdownMenuItem`)를 쓴다.
 */
import { Button } from "@dg-design/react/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuRoot,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@dg-design/react/dropdown-menu";
import { CopyIcon, MoreIcon, PencilIcon, TrashIcon } from "@dg-design/react/icon";
import { List } from "@dg-design/react/list";
import { Toast, useToast } from "@dg-design/react/toast";
import * as React from "react";

/** 행 끝의 더 보기 메뉴 — 항목 아이콘 + 일반 행동 + 위험 행동 */
export function RowActions({ onDelete }: { onDelete?: () => void }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button intent="neutral" variant="ghost" size="small" iconOnly aria-label="더 보기">
          <MoreIcon size={16} />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content>
        <DropdownMenu.Item onSelect={() => {}}>
          <DropdownMenu.ItemIcon>
            <PencilIcon />
          </DropdownMenu.ItemIcon>
          이름 바꾸기
          <DropdownMenu.Shortcut>F2</DropdownMenu.Shortcut>
        </DropdownMenu.Item>
        <DropdownMenu.Item>
          <DropdownMenu.ItemIcon>
            <CopyIcon />
          </DropdownMenu.ItemIcon>
          복제
        </DropdownMenu.Item>
        <DropdownMenu.Separator />
        <DropdownMenu.Item intent="critical" onSelect={onDelete}>
          <DropdownMenu.ItemIcon>
            <TrashIcon />
          </DropdownMenu.ItemIcon>
          삭제
        </DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  );
}

/** 하위 메뉴 — 항목 하나가 짧은 목록을 연다 */
export function DocumentMenu({
  folders = ["받은 문서", "보관함"],
  onMove,
}: {
  folders?: string[];
  onMove?: (folder: string) => void;
}) {
  return (
    <DropdownMenuRoot>
      <DropdownMenuTrigger asChild>
        <Button intent="neutral" variant="weak">
          문서
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem>복제</DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger disabled={folders.length === 0}>이동</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            {folders.map((folder) => (
              <DropdownMenuItem key={folder} onSelect={() => onMove?.(folder)}>
                {folder}
              </DropdownMenuItem>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenuRoot>
  );
}

/** 링크 항목 — 다른 화면으로 이동. 라우터 Link도 같은 자리에 넣는다 */
export function AccountMenu({ canManage = false }: { canManage?: boolean }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button intent="neutral" variant="weak">
          계정
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content>
        <DropdownMenu.Item asChild>
          <a href="/account">내 정보</a>
        </DropdownMenu.Item>
        <DropdownMenu.Item asChild disabled={!canManage}>
          <a href="/admin">관리자 설정</a>
        </DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  );
}

/** 체크·라디오 항목 — 고른 뒤에도 메뉴가 열려 있다 */
export function ViewMenu() {
  const [showDone, setShowDone] = React.useState(true);
  const [sort, setSort] = React.useState("recent");
  return (
    <DropdownMenuRoot>
      <DropdownMenuTrigger asChild>
        <Button intent="neutral" variant="weak">
          보기
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuLabel>표시</DropdownMenuLabel>
        <DropdownMenuCheckboxItem checked={showDone} onCheckedChange={setShowDone}>
          완료 항목
        </DropdownMenuCheckboxItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>정렬</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={sort} onValueChange={setSort} aria-label="정렬 기준">
          <DropdownMenuRadioItem value="recent">최근 수정</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="name">이름</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem>
          새로 고침
          <DropdownMenuShortcut>⌘R</DropdownMenuShortcut>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenuRoot>
  );
}

const ROLES: Record<string, string> = { admin: "관리자", editor: "편집자", viewer: "뷰어" };

interface MemberRoleProps {
  /** 실패하면 던진다 */
  saveRole?: (role: string) => Promise<void>;
}

function RoleMenu({ name, saveRole = async () => {} }: MemberRoleProps & { name: string }) {
  const toast = useToast();
  const [role, setRole] = React.useState("editor");
  const [open, setOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const change = async (next: string) => {
    // 메뉴는 사라지는 동안에도 눌린다. 두 번 누르면 저장이 겹친다.
    if (saving || next === role) return;
    setSaving(true);
    try {
      await saveRole(next);
      setRole(next);
    } catch {
      toast({ intent: "critical", title: `${name}의 역할을 바꾸지 못했습니다`, description: `아직 ${ROLES[role]}입니다.` });
    }
    setSaving(false);
  };

  return (
    <DropdownMenu.Root open={open} onOpenChange={setOpen} placement="bottom-end">
      <DropdownMenu.Trigger asChild>
        <Button size="small" intent="neutral" variant="ghost" loading={saving} aria-label={`${name} 역할: ${ROLES[role]}`}>
          {ROLES[role]}
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content>
        <DropdownMenu.RadioGroup value={role} onValueChange={(next) => void change(next)} aria-label="역할">
          {Object.entries(ROLES).map(([value, label]) => (
            <DropdownMenu.RadioItem key={value} value={value} onClick={() => setOpen(false)}>
              {label}
            </DropdownMenu.RadioItem>
          ))}
        </DropdownMenu.RadioGroup>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  );
}

/** 구성원 행에서 역할 바꾸기 — 고르면 메뉴를 닫고, 저장이 끝날 때까지 버튼에 앞의 역할을 둔다 */
export function MemberRole({ saveRole }: MemberRoleProps) {
  return (
    <Toast.Provider>
      <List.Root aria-label="구성원">
        <List.Item>
          <List.Title>김하나</List.Title>
          <List.Meta>hana@example.com</List.Meta>
          <List.Trailing>
            <RoleMenu name="김하나" saveRole={saveRole} />
          </List.Trailing>
        </List.Item>
      </List.Root>
    </Toast.Provider>
  );
}
