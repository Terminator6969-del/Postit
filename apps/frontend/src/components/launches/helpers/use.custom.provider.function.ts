// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { useIntegration } from '@postitza/frontend/components/launches/helpers/use.integration';
import { useCallback } from 'react';
import { useFetch } from '@postitza/helpers/utils/custom.fetch';
export const useCustomProviderFunction = () => {
  const { integration } = useIntegration();
  const fetch = useFetch();
  const get = useCallback(
    async (funcName: string, customData?: any) => {
      const load = await fetch('/integrations/function', {
        method: 'POST',
        body: JSON.stringify({
          name: funcName,
          id: integration?.id!,
          data: customData,
        }),
      });
      if (load.status > 299 && load.status < 200) {
        throw new Error('Failed to fetch');
      }
      return load.json();
    },
    [integration]
  );
  return {
    get,
  };
};
