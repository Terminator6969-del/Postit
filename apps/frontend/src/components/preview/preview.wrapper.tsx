// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import useSWR from 'swr';
import { ContextWrapper } from '@postitza/frontend/components/layout/user.context';
import { ReactNode, useCallback } from 'react';
import { useFetch } from '@postitza/helpers/utils/custom.fetch';
import { Toaster } from '@postitza/react/toaster/toaster';
import { MantineWrapper } from '@postitza/react/helpers/mantine.wrapper';
import { useVariables } from '@postitza/react/helpers/variable.context';
import { CopilotKit } from '@copilotkit/react-core';
import { ToolTip } from '@postitza/frontend/components/layout/top.tip';
export const PreviewWrapper = ({ children }: { children: ReactNode }) => {
  const fetch = useFetch();
  const { backendUrl } = useVariables();
  const load = useCallback(async (path: string) => {
    return await (await fetch(path)).json();
  }, []);
  const { data: user } = useSWR('/user/self', load, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    revalidateIfStale: false,
    refreshWhenOffline: false,
    refreshWhenHidden: false,
  });
  return (
    <ContextWrapper user={user}>
      <CopilotKit
        credentials="include"
        runtimeUrl={backendUrl + '/copilot/chat'}
        useSingleEndpoint={true}
        showDevConsole={false}
        enableInspector={false}
      >
        <MantineWrapper>
          <Toaster />
          <ToolTip />
          {children}
        </MantineWrapper>
      </CopilotKit>
    </ContextWrapper>
  );
};
