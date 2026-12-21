// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Organization } from '@prisma/client';
import { createGatewayProvider } from '@ai-sdk/gateway';
import { experimental_transcribe as transcribe } from 'ai';
import { execFile as execFileCb } from 'node:child_process';
import { promisify } from 'node:util';
import { createReadStream } from 'node:fs';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  aiApiKey,
  hasAiApiKey,
} from '@postitza/nestjs-libraries/openai/ai.config';
import { PrismaRepository } from '@postitza/nestjs-libraries/database/prisma/prisma.service';
import { MediaService } from '@postitza/nestjs-libraries/database/prisma/media/media.service';
import { IntegrationService } from '@postitza/nestjs-libraries/database/prisma/integrations/integration.service';
import { PostsService } from '@postitza/nestjs-libraries/database/prisma/posts/posts.service';
import { SubscriptionService } from '@postitza/nestjs-libraries/database/prisma/subscriptions/subscription.service';
import { UploadFactory } from '@postitza/nestjs-libraries/upload/upload.factory';
import { StudioDraftDto, RenderStudioDto, StudioStyleDto } from '@postitza/nestjs-libraries/dtos/studio/studio.dto';

const execFile = promisify(execFileCb);
const VIDEO_EXTENSIONS = /\.(mp4|mov|webm|m4v)(?:$|[?#])/i;
const MAX_TRANSCRIBE_SECONDS = 180;
const MAX_RENDER_SECONDS = 180;
const MAX_RENDER_SEGMENTS = 60;

export interface StudioSegment {
  id: string;
  text: string;
  start: number;
  end: number;
  cut: boolean;
}

export interface StudioSource {
  id: string;
  name: string;
  path: string;
  thumbnail: string | null;
  createdAt: string;
}

export interface StudioTranscriptResult {
  media: StudioSource;
  text: string;
  language: string | null;
  durationSeconds: number;
  segments: StudioSegment[];
}

function ffmpegPath() {
  return process.env.FFMPEG_PATH || 'ffmpeg';
}

function ffprobePath() {
  return process.env.FFPROBE_PATH || 'ffprobe';
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeStyle(style?: StudioStyleDto): Required<StudioStyleDto> {
  const color = /^#[0-9a-f]{6}$/i.test(style?.color || '') ? style!.color! : '#ffffff';
  return {
    color,
    fontSize: Math.max(42, Math.min(112, Number(style?.fontSize) || 72)),
    uppercase: !!style?.uppercase,
    position: ['top', 'middle', 'bottom'].includes(style?.position || '')
      ? (style!.position as 'top' | 'middle' | 'bottom')
      : 'bottom',
  };
}

function assColour(hex: string) {
  const clean = hex.replace('#', '');
  return `&H00${clean.slice(4, 6)}${clean.slice(2, 4)}${clean.slice(0, 2)}`.toUpperCase();
}

function assTime(seconds: number) {
  const value = Math.max(0, seconds);
  const hours = Math.floor(value / 3600);
  const minutes = Math.floor((value % 3600) / 60);
  const secs = Math.floor(value % 60);
  const centis = Math.floor((value - Math.floor(value)) * 100);
  return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

function wrapCaption(text: string, max = 30) {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    if (line.length + word.length + 1 > max && line) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines.join('\\N');
}

function escapeAss(text: string) {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/{/g, '(')
    .replace(/}/g, ')')
    .replace(/\r?\n/g, ' ');
}

function buildAss(
  segments: { start: number; end: number; text: string }[],
  style: Required<StudioStyleDto>
) {
  const align = style.position === 'top' ? 8 : style.position === 'middle' ? 5 : 2;
  const marginV = style.position === 'bottom' ? 330 : style.position === 'top' ? 260 : 0;
  const lines = [
    '[Script Info]',
    'ScriptType: v4.00+',
    'PlayResX: 1080',
    'PlayResY: 1920',
    'WrapStyle: 0',
    'ScaledBorderAndShadow: yes',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    `Style: Caption,Arial,${style.fontSize},${assColour(style.color)},&H000000FF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,7,0,${align},110,110,${marginV},1`,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
    ...segments.map((segment) => {
      const text = escapeAss(style.uppercase ? segment.text.toUpperCase() : segment.text);
      return `Dialogue: 0,${assTime(segment.start)},${assTime(segment.end)},Caption,,0,0,0,,${wrapCaption(text)}`;
    }),
  ];
  return lines.join('\n');
}

@Injectable()
export class StudioService {
  private readonly storage = UploadFactory.createStorage();
  private readonly renderingOrganizations = new Set<string>();

  constructor(
    private readonly _media: PrismaRepository<'media'>,
    private readonly _mediaService: MediaService,
    private readonly _integrationService: IntegrationService,
    private readonly _postsService: PostsService,
    private readonly _subscriptionService: SubscriptionService
  ) {}

  private async ownedMedia(organizationId: string, mediaId: string) {
    const media = await this._media.model.media.findFirst({
      where: { id: mediaId, organizationId, deletedAt: null },
    });
    if (!media) throw new NotFoundException('Video not found');
    if (!VIDEO_EXTENSIONS.test(media.name || media.path)) {
      throw new BadRequestException('Choose a video file from your Media library.');
    }
    return media;
  }

  private toSource(media: any): StudioSource {
    return {
      id: media.id,
      name: media.originalName || media.name,
      path: media.path,
      thumbnail: media.thumbnail || null,
      createdAt:
        media.createdAt instanceof Date
          ? media.createdAt.toISOString()
          : String(media.createdAt),
    };
  }

  async listSources(organizationId: string): Promise<StudioSource[]> {
    const extensionEnds = ['.mp4', '.mov', '.webm', '.m4v'];
    const media = await this._media.model.media.findMany({
      where: {
        organizationId,
        deletedAt: null,
        status: 'ready',
        OR: extensionEnds.flatMap((extension) => [
          { name: { endsWith: extension, mode: 'insensitive' as const } },
          { originalName: { endsWith: extension, mode: 'insensitive' as const } },
        ]),
      },
      orderBy: { createdAt: 'desc' },
      take: 80,
    });
    return media.slice(0, 24).map((item) => this.toSource(item));
  }

  private async probe(mediaPath: string) {
    let stdout = '';
    try {
      const result = await execFile(
        ffprobePath(),
        [
          '-v',
          'error',
          '-show_entries',
          'format=duration:stream=codec_type',
          '-of',
          'json',
          mediaPath,
        ],
        { timeout: 20_000, maxBuffer: 1024 * 1024 }
      );
      stdout = result.stdout;
    } catch (error: any) {
      const detail = String(error?.stderr || error?.message || '').slice(0, 240);
      throw new BadRequestException(`Could not read that video: ${detail || 'invalid file'}`);
    }
    let info: any = {};
    try {
      info = JSON.parse(stdout);
    } catch {
      info = {};
    }
    const durationSeconds = Number(info?.format?.duration) || 0;
    const hasAudio = (info?.streams || []).some((stream: any) => stream.codec_type === 'audio');
    return { durationSeconds, hasAudio };
  }

  async transcribe(organization: Organization, mediaId: string): Promise<StudioTranscriptResult> {
    const media = await this.ownedMedia(organization.id, mediaId);
    if (!hasAiApiKey('draft')) {
      throw new ServiceUnavailableException('Transcription is not configured on this server.');
    }
    const info = await this.probe(media.path);
    if (info.durationSeconds > MAX_TRANSCRIBE_SECONDS) {
      throw new BadRequestException(
        `Studio transcription currently supports videos up to ${MAX_TRANSCRIBE_SECONDS / 60} minutes.`
      );
    }
    if (!info.hasAudio) {
      throw new BadRequestException('This video has no audio track to transcribe.');
    }

    const charge = await this._subscriptionService.chargeAction(organization, 'studio_transcribe');
    let dir = '';
    try {
      dir = await mkdtemp(join(tmpdir(), 'postit-studio-'));
      const audioPath = join(dir, 'audio.mp3');
      await execFile(
        ffmpegPath(),
        [
          '-hide_banner',
          '-loglevel',
          'error',
          '-y',
          '-i',
          media.path,
          '-vn',
          '-ac',
          '1',
          '-ar',
          '16000',
          '-t',
          String(MAX_TRANSCRIBE_SECONDS),
          '-b:a',
          '32k',
          audioPath,
        ],
        { timeout: 60_000, maxBuffer: 1024 * 1024 }
      );
      const audio = await readFile(audioPath);
      const gateway = createGatewayProvider({ apiKey: aiApiKey('draft') });
      const result = await transcribe({
        model: gateway.transcription(process.env.AI_MODEL_TRANSCRIBE || 'openai/whisper-1'),
        audio: new Uint8Array(audio),
        abortSignal: AbortSignal.timeout(120_000),
        maxRetries: 0,
        providerOptions: {
          openai: { timestampGranularities: ['segment'] },
          gateway: { timestampGranularities: ['segment'] },
        },
      });
      const text = String(result.text || '').trim();
      if (!text) {
        throw new BadRequestException('No speech was found in this video.');
      }
      let segments = (result.segments || [])
        .map((segment, index) => ({
          id: `seg-${index + 1}`,
          text: String(segment.text || '').trim(),
          start: Math.max(0, Number(segment.startSecond) || 0),
          end: Math.max(0, Number(segment.endSecond) || 0),
          cut: false,
        }))
        .filter((segment) => segment.text && segment.end > segment.start)
        .sort((a, b) => a.start - b.start);
      const durationSeconds =
        Number(result.durationInSeconds) || info.durationSeconds || (segments.at(-1)?.end || 0);
      if (!segments.length) {
        segments = [{ id: 'seg-1', text, start: 0, end: durationSeconds, cut: false }];
      }
      return {
        media: this.toSource(media),
        text,
        language: result.language || null,
        durationSeconds,
        segments,
      };
    } catch (error) {
      await this._subscriptionService.refundAction(organization.id, charge);
      if ((error as any)?.name === 'TimeoutError' || (error as any)?.name === 'AbortError') {
        throw new ServiceUnavailableException('Transcription took too long. Your credits were refunded — please try again.');
      }
      throw error;
    } finally {
      if (dir) await rm(dir, { recursive: true, force: true }).catch(() => undefined);
    }
  }

  async render(organization: Organization, dto: RenderStudioDto) {
    if (this.renderingOrganizations.has(organization.id)) {
      throw new HttpException('A Studio render is already running. Wait for it to finish.', HttpStatus.TOO_MANY_REQUESTS);
    }
    this.renderingOrganizations.add(organization.id);
    try {
      return await this.renderNow(organization, dto);
    } finally {
      this.renderingOrganizations.delete(organization.id);
    }
  }

  private async renderNow(organization: Organization, dto: RenderStudioDto) {
    const media = await this.ownedMedia(organization.id, dto.mediaId);
    const info = await this.probe(media.path);
    const duration = info.durationSeconds || Infinity;
    const kept = (dto.segments || [])
      .map((segment) => ({
        ...segment,
        start: Math.max(0, Math.min(duration, Number(segment.start))),
        end: Math.max(0, Math.min(duration, Number(segment.end))),
        text: String(segment.text || '').trim(),
      }))
      .filter((segment) => !segment.cut && segment.text && segment.end > segment.start + 0.05)
      .sort((a, b) => a.start - b.start);
    if (!kept.length) {
      throw new BadRequestException('Keep at least one transcript segment before rendering.');
    }
    if (kept.length > MAX_RENDER_SEGMENTS) {
      throw new BadRequestException(`A Studio render can contain at most ${MAX_RENDER_SEGMENTS} kept segments.`);
    }
    const totalDuration = kept.reduce((sum, segment) => sum + segment.end - segment.start, 0);
    if (totalDuration > MAX_RENDER_SECONDS) {
      throw new BadRequestException(`A Studio render currently supports up to ${MAX_RENDER_SECONDS / 60} minutes of kept video.`);
    }
    const style = safeStyle(dto.style);
    const dir = await mkdtemp(join(tmpdir(), 'postit-studio-'));
    try {
      const assPath = join(dir, 'captions.ass').replace(/\\/g, '/');
      const outputPath = join(dir, 'render.mp4');
      const subs: { start: number; end: number; text: string }[] = [];
      let cursor = 0;
      const filters: string[] = [];
      for (let index = 0; index < kept.length; index++) {
        const segment = kept[index];
        const length = segment.end - segment.start;
        subs.push({
          start: cursor,
          end: cursor + length,
          text: segment.text,
        });
        cursor += length;
        filters.push(`[0:v]trim=start=${segment.start.toFixed(3)}:end=${segment.end.toFixed(3)},setpts=PTS-STARTPTS[v${index}]`);
        if (info.hasAudio) {
          filters.push(`[0:a]atrim=start=${segment.start.toFixed(3)}:end=${segment.end.toFixed(3)},asetpts=PTS-STARTPTS[a${index}]`);
        }
      }
      let videoOut = '[v0]';
      let audioOut = '[a0]';
      if (kept.length > 1) {
        filters.push(
          kept
            .map((_, index) => (info.hasAudio ? `[v${index}][a${index}]` : `[v${index}]`))
            .join('') + `concat=n=${kept.length}:v=1:a=${info.hasAudio ? 1 : 0}[vcat]${info.hasAudio ? '[acat]' : ''}`
        );
        videoOut = '[vcat]';
        audioOut = '[acat]';
      }
      await writeFile(assPath, buildAss(subs, style), 'utf8');
      filters.push(
        `${videoOut}scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,ass=filename='${assPath}'[vout]`
      );
      await execFile(
        ffmpegPath(),
        [
          '-hide_banner',
          '-loglevel',
          'error',
          '-y',
          '-i',
          media.path,
          '-filter_complex',
          filters.join(';'),
          '-map',
          '[vout]',
          ...(info.hasAudio ? ['-map', audioOut, '-c:a', 'aac', '-b:a', '128k'] : ['-an']),
          '-c:v',
          'libx264',
          '-preset',
          'veryfast',
          '-crf',
          '22',
          '-pix_fmt',
          'yuv420p',
          '-movflags',
          '+faststart',
          outputPath,
        ],
        { timeout: 240_000, maxBuffer: 2 * 1024 * 1024 }
      );

      const uploaded = await this.storage.uploadStream(
        createReadStream(outputPath),
        'video/mp4',
        'mp4'
      );
      const label = (media.originalName || media.name).replace(/\.[^.]+$/, '');
      const renderName = `Studio - ${label}.mp4`;
      const saved = await this._mediaService.saveFile(
        organization.id,
        uploaded.originalname || uploaded.filename || `${uploaded.filename}`,
        uploaded.path,
        renderName
      );
      const bytes = (await stat(outputPath)).size;
      await this._media.model.media.update({
        where: { id: saved.id },
        data: { type: 'video', fileSize: bytes, thumbnail: media.thumbnail || null },
      });
      return {
        media: {
          id: saved.id,
          name: renderName,
          path: saved.path,
          thumbnail: media.thumbnail || null,
          type: 'video',
        },
        durationSeconds: Math.round(cursor * 100) / 100,
        width: 1080,
        height: 1920,
      };
    } catch (error: any) {
      const detail = String(error?.stderr || error?.message || '').slice(0, 400);
      throw new BadRequestException(detail || 'Could not render this edit.');
    } finally {
      await rm(dir, { recursive: true, force: true }).catch(() => undefined);
    }
  }

  async createDraft(organization: Organization, dto: StudioDraftDto) {
    const media = await this.ownedMedia(organization.id, dto.mediaId);
    const integrations = await Promise.all(
      Array.from(new Set(dto.integrationIds)).map((id) =>
        this._integrationService.getIntegrationById(organization.id, id)
      )
    );
    if (integrations.some((integration) => !integration || integration.deletedAt || integration.disabled)) {
      throw new BadRequestException('Choose one or more active connected channels.');
    }
    const date = new Date(dto.date);
    if (Number.isNaN(date.getTime())) throw new BadRequestException('Choose a valid date.');
    const caption = dto.caption.trim();
    if (!caption) throw new BadRequestException('Write a caption before creating the draft.');
    const content = `<p>${escapeHtml(caption).replace(/\n/g, '<br>')}</p>`;
    const raw: any = {
      type: 'draft',
      shortLink: false,
      date: date.toISOString(),
      tags: [],
      posts: integrations.map((integration) => ({
        integration: { id: integration!.id },
        value: [
          {
            content,
            image: [{ id: media.id, path: media.path }],
          },
        ],
      })),
    };
    const mapped = await this._postsService.mapTypeToPost(raw, organization.id);
    const created = await this._postsService.createPost(organization.id, mapped, 'WEB');
    return { posts: created };
  }
}
