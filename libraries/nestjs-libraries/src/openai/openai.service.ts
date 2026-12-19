import { Injectable } from '@nestjs/common';
import { shuffle } from 'lodash';
import { zodResponseFormat } from 'openai/helpers/zod';
import { z } from 'zod';
import {
  aiChat,
  aiImage,
  aiImageWithReferences,
  aiParse,
} from '@postitza/nestjs-libraries/openai/ai.config';

const PicturePrompt = z.object({
  prompt: z.string(),
});

const FirstMonthPlanPostSchema = z.object({
  week: z.number().int().min(1).max(4),
  day: z.number().int().min(0).max(6),
  time: z.string(),
  title: z.string().max(120),
  content: z.string(),
  imageIdea: z.string().nullable(),
});

const FirstMonthPlanSchema = z.object({
  posts: z.array(FirstMonthPlanPostSchema),
});

const VoicePrompt = z.object({
  voice: z.string(),
});

const ClipsPrompt = z.object({
  clips: z.array(
    z.object({
      from: z.number().describe('Number of the first line of the clip'),
      to: z.number().describe('Number of the last line of the clip'),
      title: z.string().describe('Short title of the clip'),
      content: z
        .string()
        .describe('Social media post to publish the clip with, no hashtags'),
    })
  ),
});

export type PickedClip = {
  from: number;
  to: number;
  title: string;
  content: string;
};

export type Slide = {
  imagePrompt: string;
  voiceText: string;
};

@Injectable()
export class OpenaiService {
  // The model answers with line numbers and not times, so a clip can only
  // start and end where the transcript really has a boundary
  async pickClips(
    title: string,
    language: string,
    segments: { start: number; end: number; text: string }[],
    maxClips: number
  ): Promise<PickedClip[]> {
    const { clips } = (
      await aiParse('clips', {
        messages: [
          {
            role: 'system',
            content: `You are an assistant that takes the transcript of a video and picks the parts that will work best as short vertical clips for social media.
Every line of the transcript is "number [start seconds - end seconds] text".
Pick up to ${maxClips} clips, best first. A clip is a range of consecutive lines that starts with a hook, makes one complete point and is understandable without the rest of the video.
The length of a clip is the end of its last line minus the start of its first line: it must be between 20 and 90 seconds, never longer, so check the numbers before answering.
Clips must not overlap. Write the title and the post in this language, whatever the language of these instructions: ${language}.`,
          },
          {
            role: 'user',
            content: `title: ${title}\n\n${segments
              .map(
                (p, index) =>
                  `${index} [${p.start.toFixed(1)} - ${p.end.toFixed(1)}] ${
                    p.text
                  }`
              )
              .join('\n')}`,
          },
        ],
        response_format: zodResponseFormat(ClipsPrompt, 'clipsPrompt'),
      })
    ).choices[0].message.parsed || { clips: [] };

    return clips;
  }

  async generateImage(
    prompt: string,
    isVertical = false,
    referenceImages?: string[]
  ) {
    const size = isVertical ? '1024x1536' : '1024x1024';

    if (referenceImages?.length) {
      const result = await aiImageWithReferences({
        prompt,
        images: referenceImages,
        size,
      });
      const first = result?.[0];
      if (first?.base64) {
        return first.base64;
      }
      throw new Error('Image generation returned no image data');
    }

    const result = await aiImage({
      prompt,
      size,
      n: 1,
    });
    const generate = result?.data?.[0];

    // Image-only models on a gateway answer with base64, but a provider is
    // allowed to answer with a URL instead; both end up as base64 here so the
    // upload path keeps one shape.
    if (generate?.b64_json) {
      return generate.b64_json;
    }

    if (generate?.url) {
      const response = await fetch(generate.url);
      if (!response.ok) {
        throw new Error(
          `Image download failed with status ${response.status}`
        );
      }
      return Buffer.from(await response.arrayBuffer()).toString('base64');
    }

    throw new Error('Image generation returned no image data');
  }

  async generatePromptForPicture(prompt: string) {
    return (
      (
        await aiParse('fast', {
          messages: [
            {
              role: 'system',
              content: `You are an assistant that take a description and style and generate a prompt that will be used later to generate images, make it a very long and descriptive explanation, and write a lot of things for the renderer like, if it${"'"}s realistic describe the camera`,
            },
            {
              role: 'user',
              content: `prompt: ${prompt}`,
            },
          ],
          response_format: zodResponseFormat(PicturePrompt, 'picturePrompt'),
        })
      ).choices[0].message.parsed?.prompt || ''
    );
  }

  async generateFirstMonthPlan(params: {
    goal: string;
    focus: string;
    extra?: string;
    postsPerWeek: number;
    channels: string[];
    brandKit?: string;
  }) {
    const total = params.postsPerWeek * 4;
    const goalLabels: Record<string, string> = {
      sales: 'more sales or bookings',
      audience: 'grow the audience and engagement',
      launch: 'launch a product, service or event',
      consistency: 'stay consistent and build trust',
    };

    const result = await aiParse('draft', {
      messages: [
        {
          role: 'system' as const,
          content: `You are a senior social media strategist for a South African small business. Create a practical four-week content plan.

Rules:
- Return exactly ${total} posts: ${params.postsPerWeek} posts in each week 1 to 4.
- Use different weekdays and vary the times. day is 0 = Monday through 6 = Sunday. time must be 24-hour HH:mm between 07:00 and 20:00.
- Give every post a short internal title (not shown to the public) and a ready-to-publish caption as plain text, without surrounding quotes or markdown.
- Write a strong hook and a clear call to action. Do not invent prices, awards, dates, guarantees or claims that the user did not provide.
- Use South African English and reference local seasons, holidays or payday cycles only when appropriate.
- Keep captions concise and platform-ready. Add at most a few relevant hashtags at the end.
- imageIdea is an optional short description of a visual that would suit the post.
- These will become draft posts for the user to review, not auto-published posts.

Goal: ${goalLabels[params.goal] || params.goal}
What the month should focus on: ${params.focus}
${params.extra ? `Extra details: ${params.extra}` : ''}
Channels: ${params.channels.join(', ')}
${params.brandKit ? `\n${params.brandKit}` : ''}`,
        },
        {
          role: 'user' as const,
          content: 'Create my first month content plan now.',
        },
      ],
      response_format: zodResponseFormat(FirstMonthPlanSchema, 'firstMonthPlan'),
    });

    return result.choices?.[0]?.message?.parsed?.posts || [];
  }

