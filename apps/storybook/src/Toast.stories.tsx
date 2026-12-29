import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button, Dialog, Toast, useToast } from "@dg-design/react";
import * as React from "react";

const INTENTS = ["brand", "neutral", "critical", "positive", "warning", "informative"] as const;

// Toast는 트리거가 없는 유일한 컴포넌트라 barrel엔 `Toast.Provider` + `useToast()`뿐이다.
// component를 지정하지 않는다 — Dialog·Tooltip과 같은 이유(compound 타입에 이름을 못 붙임).
const meta = {
  title: "Toast",
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;

/**
 * 기본 데모. 기능 테스트(Playwright)가 이 스토리 id(`toast--functional-demo`)를 쓴다 —
 * intent 6종 트리거 버튼과, Dialog 안에서 띄우는 버튼("모달에서 토스트 띄우기")을 함께 둔다.
 * 후자가 dialog-stack의 알림 레이어 inert 면제(모달이 열려도 토스트 뷰포트는 죽지 않는다)를
 * 눈으로도, 테스트로도 실증한다. 버튼 문구는 Playwright 로케이터가 그대로 참조하므로 바꾸지 않는다.
 */
function FunctionalDemoContent() {
  const toast = useToast();

  return (
    <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 24 }}>
      <section style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {INTENTS.map((intent) => (
          <Button
            key={intent}
            variant="weak"
            intent="neutral"
            onClick={() =>
              toast({
                intent,
                title: `${intent} 토스트`,
                description: "훅 호출로 뜬 알림입니다.",
              })
            }
          >
            {intent} 토스트
          </Button>
        ))}
      </section>

      <Dialog.Root>
        <Dialog.Trigger asChild>
          <Button>다이얼로그 열기</Button>
        </Dialog.Trigger>
        <Dialog.Overlay />
        <Dialog.Content>
          <Dialog.Title>모달 안 작업</Dialog.Title>
          <Dialog.Description>
            모달이 열린 채로 토스트를 띄워도 토스트가 보이고 닫기 버튼을 누를 수 있어야 합니다.
          </Dialog.Description>
          <Dialog.Actions>
            <Dialog.Close asChild>
              <Button variant="weak" intent="neutral">
                취소
              </Button>
            </Dialog.Close>
            <Button
              onClick={() =>
                toast({
                  intent: "positive",
                  title: "저장됨",
                  description: "변경사항이 저장되었습니다.",
                })
              }
            >
              모달에서 토스트 띄우기
            </Button>
          </Dialog.Actions>
        </Dialog.Content>
      </Dialog.Root>
    </div>
  );
}

export const FunctionalDemo: StoryObj<typeof meta> = {
  name: "Functional demo",
  render: () => (
    <Toast.Provider>
      <FunctionalDemoContent />
    </Toast.Provider>
  ),
};

/** 모바일 밀도에서는 위에 뜬다. 기능 테스트(app-gaps.spec.ts)가 이 스토리와 버튼 문구를 쓴다. */
export const PlacementDemo: StoryObj<typeof meta> = {
  name: "Placement demo",
  render: () => (
    <Toast.Provider placement="auto">
      <FunctionalDemoContent />
    </Toast.Provider>
  ),
};

