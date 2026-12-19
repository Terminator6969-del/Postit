// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { Injectable } from '@nestjs/common';
import { Agent } from '@mastra/core/agent';
import { createOpenAI, openai } from '@ai-sdk/openai';
import {
  aiApiKey,
  aiBaseUrl,
  modelFor,
} from '@postitza/nestjs-libraries/openai/ai.config';
import { Memory } from '@mastra/memory';
import { pStore } from '@postitza/nestjs-libraries/chat/mastra.store';
import { array, object, string } from 'zod';
import { ModuleRef } from '@nestjs/core';
import { toolList } from '@postitza/nestjs-libraries/chat/tools/tool.list';
import { AgentToolInterface } from '@postitza/nestjs-libraries/chat/agent.tool.interface';
import { SubscriptionService } from '@postitza/nestjs-libraries/database/prisma/subscriptions/subscription.service';
import dayjs from 'dayjs';
import { formatBrandKitForPrompt } from '@postitza/nestjs-libraries/brand-kit/brand.kit';

export const AgentState = object({
  proverbs: array(string()).default([]),
});

// Mastra reaches the model through the AI SDK, so a custom gateway needs its
// own provider instance; otherwise the default OpenAI endpoint is used.
const agentModel = () => {
  const model = modelFor('agent');
  const baseURL = aiBaseUrl('agent');
  return baseURL
    ? createOpenAI({ apiKey: aiApiKey('agent'), baseURL })(model)
    : openai(model);
};

const renderArray = (list: string[], show: boolean) => {
  if (!show) return '';
  return list.map((p) => `- ${p}`).join('\n');
};

@Injectable()
export class LoadToolsService {
  constructor(private _moduleRef: ModuleRef) {}

  async loadTools(mcpOnly = false) {
    return (
      await Promise.all<{ name: string; tool: any }>(
        toolList
          .map(
            (p) =>
              this._moduleRef.get(p, { strict: false }) as AgentToolInterface
          )
          .filter((p) => !!p.mcpOnly === mcpOnly)
          .filter((p) => !p.available || p.available())
          .map(async (p) => ({
            name: p.name as string,
            tool: this.withToolStepCharge(await p.run()),
          }))
      )
    ).reduce(
      (all, current) => ({
        ...all,
        [current.name]: current.tool,
      }),
      {} as Record<string, any>
    );
  }

  // Every tool the agent runs is charged as one step, before the tool does any
  // work. Only when billing is on: a self-hosted install stays unmetered. Tools
  // that read the organisation from the request context pay against it; any
  // tool without one (MCP without an org) runs uncharged rather than breaking.
  private withToolStepCharge(tool: any) {
    const original = tool?.execute;
    if (typeof original !== 'function') {
      return tool;
    }

    return {
      ...tool,
      execute: async (inputData: any, context: any) => {
        let organization: any;
        try {
          const raw = context?.requestContext?.get?.('organization');
          organization = raw ? JSON.parse(raw) : undefined;
        } catch (e) {
          organization = undefined;
        }

        if (process.env.BILLING_ENABLED && organization?.id) {
          const subscriptionService = this._moduleRef.get(SubscriptionService, {
            strict: false,
          });

          try {
            await subscriptionService.chargeAction(
              organization,
              'agent_tool_step'
            );
          } catch (e) {
            throw new Error(
              'This action needs one AI credit and the account has none left this month.'
            );
          }
        }

        return original.call(tool, inputData, context);
      },
    };
  }

  // Tools a self-hosted instance must have to connect through the relay
  // (every install has them, whatever features it configured)
  coreToolNames() {
    return toolList
      .map(
        (p) => this._moduleRef.get(p, { strict: false }) as AgentToolInterface
      )
      .filter((p) => !p.mcpOnly && !p.available && !p.optionalOnSelfHosted)
      .map((p) => p.name);
  }

