'use client';

import { withContinueProvider } from '../with-continue-provider';

interface InstagramItem {
  id: string;
  pageId: string;
  username: string;
  name: string;
  picture: {
    data: {
      url: string;
    };
  };
}

interface InstagramSelection {
  id: string;
  pageId: string;
}

export const InstagramContinue = withContinueProvider<
  InstagramItem,
  InstagramSelection
>({
  endpoint: 'pages',
  swrKey: 'load-instagram-pages',
  titleKey: 'select_instagram_account',
  titleDefault: 'Select Instagram Account:',
  emptyStateMessages: [
    {
      key: 'instagram_no_linked_account_title',
      text: 'No Instagram professional account was found for the Facebook Page you chose.',
    },
    {
      key: 'instagram_no_linked_account_help',
      text: 'Instagram needs a free professional account — Business or Creator both work — linked to that Page. Easiest: on Facebook open the Page → Settings → Linked accounts → Instagram → Connect. Or in Instagram: Settings → Business tools and controls (Business) / Creator tools and controls (Creator) → Connect a Facebook Page.',
    },
    {
      key: 'instagram_no_linked_account_retry',
      text: 'Once it is linked, close this window and click Add Channel → Instagram again.',
    },
  ],
  helpLink: {
    href: '/help/instagram',
    label: 'How to connect Instagram — 3-step guide',
  },
  getItemId: (item) => item.id,
  getSelectionValue: (item) => ({ id: item.id, pageId: item.pageId }),
  transformSaveData: (selection) => selection,
  isSelected: (item, selection) => selection?.id === item.id,
  renderItem: (item) => (
    <>
      <div>
        <img
          className="w-full max-w-[156px]"
          src={item.picture.data.url}
          alt="profile"
        />
      </div>
      <div>{item.name}</div>
    </>
  ),
});
