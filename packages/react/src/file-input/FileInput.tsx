import "./file-input.css";

import { Slot } from "@radix-ui/react-slot";
import clsx from "clsx";
import * as React from "react";

import { useFieldControl } from "../field/field-context";
import { useLatestRef } from "../internal/use-latest-ref";
import { FileInputContext, useFileInputContext } from "./file-input-context";
import { validateFiles, type FileRejectReason, type RejectedFile } from "./file-validation";

export type { FileRejectReason, RejectedFile };

export interface FileInputRootProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "onChange"> {
  /** MIME("image/png")·와일드카드("image/*")·확장자(".png") 콤마 구분. 생략 시 전부 허용. */
  accept?: string;
  multiple?: boolean;
  /** 바이트 단위 최대 크기. */
  maxSize?: number;
  /** 한 번의 선택/드롭에서 통과할 수 있는 최대 개수. `multiple`이 아니면 암묵적으로 1. */
  maxFiles?: number;
  disabled?: boolean;
  /** 파일 없이는 폼을 제출하지 못하게 한다. 생략하면 Field.Root의 required를 따른다. */
  required?: boolean;
  /** 주면 네이티브 폼 제출에 통과분 파일이 실리도록 hidden input에 name을 붙인다. */
  name?: string;
  /** 값이 바뀌면 내부 파일 입력만 초기화한다. 미리보기 상태는 소비자가 지운다. */
  resetKey?: string | number;
  /**
   * 지금 선택된 파일과 이번에 거부된 파일을 한 번에 받는다 — 거부 사유는 코드뿐, 문구는 소비자 몫.
   * 새 선택은 앞선 선택을 교체한다. 전부 거부되면 앞선 선택이 유지돼 그 파일들이 다시 온다.
   * form reset이면 둘 다 빈 배열이다.
   */
  onFilesChange?: (files: File[], rejected: RejectedFile[]) => void;
}

export const FileInputRoot = React.forwardRef<HTMLDivElement, FileInputRootProps>(
  (
    {
      className,
      accept,
      multiple,
      maxSize,
      maxFiles,
      disabled: disabledProp = false,
      required: requiredProp,
      name,
      resetKey,
      onFilesChange,
      children,
      ...props
    },
    ref,
  ) => {
    const inputRef = React.useRef<HTMLInputElement>(null);
    const { id: inputId, required } = useFieldControl({ required: requiredProp });

    const onFilesChangeRef = useLatestRef(onFilesChange);

    // 전부 거부된 선택에서 되돌릴 앞선 통과분. 브라우저는 change 전에 이미 input.files를 갈아 끼운다.
    const selectedRef = React.useRef<File[]>([]);
    React.useEffect(() => {
      selectedRef.current = [];
    }, [resetKey]);

    // Dropzone은 div라 <fieldset disabled>를 스스로 따르지 못한다 — input의 실제 상태를 읽어 나눈다.
    const [inputDisabled, setInputDisabled] = React.useState(false);
    const disabled = disabledProp || inputDisabled;
    React.useEffect(() => {
      const input = inputRef.current;
      if (!input) return;
      // prop으로 잠긴 것은 담지 않는다 — 담으면 prop이 풀린 렌더에서도 한 번 더 잠겨 소비자 effect의 focus()가 실패한다.
      const sync = () => setInputDisabled(!disabledProp && input.matches(":disabled"));
      sync();
      const observer = new MutationObserver(sync);
      for (let set = input.closest("fieldset"); set; set = set.parentElement?.closest("fieldset") ?? null) {
        observer.observe(set, { attributes: true, attributeFilter: ["disabled"] });
      }
      return () => observer.disconnect();
    }, [disabledProp, resetKey]);

    React.useEffect(() => {
      // root의 capture로 듣고 한 틱 뒤에 판정한다 — 소비자의 onReset이 전파를 막아도 듣고, preventDefault했는지는 본 뒤라야 한다.
      const root = inputRef.current?.getRootNode();
      let timer: ReturnType<typeof setTimeout> | undefined;
      const reset = (event: Event) => {
        if (event.target !== inputRef.current?.form) return;
        timer = setTimeout(() => {
          if (event.defaultPrevented) return;
          selectedRef.current = [];
          onFilesChangeRef.current?.([], []);
        });
      };
      root?.addEventListener("reset", reset, true);
      return () => {
        root?.removeEventListener("reset", reset, true);
        clearTimeout(timer);
      };
    }, [onFilesChangeRef]);

    const assignFiles = React.useCallback(
      (fileList: FileList | File[], folders?: File[]) => {
        const result = validateFiles(fileList, { accept, maxSize, maxFiles, multiple, folders });
        const files = result.files.length === 0 && result.rejected.length > 0 ? selectedRef.current : result.files;
        selectedRef.current = files;

        // hidden input을 선택분으로 동기화 — name 제출·rejected 파일이 폼에 안 실리게 한다.
        // 클릭 선택 경로도 같은 input이라 이 재대입이 그대로 최종 상태가 된다.
        // jsdom(테스트 환경)은 DataTransfer를 구현하지 않는다 — 없으면 동기화만 건너뛴다.
        const el = inputRef.current;
        if (el && typeof DataTransfer !== "undefined") {
          const dt = new DataTransfer();
          for (const file of files) dt.items.add(file);
          el.files = dt.files;
        }

        onFilesChangeRef.current?.(files, result.rejected);
      },
      [accept, maxSize, maxFiles, multiple, onFilesChangeRef],
    );

    const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
      if (event.currentTarget.files) assignFiles(event.currentTarget.files);
    };

    const openFilePicker = React.useCallback(() => {
      if (disabled) return;
      inputRef.current?.click();
    }, [disabled]);

    const contextValue = React.useMemo(
      () => ({
        disabled,
        openFilePicker,
        assignFiles,
      }),
      [disabled, openFilePicker, assignFiles],
    );

    return (
      <FileInputContext.Provider value={contextValue}>
        <div ref={ref} className={clsx("dds-file-input", className)} {...props}>
          <input
            key={resetKey}
            ref={inputRef}
            type="file"
            id={inputId}
            name={name}
            accept={accept}
            multiple={multiple}
            disabled={disabledProp}
            required={required}
            tabIndex={-1}
            onChange={handleChange}
            hidden={!required}
          />
          {children}
        </div>
      </FileInputContext.Provider>
    );
  },
);
FileInputRoot.displayName = "FileInput.Root";

