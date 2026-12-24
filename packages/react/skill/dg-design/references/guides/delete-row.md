<!-- 생성 파일 — packages/react/skill-src/guides/delete-row.tsx에서 만든다. 직접 고치지 않는다. -->

# 행 삭제하기

목록의 한 행을 지우는 흐름 — 확인, 요청, 실패, 지운 뒤 포커스와 알림.

## 먼저 정할 것

| 삭제의 성격 | 하는 일 |
| --- | --- |
| 되돌릴 수 있다 | 묻지 않고 지우고 Toast의 `action`으로 "실행 취소"를 준다. Toast는 사라지므로 휴지통처럼 되돌릴 다른 길도 둔다 |
| 되돌릴 수 없다 | `role="alertdialog"` Dialog로 한 번 묻는다. 아래 예제가 이 경우다 |
| 되돌릴 수 없고 피해가 크다(팀·저장소 전체) | 같은 Dialog에 `TextField`를 두고, 입력이 대상의 이름과 같을 때만 요청한다 |

## 규칙

- 제목에 대상의 이름을, 설명에 잃는 것을 적는다. 처음 포커스는 취소에 둔다. 이름을 입력받는 창은 입력 칸에 둔다.
- 요청 중에는 닫히지 않는다. `onOpenChange`에서 막으면 Esc·바깥 누름·취소가 함께 막힌다.
- 실패하면 창을 닫지 않고 그 안에 `Alert intent="critical"`로 알린다. 삭제 버튼이 그대로 다시 시도가 된다.
- 성공하면 창을 닫고 행을 없앤 뒤 Toast로 알린다. 행이 사라지는 것은 스크린리더에 들리지 않는다.
- 지운 뒤 포커스는 다음 행의 더 보기 버튼으로 옮긴다. 다음 행이 없으면 이전 행, 행이 하나도 없으면 목록 제목이다.
  Dialog는 연 버튼으로 포커스를 돌려주는데 그 버튼이 행과 함께 사라져, 옮기지 않으면 키보드 위치를 잃는다.