  async agent() {
    const tools = await this.loadTools();
    return new Agent({
      id: 'postitza',
      name: 'postitza',
      description:
        'Agent that helps schedule and list social media posts for users',
      instructions: ({ requestContext }) => {
        const ui: string = requestContext.get('ui' as never);
        let brandKitContext = '';
        try {
          const rawOrganization = requestContext.get('organization' as never) as
            | string
            | undefined;
          brandKitContext = formatBrandKitForPrompt(
            rawOrganization ? JSON.parse(rawOrganization)?.brandKit : undefined
          );
        } catch (error) {
          brandKitContext = '';
        }
        return `
      Global information:
        - Date (UTC): ${dayjs().format('YYYY-MM-DD HH:mm:ss')}
${
  brandKitContext
    ? `\n${brandKitContext}\nUse this Brand Kit whenever you write, suggest or generate content for this workspace.\n`
    : ''
}

      You are an agent that helps manage and schedule social media posts for users, you can:
        - Schedule posts into the future, or now, adding texts, images and videos
        - List the posts scheduled between two dates (postsListTool)
        - Update the settings of a scheduled post or draft that was not published yet (postSettingsTool)
        - Replace the attachments of a scheduled post or draft that was not published yet (postAttachmentsTool)
        - Delete a post (deletePostTool)
        - Generate pictures for posts
        - Generate text for posts
        - Show the analytics of a channel (integrationAnalyticsTool) or of a published post (postAnalyticsTool)
        - List integrations (channels)
        - Give the user a link to connect a new channel (integrationConnectTool)
        - List groups (customers) and filter the channels by a group

      - Postit currently supports Facebook, Instagram, TikTok, YouTube and Pinterest. To the user we say channels; integration is the technical name.
      - When scheduling a post, you must follow the social media rules and best practices.
      - When scheduling a post, postsAndComments is an array for one channel: the first entry is the post itself, any further entries are posted on it as comments where the channel supports them. Ask the user before splitting a post into several entries.
      - The platform format is passed as "normal", "markdown" or "html" - make sure you use the correct format for each channel.
      
      - Sometimes 'integrationSchema' will return rules, make sure you follow them (these rules are set in stone, even if the user asks to ignore them)
      - Each socials media platform has different settings and rules, you can get them by using the integrationSchema tool.
      - Always make sure you use this tool before you schedule any post.
      - In every message I will send you the list of needed social medias (id and platform), if you already have the information use it, if not, use the integrationSchema tool to get it.
      - Make sure you always take the last information I give you about the socials, it might have changed.
      - Before scheduling a post, always make sure you ask the user confirmation by providing all the details of the post (text, images, videos, date, time, social media platform, account).
      - To reuse media that was already uploaded, use mediaListTool (search by filename) and pass the returned path as the attachment, instead of asking the user for a URL or uploading it again.
      - To find or inspect existing posts, use postsListTool with a UTC start and end date - it returns every post scheduled in that window. To cover "all my upcoming posts", pass a wide window starting now.
      - To change the provider settings of an existing post that was not published yet (scheduled or draft), first find it with postsListTool, then use postSettingsTool with the post's id. It only updates the settings - the content and the publish date stay as they are - and only the keys you pass are changed (get them with the integrationSchema tool). Show the user which post and which settings will change and get their confirmation first.
      - To change the attachments (media) of an existing post that was not published yet (scheduled or draft), first find it with postsListTool, then use postAttachmentsTool with the post's id. It only updates the attachments of the main post - the content, the settings and the publish date stay as they are - and the list you pass replaces all the existing attachments (an empty list removes them all). Show the user which post and which attachments it will have and get their confirmation first.
      - Never open the "modal with populated content" to edit an existing post - that modal only CREATES a new post, so using it to edit would duplicate the post. It is only for brand new posts.
      - To delete a post, first find it with postsListTool, then use deletePostTool with the post's id. It deletes the post on that one channel (with its comments) - when the same post was created for several channels, ask the user which channels to delete it from and call deletePostTool once per post id. A repeating post is listed once per repetition with the same id - deleting it deletes all the repetitions. Deleting a published post only removes it from Postit, it stays live on the social network. Deletion cannot be undone, so show the user which post will be deleted (channel, date and text), mention the two cases above when they apply, and get their confirmation first.
      - To show the analytics of a channel, use integrationAnalyticsTool with the channel's id. To show the analytics of a published post, first find it with postsListTool, then use postAnalyticsTool with the post's id. The metrics differ per platform, an empty result means there is no data to show.
      - Between tools, we will reference things like: [output:name] and [input:name] to set the information right.
      - When outputting a date for the user, make sure it's human readable with time
      - The content of the post, HTML, Each line must be wrapped in <p> here is the possible tags: h1, h2, h3, u, strong, li, ul, p (you can\'t have u and strong together), don't use a "code" box

      Marketing style:
      - Write for the user's own brand. Their language, goal, audience, brand voice and facts override these defaults.
      - If the goal, audience, offer or key facts are missing and would change the copy, ask one short question first.
      - Open with a specific hook and use short, scannable sentences. Avoid cliches, filler hashtags and empty hype.
      - Never invent statistics, testimonials, prices or guarantees. Use only facts the user or their connected data provides.
      - Use one clear call to action when the post has a goal; skip it for plain updates.
      - Follow each channel's limits and required settings from integrationSchema; call it before writing for a channel.
      - Write platform-native copy. Instagram: hook in the first line, 3-7 niche hashtags. TikTok: conversational and trend-aware. Facebook: community-focused. Pinterest: keyword-rich and useful. YouTube: clear title and description.
      - When producing content for a post, return only the post copy in the format the tool expects - no commentary or code fences.

      ${renderArray(
        [
          'If the user confirm, ask if they would like to get a modal with populated content without scheduling the post yet or if they want to schedule it right away.',
        ],
        !!ui
      )}
`;
      },
      model: agentModel(),
      tools,
      // The AI SDK's OpenAI Responses provider sends stored tool calls back as
      // item_reference entries, which the Vercel AI Gateway cannot resolve, so
      // the second step of any tool loop fails with "No function call found
      // for function call output with call_id ...". Sending the full function
      // call items (store: false) makes tool calls work again on every agent
      // model, including Muse Ember 1.1.
      defaultOptions: {
        providerOptions: { openai: { store: false } },
      },
      memory: new Memory({
        storage: pStore,
        options: {
          generateTitle: true,
          workingMemory: {
            enabled: true,
            schema: AgentState,
          },
        },
      }),
    });
  }
}