export interface FileInputDropzoneProps extends React.HTMLAttributes<HTMLDivElement> {}

export const FileInputDropzone = React.forwardRef<HTMLDivElement, FileInputDropzoneProps>(
  (
    {
      className,
      onClick,
      onKeyDown,
      onDragEnter,
      onDragOver,
      onDragLeave,
      onDrop,
      "aria-describedby": ariaDescribedBy,
      "aria-invalid": ariaInvalid,
      ...props
    },
    ref,
  ) => {
    const ctx = useFileInputContext("FileInput.Dropzone");
    const field = useFieldControl({ "aria-describedby": ariaDescribedBy, "aria-invalid": ariaInvalid });
    const generatedId = React.useId();
    const selfId = props.id ?? generatedId;
    const labelledBy = field.labelId && !props["aria-label"] && !props["aria-labelledby"]
      ? `${field.labelId} ${selfId}`
      : undefined;
    // enter/leave는 자식 요소를 넘나들 때도 각각 한 번씩 뜬다 — 카운터로 세지 않으면
    // 자식 진입 시 leave가 먼저 잡혀 data-dragging이 깜빡인다.
    const dragCounter = React.useRef(0);
    const [dragging, setDragging] = React.useState(false);

    const handleClick = (event: React.MouseEvent<HTMLDivElement>) => {
      onClick?.(event);
      if (event.defaultPrevented) return;
      // 안에 둔 버튼·링크는 자기 일만 한다. Dropzone 자신도 tabindex가 있어 그 밖의 자식은 자신으로 잡힌다.
      const control = (event.target as Element).closest("a, button, input, select, textarea, label, summary, [tabindex]");
      if (control !== event.currentTarget) return;
      ctx.openFilePicker();
    };

    const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
      onKeyDown?.(event);
      if (event.defaultPrevented || event.target !== event.currentTarget) return;
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        ctx.openFilePicker();
      }
    };

    /** 파일을 받을 수 있으면 true. 글자·링크 드래그는 건드리지 않는다. */
    const acceptDrag = (event: React.DragEvent<HTMLDivElement>) => {
      if (!event.dataTransfer?.types?.includes("Files")) return false;
      // disabled여도 막는다 — 막지 않으면 drop이 여기로 오지 않고 브라우저가 놓은 파일을 연다.
      event.preventDefault();
      if (ctx.disabled) event.dataTransfer.dropEffect = "none";
      return !ctx.disabled;
    };

    const handleDragEnter = (event: React.DragEvent<HTMLDivElement>) => {
      onDragEnter?.(event);
      if (!acceptDrag(event)) return;
      dragCounter.current += 1;
      setDragging(true);
    };

    const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
      onDragOver?.(event);
      acceptDrag(event);
    };

    const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
      onDragLeave?.(event);
      dragCounter.current = Math.max(0, dragCounter.current - 1);
      if (dragCounter.current === 0) setDragging(false);
    };

    const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
      onDrop?.(event);
      // preventDefault는 disabled와 무관하게 항상 — 안 하면 브라우저가 드롭된 파일을
      // 새 페이지로 열어버린다. disabled는 그다음 실질 처리만 막는다("드롭 무시").
      event.preventDefault();
      dragCounter.current = 0;
      setDragging(false);
      if (ctx.disabled) return;
      const files = Array.from(event.dataTransfer?.files ?? []);
      if (files.length === 0) return;
      const items = Array.from(event.dataTransfer.items ?? []).filter((item) => item.kind === "file");
      ctx.assignFiles(files, files.filter((_, index) => items[index]?.webkitGetAsEntry?.()?.isDirectory));
    };

    return (
      <div
        ref={ref}
        role="button"
        id={selfId}
        aria-labelledby={labelledBy}
        tabIndex={ctx.disabled ? -1 : 0}
        aria-disabled={ctx.disabled || undefined}
        aria-describedby={field.describedBy}
        aria-invalid={field.invalid || undefined}
        data-dragging={dragging || undefined}
        data-disabled={ctx.disabled || undefined}
        className={clsx("dds-file-input__dropzone", className)}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        {...props}
      />
    );
  },
);
FileInputDropzone.displayName = "FileInput.Dropzone";

