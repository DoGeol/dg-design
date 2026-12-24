import "./field.css";

import clsx from "clsx";
import * as React from "react";

import { FieldContext, isFieldControl, type FieldContextValue, type FieldPartKind } from "./field-context";

/** 기본 조합은 서버 렌더에서도 사용자 라벨 id를 바로 전달한다. */
function findLabelId(children: React.ReactNode): string | undefined {
  for (const child of React.Children.toArray(children)) {
    if (!React.isValidElement<{ id?: string; children?: React.ReactNode }>(child)) continue;
    if (child.type === FieldLabel && child.props.id) return child.props.id;
    if (child.type === React.Fragment) {
      const nested = findLabelId(child.props.children);
      if (nested) return nested;
    }
  }
  return undefined;
}

/** 첫 컨트롤의 props. Children API는 렌더할 수 없는 객체 children에 던지므로 직접 훑는다. */
function findControl(node: unknown): { id?: string } | undefined {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findControl(child);
      if (found) return found;
    }
    return undefined;
  }
  if (!React.isValidElement<{ id?: string; children?: unknown }>(node)) return undefined;
  if (isFieldControl(node.type)) return node.props;
  // 안쪽 묶음의 컨트롤은 그 묶음의 것이다 — 등록도 가장 가까운 묶음으로 간다.
  return node.type === FieldRoot || node.type === FieldSet ? undefined : findControl(node.props.children);
}

/** 안쪽 부품의 id 등록. 실제로 마운트된 것만 담는다(렌더 안 된 것은 aria-describedby에 안 나감). */
function useFieldParts() {
  const [parts, setParts] = React.useState<ReadonlyArray<{ id: string; kind: FieldPartKind }>>([]);

  const register = React.useCallback((id: string, kind: FieldPartKind) => {
    const part = { id, kind };
    setParts((prev) => [...prev, part]);
    return () => setParts((prev) => prev.filter((other) => other !== part));
  }, []);

  return { parts, register };
}

function joinIds(parts: ReadonlyArray<{ id: string; kind: FieldPartKind }>, kinds: readonly FieldPartKind[]) {
  return parts.filter((part) => kinds.includes(part.kind)).map((part) => part.id).join(" ") || undefined;
}

export interface FieldRootProps extends React.HTMLAttributes<HTMLDivElement> {
  /** 라벨 옆에 필수 표시(*)를 붙이고 컨트롤을 필수로 만든다. 컨트롤에 직접 준 `required`가 우선한다. */
  required?: boolean;
}

export const FieldRoot = React.forwardRef<HTMLDivElement, FieldRootProps>(
  ({ className, children, required, ...props }, ref) => {
    const baseId = React.useId();
    const inputId = `${baseId}-input`;
    const defaultLabelId = `${baseId}-label`;
    const [customLabelId, setCustomLabelId] = React.useState<string>();
    const labelId = customLabelId ?? findLabelId(children) ?? defaultLabelId;

    const { parts, register } = useFieldParts();
    const invalid = parts.some((part) => part.kind === "error");
    const controlError = parts.some((part) => part.kind === "control-error");
    const describedBy = joinIds(parts, controlError ? ["description"] : ["description", "error"]);
    // 등록은 effect라 서버 렌더에 없다 — children에 보이는 컨트롤은 바로 읽고, 감싼 컴포넌트 안의 것만 등록에 기댄다.
    const control = findControl(children) ?? parts.find((part) => part.kind === "control");
    const controlId = control?.id ?? inputId;

    const value = React.useMemo<FieldContextValue>(
      () => ({ inputId, controlId, labelId, defaultLabelId, setCustomLabelId, describedBy, invalid, controlError, required, register }),
      [inputId, controlId, labelId, defaultLabelId, describedBy, invalid, controlError, required, register],
    );

    return (
      <FieldContext.Provider value={value}>
        <div ref={ref} className={clsx("dds-field", className)} {...props}>
          {children}
        </div>
      </FieldContext.Provider>
    );
  },
);
FieldRoot.displayName = "Field.Root";

export interface FieldLabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {}

export const FieldLabel = React.forwardRef<HTMLLabelElement, FieldLabelProps>(
  ({ className, htmlFor, id, children, ...props }, ref) => {
    const ctx = React.useContext(FieldContext);
    const setCustomLabelId = ctx?.setCustomLabelId;
    React.useEffect(() => {
      if (!setCustomLabelId || !id) return;
      setCustomLabelId(id);
      return () => setCustomLabelId((current) => current === id ? undefined : current);
    }, [id, setCustomLabelId]);
    return (
      <label
        ref={ref}
        id={id ?? ctx?.defaultLabelId}
        htmlFor={htmlFor ?? ctx?.controlId}
        className={clsx("dds-field__label", className)}
        {...props}
      >
        {/* children과 dangerouslySetInnerHTML을 함께 주면 React가 던진다. */}
        {props.dangerouslySetInnerHTML ? undefined : (
          <>
            {children}
            {ctx?.required ? (
              <span className="dds-field__required" aria-hidden="true">
                *
              </span>
            ) : null}
          </>
        )}
      </label>
    );
  },
);
FieldLabel.displayName = "Field.Label";

