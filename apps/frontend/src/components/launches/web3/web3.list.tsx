// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { FC } from 'react';
import { Web3ProviderInterface } from '@postitza/frontend/components/launches/web3/web3.provider.interface';
import { WrapcasterProvider } from '@postitza/frontend/components/launches/web3/providers/wrapcaster.provider';
import { TelegramProvider } from '@postitza/frontend/components/launches/web3/providers/telegram.provider';
import { MoltbookProvider } from '@postitza/frontend/components/launches/web3/providers/moltbook.provider';
export const web3List: {
  identifier: string;
  component: FC<Web3ProviderInterface>;
}[] = [
  {
    identifier: 'telegram',
    component: TelegramProvider,
  },
  {
    identifier: 'wrapcast',
    component: WrapcasterProvider,
  },
  {
    identifier: 'moltbook',
    component: MoltbookProvider,
  },
];