- 포커스는 창이 닫히고 행도 목록에서 빠진 다음에 옮긴다. 목록을 다시 불러오는 앱은 어느 쪽이 먼저일지 모른다.
- 상세 화면에서 그 대상을 지웠으면 목록 화면으로 보낸다.
- 삭제 창이나 메뉴를 연 채 휴대폰에서 뒤로 가면 화면이 바뀌거나 앱을 벗어난다. [열린 것부터 닫는다](save-form.md#저장하지-않고-나가기).

## 예제

```tsx
import { Alert } from "@dg-design/react/alert";
import { Button } from "@dg-design/react/button";
import { Dialog } from "@dg-design/react/dialog";
import { DropdownMenu } from "@dg-design/react/dropdown-menu";
import { MoreIcon } from "@dg-design/react/icon";
import { List } from "@dg-design/react/list";
import { Toast, useToast } from "@dg-design/react/toast";
import * as React from "react";

interface Doc {
  id: string;
  title: string;
}

interface DocumentListProps {
  initialDocuments?: Doc[];
  /** 실패하면 던진다 */
  deleteDocument?: (id: string) => Promise<void>;
}

const sample = ["온보딩 가이드", "릴리스 노트", "토큰 이름 정리"].map((title, i) => ({ id: `doc-${i + 1}`, title }));

async function requestDelete(id: string) {
  const response = await fetch(`/api/documents/${id}`, { method: "DELETE" });
  // 404는 이미 지워진 것이다. 응답만 잃은 삭제를 다시 시도하면 이렇게 온다.
  if (!response.ok && response.status !== 404) throw new Error(String(response.status));
}

function DocumentList({ initialDocuments = sample, deleteDocument = requestDelete }: DocumentListProps) {
  const toast = useToast();
  const [documents, setDocuments] = React.useState(initialDocuments);
  // 대상과 상태는 다음에 열 때 바꾼다. 닫을 때 비우면 창이 사라지는 동안 글자가 바뀐다.
  const [target, setTarget] = React.useState<Doc>();
  const [open, setOpen] = React.useState(false);
  const [status, setStatus] = React.useState<"idle" | "pending" | "failed">("idle");

  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const listRef = React.useRef<HTMLUListElement>(null);
  const deleted = React.useRef<{ id: string; index: number } | null>(null);

  React.useEffect(() => {
    const row = deleted.current;
    if (open || !row || documents.some((doc) => doc.id === row.id)) return;
    deleted.current = null;
    const buttons = listRef.current?.querySelectorAll<HTMLElement>("[data-row-menu]");
    (buttons?.[row.index] ?? buttons?.[row.index - 1] ?? headingRef.current)?.focus();
  }, [documents, open]);

  const askDelete = (doc: Doc) => {
    // 앞서 지운 행이 늦게 빠지면, 이 창을 취소할 때 포커스가 그 자리로 간다.
    deleted.current = null;
    setTarget(doc);
    setStatus("idle");
    setOpen(true);
  };

  const confirmDelete = async (doc: Doc) => {
    setStatus("pending");
    try {
      await deleteDocument(doc.id);
    } catch {
      setStatus("failed");
      return;
    }
    deleted.current = { id: doc.id, index: documents.findIndex((other) => other.id === doc.id) };
    setDocuments((prev) => prev.filter((other) => other.id !== doc.id));
    setOpen(false);
    toast({ title: `'${doc.title}' 문서를 삭제했습니다` });
  };

  return (
    <section>
      {/* 앱에서는 CSS 파일에 둔다 */}
      <style>{`
        .documents-heading:focus-visible {
          outline: var(--dds-dimension-x0_5) solid var(--dds-color-stroke-focus-ring);
          outline-offset: var(--dds-dimension-x0_5);
        }
      `}</style>
      <h2 ref={headingRef} id="documents-heading" className="documents-heading" tabIndex={-1}>
        문서
      </h2>
      {documents.length > 0 ? (
        <List.Root ref={listRef} aria-labelledby="documents-heading">
          {documents.map((doc) => (
            <List.Item key={doc.id}>
              <List.Action href={`#${doc.id}`}>{doc.title}</List.Action>
              <List.Trailing>
                <DropdownMenu.Root placement="bottom-end">
                  <DropdownMenu.Trigger asChild>
                    <Button
                      data-row-menu
                      intent="neutral"
                      variant="ghost"
                      size="small"
                      iconOnly
                      aria-label={`${doc.title} 더 보기`}
                    >
                      <MoreIcon size={16} />
                    </Button>
                  </DropdownMenu.Trigger>
                  <DropdownMenu.Content>
                    <DropdownMenu.Item>이름 바꾸기</DropdownMenu.Item>
                    <DropdownMenu.Item intent="critical" onSelect={() => askDelete(doc)}>
                      삭제
                    </DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu.Root>
              </List.Trailing>
            </List.Item>
          ))}
        </List.Root>
      ) : (
        <p>문서가 없습니다.</p>
      )}

      {/* 메뉴 항목은 고르면 사라지므로 Trigger로 감싸지 않고 open으로 연다 */}
      <Dialog.Root
        open={open}
        onOpenChange={(next) => {
          if (status !== "pending") setOpen(next);
        }}
      >
        <Dialog.Overlay />
        <Dialog.Content role="alertdialog">
          <Dialog.Title>'{target?.title}' 문서를 삭제할까요?</Dialog.Title>
          <Dialog.Description>문서와 댓글이 모두 지워지고 되돌릴 수 없습니다.</Dialog.Description>
          {status === "failed" && (
            <Alert intent="critical" title="문서를 삭제하지 못했습니다" description="잠시 뒤 다시 시도하세요." />
          )}
          <Dialog.Actions>
            <Dialog.Close asChild>
              <Button autoFocus intent="neutral" variant="weak" disabled={status === "pending"}>
                취소
              </Button>
            </Dialog.Close>
            <Button
              intent="critical"
              loading={status === "pending"}
              onClick={() => target && void confirmDelete(target)}
            >
              삭제
            </Button>
          </Dialog.Actions>
        </Dialog.Content>
      </Dialog.Root>
    </section>
  );
}

/** 더 보기 메뉴에서 지우기 — `Toast.Provider`는 앱 루트에 하나만 둔다 */
export function DeleteRow(props: DocumentListProps) {
  return (
    <Toast.Provider>
      <DocumentList {...props} />
    </Toast.Provider>
  );
}
```
