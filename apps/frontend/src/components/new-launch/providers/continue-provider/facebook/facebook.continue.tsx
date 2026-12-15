'use client';

import { withContinueProvider } from '../with-continue-provider';

interface FacebookItem {
  id: string;
  username: string;
  name: string;
  picture: {
    data: {
      url: string;
    };
  };
}

export const FacebookContinue = withContinueProvider<FacebookItem, string>({
  endpoint: 'pages',
  swrKey: 'load-facebook-pages',
  titleKey: 'select_page',
  titleDefault: 'Select Page:',
  emptyStateMessages: [
    {
      key: 'facebook_no_page_found_title',
      text: 'No Facebook Page was shared with Postit.',
    },
    {
      key: 'facebook_no_page_found_help',
      text: 'On the Facebook consent screen, choose “Opt in to all current and future Pages” (or tick the Page you want to post to), then continue.',
    },
    {
      key: 'facebook_no_page_found_retry',
      text: 'Close this window and click Add Channel → Facebook to reconnect.',
    },
  ],
  getItemId: (item) => item.id,
  getSelectionValue: (item) => item.id,
  transformSaveData: (selection) => ({ page: selection }),
  isSelected: (item, selection) => selection === item.id,
  renderItem: (item) => (
    <>
      <div>
        <img className="w-full" src={item.picture.data.url} alt="profile" />
      </div>
      <div>{item.name}</div>
    </>
  ),
});
