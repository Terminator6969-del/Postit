// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import {
  BadRequestException,
  HttpException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Organization } from '@prisma/client';
import { TemporalService } from 'nestjs-temporal-core';
import { TypedSearchAttributes } from '@temporalio/common';
import { createReadStream, existsSync } from 'node:fs';
import { copyFile, mkdtemp, rm, stat, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, join, resolve, sep } from 'node:path';
import { MediaRepository } from '@postitza/nestjs-libraries/database/prisma/media/media.repository';
import { MediaService } from '@postitza/nestjs-libraries/database/prisma/media/media.service';
import { UploadFactory } from '@postitza/nestjs-libraries/upload/upload.factory';
import { CreateVideoEffectDto } from '@postitza/nestjs-libraries/dtos/media/create.video.effect.dto';
import { organizationId } from '@postitza/nestjs-libraries/temporal/temporal.search.attribute';
import { ioRedis } from '@postitza/nestjs-libraries/redis/redis.service';
import {
  NormalizedVideoEffect,
  planVideoEffect,
  normalizeVideoEffect,
  VideoEffectVideo,
  VideoEffectValidationError,
  parseFrameRate,
  rotatedDimensions,
  effectLabel,
} from '@postitza/nestjs-libraries/media/video.effects';
import { VideoEffectsRepository } from './video.effects.repository';

const MAX_EFFECTS_PER_DAY = 20;
// A claimed render that has gone quiet, or a queued job that was orphaned, is
// closed so the UI cannot poll forever after a worker/deployment interruption.
const STALE_RENDERING_AFTER_MINUTES = 30;
const STALE_QUEUED_AFTER_MINUTES = 4 * 60;
const FFMPEG_TIMEOUT_MS = 4 * 60 * 1000;
const FFPROBE_TIMEOUT_MS = 20 * 1000;
const MAX_VIDEO_PIXELS = 1920 * 1920;
const HEADLINE_FONT = 'headline.ttf';
const CUSTOMER_FALLBACK =
  'We couldn’t finish this effect. Your original video is unchanged.';

type EffectRow = NonNullable<
  Awaited<ReturnType<VideoEffectsRepository['getById']>>
>;

function runProcess(
  command: string,
  args: string[],
  options: { cwd?: string; timeoutMs: number }
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    let timedOut = false;

    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString();
    });
    child.stderr.on('data', (chunk: Buffer) => {
      stderr = (stderr + chunk.toString()).slice(-32000);
    });

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, options.timeoutMs);

    child.once('error', (error) => {
      clearTimeout(timer);
      rejectPromise(error);
    });
    child.once('close', (code, signal) => {
      clearTimeout(timer);
      if (timedOut) {
        rejectPromise(new Error(`${command} timed out`));
      } else if (code !== 0) {
        rejectPromise(
          new Error(
            `${command} exited with code ${
              code ?? signal ?? 'unknown'
            }: ${stderr.slice(-2000)}`
          )
        );
      } else {
        resolvePromise({ stdout, stderr });
      }
    });
  });
}

@Injectable()
export class VideoEffectsService {
  private storage = UploadFactory.createStorage();

  constructor(
    private _videoEffectsRepository: VideoEffectsRepository,
    private _mediaRepository: MediaRepository,
    private _mediaService: MediaService,
    private _temporalService: TemporalService
  ) {}

