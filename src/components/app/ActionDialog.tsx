import * as React from 'react';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

/** A small dialog for actions that need input. `onConfirm` returns true when the action succeeded, so the dialog closes only then. */
export function ActionDialog({ trigger, title, description, confirmLabel, confirmVariant = 'primary', onConfirm, children, disabled, testid, wide }: {
  trigger: (open: () => void) => React.ReactNode; title: string; description?: React.ReactNode; confirmLabel: string;
  confirmVariant?: 'primary' | 'danger' | 'accent'; onConfirm: () => boolean; children?: React.ReactNode; disabled?: boolean; testid?: string; wide?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      {trigger(() => setOpen(true))}
      <Dialog open={open} onOpenChange={setOpen} title={title} description={description} wide={wide}
        footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button variant={confirmVariant} disabled={disabled} data-testid={testid ? `${testid}-confirm` : undefined} onClick={() => { if (onConfirm()) setOpen(false); }}>{confirmLabel}</Button></>}>
        {children}
      </Dialog>
    </>
  );
}
