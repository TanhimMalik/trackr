"use client";

import {
  APPLICATION_SOURCE_LABELS,
  APPLICATION_SOURCES,
  APPLICATION_STATUS_LABELS,
  EMPLOYMENT_TYPE_LABELS,
  EMPLOYMENT_TYPES,
  SOURCE_PLATFORM_LABELS,
  SOURCE_PLATFORMS,
} from "@trackr/domain";
import { useActionState, useState, useTransition } from "react";
import { toast } from "sonner";
import type { ApplicationFormState } from "@/app/(app)/applications/actions";
import { FormField } from "@/components/forms/form-field";
import { optionsFrom, SelectField } from "@/components/forms/select-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { Textarea } from "@/components/ui/textarea";
import {
  appliedDateToIso,
  localDateInputValue,
  NO_SELECTION,
} from "@/lib/applications/form-data";
import { SELECTABLE_STATUSES } from "@/lib/applications/input";
import { useResumes } from "./resumes-context";

/** Kept behind "More details" when adding; most jobs only need the rest. */
const DETAIL_FIELDS = [
  "companyWebsite",
  "location",
  "employmentType",
  "salaryMin",
  "salaryMax",
  "salaryCurrency",
  "source",
  "sourcePlatform",
  "jobDescription",
  "notes",
];

const CURRENCIES = ["USD", "CAD", "EUR", "GBP", "AUD", "INR"];

/** The editable fields of an existing application, used to prefill the edit form. */
export type ApplicationFormDefaults = {
  companyName: string;
  companyDomain: string | null;
  jobTitle: string;
  jobUrl: string | null;
  location: string | null;
  employmentType: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  source: string | null;
  sourcePlatform: string | null;
  /** Absent: the form leaves the description as it is. */
  jobDescription?: string | null;
  notes: string | null;
  resumeVersionId: string | null;
};

