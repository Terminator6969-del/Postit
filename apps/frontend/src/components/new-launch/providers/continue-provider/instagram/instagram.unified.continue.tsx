'use client';

import { withContinueProvider } from '../with-continue-provider';

interface InstagramAccountItem {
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

interface InstagramAccountSelection {
  id: string;
  pageId: string;
}

// Shown only when the Unified Login shared zero or several Instagram accounts:
// a single shared account is connected automatically. The trigger is Meta's
// consent screen for "API setup with Unified login".
export const InstagramUnifiedContinue = withContinueProvider<
  InstagramAccountItem,
  InstagramAccountSelection
>({
  endpoint: 'pages',
  swrKey: 'load-instagram-unified-accounts',
  titleKey: 'select_instagram_account',
  titleDefault: 'Choose the Instagram account to connect:',
  emptyStateMessages: [
    {
      key: 'instagram_unified_no_account_shared_title',
      text: 'No Instagram account was shared with Postit.',
    },
    {
      key: 'instagram_unified_no_account_shared_help',
      text: 'Close this window and click Add Channel → Instagram again. On Meta’s screen, choose the Instagram account you want to post from and allow access.',
    },
  ],
  helpLink: {
    href: '/help/instagram',
    label: 'How to connect Instagram — setup guide',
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
      {!!item.username && (
        <div className="text-[13px] text-textItemBlur">@{item.username}</div>
      )}
    </>
  ),
});
