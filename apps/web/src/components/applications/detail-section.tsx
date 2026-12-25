/** One titled part of an application's detail, ruled off from the one above. */
export function DetailSection({
  id,
  title,
  action,
  children,
}: {
  /** Used to label the section by its heading. */
  id: string;
  title: string;
  action?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <section
      aria-labelledby={`${id}-heading`}
      className="flex flex-col gap-2 border-t py-3"
    >
      <div className="flex min-h-7 items-center justify-between gap-3">
        <h2 id={`${id}-heading`} className="font-semibold">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Something about this application that needs the person, and the way to do it. */
export function DetailNotice({
  action,
  children,
}: {
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-11 items-center gap-3 border-t py-2">
      <p className="min-w-0 flex-1">{children}</p>
      {action}
    </div>
  );
}
