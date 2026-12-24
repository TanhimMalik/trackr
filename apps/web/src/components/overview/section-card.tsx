import { cn } from "@/lib/utils";

/** A titled panel on the Overview. */
export function SectionCard({
  id,
  title,
  action,
  children,
  className,
}: {
  /** Used to label the section by its heading. */
  id: string;
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-labelledby={id}
      className={cn("flex min-w-0 flex-col rounded-md bg-card", className)}
    >
      <header className="flex min-h-12 items-center justify-between gap-3 px-4 pt-3 pb-2">
        <h2 id={id} className="font-semibold">
          {title}
        </h2>
        {action}
      </header>
      <div className="flex flex-1 flex-col px-4 pb-4">{children}</div>
    </section>
  );
}
