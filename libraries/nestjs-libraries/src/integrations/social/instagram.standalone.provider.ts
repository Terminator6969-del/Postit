// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import {
  AuthTokenDetails,
  PostDetails,
  PostResponse,
  SocialProvider,
} from '@postitza/nestjs-libraries/integrations/social/social.integrations.interface';
import { makeSecureId } from '@postitza/nestjs-libraries/services/make.secure.id';
import dayjs from 'dayjs';
import {
  NotEnoughScopes,
  SocialAbstract,
  ValidityMedia,
} from '@postitza/nestjs-libraries/integrations/social.abstract';
import { InstagramDto } from '@postitza/nestjs-libraries/dtos/posts/providers-settings/instagram.dto';
import { InstagramProvider } from '@postitza/nestjs-libraries/integrations/social/instagram.provider';
import { META_GRAPH_API_VERSION } from '@postitza/nestjs-libraries/integrations/social/facebook.provider';
import { Integration } from '@prisma/client';
import { Rules } from '@postitza/nestjs-libraries/chat/rules.description.decorator';

const instagramProvider = new InstagramProvider();

const redirectUri = () =>
  `${process.env.FRONTEND_URL}/integrations/social/instagram-standalone`;

interface UnifiedInstagramAccount {
  id: string;
  username?: string;
  name?: string;
  profile_picture_url?: string;
}

