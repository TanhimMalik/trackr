"use client";

import { ratio, type Funnel } from "@trackr/domain";
import { Ellipsis, Pencil, Send, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  addResumeAction,
  deleteResumeAction,
  putResumeInUseAction,
  renameResumeAction,
} from "@/app/(app)/settings/actions";
import { ConfirmDeleteDialog } from "@/components/forms/confirm-delete-dialog";
import { DialogForm, FormDialog } from "@/components/forms/form-dialog";
import { FormField } from "@/components/forms/form-field";
import { useFormAction } from "@/components/forms/use-form-action";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { formatPercent } from "@/lib/overview";
import type { Resume } from "@/server/services/resumes";

/** With fewer sent, a percentage would look surer than it is. */
const MIN_SENT_FOR_SHARE = 20;

type Results = Pick<Funnel, "applications" | "responses" | "interviews">;

const hasShare = ({ applications }: Results) =>
  applications >= MIN_SENT_FOR_SHARE;

export type SentResume = Resume & { results: Results };

/** The resumes the person sends, and how far each one got. */
export function SentResumes({
  resumes,
  unrecorded,
}: {
  resumes: SentResume[];
  /** Applications sent with no resume recorded. */
  unrecorded: Results;
}) {
  const [adding, setAdding] = useState(false);
  const all = [...resumes.map(({ results }) => results), unrecorded];
  const showShares = all.some(hasShare);

  return (
    <>
      {resumes.length > 0 && (
        <div className="mb-4">
          <table className="w-full tabular-nums">
            <thead className="border-b font-condensed text-xs text-muted-foreground">
              <tr className="h-8 *:font-medium">
                <th scope="col" className="text-left">
                  Resume
                </th>
                <th scope="col" className="w-10 text-right sm:w-24">
                  Sent
                </th>
                <th scope="col" className="w-19 text-right sm:w-32">
                  Heard back
                </th>
                <th scope="col" className="w-19 text-right sm:w-32">
                  Interviewed
                </th>
                <th scope="col" className="w-9">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y border-b">
              {resumes.map((resume) => (
                <ResumeRow
                  key={resume.id}
                  resume={resume}
                  showShares={showShares}
                />
              ))}
              {unrecorded.applications > 0 && (
                <tr className="h-9 text-muted-foreground">
                  <th scope="row" className="py-1.5 text-left font-normal">
                    Not recorded
                  </th>
                  <ResultCells results={unrecorded} showShares={showShares} />
                  <td />
                </tr>
              )}
            </tbody>
          </table>
          {!resumes.every(({ results }) => hasShare(results)) && (
            <p className="mt-2 text-xs text-muted-foreground">
              Percentages show from {MIN_SENT_FOR_SHARE} sent.
            </p>
          )}
        </div>
      )}
      <Button variant="outline" onClick={() => setAdding(true)}>
        Add resume
      </Button>
      <ResumeDialog open={adding} onOpenChange={setAdding} />
    </>
  );
}

function ResultCells({
  results,
  showShares,
}: {
  results: Results;
  /** Some row has percentages, so every row leaves room for them. */
  showShares: boolean;
}) {
  const { applications: sent, responses, interviews } = results;
  return (
    <>
      <td className="text-right">{sent}</td>
      {[responses, interviews].map((count, index) => (
        <td key={index} className="text-right">
          {count}
          {showShares && (
            <span className="inline-block w-8 font-condensed text-xs font-medium text-muted-foreground">
              {hasShare(results) && formatPercent(ratio(count, sent))}
            </span>
          )}
        </td>
      ))}
    </>
  );
}

function ResumeRow({
  resume,
  showShares,
}: {
  resume: SentResume;
  showShares: boolean;
}) {
  const { id, name, inUse, results } = resume;
  const [dialog, setDialog] = useState<"rename" | "delete" | null>(null);
  const [switching, startSwitch] = useTransition();
  const sent = results.applications;

  function use() {
    startSwitch(async () => {
      const result = await putResumeInUseAction(id);
      if (result?.ok) toast.success(result.message);
      else toast.error(result?.error ?? "Couldn't change it. Try again.");
    });
  }

  return (
    <tr className="h-9">
      <th
        scope="row"
        className="py-1.5 pr-3 text-left font-medium [overflow-wrap:anywhere]"
      >
        {name}{" "}
        {inUse && (
          <span className="font-condensed text-xs font-medium whitespace-nowrap text-muted-foreground sm:ml-1">
            In use
          </span>
        )}
      </th>
      <ResultCells results={results} showShares={showShares} />
      <td className="text-right">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              disabled={switching}
              aria-label={`Actions for ${name}`}
            >
              <Ellipsis />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            {!inUse && (
              <DropdownMenuItem onSelect={use}>
                <Send />
                Use for new applications
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={() => setDialog("rename")}>
              <Pencil />
              Rename
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => setDialog("delete")}
            >
              <Trash2 />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <ResumeDialog
          open={dialog === "rename"}
          onOpenChange={(open) => setDialog(open ? "rename" : null)}
          resume={resume}
        />
        <ConfirmDeleteDialog
          open={dialog === "delete"}
          onOpenChange={(open) => setDialog(open ? "delete" : null)}
          title={`Delete ${name}?`}
          description={[
            sent > 0
              ? `${sent === 1 ? "The application" : `The ${sent} applications`} sent with it will show no resume.`
              : "No application was sent with it.",
            inUse &&
              "New applications won't record one until you put another in use.",
          ]
            .filter(Boolean)
            .join(" ")}
          onConfirm={() => deleteResumeAction(id)}
        />
      </td>
    </tr>
  );
}

function ResumeDialog({
  open,
  onOpenChange,
  resume,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The one to rename; none adds one. */
  resume?: Resume;
}) {
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={resume ? "Rename resume" : "Add resume"}
    >
      <ResumeForm resume={resume} onClose={() => onOpenChange(false)} />
    </FormDialog>
  );
}

function ResumeForm({
  resume,
  onClose,
}: {
  resume?: Resume;
  onClose: () => void;
}) {
  const { onSubmit, pending, errors, formError } = useFormAction(
    resume ? renameResumeAction.bind(null, resume.id) : addResumeAction,
    {
      onSuccess: (result) => {
        toast.success(result.message);
        onClose();
      },
    },
  );

  return (
    <DialogForm
      onSubmit={onSubmit}
      onCancel={onClose}
      submitLabel={resume ? "Save" : "Add resume"}
      pendingLabel={resume ? "Saving…" : "Adding…"}
      pending={pending}
      formError={formError}
    >
      <FormField label="Name" error={errors.name} className="sm:col-span-2">
        {(control) => (
          <Input
            {...control}
            name="name"
            autoComplete="off"
            autoFocus
            maxLength={60}
            placeholder="Backend"
            defaultValue={resume?.name}
          />
        )}
      </FormField>
    </DialogForm>
  );
}
