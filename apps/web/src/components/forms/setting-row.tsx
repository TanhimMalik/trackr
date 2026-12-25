import { Label } from "@/components/ui/label";

/** One setting: what it does, and the control that changes it. */
export function SettingRow({
  label,
  htmlFor,
  description,
  children,
}: {
  label: string;
  /** The id of the control, when it takes a label. */
  htmlFor?: string;
  description?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t py-3 first:border-t-0 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1 basis-48 space-y-0.5">
        {htmlFor ? (
          <Label htmlFor={htmlFor} className="leading-normal">
            {label}
          </Label>
        ) : (
          <p className="font-medium">{label}</p>
        )}
        {description && (
          <p className="max-w-prose text-muted-foreground">{description}</p>
        )}
      </div>
      {children}
    </div>
  );
}
