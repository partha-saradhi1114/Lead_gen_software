import { Briefcase } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

/**
 * Displays assigned BDE badges cleanly: shows up to `maxInline` badges inline,
 * and collapses larger lists into `+(N) more` with an interactive popover list.
 */
export function AssignedBdesCell({
  assignees = [],
  hasFallbackAssigned = false,
  tone = "blue",
  maxInline = 3,
  showIcon = true,
  emptyLabel = "Unassigned",
}) {
  const list = Array.isArray(assignees) ? assignees.filter(Boolean) : [];
  const badgeProps =
    tone === "secondary"
      ? { variant: "secondary", className: "text-[10px]" }
      : {
          variant: "outline",
          className: "gap-1 border-blue-200 bg-blue-50 text-blue-700",
        };

  if (list.length === 0) {
    if (hasFallbackAssigned) {
      return (
        <Badge {...badgeProps}>
          {showIcon && tone !== "secondary" && <Briefcase className="size-3" />}
          Assigned
        </Badge>
      );
    }
    return tone === "secondary" ? (
      <Badge variant="secondary" className="text-[10px]">
        {emptyLabel}
      </Badge>
    ) : (
      <span className="rounded bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
        {emptyLabel}
      </span>
    );
  }

  const visibleCount = list.length <= maxInline ? list.length : Math.max(1, maxInline - 1);
  const visible = list.slice(0, visibleCount);
  const remaining = list.length - visible.length;

  return (
    <div
      className="flex flex-wrap items-center gap-1"
      title={list.join(", ")}
    >
      {visible.map((name) => (
        <Badge key={name} {...badgeProps}>
          {showIcon && tone !== "secondary" && <Briefcase className="size-3" />}
          {name}
        </Badge>
      ))}
      {remaining > 0 && (
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50/80 px-2 py-0.5 text-[10px] font-semibold text-blue-700 hover:bg-blue-100 transition-colors cursor-pointer"
              aria-label={`View all ${list.length} assigned BDEs`}
            >
              +{remaining} more
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-60 p-3">
            <div className="mb-2 text-[11px] font-semibold text-muted-foreground">
              Assigned BDEs ({list.length})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {list.map((name) => (
                <Badge key={name} {...badgeProps}>
                  {showIcon && tone !== "secondary" && (
                    <Briefcase className="size-3" />
                  )}
                  {name}
                </Badge>
              ))}
            </div>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}
