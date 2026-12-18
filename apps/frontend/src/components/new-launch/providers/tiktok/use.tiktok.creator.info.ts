'use client';

import useSWR from 'swr';
import { useFetch } from '@postitza/helpers/utils/custom.fetch';

export interface TikTokCreatorInfo {
  creatorNickname: string;
  creatorUsername: string;
  creatorAvatarUrl: string;
  privacyLevelOptions: string[];
  commentDisabled: boolean;
  duetDisabled: boolean;
  stitchDisabled: boolean;
  maxDurationSeconds: number;
}

export const useTikTokCreatorInfo = (integrationId?: string) => {
  const fetch = useFetch();

  return useSWR<TikTokCreatorInfo | false>(
    integrationId ? `tiktok-creator-info-${integrationId}` : null,
    async () =>
      (
        await fetch('/integrations/function', {
          method: 'POST',
          body: JSON.stringify({
            id: integrationId,
            name: 'getTikTokCreatorInfo',
          }),
        })
      ).json(),
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      revalidateOnMount: true,
      refreshWhenHidden: false,
      refreshWhenOffline: false,
    }
  );
};
