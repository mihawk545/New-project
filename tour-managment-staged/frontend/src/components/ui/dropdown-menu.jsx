import { cloneElement, createContext, isValidElement, useContext, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const DropdownContext = createContext(null);

function cloneWithClick(child, onClick) {
  if (!isValidElement(child)) return child;
  return cloneElement(child, {
    onClick: (event) => {
      child.props?.onClick?.(event);
      onClick(event);
    },
  });
}

export function DropdownMenu({ children }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  // There's no backdrop behind this menu (unlike Dialog/Sheet), so without
  // this listener clicking anywhere outside it — other than the trigger or
  // a menu item — left it stuck open indefinitely.
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [open]);

  return (
    <DropdownContext.Provider value={{ open, setOpen }}>
      <div ref={rootRef} className="relative inline-block">{children}</div>
    </DropdownContext.Provider>
  );
}

export function DropdownMenuTrigger({ asChild, children }) {
  const ctx = useContext(DropdownContext);
  if (asChild) return cloneWithClick(children, () => ctx?.setOpen((current) => !current));
  return (
    <button type="button" onClick={() => ctx?.setOpen((current) => !current)}>
      {children}
    </button>
  );
}

export function DropdownMenuContent({ align = "end", className, ...props }) {
  const ctx = useContext(DropdownContext);
  if (!ctx?.open) return null;
  return (
    <div
      className={cn(
        "absolute z-50 mt-2 min-w-40 rounded-md border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-800 dark:bg-slate-900",
        align === "end" ? "right-0" : "left-0",
        className,
      )}
      {...props}
    />
  );
}

export function DropdownMenuItem({ className, onClick, ...props }) {
  const ctx = useContext(DropdownContext);
  return (
    <button
      type="button"
      className={cn("flex w-full items-center rounded-sm px-2 py-1.5 text-left text-sm hover:bg-muted", className)}
      onClick={(event) => {
        onClick?.(event);
        ctx?.setOpen(false);
      }}
      {...props}
    />
  );
}

export function DropdownMenuLabel({ className, ...props }) {
  return <div className={cn("px-2 py-1.5 text-sm font-semibold", className)} {...props} />;
}

export function DropdownMenuSeparator({ className, ...props }) {
  return <div className={cn("my-1 h-px bg-muted", className)} {...props} />;
}