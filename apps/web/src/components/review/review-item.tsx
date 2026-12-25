/** One question: what Callback found on the left, the answers on the right. */
export function ReviewItem({
  question,
  headingRef,
  evidence,
  children,
}: {
  question: string;
  headingRef: React.Ref<HTMLHeadingElement>;
  evidence: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <article className="grid gap-x-12 gap-y-4 py-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)]">
      <div className="min-w-0 space-y-1.5">
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="w-fit rounded-sm text-base font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {question}
        </h2>
        {evidence}
      </div>
      <div className="flex min-w-0 flex-col gap-3">{children}</div>
    </article>
  );
}
