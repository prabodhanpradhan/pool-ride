import { useEffect, useState } from 'react';
import { Dialog } from '../../components/ui/Dialog';
import { Alert } from '../../components/ui/Feedback';
import { Field } from '../../components/ui/Field';

type ReasonDialogProps = {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  pending: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (reason: string) => void;
};

/** Asks for the reason that the API stores in the audit log. */
export function ReasonDialog({ open, title, description, confirmLabel, pending, error, onClose, onConfirm }: ReasonDialogProps) {
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (open) setReason('');
  }, [open]);

  return (
    <Dialog
      open={open}
      title={title}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={pending}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn--danger"
            disabled={pending || reason.trim().length < 3}
            onClick={() => onConfirm(reason.trim())}
          >
            {pending ? 'Saving…' : confirmLabel}
          </button>
        </>
      }
    >
      <p className="muted">{description}</p>
      {error && <Alert tone="error">{error}</Alert>}
      <Field label="Reason" hint="At least 3 characters. This is kept in the audit log.">
        {(aria) => (
          <textarea
            className="input"
            rows={3}
            maxLength={500}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            {...aria}
          />
        )}
      </Field>
    </Dialog>
  );
}
