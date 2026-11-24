// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import React from 'react';
import { useT } from '@postitza/react/translation/get.transation.service.client';
import dynamic from 'next/dynamic';
import AuthenticationComponent from '@postitza/frontend/components/settings/authentication.component';
import EmailNotificationsComponent from '@postitza/frontend/components/settings/email-notifications.component';
import ShortlinkPreferenceComponent from '@postitza/frontend/components/settings/shortlink-preference.component';
import DeleteAccountComponent from '@postitza/frontend/components/settings/delete-account.component';

const MetricComponent = dynamic(
  () => import('@postitza/frontend/components/settings/metric.component'),
  {
    ssr: false,
  }
);

export const GlobalSettings = () => {
  const t = useT();
  return (
    <div className="flex flex-col">
      <h3 className="text-[20px]">{t('global_settings', 'Global Settings')}</h3>
      <AuthenticationComponent />
      <MetricComponent />
      <EmailNotificationsComponent />
      <ShortlinkPreferenceComponent />
      <DeleteAccountComponent />
    </div>
  );
};
