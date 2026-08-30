import { createContext, useContext } from "react";
import { cn } from "@/lib/utils";

const SheetContext = createContext(null);

export function Sheet({ open = false, onOpenChange = () => {}, children }) {
  return <SheetContext.Provider value={{ open, onOpenChange }}>{children}</SheetContext.Provider>;
}

export function SheetContent({ className, children, ...props }) {
  const ctx = useContext(SheetContext);
  if (!ctx?.open) return null;
  return (
    <div className="fixed inset-0 z-50">
      <button
        type="button"
        aria-label="Close drawer"
        className="absolute inset-0 bg-slate-950/55"
        onClick={() => ctx.onOpenChange(false)}
      />
      <aside
        className={cn(
          "absolute inset-y-0 right-0 w-full max-w-md overflow-y-auto border-l border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900",
          className,
        )}
        {...props}
      >
        {children}
      </aside>
    </div>
  );
}

export function SheetHeader({ className, ...props }) {
  return <div className={cn("space-y-1.5", className)} {...props} />;
}

export function SheetTitle({ className, ...props }) {
  return <h2 className={cn("text-lg font-semibold leading-none tracking-tight", className)} {...props} />;
}
