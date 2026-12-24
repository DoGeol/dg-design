import * as React from "react";

export interface FieldContextValue {
  /** 컨트롤 id 기본값. 컨트롤이 여럿인 Field.Set은 id·라벨 관련 값을 주지 않는다. */
  inputId?: string;
  /** 컨트롤이 실제로 쓰는 id — Field.Label의 htmlFor. 컨트롤에 id를 직접 주면 inputId와 다르다. */
  controlId?: string;
  /**
   * Field.Label이 자기 <label>에 붙이는 고정 id.
   * `<label for>`는 labelable 요소에만 걸리므로, RadioGroup처럼 컨트롤이 div인 경우
   * 이 id를 `aria-labelledby`로 참조해야 접근 이름이 생긴다.
   */
  labelId?: string;
  /** 사용자 id가 없는 Label의 안정적인 기본 id. */
  defaultLabelId?: string;
  setCustomLabelId?: React.Dispatch<React.SetStateAction<string | undefined>>;
  /** 실제로 마운트된 Description·ErrorMessage id만 공백으로 조인한 값 */
  describedBy: string | undefined;
  /** ErrorMessage가 마운트돼 있으면 true */
  invalid: boolean;
  /** 컨트롤이 자기 오류를 보이는 중. 그동안 Field.Root의 ErrorMessage는 숨는다. Field.Set은 주지 않는다 */
  controlError?: boolean;
  /** Field.Root의 required. Field.Set은 주지 않는다 */
  required: boolean | undefined;
  /** id를 등록하고, 언마운트 시 호출할 해제 함수를 돌려준다 */
  register: (id: string, kind: FieldPartKind) => () => void;
}

export type FieldPartKind = "description" | "error" | "control" | "control-error";

export const FieldContext = React.createContext<FieldContextValue | undefined>(undefined);

const fieldControls = new WeakSet<object>();

/**
 * `id`를 라벨이 가리킬 요소에 그대로 붙이는 컨트롤을 표시한다.
 * 등록 effect는 서버에서 돌지 않아, Field.Root가 첫 렌더에 children에서 이 컨트롤의 id를 읽는다.
 */
export function markFieldControl(component: object) {
  fieldControls.add(component);
}

export function isFieldControl(type: unknown): boolean {
  return fieldControls.has(type as object);
}

export interface FieldControlProps {
  id?: string;
  required?: boolean;
  "aria-describedby"?: string;
  "aria-invalid"?: React.AriaAttributes["aria-invalid"];
}

/** 컨트롤이 받은 prop과 Field context를 합친다. Field 밖에서도 쓴다. 직접 준 id는 Field에 등록한다. */
export function useFieldControl({
  id,
  required,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
}: FieldControlProps) {
  const field = React.useContext(FieldContext);
  const generatedId = React.useId();
  const register = field?.register;

  React.useEffect(() => {
    if (!register || !id) return;
    return register(id, "control");
  }, [register, id]);

  return {
    id: id ?? field?.inputId ?? generatedId,
    /** div 컨트롤이 aria-labelledby로 쓸 라벨 id. Field 밖이면 undefined */
    labelId: field?.labelId,
    describedBy: [field?.describedBy, ariaDescribedBy].filter(Boolean).join(" ") || undefined,
    invalid: ariaInvalid ?? field?.invalid ?? false,
    required: required ?? field?.required,
  };
}
