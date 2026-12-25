"use client";

import { useId, useState, useTransition } from "react";
import {
  deleteAccountAction,
  deleteEmailDataAction,
} from "@/app/(app)/settings/actions";
import { ConfirmDeleteDialog } from "@/components/forms/confirm-delete-dialog";
import { SettingRow } from "@/components/forms/setting-row";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Deletes what came from Gmail, or the whole account. */
export function DeleteControls({
  canDeleteAccount,
}: {
  canDeleteAccount: boolean;
}) {
  const [deletingEmail, setDeletingEmail] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  return (
    <>
      <SettingRow
        label="Email data"
        description="The senders, subjects and short previews Callback kept from Gmail, and the emails waiting for review. Applications and their history stay."
      >
        <Button variant="destructive" onClick={() => setDeletingEmail(true)}>
          Delete email data
        </Button>
      </SettingRow>
      {canDeleteAccount && (
        <SettingRow
          label="Your account"
          description="Your account and everything in it. Callback's access to Gmail is revoked."
        >
          <Button
            variant="destructive"
            onClick={() => setDeletingAccount(true)}
          >
            Delete account
          </Button>
        </SettingRow>
      )}

      <ConfirmDeleteDialog
        open={deletingEmail}
        onOpenChange={setDeletingEmail}
        title="Delete email data?"
        description="Stored email details and pending email reviews are deleted. Applications, their history and your Gmail connection stay; Callback only reads new mail from now on."
        confirmLabel="Delete email data"
        onConfirm={deleteEmailDataAction}
      />
      <DeleteAccountDialog
        open={deletingAccount}
        onOpenChange={setDeletingAccount}
      />
    </>
  );
}

function DeleteAccountDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const id = useId();
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startDeleting] = useTransition();
  const ready = confirmation.trim().toLowerCase() === "delete";

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!ready) return;
    startDeleting(async () => {
      // On success the action signs out and leaves the app.
      const result = await deleteAccountAction(confirmation);
      setError(result.error);
    });
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setConfirmation("");
        setError(null);
        onOpenChange(next);
      }}
    >
      <AlertDialogContent>
        <form onSubmit={submit} className="contents">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete your account?</AlertDialogTitle>
            <AlertDialogDescription>
              Your applications, their history, contacts, interviews, stored
              email details and settings are deleted for good, connected
              browsers are signed out and Gmail access is revoked.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor={id}>
              Type <span className="font-semibold">delete</span> to confirm
            </Label>
            <Input
              id={id}
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              autoComplete="off"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? `${id}-error` : undefined}
            />
            {error && (
              <p id={`${id}-error`} className="text-xs text-destructive">
                {error}
              </p>
            )}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <Button
              type="submit"
              variant="destructive"
              disabled={!ready || pending}
            >
              {pending ? "Deleting…" : "Delete account"}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
