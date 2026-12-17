import { usePwa } from '@kestack/kabuki/react/pwa';
import { type ReactNode, useState } from 'react';
import {
  Toaster,
  createToaster,
} from '../../../../ui/components/toast/index.ts';
import { useUpdateToast } from './update-toast.js';

/**
 * A toast that stays while an update is ready; accepting applies it.
 *
 * Draws its own toast region, so it does not need the app's `Toaster`.
 */
export const UpdatePrompt = (props: {
  readonly message?: string;
  readonly acceptLabel?: string;
}): ReactNode => {
  const { status, applyUpdate } = usePwa();
  const [toaster] = useState(() => createToaster());
  useUpdateToast(
    toaster,
    status,
    {
      message: props.message ?? 'A new version is available.',
      acceptLabel: props.acceptLabel ?? 'Reload',
    },
    applyUpdate,
  );
  return <Toaster toaster={toaster} />;
};
