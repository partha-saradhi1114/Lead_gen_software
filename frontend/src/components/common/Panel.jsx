import { useInRouterContext, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";

function InteractivePanel({ to, className, children, ...props }) {
  const navigate = useNavigate();
  return (
    <section
      role="link"
      tabIndex={0}
      onClick={(e) => {
        if (
          e.target.closest(
            'button, a, [role="tab"], [role="dialog"], input, select, textarea',
          )
        ) {
          return;
        }
        navigate(to);
      }}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          navigate(to);
        }
      }}
      className={cn(
        "panel flex min-w-0 max-w-full flex-col cursor-pointer transition-all hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
        className,
      )}
      {...props}
    >
      {children}
    </section>
  );
}

export function Panel({ className, children, to, ...props }) {
  const inRouter = useInRouterContext();
  if (to && inRouter) {
    return (
      <InteractivePanel to={to} className={className} {...props}>
        {children}
      </InteractivePanel>
    );
  }
  return (
    <section
      className={cn("panel flex min-w-0 max-w-full flex-col", className)}
      {...props}
    >
      {children}
    </section>
  );
}

export function PanelHeader({ title, subtitle, icon, actions, className }) {
  return (
    <div
      className={cn("flex items-center gap-2.5 px-4 pb-2 pt-3.5", className)}
    >
      {icon && <div className="hidden shrink-0 sm:block">{icon}</div>}
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-[14px] font-semibold leading-tight">
          {title}
        </h2>
        {subtitle && (
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {subtitle}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex shrink-0 items-center gap-2">{actions}</div>
      )}
    </div>
  );
}
