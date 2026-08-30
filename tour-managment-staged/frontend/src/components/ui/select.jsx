import { Children, isValidElement } from "react";
import { cn } from "@/lib/utils";

function collect(children, acc = { options: [], className: "", testid: undefined, placeholder: undefined }) {
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    if (child.type?.displayName === "SelectTrigger") {
      acc.className = child.props.className || "";
      acc.testid = child.props["data-testid"];
    }
    if (child.type?.displayName === "SelectValue") {
      acc.placeholder = child.props.placeholder;
    }
    if (child.type?.displayName === "SelectItem") {
      acc.options.push({ value: String(child.props.value), label: child.props.children });
    }
    if (child.props?.children) collect(child.props.children, acc);
  });
  return acc;
}

export function Select({ value, onValueChange, children, disabled }) {
  const meta = collect(children);
  const normalizedValue = value === undefined || value === null ? "" : String(value);
  return (
    <select
      value={normalizedValue}
      onChange={(event) => onValueChange?.(event.target.value)}
      disabled={disabled}
      data-testid={meta.testid}
      className={cn(
        "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
        meta.className,
      )}
    >
      {meta.placeholder && (
        <option value="" disabled>
          {meta.placeholder}
        </option>
      )}
      {meta.options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

export function SelectTrigger() {
  return null;
}
SelectTrigger.displayName = "SelectTrigger";

export function SelectValue() {
  return null;
}
SelectValue.displayName = "SelectValue";

export function SelectContent({ children }) {
  return children;
}
SelectContent.displayName = "SelectContent";

export function SelectItem() {
  return null;
}
SelectItem.displayName = "SelectItem";
