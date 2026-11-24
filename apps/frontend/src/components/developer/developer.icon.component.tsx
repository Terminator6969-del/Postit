// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import { FC } from 'react';
import { useModals } from '@postitza/frontend/components/layout/new-modal';
import { useT } from '@postitza/react/translation/get.transation.service.client';
import { DeveloperComponent } from '@postitza/frontend/components/developer/developer.component';

export const DeveloperIconComponent: FC = () => {
  const modals = useModals();
  const t = useT();

  return (
    <div
      className="hover:text-newTextColor cursor-pointer"
      data-tooltip-id="tooltip"
      data-tooltip-content={t('developer', 'Developer')}
      onClick={() => {
        modals.openModal({
          title: t('developer', 'Developer'),
          size: '80%',
          children: <DeveloperComponent />,
        });
      }}
    >
      Developers
    </div>
  );
};
