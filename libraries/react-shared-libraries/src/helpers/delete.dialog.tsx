// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import i18next from '@postitza/react/translation/i18next';
import { areYouSure } from '@postitza/frontend/components/layout/new-modal';

export const deleteDialog = async (
  message: string,
  confirmButton?: string,
  title?: string,
  cancelButton?: string,
  destructive?: boolean
) => {
  return areYouSure({
    title: title || i18next.t('are_you_sure', 'Are you sure?'),
    description: message,
    approveLabel:
      confirmButton || i18next.t('yes_delete_it', 'Yes, delete it!'),
    cancelLabel: cancelButton || i18next.t('no_cancel', 'No, cancel!'),
    destructive,
  });
};
