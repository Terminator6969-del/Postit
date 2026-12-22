// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { HttpException, HttpStatus } from '@nestjs/common';

export enum Sections {
  CHANNEL = 'channel',
  POSTS_PER_MONTH = 'posts_per_month',
  CLIPPING_MINUTES = 'clipping_minutes',
  TEAM_MEMBERS = 'team_members',
  COMMUNITY_FEATURES = 'community_features',
  FEATURED_BY_POSTITZA = 'featured_by_postitza',
  BRAND_KIT = 'brand_kit',
  WEEKLY_REPORT = 'weekly_report',
  CLIENT_APPROVALS = 'client_approvals',
  BULK_UPLOAD = 'bulk_upload',
  ANALYTICS = 'analytics',
  AI = 'ai',
  RESEARCH = 'research',
  IMPORT_FROM_CHANNELS = 'import_from_channels',
  ADMIN = 'admin',
  WEBHOOKS = 'webhooks',
}

export enum AuthorizationActions {
  Create = 'create',
  Read = 'read',
  Update = 'update',
  Delete = 'delete',
}

export class SubscriptionException extends HttpException {
  constructor(message: { section: Sections; action: AuthorizationActions }) {
    super(message, HttpStatus.PAYMENT_REQUIRED);
  }
}