function ActionDemoContent() {
  const toast = useToast();
  const [undone, setUndone] = React.useState(0);
  const count = React.useRef(0);

  return (
    <div style={{ padding: 24, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
      <Button
        onClick={() => {
          count.current += 1;
          toast({
            title: `문서 ${count.current}을 보관했습니다`,
            action: { label: "되돌리기", onClick: () => setUndone((n) => n + 1) },
          });
        }}
      >
        보관하기
      </Button>
      <Button
        variant="weak"
        intent="neutral"
        onClick={() =>
          toast({
            intent: "warning",
            title: "저장 공간이 거의 찼습니다. 오래된 첨부 파일을 지우거나 요금제를 올려 주세요.",
            description:
              "남은 공간 120MB. 공간이 다 차면 새 파일을 올릴 수 없고 https://example.com/storage_usage_of_workspace_design_system 에서 확인할 수 있습니다.",
            action: { label: "공간 정리하기", onClick: () => {} },
          })
        }
      >
        긴 경고 띄우기
      </Button>
      <output>되돌린 횟수 {undone}</output>
    </div>
  );
}

/** 되돌리기 action과 긴 글. 기능 테스트(toast-review.spec.ts)가 이 스토리와 버튼 문구를 쓴다. */
export const ActionDemo: StoryObj<typeof meta> = {
  name: "Action demo",
  render: () => (
    <Toast.Provider>
      <ActionDemoContent />
    </Toast.Provider>
  ),
};

function UpdateDemoContent() {
  const toast = useToast();
  const [upload, setUpload] = React.useState<ReturnType<typeof toast>>();

  return (
    <div style={{ padding: 24, display: "flex", gap: 8, flexWrap: "wrap" }}>
      <Button
        onClick={() =>
          setUpload(
            toast({
              loading: true,
              title: "파일을 올리는 중입니다",
              description: "보고서.pdf",
              action: { label: "취소", onClick: () => {} },
            }),
          )
        }
      >
        올리기
      </Button>
      <Button
        variant="weak"
        intent="neutral"
        disabled={!upload}
        onClick={() => upload?.update({ intent: "positive", title: "파일을 올렸습니다" })}
      >
        완료로 갱신
      </Button>
      <Button
        variant="weak"
        intent="neutral"
        disabled={!upload}
        onClick={() =>
          upload?.update({ intent: "critical", title: "파일을 올리지 못했습니다", description: "네트워크를 확인하세요." })
        }
      >
        실패로 갱신
      </Button>
    </div>
  );
}

/** 진행 중 토스트를 결과로 바꾼다. 기능 테스트(toast-update.spec.ts)가 이 스토리와 버튼 문구를 쓴다. */
export const UpdateDemo: StoryObj<typeof meta> = {
  name: "Update demo",
  render: () => (
    <Toast.Provider>
      <UpdateDemoContent />
    </Toast.Provider>
  ),
};

/**
 * intent 6종을 마운트 시 한 번에 순서대로 띄운다. VR은 클릭 같은 상호작용을 하지 않으므로
 * (stories.spec.ts 참조) 버튼 대신 useEffect로 자동 발화한다.
 *
 * 주의: Toast 구현의 동시 표시 최대 개수(기본 3, `Toast.Provider`의 `max`)가 6보다
 * 작아, 정지 화면엔 나중에 발화한 3개(positive·warning·informative)만 남고 앞의 3개는
 * 퇴장 애니메이션 후 사라진다 — "최대 개수를 넘기면 오래된 것부터 사라진다"는 합격 조건을
 * 그대로 보여주는 결과라 캡션으로 명시한다. 6종이 동시에 한 화면에 잡히는 캡처는 뷰포트가
 * Provider당 1개·항상 같은 고정 위치(우하단)로 포탈되는 실제 구현상 애초에 불가능하다
 * (다중 Provider를 써도 뷰포트끼리 같은 좌표에 겹친다).
 */
function StateMatrixContent() {
  const toast = useToast();
  const fired = React.useRef(false);

  React.useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    for (const intent of INTENTS) {
      toast({
        intent,
        title: `${intent} 토스트`,
        description: "intent별 배경·글자색·상태 아이콘 확인용 고정 문구.",
      });
    }
  }, [toast]);

  return null;
}

export const StateMatrix: StoryObj<typeof meta> = {
  name: "State matrix",
  render: () => (
    <div style={{ minHeight: "100vh", padding: 24, boxSizing: "border-box" }}>
      <p style={{ font: "500 13px sans-serif", maxWidth: 480 }}>
        6개 intent를 순서대로 띄우면 최대 동시 표시 개수(3)를 넘겨 오래된 3개(brand·neutral·
        critical)는 자동으로 밀려나고, 최근 3개(positive·warning·informative)만 화면 우하단에
        남습니다.
      </p>
      <Toast.Provider>
        <StateMatrixContent />
      </Toast.Provider>
      {/* Provider 없이 정적으로 그리는 Toast.View — 6종 intent 전부와 action·닫기 변형 */}
      <div style={{ display: "flex", flexDirection: "column", gap: 8, width: 360, marginTop: 16 }}>
        {INTENTS.map((intent) => (
          <Toast.View
            key={intent}
            live={false}
            intent={intent}
            title={`${intent} 토스트`}
            description="정적 표시"
            onClose={() => {}}
          />
        ))}
        <Toast.View live={false} title="항목을 삭제했습니다" action={<a href="#undo">실행 취소</a>} />
      </div>
    </div>
  ),
};
