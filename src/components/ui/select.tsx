import * as React from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";

export interface OptionProps<T extends string = string> {
  value: T;
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
}

export function Option<T extends string = string>(
  _props: OptionProps<T>
): React.ReactElement | null {
  return null;
}
Option.displayName = "Option";

interface SelectItem<T extends string = string> {
  value: T;
  label: React.ReactNode;
  disabled?: boolean;
  className?: string;
}

function collectOptions<T extends string>(
  children: React.ReactNode,
  acc: SelectItem<T>[] = []
): SelectItem<T>[] {
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    if (child.type === React.Fragment) {
      const fragProps = child.props as { children?: React.ReactNode };
      collectOptions(fragProps.children, acc);
      return;
    }
    if (child.type === Option) {
      const p = child.props as OptionProps<T>;
      acc.push({
        value: p.value,
        label: p.children,
        disabled: p.disabled,
        className: p.className,
      });
    }
  });
  return acc;
}

interface MenuCoords {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  openUpward: boolean;
}

export interface SelectProps<T extends string = string> {
  id?: string;
  name?: string;
  value: T;
  onChange: (value: T) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  menuClassName?: string;
  "aria-label"?: string;
  children: React.ReactNode;
}

/**
 * Custom accessible Select + Option dropdown styled for the glassmorphic UI.
 * Renders its listbox in a portal so it is never clipped inside scrollable modals.
 */
export function Select<T extends string = string>({
  id,
  name,
  value,
  onChange,
  placeholder = "Select an option",
  disabled = false,
  className,
  menuClassName,
  "aria-label": ariaLabel,
  children,
}: SelectProps<T>) {
  const [open, setOpen] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(-1);
  const [coords, setCoords] = React.useState<MenuCoords | null>(null);

  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);
  const listboxId = React.useId();

  const items = React.useMemo(() => collectOptions<T>(children), [children]);
  const selectedItem = items.find((item) => item.value === value);

  const updatePosition = React.useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUpward = spaceBelow < 220 && spaceAbove > spaceBelow;

    setCoords({
      left: rect.left,
      width: rect.width,
      top: openUpward ? undefined : rect.bottom + 6,
      bottom: openUpward ? window.innerHeight - rect.top + 6 : undefined,
      openUpward,
    });
  }, []);

  const findNextEnabled = React.useCallback(
    (start: number, step: 1 | -1): number => {
      if (items.length === 0) return -1;
      for (let i = 0; i < items.length; i++) {
        const idx = (start + step * i + items.length) % items.length;
        if (!items[idx]?.disabled) return idx;
      }
      return -1;
    },
    [items]
  );

  const openMenu = React.useCallback(() => {
    if (disabled || items.length === 0) return;
    updatePosition();
    const currentIdx = items.findIndex((i) => i.value === value && !i.disabled);
    setActiveIndex(currentIdx >= 0 ? currentIdx : findNextEnabled(0, 1));
    setOpen(true);
  }, [disabled, items, value, updatePosition, findNextEnabled]);

  const closeMenu = React.useCallback((restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  const selectItem = React.useCallback(
    (item: SelectItem<T>) => {
      if (item.disabled) return;
      onChange(item.value);
      closeMenu(true);
    },
    [onChange, closeMenu]
  );

  React.useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      closeMenu(false);
    };

    const handleViewportChange = () => updatePosition();

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("scroll", handleViewportChange, true);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("scroll", handleViewportChange, true);
    };
  }, [open, updatePosition, closeMenu]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;

    if (!open) {
      if (
        e.key === "ArrowDown" ||
        e.key === "ArrowUp" ||
        e.key === "Enter" ||
        e.key === " "
      ) {
        e.preventDefault();
        openMenu();
      }
      return;
    }

    switch (e.key) {
      case "Escape":
        e.preventDefault();
        closeMenu(true);
        break;
      case "Tab":
        closeMenu(false);
        break;
      case "ArrowDown":
        e.preventDefault();
        setActiveIndex((prev) => findNextEnabled(prev + 1, 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        setActiveIndex((prev) =>
          findNextEnabled((prev <= 0 ? items.length : prev) - 1, -1)
        );
        break;
      case "Home":
        e.preventDefault();
        setActiveIndex(findNextEnabled(0, 1));
        break;
      case "End":
        e.preventDefault();
        setActiveIndex(findNextEnabled(items.length - 1, -1));
        break;
      case "Enter":
      case " ": {
        e.preventDefault();
        const chosen = items[activeIndex];
        if (chosen) selectItem(chosen);
        break;
      }
    }
  };

  return (
    <>
      {name && <input type="hidden" name={name} value={value} />}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => (open ? closeMenu(false) : openMenu())}
        onKeyDown={handleKeyDown}
        className={cn(
          "flex h-10 w-full items-center justify-between gap-2 rounded-md border border-input bg-background/60 px-3 py-2 text-left text-sm text-foreground transition-colors",
          "hover:bg-background/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/70",
          "disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer",
          className
        )}
      >
        <span
          className={cn(
            "truncate",
            !selectedItem && "text-muted-foreground"
          )}
        >
          {selectedItem ? selectedItem.label : placeholder}
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-150",
            open && "rotate-180 text-blue-400"
          )}
        />
      </button>

      {open &&
        coords &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            style={{
              position: "fixed",
              left: coords.left,
              width: coords.width,
              top: coords.top,
              bottom: coords.bottom,
            }}
            className={cn(
              "z-[60] max-h-60 overflow-y-auto rounded-xl border border-border bg-popover/95 p-1 text-popover-foreground shadow-2xl backdrop-blur-xl",
              "animate-in fade-in-0 zoom-in-95 duration-100",
              menuClassName
            )}
          >
            {items.map((item, idx) => {
              const isSelected = item.value === value;
              const isHighlighted = idx === activeIndex;
              return (
                <button
                  key={item.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={item.disabled}
                  disabled={item.disabled}
                  onMouseEnter={() => !item.disabled && setActiveIndex(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectItem(item);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors cursor-pointer",
                    isSelected
                      ? "bg-blue-500/15 font-medium text-blue-500 dark:text-blue-400"
                      : isHighlighted
                        ? "bg-accent text-accent-foreground"
                        : "text-popover-foreground hover:bg-accent/70",
                    item.disabled && "cursor-not-allowed opacity-45",
                    item.className
                  )}
                >
                  <span className="truncate">{item.label}</span>
                  {isSelected && (
                    <Check className="h-3.5 w-3.5 shrink-0 text-blue-500 dark:text-blue-400" />
                  )}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
}

