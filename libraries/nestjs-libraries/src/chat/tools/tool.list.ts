// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { IntegrationValidationTool } from '@postitza/nestjs-libraries/chat/tools/integration.validation.tool';
import { IntegrationTriggerTool } from '@postitza/nestjs-libraries/chat/tools/integration.trigger.tool';
import { IntegrationSchedulePostTool } from './integration.schedule.post';
import { ClippingTool } from '@postitza/nestjs-libraries/chat/tools/clipping.tool';
import { ClippingStatusTool } from '@postitza/nestjs-libraries/chat/tools/clipping.status.tool';
import { ClippingWidgetTicketTool } from '@postitza/nestjs-libraries/chat/tools/clipping.widget.ticket.tool';
import { GenerateImageTool } from '@postitza/nestjs-libraries/chat/tools/generate.image.tool';
import { IntegrationListTool } from '@postitza/nestjs-libraries/chat/tools/integration.list.tool';
import { GroupListTool } from '@postitza/nestjs-libraries/chat/tools/group.list.tool';
import { IntegrationConnectTool } from '@postitza/nestjs-libraries/chat/tools/integration.connect.tool';
import { UploadFromUrlTool } from '@postitza/nestjs-libraries/chat/tools/upload.from.url.tool';
import { MediaListTool } from '@postitza/nestjs-libraries/chat/tools/media.list.tool';
import { MediaStatusTool } from '@postitza/nestjs-libraries/chat/tools/media.status.tool';
import { PostsListTool } from '@postitza/nestjs-libraries/chat/tools/posts.list.tool';
import { PostSettingsTool } from '@postitza/nestjs-libraries/chat/tools/post.settings.tool';
import { PostAttachmentsTool } from '@postitza/nestjs-libraries/chat/tools/post.attachments.tool';
import { DeletePostTool } from '@postitza/nestjs-libraries/chat/tools/delete.post.tool';
import { IntegrationAnalyticsTool } from '@postitza/nestjs-libraries/chat/tools/integration.analytics.tool';
import { PostAnalyticsTool } from '@postitza/nestjs-libraries/chat/tools/post.analytics.tool';
import { UploadWidgetTool } from '@postitza/nestjs-libraries/chat/tools/upload.widget.tool';
import { UploadWidgetTicketTool } from '@postitza/nestjs-libraries/chat/tools/upload.widget.ticket.tool';
import { UploadWidgetStatusTool } from '@postitza/nestjs-libraries/chat/tools/upload.widget.status.tool';

export const toolList = [
  IntegrationListTool,
  GroupListTool,
  IntegrationConnectTool,
  IntegrationValidationTool,
  IntegrationTriggerTool,
  IntegrationSchedulePostTool,
  PostsListTool,
  PostSettingsTool,
  PostAttachmentsTool,
  DeletePostTool,
  IntegrationAnalyticsTool,
  PostAnalyticsTool,
  ClippingTool,
  ClippingStatusTool,
  ClippingWidgetTicketTool,
  GenerateImageTool,
  UploadFromUrlTool,
  MediaListTool,
  MediaStatusTool,
  UploadWidgetTool,
  UploadWidgetTicketTool,
  UploadWidgetStatusTool,
];