  async startEffect(
    org: Organization,
    mediaId: string,
    dto: CreateVideoEffectDto
  ) {
    const media = await this._mediaRepository.getMediaById(mediaId);
    if (
      !media ||
      media.organizationId !== org.id ||
      media.deletedAt ||
      media.status === 'processing'
    ) {
      throw new NotFoundException('Video not found');
    }
    if (media.status !== 'ready') {
      throw new BadRequestException('This video cannot be used.');
    }
    if (extname(media.name).toLowerCase() !== '.mp4') {
      throw new BadRequestException('Choose an MP4 video from your library.');
    }

    let effect: NormalizedVideoEffect;
    try {
      const input = await this.sourceInput(media);
      const video = await this.probeVideo(input);
      effect = normalizeVideoEffect(
        {
          type: dto.type,
          startSeconds: dto.startSeconds,
          durationSeconds: dto.durationSeconds,
          text: dto.text,
          position: dto.position,
        },
        video
      );
    } catch (error: any) {
      if (error instanceof VideoEffectValidationError) {
        throw new BadRequestException(error.message);
      }
      throw new BadRequestException(
        'We couldn’t read this video. Try another MP4.'
      );
    }

    const client = this._temporalService.client.getRawClient();
    if (!client) {
      throw new HttpException(
        'Quick effects are not available right now.',
        503
      );
    }

    // Counting and inserting must be one step per organization: parallel POSTs
    // would otherwise all see fewer than the cap and all create a render.
    const quotaLock = `videoEffectsQuota:${org.id}`;
    if (!(await ioRedis.set(quotaLock, '1', 'EX', 15, 'NX'))) {
      throw new HttpException(
        'Another effect is being started. Try again in a moment.',
        429
      );
    }

    let created: Awaited<ReturnType<VideoEffectsRepository['create']>>;
    try {
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
      if (
        (await this._videoEffectsRepository.countCreatedSince(org.id, since)) >=
        MAX_EFFECTS_PER_DAY
      ) {
        throw new HttpException(
          'You have reached the daily limit for quick effects. Try again tomorrow.',
          429
        );
      }
      created = await this._videoEffectsRepository.create(
        org.id,
        media.id,
        effect
      );
    } finally {
      await ioRedis.del(quotaLock);
    }

    try {
      await client.workflow.start('videoEffectWorkflow', {
        workflowId: `video-effect_${created.id}`,
        taskQueue: 'main',
        args: [{ effectId: created.id }],
        typedSearchAttributes: new TypedSearchAttributes([
          { key: organizationId, value: org.id },
        ]),
      });
    } catch (error) {
      console.error(`Could not start video effect ${created.id}:`, error);
      await this._videoEffectsRepository.fail(
        created.id,
        'The effect could not be started. Try again.'
      );
      throw new HttpException(
        'Quick effects are not available right now.',
        503
      );
    }

    return this.toPublic(created);
  }

  async getEffect(org: Organization, id: string) {
    let effect = await this._videoEffectsRepository.getForOrg(org.id, id);
    if (!effect) {
      throw new NotFoundException('Effect not found');
    }

    const staleAfterMinutes =
      effect.status === 'rendering'
        ? STALE_RENDERING_AFTER_MINUTES
        : effect.status === 'queued'
        ? STALE_QUEUED_AFTER_MINUTES
        : null;
    if (
      staleAfterMinutes !== null &&
      Date.now() - new Date(effect.updatedAt).getTime() >
        staleAfterMinutes * 60 * 1000
    ) {
      await this._videoEffectsRepository.fail(
        id,
        'This effect took too long and was cancelled. Try again.'
      );
      effect = await this._videoEffectsRepository.getForOrg(org.id, id);
    }

    return this.toPublic(effect!);
  }

  // Called by the workflow when the render activity ends in an unexpected
  // error (a worker restart, for example). Customer-facing messages are only
  // the ones this service wrote itself.
  async failEffect(effectId: string) {
    await this._videoEffectsRepository.fail(effectId, CUSTOMER_FALLBACK);
  }

