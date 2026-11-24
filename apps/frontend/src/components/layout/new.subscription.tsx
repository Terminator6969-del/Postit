// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { useSearchParams } from 'next/navigation';
import { FC, useEffect } from 'react';
import { useFireEvents } from '@postitza/helpers/utils/use.fire.events';
export const NewSubscription: FC = () => {
  const query = useSearchParams();
  const fireEvents = useFireEvents();
  useEffect(() => {
    const check = query.get('check');
    if (check) {
      fireEvents('purchase');
    }
  }, [query]);
  return null;
};
