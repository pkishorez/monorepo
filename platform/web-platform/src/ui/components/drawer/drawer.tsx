import { Dialog } from '../dialog/index.ts';
import type {
  DialogActionsProps,
  DialogContentProps,
  DialogDescriptionProps,
  DialogProps,
  DialogTitleProps,
} from '../dialog/index.ts';

export type DrawerProps = Omit<DialogProps, 'phone'>;

/** Holds the trigger and the drawer: a sheet on a phone, a dialog elsewhere. */
export function Drawer(props: DrawerProps) {
  return <Dialog {...props} phone="drawer" />;
}

export type DrawerContentProps = DialogContentProps;
export type DrawerTitleProps = DialogTitleProps;
export type DrawerDescriptionProps = DialogDescriptionProps;
export type DrawerActionsProps = DialogActionsProps;

export {
  DialogActions as DrawerActions,
  DialogClose as DrawerClose,
  DialogContent as DrawerContent,
  DialogDescription as DrawerDescription,
  DialogTitle as DrawerTitle,
  DialogTrigger as DrawerTrigger,
} from '../dialog/index.ts';
