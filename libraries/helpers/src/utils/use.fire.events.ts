// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { usePlausible } from 'next-plausible';
import { useCallback } from 'react';
import { useVariables } from '@postitza/react/helpers/variable.context';

export const useFireEvents = () => {
  const { billingEnabled } = useVariables();
  const plausible = usePlausible();

  return useCallback(
    (name: string, props?: any) => {
      if (!billingEnabled) {
        return;
      }

      plausible(name, { props });
    },
    [billingEnabled, plausible]
  );
};
