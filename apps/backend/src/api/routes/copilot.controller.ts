// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import {
  Logger,
  Controller,
  Get,
  Delete,
  Post,
  Req,
  Res,
  Query,
  Param,
} from '@nestjs/common';
import {
  CopilotRuntime,
  OpenAIAdapter,
  copilotRuntimeNodeHttpEndpoint,
} from '@copilotkit/runtime';
import { GetOrgFromRequest } from '@postitza/nestjs-libraries/user/org.from.request';
import { Organization } from '@prisma/client';
import { SubscriptionService } from '@postitza/nestjs-libraries/database/prisma/subscriptions/subscription.service';
import { MastraAgent } from '@ag-ui/mastra';
import { MastraService } from '@postitza/nestjs-libraries/chat/mastra.service';
import { Request, Response } from 'express';
import { RequestContext } from '@mastra/core/di';
import { runWithContext } from '@postitza/nestjs-libraries/chat/async.storage';
import { CheckPolicies } from '@postitza/backend/services/auth/permissions/permissions.ability';
import { AuthorizationActions, Sections } from '@postitza/backend/services/auth/permissions/permission.exception.class';
import {
  aiClient,
  hasAiApiKey,
  modelFor,
} from '@postitza/nestjs-libraries/openai/ai.config';

export type ChannelsContext = {
  integrations: string;
  organization: string;
  ui: string;
};

// the copilot runtime writes its own CORS headers on the response, keep them aligned with main.ts
const copilotCors = () => ({
  origin: [
    process.env.FRONTEND_URL,
    ...(process.env.NODE_ENV !== 'production'
      ? ['http://localhost:6274']
      : []),
    ...(process.env.MAIN_URL ? [process.env.MAIN_URL] : []),
  ],
  // CopilotKit calls with credentials; the origin list above is explicit.
  credentials: true,
});

// Without a model key the runtime cannot answer. Ending the request with a
// status tells the client immediately; returning without a response leaves the
// request open until the browser times out.
const notConfigured = (res: Response) => {
  Logger.warn('OpenAI API key not set, chat functionality will not work');
  res.status(503).json({
    error: 'The AI assistant is not configured on this server.',
  });
};

@Controller('/copilot')
export class CopilotController {
  constructor(
    private _subscriptionService: SubscriptionService,
    private _mastraService: MastraService
  ) {}
  @Post('/chat')
  async chatAgent(
    @Req() req: Request,
    @Res() res: Response,
    @GetOrgFromRequest() organization: Organization
  ) {
    if (!hasAiApiKey('agent')) {
      return notConfigured(res);
    }

    // One assistant turn is a model call (plus tool steps it triggers).
    const charge = await this._subscriptionService.chargeAction(
      organization,
      'agent_message'
    );

    const copilotRuntimeHandler = copilotRuntimeNodeHttpEndpoint({
      endpoint: '/copilot/chat',
      cors: copilotCors(),
      runtime: new CopilotRuntime(),
      serviceAdapter: new OpenAIAdapter({
        // The chat can live on a different gateway from drafting: this client
        // carries the agent role's base URL and key (e.g. OpenRouter).
        openai: aiClient('agent'),
        model: modelFor('agent'),
      }),
    });

    try {
      await runWithContext(
        { requestId: 'copilot-chat', auth: organization, externalConnector: true },
        async () => {
          await copilotRuntimeHandler(req, res);
        }
      );
      return;
    } catch (err) {
      await this._subscriptionService.refundAction(organization.id, charge);
      throw err;
    }
  }

  @Post('/agent')
  @CheckPolicies([AuthorizationActions.Create, Sections.AI])
  async agent(
    @Req() req: Request,
    @Res() res: Response,
    @GetOrgFromRequest() organization: Organization
  ) {
    if (!hasAiApiKey('agent')) {
      return notConfigured(res);
    }

    // Agent runs can call tools (schedule a post, generate an image), so the
    // turn is charged before it starts and refunded if it never returns.
    const charge = await this._subscriptionService.chargeAction(
      organization,
      'agent_message'
    );

    const mastra = await this._mastraService.mastra();
    const requestContext = new RequestContext<ChannelsContext>();
    requestContext.set(
      'integrations',
      req?.body?.body?.forwardedProps?.integrations || []
    );

    requestContext.set('organization', JSON.stringify(organization));
    requestContext.set('ui', 'true');

    const agents = MastraAgent.getLocalAgents({
      resourceId: organization.id,
      mastra,
      requestContext: requestContext as any,
    });

    const runtime = new CopilotRuntime({
      agents,
    });

    const copilotRuntimeHandler = copilotRuntimeNodeHttpEndpoint({
      endpoint: '/copilot/agent',
      cors: copilotCors(),
      runtime,
      serviceAdapter: new OpenAIAdapter({
        // The chat can live on a different gateway from drafting: this client
        // carries the agent role's base URL and key (e.g. OpenRouter).
        openai: aiClient('agent'),
        model: modelFor('agent'),
      }),
    });

    try {
      await runWithContext(
        { requestId: 'copilot-agent', auth: organization, externalConnector: true },
        async () => {
          await copilotRuntimeHandler(req, res);
        }
      );
      return;
    } catch (err) {
      await this._subscriptionService.refundAction(organization.id, charge);
      throw err;
    }
  }

  @Get('/credits')
  calculateCredits(
    @GetOrgFromRequest() organization: Organization,
    @Query('type') type?: string
  ) {
    // `type` is ignored: every AI action draws on the same monthly pool.
    return this._subscriptionService.checkCredits(organization, type);
  }

  @Get('/:thread/list')
  @CheckPolicies([AuthorizationActions.Create, Sections.AI])
  async getMessagesList(
    @GetOrgFromRequest() organization: Organization,
    @Param('thread') threadId: string
  ): Promise<any> {
    const mastra = await this._mastraService.mastra();
    const memory = await mastra.getAgent('postitza').getMemory();
    try {
      return await memory.recall({
        resourceId: organization.id,
        threadId,
      });
    } catch (err) {
      Logger.warn(`Could not recall messages for thread ${threadId}: ${err}`);
      return { messages: [] };
    }
  }

  @Get('/list')
  @CheckPolicies([AuthorizationActions.Create, Sections.AI])
  async getList(@GetOrgFromRequest() organization: Organization) {
    const mastra = await this._mastraService.mastra();
    const memory = await mastra.getAgent('postitza').getMemory();
    const list = await memory.listThreads({
      filter: { resourceId: organization.id },
      perPage: 100000,
      page: 0,
      orderBy: { field: 'createdAt', direction: 'DESC' },
    });

    return {
      threads: list.threads.map((p) => ({
        id: p.id,
        title: p.title,
      })),
    };
  }

  @Delete('/threads')
  @CheckPolicies([AuthorizationActions.Create, Sections.AI])
  async clearThreads(@GetOrgFromRequest() organization: Organization) {
    const mastra = await this._mastraService.mastra();
    const memory = await mastra.getAgent('postitza').getMemory();
    const list = await memory.listThreads({
      filter: { resourceId: organization.id },
      perPage: 100000,
      page: 0,
      orderBy: { field: 'createdAt', direction: 'DESC' },
    });

    const results = await Promise.allSettled(
      list.threads.map((thread) => memory.deleteThread(thread.id))
    );
    const failed = results.filter((result) => result.status === 'rejected');
    if (failed.length) {
      Logger.warn(
        `Could not clear ${failed.length} copilot threads for ${organization.id}`
      );
    }
    return {
      deleted: results.length - failed.length,
      failed: failed.length,
    };
  }
}