export interface FieldDescriptionProps extends React.HTMLAttributes<HTMLParagraphElement> {}

export const FieldDescription = React.forwardRef<HTMLParagraphElement, FieldDescriptionProps>(
  ({ className, id, ...props }, ref) => {
    const ctx = React.useContext(FieldContext);
    const generatedId = React.useId();
    const resolvedId = id ?? generatedId;
    const register = ctx?.register;

    React.useEffect(() => register?.(resolvedId, "description"), [register, resolvedId]);

    return (
      <p ref={ref} id={resolvedId} className={clsx("dds-field__description", className)} {...props} />
    );
  },
);
FieldDescription.displayName = "Field.Description";

export interface FieldErrorMessageProps extends React.HTMLAttributes<HTMLParagraphElement> {}

export const FieldErrorMessage = React.forwardRef<HTMLParagraphElement, FieldErrorMessageProps>(
  ({ className, id, role = "alert", ...props }, ref) => {
    const ctx = React.useContext(FieldContext);
    const generatedId = React.useId();
    const resolvedId = id ?? generatedId;
    const register = ctx?.register;
    // `errors.name?.message`처럼 비어 있을 수 있는 값을 그대로 넣는 코드가 흔하다.
    const empty =
      !props.dangerouslySetInnerHTML &&
      React.Children.toArray(props.children).every((child) => child === "");

    React.useEffect(() => {
      if (empty) return;
      return register?.(resolvedId, "error");
    }, [register, resolvedId, empty]);

    // 등록은 그대로라 같은 Field의 다른 칸은 계속 invalid다.
    if (empty || ctx?.controlError) return null;

    return (
      <p
        ref={ref}
        id={resolvedId}
        role={role}
        className={clsx("dds-field__error-message", className)}
        {...props}
      />
    );
  },
);
FieldErrorMessage.displayName = "Field.ErrorMessage";

export interface FieldSetProps extends React.FieldsetHTMLAttributes<HTMLFieldSetElement> {}

/**
 * 컨트롤 여러 개의 묶음. 이름(Field.Legend)과 비활성 전파는 네이티브 fieldset이 한다.
 * context로는 등록만 받는다 — 컨트롤이 여럿이라 id·라벨·invalid·required를 하나로 내려줄 수 없다.
 */
export const FieldSet = React.forwardRef<HTMLFieldSetElement, FieldSetProps>(
  ({ className, "aria-describedby": ariaDescribedBy, ...props }, ref) => {
    const { parts, register } = useFieldParts();
    const describedBy = joinIds(parts, ["description", "error"]);
    const value = React.useMemo<FieldContextValue>(
      () => ({ describedBy: undefined, invalid: false, required: undefined, register }),
      [register],
    );

    return (
      <FieldContext.Provider value={value}>
        <fieldset
          ref={ref}
          className={clsx("dds-field-set", className)}
          aria-describedby={[describedBy, ariaDescribedBy].filter(Boolean).join(" ") || undefined}
          {...props}
        />
      </FieldContext.Provider>
    );
  },
);
FieldSet.displayName = "Field.Set";

export interface FieldLegendProps extends React.HTMLAttributes<HTMLLegendElement> {}

/** 묶음의 이름. Field.Set의 직계 자식이어야 네이티브가 이름으로 쓴다. */
export const FieldLegend = React.forwardRef<HTMLLegendElement, FieldLegendProps>(
  ({ className, ...props }, ref) => (
    <legend ref={ref} className={clsx("dds-field-set__legend", className)} {...props} />
  ),
);
FieldLegend.displayName = "Field.Legend";

/**
 * compound: Field.Root/Label/Description/ErrorMessage.
 * Root가 id·invalid·describedby를 context로 전파 — 실제 렌더된 서브컴포넌트만
 * aria-describedby에 반영된다. role="alert"는 표준 관행(암묵적 aria-live=assertive)이라
 * 별도 aria-live를 얹지 않는다. Field.Set/Legend는 컨트롤 여러 개의 묶음이다.
 */
export const Field = {
  Root: FieldRoot,
  Label: FieldLabel,
  Description: FieldDescription,
  ErrorMessage: FieldErrorMessage,
  Set: FieldSet,
  Legend: FieldLegend,
};
