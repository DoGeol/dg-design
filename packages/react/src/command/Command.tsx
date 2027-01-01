import "../internal/scroll-fade.css";
import "../select/select.css";

import { Slot } from "@radix-ui/react-slot";
import clsx from "clsx";
import * as React from "react";

import { DialogContent, DialogOverlay, DialogTrigger, type DialogTriggerProps } from "../dialog/Dialog";
import { DialogContext, useDialogContext } from "../dialog/dialog-context";
import { CloseIcon } from "../icon/close-icon";
import { disabledChildProps } from "../internal/disabled-link";
import type { NamedGroupProps } from "../internal/named-group-props";
import { OPTION_ROLE, optionLabel, useOptionRegistry, VALUE_ATTR, type OptionEntry } from "../internal/select-core";
import {
  keepSearchFocus,
  SelectSearchInput,
  SelectSearchStatus,
  useSelectSearch,
  type SelectSearchFilter,
  type SelectSearchInputProps,
  type SelectSearchState,
} from "../internal/select-search";
import { useModalRoot, type ModalRootOptions } from "../internal/use-modal-root";
import { SelectGroup, SelectLabel, type SelectGroupProps, type SelectLabelProps } from "../select/select-group";

import "./command.css";

interface CommandContextValue {
  search: SelectSearchState & { searchProps: SelectSearchInputProps };
  registerOption: (entry: OptionEntry) => () => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
  listId: string;
}

const CommandContext = React.createContext<CommandContextValue | undefined>(undefined);

function useCommandContext(component: string): CommandContextValue {
  const context = React.useContext(CommandContext);
  if (!context) throw new Error(`${component}은 Command.Root 안에서만 쓸 수 있다.`);
  return context;
}

export interface CommandRootProps extends Pick<ModalRootOptions, "open" | "defaultOpen" | "onOpenChange"> {
  /** 항목을 남길지. 기본은 글자가 들어 있는지 본다(조합 중인 한글 포함). `null`이면 거르지 않는다. */
  filter?: SelectSearchFilter | null;
  /** 검색어가 바뀔 때. 창을 닫으면 빈 글자로 한 번 부른다. */
  onSearchChange?: (value: string) => void;
  /** 검색 입력의 속성(`placeholder` 등). */
  searchProps?: SelectSearchInputProps;
  children?: React.ReactNode;
}

const NO_PROPS: SelectSearchInputProps = {};
/** 고른 값이 없는 목록이라, 검색어가 바뀌면 늘 첫 결과로 간다. */
const preferFirst = () => undefined;

export function CommandRoot({
  open,
  defaultOpen,
  onOpenChange,
  filter,
  onSearchChange,
  searchProps = NO_PROPS,
  children,
}: CommandRootProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const root = useModalRoot({ open, defaultOpen, onOpenChange, initialFocusRef: inputRef });
  const { options, registerOption } = useOptionRegistry(children, CommandItem);
  const listId = React.useId();
  const search = useSelectSearch({
    enabled: true,
    activeDescendant: true,
    preferredValue: preferFirst,
    onSearchChange,
    filter,
    options,
    contentId: listId,
    contentRef: root.contentRef,
    open: root.open,
    present: root.present,
  });
  return (
    <DialogContext.Provider value={root}>
      <CommandContext.Provider value={{ search: { ...search, searchProps }, registerOption, inputRef, listId }}>
        {children}
      </CommandContext.Provider>
    </DialogContext.Provider>
  );
}
CommandRoot.displayName = "Command.Root";

export type CommandTriggerProps = DialogTriggerProps;
export const CommandTrigger = DialogTrigger;

/** 이름은 창, 검색 입력, 목록이 함께 쓴다. */
export type CommandContentProps = NamedGroupProps & {
  /** 보이는 항목이 없을 때의 문구. 기본 "검색 결과가 없습니다.", `null`이면 없다. */
  emptyText?: React.ReactNode;
  /** 주면 결과가 있어도 보인다 — 찾는 중이거나 일부를 못 불러왔을 때. */
  statusText?: React.ReactNode;
};

