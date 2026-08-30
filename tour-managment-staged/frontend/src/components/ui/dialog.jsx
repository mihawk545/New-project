import { cloneElement, createContext, isValidElement, useContext } from "react";
import { cn } from "@/lib/utils";

const DialogContext = createContext(null);

export function Dialog({ open = false, onOpenChange = () => {}, children }) {
  return <DialogContext.Provider value={{ open, onOpenChange }}>{children}</DialogContext.Provider>;
}

export function DialogTrigger({ asChild, children }) {
  const ctx = useContext(DialogContext);
  if (asChild && isValidElement(children)) {
    return cloneElement(children, {
      onClick: (event) => {
        children.props?.onClick?.(event);
        ctx?.onOpenChange(true);
      },
    });
  }
  return (
    <button type="button" onClick={() => ctx?.onOpenChange(true)}>
      {children}
    </button>
  );
}

export function DialogContent({ className, children, ...props }) {
  const ctx = useContext(DialogContext);
  if (!ctx?.open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <button
        type="button"
        aria-label="Close dialog"
        className="absolute inset-0 bg-slate-950/55"
        onClick={() => ctx.onOpenChange(false)}
      />
      <div
        className={cn(
          "relative z-10 w-full max-w-lg rounded-lg border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900",
          className,
        )}
        {...props}
      >
        {children}
      </div>
    </div>
  );
}

export function DialogHeader({ className, ...props }) {
  return <div className={cn("mb-4 space-y-1.5", className)} {...props} />;
}

export function DialogTitle({ className, ...props }) {
  return <h2 className={cn("text-lg font-semibold leading-none tracking-tight", className)} {...props} />;
}
