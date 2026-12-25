/** A white sheet of titled sections, for pages where things are set up. */
export function PageSections({ children }: { children: React.ReactNode }) {
  return (
    <div className="divide-y rounded-md bg-card px-4 sm:px-6">{children}</div>
  );
}

/** What a section is about on the left, what can be done there on the right. */
export function PageSection({
  id,
  title,
  description,
  children,
}: {
  /** Used to label the section by its heading. */
  id: string;
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-labelledby={`${id}-heading`}
      className="grid gap-x-12 gap-y-4 py-6 lg:grid-cols-[18rem_minmax(0,52rem)]"
    >
      <div className="space-y-1">
        <h2 id={`${id}-heading`} className="text-base font-semibold">
          {title}
        </h2>
        {description && (
          <div className="space-y-2 text-muted-foreground max-lg:max-w-prose">
            {description}
          </div>
        )}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

/** A smaller part of a section, ruled off from the one above. */
export function SubSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="mt-5 border-t pt-4">
      <h3 className="font-semibold">{title}</h3>
      {description && (
        <p className="max-w-prose text-muted-foreground">{description}</p>
      )}
      <div className="mt-3">{children}</div>
    </div>
  );
}