  async generateVoiceFromText(prompt: string) {
    return (
      (
        await aiParse('fast', {
          messages: [
            {
              role: 'system',
              content: `You are an assistant that takes a social media post and convert it to a normal human voice, to be later added to a character, when a person talk they don\'t use "-", and sometimes they add pause with "..." to make it sounds more natural, make sure you use a lot of pauses and make it sound like a real person`,
            },
            {
              role: 'user',
              content: `prompt: ${prompt}`,
            },
          ],
          response_format: zodResponseFormat(VoicePrompt, 'voice'),
        })
      ).choices[0].message.parsed?.voice || ''
    );
  }

  async generatePosts(content: string) {
    const posts = (
      await Promise.all([
        aiChat('draft', {
          messages: [
            {
              role: 'assistant',
              content:
                'Generate a Twitter post from the content without emojis in the following JSON format: { "post": string } put it in an array with one element',
            },
            {
              role: 'user',
              content: content!,
            },
          ],
          n: 5,
          temperature: 1,
        }),
        aiChat('draft', {
          messages: [
            {
              role: 'assistant',
              content:
                'Generate a thread for social media in the following JSON format: Array<{ "post": string }> without emojis',
            },
            {
              role: 'user',
              content: content!,
            },
          ],
          n: 5,
          temperature: 1,
        }),
      ])
    ).flatMap((p) => p.choices);

    return shuffle(
      posts.map((choice) => {
        const { content } = choice.message;
        const start = content?.indexOf('[')!;
        const end = content?.lastIndexOf(']')!;
        try {
          return JSON.parse(
            '[' +
              content
                ?.slice(start + 1, end)
                .replace(/\n/g, ' ')
                .replace(/ {2,}/g, ' ') +
              ']'
          );
        } catch (e) {
          return [];
        }
      })
    );
  }
  async extractWebsiteText(content: string) {
    const websiteContent = await aiChat('draft', {
      messages: [
        {
          role: 'assistant',
          content:
            'You take a full website text, and extract only the article content',
        },
        {
          role: 'user',
          content,
        },
      ],
    });

    const { content: articleContent } = websiteContent.choices[0].message;

    return this.generatePosts(articleContent!);
  }

  async separatePosts(content: string, len: number) {
    const SeparatePostsPrompt = z.object({
      posts: z.array(z.string()),
    });

    const SeparatePostPrompt = z.object({
      post: z.string().max(len),
    });

    const posts =
      (
        await aiParse('draft', {
          messages: [
            {
              role: 'system',
              content: `You are an assistant that take a social media post and break it to a thread, each post must be minimum ${
                len - 10
              } and maximum ${len} characters, keeping the exact wording and break lines, however make sure you split posts based on context`,
            },
            {
              role: 'user',
              content: content,
            },
          ],
          response_format: zodResponseFormat(
            SeparatePostsPrompt,
            'separatePosts'
          ),
        })
      ).choices[0].message.parsed?.posts || [];

    return {
      posts: await Promise.all(
        posts.map(async (post: any) => {
          if (post.length <= len) {
            return post;
          }

          let retries = 4;
          while (retries) {
            try {
              return (
                (
                  await aiParse('draft', {
                    messages: [
                      {
                        role: 'system',
                        content: `You are an assistant that take a social media post and shrink it to be maximum ${len} characters, keeping the exact wording and break lines`,
                      },
                      {
                        role: 'user',
                        content: post,
                      },
                    ],
                    response_format: zodResponseFormat(
                      SeparatePostPrompt,
                      'separatePost'
                    ),
                  })
                ).choices[0].message.parsed?.post || ''
              );
            } catch (e) {
              retries--;
            }
          }

          return post;
        })
      ),
    };
  }

  async generateSlidesFromText(text: string): Promise<Slide[]> {
    for (let i = 0; i < 3; i++) {
      try {
        const message = `You are an assistant that takes a text and break it into slides, each slide should have an image prompt and voice text to be later used to generate a video and voice, image prompt should capture the essence of the slide and also have a back dark gradient on top, image prompt should not contain text in the picture, generate between 3-5 slides maximum`;
        const parse =
          (
            await aiParse('draft', {
              messages: [
                {
                  role: 'system',
                  content: message,
                },
                {
                  role: 'user',
                  content: text,
                },
              ],
              response_format: zodResponseFormat(
                z.object({
                  slides: z
                    .array(
                      z.object({
                        imagePrompt: z.string(),
                        voiceText: z.string(),
                      })
                    )
                    .describe('an array of slides'),
                }),
                'slides'
              ),
            })
          ).choices[0].message.parsed?.slides || [];

        return parse;
      } catch (err) {
        console.log(err);
      }
    }

    return [];
  }
}