export function ApplicationForm({
  mode,
  defaults,
  action,
  onDone,
  onCancel,
}: {
  mode: "create" | "edit";
  defaults?: ApplicationFormDefaults;
  action: (
    state: ApplicationFormState,
    formData: FormData,
  ) => Promise<ApplicationFormState>;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [state, dispatch, pending] = useActionState<
    ApplicationFormState,
    FormData
  >(async (previous, formData) => {
    const result = await action(previous, formData);
    if (result?.ok) {
      toast.success(result.message);
      onDone();
    }
    return result;
  }, null);
  const [, startTransition] = useTransition();
  const [status, setStatus] = useState("APPLIED");
  const resumes = useResumes();
  // A job that is only saved hasn't been sent with one yet.
  const showResume =
    resumes.length > 0 && (mode === "edit" || status !== "SAVED");
  const fullRow = "sm:col-span-2";
  const [showDetails, setShowDetails] = useState(false);
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  const today = localDateInputValue(new Date());

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    // Submitting manually keeps typed values when validation fails; a form
    // action would reset the fields.
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const appliedAt = appliedDateToIso(
      formData.get("appliedDate") as string | null,
    );
    formData.delete("appliedDate");
    if (appliedAt) formData.set("appliedAt", appliedAt);
    startTransition(() => dispatch(formData));
  }

  const currencyOptions = [
    ...new Set([...CURRENCIES, defaults?.salaryCurrency ?? "USD"]),
  ].map((code) => ({ value: code, label: code }));

  const details = (
    <>
      <FormField
        label="Company website"
        error={errors.companyWebsite}
        hint="Used for the company logo, e.g. stripe.com"
        className={mode === "create" || showResume ? fullRow : undefined}
      >
        {(control) => (
          <Input
            {...control}
            name="companyWebsite"
            placeholder="stripe.com"
            defaultValue={defaults?.companyDomain ?? ""}
          />
        )}
      </FormField>

      <FormField label="Location" error={errors.location}>
        {(control) => (
          <Input
            {...control}
            name="location"
            placeholder="Remote, New York…"
            defaultValue={defaults?.location ?? ""}
          />
        )}
      </FormField>
      <SelectField
        label="Employment type"
        name="employmentType"
        defaultValue={defaults?.employmentType ?? NO_SELECTION}
        error={errors.employmentType}
        options={[
          { value: NO_SELECTION, label: "Not specified" },
          ...optionsFrom(EMPLOYMENT_TYPES, EMPLOYMENT_TYPE_LABELS),
        ]}
      />

      <div className="grid grid-cols-[1fr_1fr_6rem] gap-3 sm:col-span-2">
        <FormField label="Salary from" error={errors.salaryMin}>
          {(control) => (
            <Input
              {...control}
              name="salaryMin"
              inputMode="numeric"
              placeholder="120k"
              defaultValue={defaults?.salaryMin ?? ""}
            />
          )}
        </FormField>
        <FormField label="Salary to" error={errors.salaryMax}>
          {(control) => (
            <Input
              {...control}
              name="salaryMax"
              inputMode="numeric"
              placeholder="150k"
              defaultValue={defaults?.salaryMax ?? ""}
            />
          )}
        </FormField>
        <SelectField
          label="Currency"
          name="salaryCurrency"
          defaultValue={defaults?.salaryCurrency ?? "USD"}
          error={errors.salaryCurrency}
          options={currencyOptions}
        />
      </div>

      <SelectField
        label="Found through"
        name="source"
        defaultValue={defaults?.source ?? NO_SELECTION}
        error={errors.source}
        options={[
          { value: NO_SELECTION, label: "Not specified" },
          ...optionsFrom(APPLICATION_SOURCES, APPLICATION_SOURCE_LABELS),
        ]}
      />
      <SelectField
        label="Application site"
        name="sourcePlatform"
        defaultValue={defaults?.sourcePlatform ?? NO_SELECTION}
        error={errors.sourcePlatform}
        options={[
          { value: NO_SELECTION, label: "Detect from job link" },
          ...optionsFrom(SOURCE_PLATFORMS, SOURCE_PLATFORM_LABELS),
        ]}
      />

      {(mode === "create" || defaults?.jobDescription !== undefined) && (
        <FormField
          label="Job description"
          hint="Paste the posting to see how well it fits your resume."
          error={errors.jobDescription}
          className="sm:col-span-2"
        >
          {(control) => (
            <Textarea
              {...control}
              name="jobDescription"
              rows={4}
              maxLength={50_000}
              defaultValue={defaults?.jobDescription ?? ""}
            />
          )}
        </FormField>
      )}

      <FormField label="Notes" error={errors.notes} className="sm:col-span-2">
        {(control) => (
          <Textarea
            {...control}
            name="notes"
            rows={3}
            defaultValue={defaults?.notes ?? ""}
          />
        )}
      </FormField>
    </>
  );

  return (
    <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-col">
      <div className="grid gap-4 overflow-y-auto px-5 py-4 sm:grid-cols-2">
        {state && !state.ok && state.error && (
          <Notice className="sm:col-span-2">{state.error}</Notice>
        )}

        <FormField label="Company" error={errors.companyName}>
          {(control) => (
            <Input
              {...control}
              name="companyName"
              defaultValue={defaults?.companyName}
              autoComplete="organization"
              autoFocus
            />
          )}
        </FormField>
        <FormField label="Role" error={errors.jobTitle}>
          {(control) => (
            <Input
              {...control}
              name="jobTitle"
              defaultValue={defaults?.jobTitle}
              autoComplete="organization-title"
            />
          )}
        </FormField>

        {mode === "create" && (
          <>
            <SelectField
              label="Stage"
              name="status"
              defaultValue={status}
              onValueChange={setStatus}
              error={errors.status}
              options={SELECTABLE_STATUSES.map((value) => ({
                value,
                label: APPLICATION_STATUS_LABELS[value],
              }))}
            />
            {status !== "SAVED" && (
              <FormField label="Applied on" error={errors.appliedAt}>
                {(control) => (
                  <Input
                    {...control}
                    type="date"
                    name="appliedDate"
                    defaultValue={today}
                    max={today}
                  />
                )}
              </FormField>
            )}
          </>
        )}

        <FormField
          label="Job link"
          error={errors.jobUrl}
          className={mode === "create" && !showResume ? fullRow : undefined}
        >
          {(control) => (
            <Input
              {...control}
              type="url"
              name="jobUrl"
              placeholder="https://"
              defaultValue={defaults?.jobUrl ?? ""}
            />
          )}
        </FormField>
        {showResume && (
          <SelectField
            label="Resume"
            name="resumeVersionId"
            defaultValue={
              (mode === "create"
                ? resumes.find(({ inUse }) => inUse)?.id
                : defaults?.resumeVersionId) ?? NO_SELECTION
            }
            error={errors.resumeVersionId}
            options={[
              { value: NO_SELECTION, label: "Not recorded" },
              ...resumes.map(({ id, name }) => ({ value: id, label: name })),
            ]}
          />
        )}
        {mode === "edit" ? (
          details
        ) : (
          <details
            open={showDetails || DETAIL_FIELDS.some((name) => errors[name])}
            onToggle={(event) => setShowDetails(event.currentTarget.open)}
            className="sm:col-span-2"
          >
            <summary className="w-fit cursor-pointer rounded-sm font-medium outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
              More details
            </summary>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">{details}</div>
          </details>
        )}
      </div>

      <div className="flex justify-end gap-2 border-t px-5 py-3">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {mode === "create"
            ? pending
              ? "Adding…"
              : "Add application"
            : pending
              ? "Saving…"
              : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
