import { Dialog } from '../dialog/index.ts';
import type {
  DialogActionsProps,
  DialogContentProps,
  DialogDescriptionProps,
  DialogProps,
  DialogTitleProps,
} from '../dialog/index.ts';

/*
 * A drawer: a sheet that rises from the bottom of a phone, within thumb
 * reach, and that a swipe down closes. It is a phone's shape only. On
 * anything larger there is no drawer: the same task shows as a Dialog, a
 * box in the middle of the screen.
 *
 * So a Drawer is a Dialog that is always a drawer on a phone, the same
 * as `<Dialog phone="drawer">`, under the name that says what it is for.
 * It draws with Dialog's classes and has Dialog's parts under its own
 * names, so it keeps no styles of its own. A phone is a touch screen no
 * wider than 640px.
 */

export type DrawerProps = Omit<DialogProps, 'phone'>;

/** Holds the trigger and the drawer: a sheet on a phone, a dialog elsewhere. */
export function Drawer(props: DrawerProps) {
  return <Dialog {...props} phone="drawer" />;
}

export type DrawerContentProps = DialogContentProps;
export type DrawerTitleProps = DialogTitleProps;
export type DrawerDescriptionProps = DialogDescriptionProps;
export type DrawerActionsProps = DialogActionsProps;

// Dialog's parts, under a drawer's names.
export {
  DialogActions as DrawerActions,
  DialogClose as DrawerClose,
  DialogContent as DrawerContent,
  DialogDescription as DrawerDescription,
  DialogTitle as DrawerTitle,
  DialogTrigger as DrawerTrigger,
} from '../dialog/index.ts';
