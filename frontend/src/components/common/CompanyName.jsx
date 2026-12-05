import { isCompanyCountryDisabledCategory } from "@/lib/leadgen/validation";
import { cn } from "@/lib/utils";

/**
 * Renders a lead's company/entity name, or a subtle muted indicator when
 * company fields are inactive or omitted (e.g. Student / Health insurance leads).
 */
export function CompanyName({ lead, className }) {
  const company = String(lead?.company ?? "").trim();
  if (company) {
    return <span className={className}>{company}</span>;
  }
  const isDisabledCategory = isCompanyCountryDisabledCategory(lead?.category);
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md bg-muted/70 px-2 py-0.5 text-[11px] font-medium text-muted-foreground whitespace-nowrap",
        className,
      )}
      title={
        isDisabledCategory
          ? "Company field is inactive for this category"
          : "No company provided"
      }
    >
      {isDisabledCategory ? "Individual · N/A" : "N/A"}
    </span>
  );
}