/** 배경막·창·검색 입력·닫기·목록·안내를 모두 그린다. children은 목록 안에 들어간다. */
export const CommandContent = React.forwardRef<HTMLDivElement, CommandContentProps>(
  (
    {
      className,
      emptyText,
      statusText,
      children,
      onMouseDown,
      "aria-label": ariaLabel,
      "aria-labelledby": ariaLabelledBy,
      ...props
    },
    ref,
  ) => {
    const { search, inputRef, listId } = useCommandContext("Command.Content");
    const { setOpen } = useDialogContext("Command.Content");
    const name = { "aria-label": ariaLabel, "aria-labelledby": ariaLabelledBy };
    const activeId = search.activeValue === undefined ? undefined : search.optionId(search.activeValue);

    return (
      <>
        <DialogOverlay />
        <DialogContent
          ref={ref}
          className={clsx("dds-command__content", className)}
          onMouseDown={(event) => {
            onMouseDown?.(event);
            keepSearchFocus(event);
          }}
          {...props}
          {...name}
        >
          <div className="dds-command__head">
            <SelectSearchInput
              search={search}
              sheet
              setOpen={setOpen}
              inputRef={inputRef}
              className="dds-command__search"
              {...name}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={activeId}
              onNavigate={(event) => {
                if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                  event.preventDefault();
                  search.moveActive(event.key === "ArrowDown" ? 1 : -1);
                } else if (event.key === "Enter") {
                  // 닫으면 포커스가 트리거로 돌아간다. 막지 않으면 같은 Enter가 그 버튼을 눌러 다시 연다.
                  event.preventDefault();
                  // 트리거를 누른 Enter를 떼기 전에 창이 뜬다 — 그 반복 입력으로 첫 명령을 실행하지 않는다.
                  if (!event.repeat && activeId) document.getElementById(activeId)?.click();
                }
              }}
            />
            <button type="button" aria-label="닫기" className="dds-command__close" onClick={() => setOpen(false)}>
              <CloseIcon size={16} />
            </button>
          </div>
          {/* tabIndex가 없으면 Chromium이 스크롤되는 목록을 Tab 자리로 만들어, 화살표가 항목 대신 목록을 스크롤한다. */}
          <div id={listId} role="listbox" tabIndex={-1} {...name} className="dds-select__listbox dds-command__list">
            {children}
          </div>
          <SelectSearchStatus className="dds-command__status" empty={statusText != null || search.empty}>
            {statusText ?? emptyText}
          </SelectSearchStatus>
        </DialogContent>
      </>
    );
  },
);
CommandContent.displayName = "Command.Content";

export type CommandGroupProps = SelectGroupProps;
export const CommandGroup = SelectGroup;
export type CommandLabelProps = SelectLabelProps;
export const CommandLabel = SelectLabel;

export interface CommandItemProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "value" | "onSelect"> {
  /** 목록 안에서 겹치지 않는 값. */
  value: string;
  /** 검색에 쓸 글자. 별칭도 여기에 적는다. 없으면 항목의 모든 글자다(`Command.Meta` 포함). */
  textValue?: string;
  /** 골랐을 때 부르고 창을 닫는다. */
  onSelect?: () => void;
  /** 자식 링크에 항목의 모양과 동작을 얹는다 (예: `<a href>`, 라우터 Link). */
  asChild?: boolean;
}

export const CommandItem = React.forwardRef<HTMLButtonElement, CommandItemProps>(
  ({ asChild, className, value, textValue, disabled = false, onSelect, onClick, children, ...props }, ref) => {
    const { search, registerOption } = useCommandContext("Command.Item");
    const { setOpen } = useDialogContext("Command.Item");
    const { optionsChanged } = search;
    React.useEffect(
      () => registerOption({ value, ...optionLabel({ textValue, children }), disabled }),
      [registerOption, value, textValue, children, disabled],
    );
    React.useEffect(() => {
      optionsChanged();
      return optionsChanged;
    }, [optionsChanged, value, disabled]);

    const active = search.activeValue === value;
    const Comp: React.ElementType = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : "button"}
        role={OPTION_ROLE}
        tabIndex={-1}
        disabled={asChild ? undefined : disabled}
        className={clsx("dds-select__option", "dds-command__item", className)}
        onClick={(event: React.MouseEvent<HTMLButtonElement>) => {
          onClick?.(event);
          if (event.defaultPrevented) return;
          onSelect?.();
          setOpen(false);
        }}
        {...props}
        {...{ [VALUE_ATTR]: value }}
        // 입력의 aria-activedescendant가 가리키므로 id는 소비자 것보다 우선한다.
        id={search.optionId(value)}
        hidden={props.hidden || search.hidden.has(value)}
        aria-selected={active}
        data-active={active ? "" : undefined}
        {...(asChild && disabled && disabledChildProps)}
      >
        {children}
      </Comp>
    );
  },
);
CommandItem.displayName = "Command.Item";

export type CommandMetaProps = React.HTMLAttributes<HTMLSpanElement>;

/** 항목 끝의 흐린 글자나 `Kbd`. */
export const CommandMeta = React.forwardRef<HTMLSpanElement, CommandMetaProps>(({ className, ...props }, ref) => (
  <span ref={ref} className={clsx("dds-command__meta", className)} {...props} />
));
CommandMeta.displayName = "Command.Meta";

/**
 * compound: Command.Root/Trigger/Content/Group/Label/Item/Meta.
 * 창은 Dialog, 검색과 목록은 Select 검색의 것을 그대로 쓴다. 단축키는 앱이 건다.
 */
export const Command = {
  Root: CommandRoot,
  Trigger: CommandTrigger,
  Content: CommandContent,
  Group: CommandGroup,
  Label: CommandLabel,
  Item: CommandItem,
  Meta: CommandMeta,
};