export interface FileInputTriggerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** 자식 요소에 동작만 얹는다(예: DDS Button을 트리거로). */
  asChild?: boolean;
}

export const FileInputTrigger = React.forwardRef<HTMLButtonElement, FileInputTriggerProps>(
  (
    { className, asChild, onClick, "aria-describedby": ariaDescribedBy, "aria-invalid": ariaInvalid, ...props },
    ref,
  ) => {
    const ctx = useFileInputContext("FileInput.Trigger");
    const field = useFieldControl({ "aria-describedby": ariaDescribedBy, "aria-invalid": ariaInvalid });
    const Comp = asChild ? Slot : "button";
    const generatedId = React.useId();
    const childProps = asChild && React.isValidElement<{
      id?: string;
      "aria-label"?: string;
      "aria-labelledby"?: string;
    }>(props.children) ? props.children.props : undefined;
    const selfId = childProps?.id ?? props.id ?? generatedId;
    const hasExplicitName = props["aria-label"] || props["aria-labelledby"] || childProps?.["aria-label"] || childProps?.["aria-labelledby"];
    const labelledBy = field.labelId && !hasExplicitName ? `${field.labelId} ${selfId}` : undefined;

    const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
      onClick?.(event);
      if (event.defaultPrevented) return;
      ctx.openFilePicker();
    };

    return (
      <Comp
        ref={ref}
        id={selfId}
        aria-labelledby={labelledBy}
        type={asChild ? undefined : "button"}
        // asChild로 버튼 아닌 요소(a 등)를 감싸도 disabled·[disabled] CSS 매칭이 그대로
        // 걸리도록 asChild 여부와 무관하게 둘 다 넣는다(Button.tsx와 동형).
        disabled={ctx.disabled}
        aria-disabled={ctx.disabled || undefined}
        aria-describedby={field.describedBy}
        aria-invalid={field.invalid || undefined}
        data-disabled={ctx.disabled || undefined}
        className={clsx("dds-file-input__trigger", className)}
        onClick={handleClick}
        {...props}
      />
    );
  },
);
FileInputTrigger.displayName = "FileInput.Trigger";

export interface FileInputPreviewProps extends React.HTMLAttributes<HTMLDivElement> {}

/** 슬롯 — 이미지·파일명은 소비자가 채운다. Root 밖에서도 클래스만 붙는다. */
export const FileInputPreview = React.forwardRef<HTMLDivElement, FileInputPreviewProps>(
  ({ className, ...props }, ref) => {
    return <div ref={ref} className={clsx("dds-file-input__preview", className)} {...props} />;
  },
);
FileInputPreview.displayName = "FileInput.Preview";

export interface FileInputActionsProps extends React.HTMLAttributes<HTMLDivElement> {}

/** 가로 flex 슬롯 — 교체·제거 버튼 자리. Root 밖에서도 클래스만 붙는다. */
export const FileInputActions = React.forwardRef<HTMLDivElement, FileInputActionsProps>(
  ({ className, ...props }, ref) => {
    return <div ref={ref} className={clsx("dds-file-input__actions", className)} {...props} />;
  },
);
FileInputActions.displayName = "FileInput.Actions";

/**
 * compound: FileInput.Root(hidden input+검증) / Dropzone(드래그+키보드) / Trigger(asChild) /
 * Preview·Actions(슬롯, context 없음). 업로드 진행·objectURL·미리보기 생성은 소비자 몫.
 */
export const FileInput = {
  Root: FileInputRoot,
  Dropzone: FileInputDropzone,
  Trigger: FileInputTrigger,
  Preview: FileInputPreview,
  Actions: FileInputActions,
};
