import { toast } from '@kestack/web-platform/ui/components/toast';

export const copyFolder = (folder: string) => {
  void navigator.clipboard.writeText(folder).then(
    () => toast.success('Folder copied'),
    () => toast.error('Couldn’t copy the folder'),
  );
};