  // Runs inside the orchestrator. It is idempotent: a retried activity picks
  // up a rendering row, and a finished row is never rendered twice.
  async renderEffect(effectId: string): Promise<void> {
    const effect = await this._videoEffectsRepository.getById(effectId);
    if (!effect || ['completed', 'failed'].includes(effect.status)) {
      return;
    }

    const claimed = await this._videoEffectsRepository.startRendering(effectId);
    if (!claimed.count) {
      return;
    }

    // A previous attempt saved the output but stopped before complete(). The
    // pointer is already on the row, so finish that attempt instead of
    // rendering and storing a second copy.
    if (effect.outputMediaId) {
      await this._videoEffectsRepository.complete(
        effect.id,
        effect.outputMediaId
      );
      return;
    }

    let workDir: string | null = null;
    try {
      const media = await this._mediaRepository.getMediaById(
        effect.sourceMediaId
      );
      if (
        !media ||
        media.organizationId !== effect.organizationId ||
        media.deletedAt
      ) {
        throw new VideoEffectValidationError(
          'The original video is no longer in your library.'
        );
      }

      const input = await this.sourceInput(media);
      const video = await this.probeVideo(input);
      const normalized = normalizeVideoEffect(
        {
          type: effect.type,
          startSeconds: effect.startSeconds,
          durationSeconds: effect.durationSeconds,
          text: effect.text,
          position: effect.position,
        },
        video
      );
      const plan = planVideoEffect(normalized, video);

      workDir = await mkdtemp(join(tmpdir(), 'postit-video-effect-'));
      const font = this.headlineFont();
      if (!font) {
        throw new Error('The headline font is not available');
      }
      await copyFile(font, join(workDir, HEADLINE_FONT));
      for (let index = 0; index < plan.textLines.length; index++) {
        await writeFile(
          join(workDir, `line-${index}.txt`),
          plan.textLines[index],
          'utf8'
        );
      }

      const outputPath = join(workDir, 'output.mp4');
      await runProcess(
        'ffmpeg',
        [
          '-y',
          '-hide_banner',
          '-loglevel',
          'error',
          '-i',
          input,
          '-filter_complex',
          plan.filterGraph,
          '-map',
          '[v]',
          '-map',
          '0:a:0?',
          '-map_metadata',
          '-1',
          '-c:v',
          'libx264',
          '-preset',
          'veryfast',
          '-crf',
          '20',
          '-pix_fmt',
          'yuv420p',
          '-c:a',
          'aac',
          '-b:a',
          '128k',
          '-ar',
          '48000',
          '-movflags',
          '+faststart',
          '-t',
          String(video.duration),
          outputPath,
        ],
        { cwd: workDir, timeoutMs: FFMPEG_TIMEOUT_MS }
      );

      const rendered = await stat(outputPath);
      if (rendered.size <= 0) {
        throw new Error('ffmpeg produced an empty file');
      }

      const uploaded = await this.storage.uploadStream(
        createReadStream(outputPath),
        'video/mp4',
        'mp4'
      );
      const stem = (
        basename(media.originalName || media.name)
          .replace(/\.[^.]+$/, '')
          .trim() || 'video'
      ).slice(0, 80);
      const saved = await this._mediaService.saveFile(
        effect.organizationId,
        uploaded.filename,
        uploaded.path,
        `${stem} - ${effectLabel(normalized.type)}.mp4`.slice(0, 180)
      );

      await this._videoEffectsRepository.recordOutput(effect.id, saved.id);
      await this._videoEffectsRepository.complete(effect.id, saved.id);
    } catch (error: any) {
      const customerMessage =
        error instanceof VideoEffectValidationError
          ? error.message
          : /timed out/i.test(String(error?.message || ''))
          ? 'This render took too long. Try a shorter clip.'
          : CUSTOMER_FALLBACK;
      console.error(
        `Video effect ${effectId} failed:`,
        String(error?.message || error)
          .replace(/https?:\/\/[^\s"'\\]+/g, '[url]')
          .slice(0, 4000)
      );
      await this._videoEffectsRepository.fail(effectId, customerMessage);
    } finally {
      if (workDir) {
        await rm(workDir, { recursive: true, force: true }).catch((error) => {
          console.error(`Could not remove video effect temp files:`, error);
        });
      }
    }
  }

  private async toPublic(effect: EffectRow) {
    let outputMedia = null;
    if (effect.outputMediaId) {
      const media = await this._mediaService
        .getMediaStatus(effect.organizationId, effect.outputMediaId)
        .catch(() => null);
      if (media) {
        outputMedia = {
          id: media.id,
          name: media.name,
          originalName: media.originalName,
          path: media.path,
          thumbnail: media.thumbnail,
          alt: media.alt,
        };
      }
    }

    return {
      id: effect.id,
      type: effect.type,
      status: effect.status,
      error: effect.error,
      startSeconds: effect.startSeconds,
      durationSeconds: effect.durationSeconds,
      text: effect.text,
      position: effect.position,
      sourceMediaId: effect.sourceMediaId,
      outputMedia,
      createdAt: effect.createdAt,
      completedAt: effect.completedAt,
    };
  }

  private async sourceInput(media: {
    path: string;
    name: string;
  }): Promise<string> {
    if ((process.env.STORAGE_PROVIDER || 'local') !== 'local') {
      if (this.storage.signDownloadUrl) {
        return this.storage.signDownloadUrl(media.name);
      }
      return media.path;
    }

    const uploadDirectory = process.env.UPLOAD_DIRECTORY;
    if (!uploadDirectory) {
      throw new Error('UPLOAD_DIRECTORY is not configured');
    }

    let relative = '';
    const publicPrefix = `${process.env.FRONTEND_URL || ''}/uploads/`;
    if (media.path.startsWith(publicPrefix)) {
      relative = media.path.slice(publicPrefix.length);
    } else {
      try {
        const pathname = new URL(media.path).pathname;
        if (pathname.startsWith('/uploads/')) {
          relative = pathname.slice('/uploads/'.length);
        }
      } catch {
        // handled below as an unusable path
      }
    }

    if (!relative) {
      throw new Error('The video path is not inside the uploads directory');
    }

    const base = resolve(uploadDirectory);
    const local = resolve(base, decodeURIComponent(relative));
    if (!local.startsWith(base + sep)) {
      throw new Error('The video path is outside the uploads directory');
    }
    if (!existsSync(local)) {
      throw new Error('The source video file is missing');
    }
    return local;
  }

  private async probeVideo(input: string): Promise<VideoEffectVideo> {
    let stdout: string;
    try {
      ({ stdout } = await runProcess(
        'ffprobe',
        [
          '-v',
          'error',
          '-print_format',
          'json',
          '-show_format',
          '-show_streams',
          input,
        ],
        { timeoutMs: FFPROBE_TIMEOUT_MS }
      ));
    } catch (error: any) {
      console.error(
        'Video effect probe failed:',
        String(error?.message || error)
          .replace(/https?:\/\/[^\s"'\\]+/g, '[url]')
          .slice(0, 2000)
      );
      throw new VideoEffectValidationError(
        'We couldn’t read this video. Try another MP4.'
      );
    }

    let parsed: any;
    try {
      parsed = JSON.parse(stdout);
    } catch {
      throw new VideoEffectValidationError(
        'We couldn’t read this video. Try another MP4.'
      );
    }

    const stream = (parsed.streams || []).find(
      (value: any) =>
        value.codec_type === 'video' && value.disposition?.attached_pic !== 1
    );
    if (!stream) {
      throw new VideoEffectValidationError('This file has no video track.');
    }

    const duration = Number(parsed.format?.duration || stream.duration);
    const width = Number(stream.width);
    const height = Number(stream.height);
    if (
      !Number.isFinite(duration) ||
      duration <= 0 ||
      !Number.isInteger(width) ||
      !Number.isInteger(height) ||
      width < 2 ||
      height < 2
    ) {
      throw new VideoEffectValidationError(
        'We couldn’t read this video. Try another MP4.'
      );
    }
    if (width * height > MAX_VIDEO_PIXELS) {
      throw new VideoEffectValidationError(
        'Use a video up to 1080p for quick effects.'
      );
    }
    if (width % 2 || height % 2) {
      throw new VideoEffectValidationError(
        'This video’s dimensions are not supported. Use a standard 1080p or vertical export.'
      );
    }

    const rotation =
      stream.tags?.rotate ??
      (stream.side_data_list || []).find(
        (value: any) => value.rotation !== undefined
      )?.rotation;
    const dimensions = rotatedDimensions(width, height, rotation);
    const fpsSource =
      stream.avg_frame_rate && stream.avg_frame_rate !== '0/0'
        ? stream.avg_frame_rate
        : stream.r_frame_rate;

    return {
      width: dimensions.width,
      height: dimensions.height,
      duration,
      fps: parseFrameRate(fpsSource),
      hasAudio: (parsed.streams || []).some(
        (value: any) => value.codec_type === 'audio'
      ),
    };
  }

  private headlineFont() {
    if (
      process.env.VIDEO_EFFECT_FONT &&
      existsSync(process.env.VIDEO_EFFECT_FONT)
    ) {
      return process.env.VIDEO_EFFECT_FONT;
    }

    // The orchestrator's working directory is apps/orchestrator, while the
    // backend's is apps/backend. Walk up from both the working directory and
    // this module so the lookup does not depend on how pm2 launched the worker.
    const findFrom = (start: string) => {
      let directory = resolve(start);
      for (let depth = 0; depth < 14; depth++) {
        const candidate = join(
          directory,
          'apps/frontend/public/fonts/DMSans-Bold.ttf'
        );
        if (existsSync(candidate)) {
          return candidate;
        }
        const parent = dirname(directory);
        if (parent === directory) break;
        directory = parent;
      }
      return null;
    };

    return (
      findFrom(process.cwd()) ||
      findFrom(__dirname) ||
      [
        '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
        '/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf',
      ].find((candidate) => existsSync(candidate))
    );
  }
}