// Meta retired the old Instagram Login setup for newly created apps: the only
// route for new apps is the Instagram API with Unified Login. It uses the Meta
// app id/secret (not a separate Instagram app id), a configuration id created
// in "API setup with Unified login", and graph.facebook.com. Clients log in
// with Instagram or Facebook and share an Instagram account without needing a
// Facebook Page.
@Rules(
  [
    "Instagram should have at least one attachment, if it's a story, it can have only one picture.",
    'If the content of the post (text, pictures or video) was made with AI, ask the user if they want to mark it as AI, and set made_with_ai to true only when they say yes.',
  ].join(' ')
)
export class InstagramStandaloneProvider
  extends SocialAbstract
  implements SocialProvider
{
  identifier = 'instagram-standalone';
  requiredEnv = [
    'FACEBOOK_APP_ID',
    'FACEBOOK_APP_SECRET',
    'INSTAGRAM_CONFIG_ID',
  ];
  name = 'Instagram';
  isBetweenSteps = true;
  refreshCron = false;
  toolTip =
    'Needs a free Instagram professional (Business or Creator) account — no Facebook Page needed';
  // Permissions are chosen in the Unified Login configuration in the App
  // Dashboard; the login link carries the config_id instead of scopes.
  scopes: string[] = [];
  override maxConcurrentJob = 200;
  dto = InstagramDto;

  editor = 'normal' as const;
  maxLength() {
    return 2200;
  }

  override async checkValidity(
    [firstPost]: Array<ValidityMedia[]>,
    settings: any
  ): Promise<string | true> {
    if (!firstPost?.length) {
      return 'Should have at least one media';
    }
    if (firstPost.length > 20) {
      return 'Instagram carousel only supports up to 20 media attachments';
    }
    if (this.assetBoolean(settings?.is_trial_reel)) {
      if ((firstPost?.length ?? 0) > 1) {
        return 'Trial Reels can only have one video';
      }
      const hasVideo = firstPost?.some(
        (f) => (f?.path?.indexOf?.('mp4') ?? -1) > -1
      );
      if (!hasVideo) {
        return 'Trial Reels must be a video';
      }
    }
    if (firstPost?.some((f) => (f?.alt?.length ?? 0) > 1000)) {
      return 'Instagram alt text can be up to 1000 characters';
    }
    return true;
  }

  public override handleErrors(
    body: string,
    status: number
  ):
    | {
        type: 'refresh-token' | 'bad-body' | 'retry' | 'disconnect';
        value: string;
      }
    | undefined {
    return instagramProvider.handleErrors(body, status);
  }

  private async assignedAccounts(
    accessToken: string
  ): Promise<UnifiedInstagramAccount[]> {
    const response = await (
      await fetch(
        `https://graph.facebook.com/${META_GRAPH_API_VERSION}/me/assigned_instagram_accounts` +
          `?fields=id,username,name,profile_picture_url&access_token=${accessToken}`
      )
    ).json();

    if (!Array.isArray(response?.data)) {
      throw new NotEnoughScopes(
        response?.error?.message ||
          'Could not read the Instagram accounts shared with Postit. Please connect the channel again.'
      );
    }

    return response.data;
  }

  private accountDetails(
    account: UnifiedInstagramAccount,
    accessToken: string
  ): AuthTokenDetails {
    return {
      id: account.id,
      name: account.name || account.username || 'Instagram',
      accessToken,
      refreshToken: accessToken,
      expiresIn: dayjs().add(60, 'days').unix() - dayjs().unix(),
      picture: account.profile_picture_url || '',
      username: account.username || '',
    };
  }

  async refreshToken(refresh_token: string): Promise<AuthTokenDetails> {
    const accounts = await this.assignedAccounts(refresh_token);
    if (!accounts.length) {
      throw new NotEnoughScopes(
        'No Instagram account is shared with Postit any more. Please connect the channel again.'
      );
    }
    return this.accountDetails(accounts[0], refresh_token);
  }

  async generateAuthUrl() {
    const state = makeSecureId(6);
    // Same shape Meta's "Login URL" renders for the Unified Login
    // configuration: client id + config id, popup display and a fresh login.
    return {
      url:
        `https://www.facebook.com/dialog/oauth` +
        `?client_id=${process.env.FACEBOOK_APP_ID}` +
        `&config_id=${process.env.INSTAGRAM_CONFIG_ID}` +
        `&display=popup&override_default_response_type=true` +
        `&redirect_uri=${encodeURIComponent(redirectUri())}` +
        `&response_type=code&state=${state}&prompt=login`,
      codeVerifier: makeSecureId(10),
      state,
    };
  }

  async authenticate(params: {
    code: string;
    codeVerifier: string;
    refresh: string;
  }) {
    const tokenResponse = await (
      await fetch(
        `https://graph.facebook.com/${META_GRAPH_API_VERSION}/oauth/access_token` +
          `?client_id=${process.env.FACEBOOK_APP_ID}` +
          `&redirect_uri=${encodeURIComponent(redirectUri())}` +
          `&client_secret=${process.env.FACEBOOK_APP_SECRET}` +
          `&code=${params.code}`
      )
    ).json();

    if (!tokenResponse.access_token) {
      throw new NotEnoughScopes(
        tokenResponse?.error?.message || 'Instagram login failed, please try again.'
      );
    }

    const accounts = await this.assignedAccounts(tokenResponse.access_token);
    if (!accounts.length) {
      throw new NotEnoughScopes(
        'No Instagram account was shared with Postit. Please connect again and choose the account you want to share.'
      );
    }

    return this.accountDetails(accounts[0], tokenResponse.access_token);
  }

  // The accounts shared during Unified Login; the generic two-step flow lists
  // them as choices and saves the selected one.
  async pages(token: string) {
    const accounts = await this.assignedAccounts(token);
    return accounts.map((account) => ({
      id: account.id,
      pageId: account.id,
      username: account.username || '',
      name: account.name || account.username || 'Instagram',
      picture: { data: { url: account.profile_picture_url || '' } },
    }));
  }

  // A single shared account needs no extra screen: the connect handler saves
  // it automatically.
  autoSelectPage(pages: any[]) {
    return pages.length === 1 ? { id: pages[0].id, pageId: pages[0].pageId } : null;
  }

  async fetchPageInformation(token: string, data: { pageId?: string; id?: string }) {
    const accounts = await this.assignedAccounts(token);
    const account =
      accounts.find((a) => a.id === (data.pageId || data.id)) || accounts[0];
    if (!account) {
      throw new NotEnoughScopes(
        'That Instagram account is no longer shared with Postit. Please connect the channel again.'
      );
    }
    return {
      id: account.id,
      name: account.name || account.username || 'Instagram',
      access_token: token,
      picture: account.profile_picture_url || '',
      username: account.username || '',
    };
  }

  async reConnect(
    id: string,
    requiredId: string,
    token: string
  ): Promise<Omit<AuthTokenDetails, 'refreshToken' | 'expiresIn'>> {
    const accounts = await this.assignedAccounts(token);
    const account = accounts.find((a) => a.id === requiredId);
    if (!account) {
      throw new NotEnoughScopes(
        'That Instagram account is no longer shared with Postit. Please connect the channel again.'
      );
    }
    return {
      id: account.id,
      name: account.name || account.username || 'Instagram',
      accessToken: token,
      picture: account.profile_picture_url || '',
      username: account.username || '',
    };
  }

  async post(
    id: string,
    accessToken: string,
    postDetails: PostDetails<InstagramDto>[],
    integration: Integration
  ): Promise<PostResponse[]> {
    return instagramProvider.post(
      id,
      accessToken,
      postDetails,
      integration,
      'graph.facebook.com'
    );
  }

  async postPending(
    id: string,
    accessToken: string,
    postDetails: PostDetails<InstagramDto>[],
    integration: Integration
  ): Promise<PostResponse[]> {
    return instagramProvider.postPending(
      id,
      accessToken,
      postDetails,
      integration,
      'graph.facebook.com'
    );
  }

  override async checkPostStatus(
    accessToken: string,
    pendingData: any,
    integration: Integration
  ) {
    return instagramProvider.checkPostStatus(
      accessToken,
      pendingData,
      integration
    );
  }

  override async finalizePost(
    accessToken: string,
    pendingData: any,
    integration: Integration
  ) {
    return instagramProvider.finalizePost(accessToken, pendingData, integration);
  }

  async comment(
    id: string,
    postId: string,
    lastCommentId: string | undefined,
    accessToken: string,
    postDetails: PostDetails<InstagramDto>[],
    integration: Integration
  ): Promise<PostResponse[]> {
    return instagramProvider.comment(
      id,
      postId,
      lastCommentId,
      accessToken,
      postDetails,
      integration,
      'graph.facebook.com'
    );
  }

  async analytics(id: string, accessToken: string, date: number) {
    return instagramProvider.analytics(
      id,
      accessToken,
      date,
      'graph.facebook.com'
    );
  }

  async topContent(
    id: string,
    accessToken: string,
    date: number
  ) {
    return instagramProvider.topContent(
      id,
      accessToken,
      date,
      'graph.facebook.com'
    );
  }

  async postAnalytics(
    integrationId: string,
    accessToken: string,
    postId: string,
    date: number
  ) {
    return instagramProvider.postAnalytics(
      integrationId,
      accessToken,
      postId,
      date,
      'graph.facebook.com'
    );
  }
}
