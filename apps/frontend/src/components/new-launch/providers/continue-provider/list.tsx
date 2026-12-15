// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import { InstagramContinue } from '@postitza/frontend/components/new-launch/providers/continue-provider/instagram/instagram.continue';
import { InstagramUnifiedContinue } from '@postitza/frontend/components/new-launch/providers/continue-provider/instagram/instagram.unified.continue';
import { FacebookContinue } from '@postitza/frontend/components/new-launch/providers/continue-provider/facebook/facebook.continue';
import { LinkedinContinue } from '@postitza/frontend/components/new-launch/providers/continue-provider/linkedin/linkedin.continue';
import { GmbContinue } from '@postitza/frontend/components/new-launch/providers/continue-provider/gmb/gmb.continue';
import { YoutubeContinue } from '@postitza/frontend/components/new-launch/providers/continue-provider/youtube/youtube.continue';
import { TumblrContinue } from '@postitza/frontend/components/new-launch/providers/continue-provider/tumblr/tumblr.continue';

export const continueProviderList = {
  instagram: InstagramContinue,
  'instagram-standalone': InstagramUnifiedContinue,
  facebook: FacebookContinue,
  'linkedin-page': LinkedinContinue,
  gmb: GmbContinue,
  youtube: YoutubeContinue,
  tumblr: TumblrContinue,
};
