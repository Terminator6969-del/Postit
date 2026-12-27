// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import React, {
  FC,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import useSWR from 'swr';
import clsx from 'clsx';
import { useFetch } from '@postitza/helpers/utils/custom.fetch';
import { useMediaDirectory } from '@postitza/react/helpers/use.media.directory';
import {
  cleanHeadline,
  HEADLINE_MAX_CHARS,
  HEADLINE_MAX_DURATION,
  HEADLINE_MIN_DURATION,
  headlineError,
  PUNCH_IN_MIN_TAIL_SECONDS,
  PUNCH_IN_RAMP_SECONDS,
  PUNCH_IN_ZOOM,
  wrapHeadlineLines,
} from '@postitza/helpers/utils/video.effects.shared';

export interface QuickEffectMedia {
  id: string;
  name?: string | null;
  originalName?: string | null;
  path: string;
  thumbnail?: string | null;
  alt?: string | null;
}

type QuickEffectType = 'punch-in' | 'headline';
type QuickEffectPosition = 'top' | 'lower';

interface VideoEffectJob {
  id: string;
  type: QuickEffectType;
  status: 'queued' | 'rendering' | 'completed' | 'failed';
  error?: string | null;
  startSeconds: number;
  durationSeconds?: number | null;
  text?: string | null;
  position?: QuickEffectPosition | null;
  outputMedia?: QuickEffectMedia | null;
}

const useVideoEffect = (effectId: string | null) => {
  const fetch = useFetch();
  return useSWR<VideoEffectJob>(
    effectId ? `video-effect-${effectId}` : null,
    async () => {
      const response = await fetch(`/media/effects/${effectId}`);
      if (!response.ok) {
        throw new Error(await responseMessage(response));
      }
      return response.json();
    },
    {
      refreshInterval: (latest) =>
        latest && ['queued', 'rendering'].includes(latest.status) ? 1500 : 0,
      revalidateOnFocus: false,
    }
  );
};

async function responseMessage(response: Response, fallback?: string) {
  try {
    const body = await response.json();
    const message = body?.message;
    if (typeof message === 'string') return message;
    if (Array.isArray(message)) return message.join(' ');
  } catch {
    // the status text is the only reliable answer for a non-JSON proxy error
  }
  return fallback || response.statusText || 'Something went wrong. Try again.';
}

function formatTime(seconds: number) {
  const safe = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  const minutes = Math.floor(safe / 60);
  const remainder = (safe - minutes * 60).toFixed(1).padStart(4, '0');
  return `${minutes}:${remainder}`;
}

const roundToTenth = (value: number) => Math.round(value * 10) / 10;

const SparkleIcon: FC<{ className?: string }> = ({ className }) => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 20 20"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    <path
      d="M8.7 2.2c.2-.6 1.1-.6 1.3 0l1 3.2c.2.5.5.9 1 1l3.2 1c.6.2.6 1.1 0 1.3l-3.2 1c-.5.2-.8.5-1 1l-1 3.2c-.2.6-1.1.6-1.3 0l-1-3.2c-.2-.5-.5-.8-1-1l-3.2-1c-.6-.2-.6-1.1 0-1.3l3.2-1c.5-.2.8-.5 1-1l1-3.2Z"
      fill="currentColor"
    />
    <path
      d="M15.2 13.4c.1-.3.6-.3.7 0l.4 1.2c.1.3.3.5.6.6l1.2.4c.3.1.3.6 0 .7l-1.2.4c-.3.1-.5.3-.6.6l-.4 1.2c-.1.3-.6.3-.7 0l-.4-1.2c-.1-.3-.3-.5-.6-.6l-1.2-.4c-.3-.1-.3-.6 0-.7l1.2-.4c.3-.1.5-.3.6-.6l.4-1.2Z"
      fill="currentColor"
      opacity=".7"
    />
  </svg>
);

function PunchIcon() {
  return (
    <span className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-[10px] bg-[#1b1730]">
      <svg
        width="25"
        height="25"
        viewBox="0 0 28 28"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="3"
          y="5"
          width="22"
          height="18"
          rx="4"
          stroke="#c8b6ff"
          strokeWidth="2"
        />
        <path
          d="M8 10v-.5c0-.8.7-1.5 1.5-1.5H10M20 10v-.5c0-.8-.7-1.5-1.5-1.5H18M8 18v.5c0 .8.7 1.5 1.5 1.5H10M20 18v.5c0 .8-.7 1.5-1.5 1.5H18"
          stroke="#f6d743"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="m14 9.5 4 4.5-4 4.5M18 14h-6"
          stroke="#f6d743"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

function HeadlineIcon() {
  return (
    <span className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-[10px] bg-[#332f15]">
      <span className="font-dm text-[11px] font-bold leading-[1.15] tracking-tight text-[#111]">
        <span className="block bg-[#f6d743] px-[4px] py-[1px]">BOLD</span>
        <span className="mt-[3px] block bg-[#f6d743] px-[4px] py-[1px]">
          TEXT
        </span>
      </span>
    </span>
  );
}

export const QuickEffectsModal: FC<{
  media: QuickEffectMedia;
  onClose: () => void;
  onCompleted?: () => void;
  onUse?: (media: QuickEffectMedia) => void;
}> = ({ media, onClose, onCompleted, onUse }) => {
  const fetch = useFetch();
  const mediaDirectory = useMediaDirectory();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stopAtRef = useRef<number | null>(null);
  const initializedRef = useRef(false);
  const completedRef = useRef<string | null>(null);

  const [effectType, setEffectType] = useState<QuickEffectType>('punch-in');
  const [headlineText, setHeadlineText] = useState('');
  const [startSeconds, setStartSeconds] = useState(1);
  const [headlineDuration, setHeadlineDuration] = useState(2.5);
  const [position, setPosition] = useState<QuickEffectPosition>('top');
  const [duration, setDuration] = useState(0);
  const [dimensions, setDimensions] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [previewReady, setPreviewReady] = useState(false);
  const [effectId, setEffectId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    data: job,
    error: jobError,
    mutate: refreshJob,
  } = useVideoEffect(effectId);
  const stage = effectId
    ? job?.status === 'completed'
      ? 'done'
      : job?.status === 'failed'
      ? 'failed'
      : 'rendering'
    : 'edit';

  useEffect(() => {
    if (
      job?.status === 'completed' &&
      job.outputMedia &&
      completedRef.current !== job.id
    ) {
      completedRef.current = job.id;
      onCompleted?.();
    }
  }, [job?.id, job?.status, job?.outputMedia, onCompleted]);

  useEffect(() => {
    if (stage !== 'edit') {
      setPlaying(false);
      setPreviewReady(false);
    }
  }, [stage]);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const tick = () => {
      const video = videoRef.current;
      if (video) {
        const time = video.currentTime;
        setCurrentTime(time);
        if (stopAtRef.current !== null && time >= stopAtRef.current) {
          stopAtRef.current = null;
          video.pause();
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const maxStart = useMemo(() => {
    if (!duration) return 0;
    const limit =
      effectType === 'punch-in'
        ? duration - PUNCH_IN_MIN_TAIL_SECONDS
        : duration - headlineDuration;
    return Math.max(0, Math.floor(limit * 10) / 10);
  }, [duration, effectType, headlineDuration]);

  useEffect(() => {
    if (duration > 0 && startSeconds > maxStart + 0.0001) {
      setStartSeconds(maxStart);
    }
  }, [duration, maxStart, startSeconds]);

  const headlineIssue = useMemo(
    () => (headlineText.trim() ? headlineError(headlineText) : null),
    [headlineText]
  );

  const previewLines = useMemo(() => {
    const text = cleanHeadline(headlineText);
    if (!text || headlineError(text)) return [];
    try {
      return wrapHeadlineLines(text);
    } catch {
      return [];
    }
  }, [headlineText]);

  const previewLayout = useMemo(() => {
    if (!dimensions || !previewLines.length) {
      return { fontSizeCqw: 8, topPercent: 15 };
    }
    const longest = Math.max(...previewLines.map((line) => line.length));
    const cap = Math.min(
      96,
      Math.floor(dimensions.width * 0.085),
      Math.floor(dimensions.height * 0.07)
    );
    const fitted = Math.floor((dimensions.width * 0.82) / (longest * 0.68));
    const fontSize = Math.max(40, Math.min(cap, fitted));
    const lineHeight = Math.round(fontSize * 1.22 + 28);
    const padding = Math.round(fontSize * 0.22);
    const absoluteTop =
      position === 'lower'
        ? Math.round(
            dimensions.height * 0.76 -
              previewLines.length * lineHeight -
              padding
          )
        : Math.round(dimensions.height * 0.15);
    return {
      fontSizeCqw: (fontSize / dimensions.width) * 100,
      topPercent: (Math.max(0, absoluteTop) / dimensions.height) * 100,
    };
  }, [dimensions, previewLines, position]);

  const headlineVisible =
    effectType === 'headline' &&
    previewLines.length > 0 &&
    currentTime >= startSeconds &&
    currentTime < startSeconds + headlineDuration;

  const punchProgress =
    effectType === 'punch-in' && currentTime >= startSeconds
      ? Math.min(1, (currentTime - startSeconds) / PUNCH_IN_RAMP_SECONDS)
      : 0;
  const previewZoom = 1 + (PUNCH_IN_ZOOM - 1) * punchProgress;

  const onLoadedMetadata = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const nextDuration = Number(video.duration);
    if (!Number.isFinite(nextDuration) || nextDuration <= 0) return;
    setDuration(nextDuration);
    setDimensions({
      width: video.videoWidth,
      height: video.videoHeight,
    });

    if (!initializedRef.current) {
      initializedRef.current = true;
      const nextStart = Math.min(
        1,
        roundToTenth(Math.max(0, nextDuration * 0.2))
      );
      setStartSeconds(nextStart);
      setHeadlineDuration(
        roundToTenth(
          Math.max(
            HEADLINE_MIN_DURATION,
            Math.min(2.5, nextDuration - nextStart)
          )
        )
      );
    }
  }, []);

  const seekToMoment = useCallback(() => {
    const video = videoRef.current;
    if (!video || !duration) return;
    const target =
      effectType === 'headline'
        ? startSeconds + Math.min(headlineDuration, 1) / 2
        : startSeconds + 0.55;
    const next = Math.max(0, Math.min(duration - 0.05, target));
    video.currentTime = next;
    setCurrentTime(next);
  }, [duration, effectType, startSeconds, headlineDuration]);

  useEffect(() => {
    if (stage !== 'edit' || !duration) return;
    const video = videoRef.current;
    if (!video) return;
    video.pause();
    stopAtRef.current = null;
    seekToMoment();
  }, [
    stage,
    duration,
    effectType,
    startSeconds,
    headlineDuration,
    seekToMoment,
  ]);

  const togglePreview = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !duration) return;
    if (!video.paused) {
      video.pause();
      return;
    }
    const from = Math.max(0, startSeconds - 0.7);
    const until =
      effectType === 'headline'
        ? Math.min(duration, startSeconds + headlineDuration + 0.4)
        : Math.min(duration, startSeconds + 1);
    stopAtRef.current = until;
    video.currentTime = from;
    setCurrentTime(from);
    try {
      await video.play();
    } catch {
      stopAtRef.current = null;
      setSubmitError(
        'Your browser would not play the preview. You can still render the video.'
      );
    }
  }, [duration, effectType, headlineDuration, startSeconds]);

  const chooseEffect = (type: QuickEffectType) => {
    setSubmitError(null);
    setEffectType(type);
  };

  const submit = useCallback(async () => {
    if (!duration) return;
    if (effectType === 'headline') {
      const issue = headlineError(headlineText);
      if (issue) {
        setSubmitError(issue);
        return;
      }
    }
    videoRef.current?.pause();
    setPlaying(false);
    setSubmitting(true);
    setSubmitError(null);
    const body =
      effectType === 'punch-in'
        ? {
            type: effectType,
            startSeconds,
          }
        : {
            type: effectType,
            startSeconds,
            durationSeconds: headlineDuration,
            text: cleanHeadline(headlineText),
            position,
          };
    try {
      const response = await fetch(`/media/${media.id}/effects`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        setSubmitError(
          await responseMessage(
            response,
            'The effect could not be started. Try again.'
          )
        );
        return;
      }
      const created = (await response.json()) as VideoEffectJob;
      completedRef.current = null;
      setEffectId(created.id);
    } catch {
      setSubmitError(
        'Could not reach Postit. Check your connection and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }, [
    duration,
    effectType,
    fetch,
    headlineDuration,
    headlineText,
    media.id,
    position,
    startSeconds,
  ]);

  const useResult = useCallback(() => {
    if (job?.outputMedia && onUse) {
      onUse(job.outputMedia);
    }
    onClose();
  }, [job?.outputMedia, onClose, onUse]);

  const aspectRatio = dimensions
    ? `${dimensions.width} / ${dimensions.height}`
    : '9 / 16';
  const sourceUrl = mediaDirectory.set(media.path);
  const isLandscape = !!dimensions && dimensions.width > dimensions.height;
  const showHeadlineControls = effectType === 'headline';
  const canSubmit =
    !!duration &&
    !submitting &&
    (effectType === 'punch-in' || !headlineError(headlineText));

  if (stage === 'rendering') {
    return (
      <div className="flex w-full flex-col gap-[24px] whitespace-normal py-[8px] mobile:pb-[88px]">
        <div className="flex flex-col items-center justify-center gap-[16px] rounded-[18px] border border-newColColor bg-newBgColor px-[24px] py-[48px] text-center">
          <div className="h-[32px] w-[32px] animate-spin rounded-full border-[3px] border-[#612BD3] border-t-transparent" />
          <div className="text-[20px] font-[600]">
            {job?.status === 'rendering'
              ? 'Adding your effect…'
              : 'Your effect is queued…'}
          </div>
          <div className="max-w-[400px] text-[14px] leading-[1.55] text-newTextColor/60">
            We’re rendering a new copy of your video. Your original stays in the
            library. You can close this window; the finished video will still be
            saved there.
          </div>
          {jobError && (
            <div className="flex flex-col items-center gap-[8px]">
              <div className="text-[13px] text-red-400">
                Couldn’t check the render yet. We’ll keep trying.
              </div>
              <button
                type="button"
                onClick={() => refreshJob()}
                className="cursor-pointer text-[13px] text-[#b9a4ff] underline"
              >
                Check again
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (stage === 'failed') {
    return (
      <div className="flex w-full flex-col gap-[20px] whitespace-normal py-[8px] mobile:pb-[88px]">
        <div className="rounded-[18px] border border-red-500/20 bg-newBgColor px-[24px] py-[30px]">
          <div className="text-[18px] font-[600]">
            That effect didn’t finish
          </div>
          <div className="mt-[8px] text-[14px] leading-[1.55] text-newTextColor/60">
            {job?.error ||
              'We couldn’t finish this effect. Your original video is unchanged.'}
          </div>
        </div>
        <div className="flex justify-end gap-[8px]">
          <button
            type="button"
            onClick={onClose}
            className="h-[42px] cursor-pointer rounded-[8px] border border-newColColor px-[18px] text-[14px]"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              setSubmitError(job?.error || null);
              setEffectId(null);
            }}
            className="h-[42px] cursor-pointer rounded-[8px] bg-[#612BD3] px-[18px] text-[14px] font-[600] text-white"
          >
            Edit effect
          </button>
        </div>
      </div>
    );
  }

  if (stage === 'done' && job?.outputMedia) {
    const resultUrl = mediaDirectory.set(job.outputMedia.path);
    return (
      <div className="flex w-full flex-col gap-[20px] whitespace-normal py-[8px] mobile:pb-[88px]">
        <div className="flex flex-col items-center gap-[16px]">
          <div className="text-[14px] text-newTextColor/60">
            Your new video is in the library. The original is unchanged.
          </div>
          <video
            className="max-h-[430px] max-w-full rounded-[14px] bg-black"
            style={{ aspectRatio }}
            src={resultUrl}
            controls
            autoPlay
            loop
            muted
            playsInline
          />
        </div>
        <div className="flex justify-end gap-[8px] mobile:flex-col">
          <button
            type="button"
            onClick={onClose}
            className="h-[42px] cursor-pointer rounded-[8px] border border-newColColor px-[18px] text-[14px]"
          >
            {onUse ? 'Back to media' : 'Close'}
          </button>
          <button
            type="button"
            onClick={useResult}
            className="h-[42px] cursor-pointer rounded-[8px] bg-[#612BD3] px-[18px] text-[14px] font-[600] text-white"
          >
            {onUse ? 'Use this video' : 'Done'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-[22px] whitespace-normal py-[6px] mobile:pb-[88px]">
      <div className="text-[14px] leading-[1.55] text-newTextColor/60">
        Choose one effect and one moment. We add it to a new copy of your video.
      </div>

      <div className="grid grid-cols-2 gap-[10px] mobile:grid-cols-1">
        <button
          type="button"
          aria-pressed={effectType === 'punch-in'}
          onClick={() => chooseEffect('punch-in')}
          className={clsx(
            'flex cursor-pointer gap-[12px] rounded-[14px] border p-[14px] text-start transition-colors',
            effectType === 'punch-in'
              ? 'border-[#612BD3] bg-[#612BD3]/[0.08]'
              : 'border-newColColor bg-newBgColor hover:border-[#612BD3]/50'
          )}
        >
          <PunchIcon />
          <span className="min-w-0">
            <span className="block text-[15px] font-[600]">Punch in</span>
            <span className="mt-[3px] block text-[12px] leading-[1.45] text-newTextColor/60">
              A quick centre zoom from the moment you choose.
            </span>
          </span>
        </button>
        <button
          type="button"
          aria-pressed={effectType === 'headline'}
          onClick={() => chooseEffect('headline')}
          className={clsx(
            'flex cursor-pointer gap-[12px] rounded-[14px] border p-[14px] text-start transition-colors',
            effectType === 'headline'
              ? 'border-[#612BD3] bg-[#612BD3]/[0.08]'
              : 'border-newColColor bg-newBgColor hover:border-[#612BD3]/50'
          )}
        >
          <HeadlineIcon />
          <span className="min-w-0">
            <span className="block text-[15px] font-[600]">Headline</span>
            <span className="mt-[3px] block text-[12px] leading-[1.45] text-newTextColor/60">
              Bold text on a yellow card. Up to two lines.
            </span>
          </span>
        </button>
      </div>

      <div className="grid grid-cols-[minmax(200px,280px)_minmax(0,1fr)] gap-[24px] mobile:grid-cols-1">
        <div className="flex flex-col items-center gap-[8px]">
          <div
            className={clsx(
              'relative w-full overflow-hidden rounded-[16px] border border-newColColor bg-black',
              isLandscape ? 'max-w-[460px]' : 'max-w-[280px]',
              'mobile:!max-w-[200px]'
            )}
            style={
              {
                aspectRatio,
                containerType: 'inline-size',
              } as React.CSSProperties
            }
          >
            <video
              ref={videoRef}
              src={`${sourceUrl}#t=0.1`}
              className="absolute inset-0 h-full w-full origin-center object-cover"
              style={{ transform: `scale(${previewZoom})` }}
              muted={false}
              playsInline
              preload="metadata"
              onLoadedMetadata={onLoadedMetadata}
              onLoadedData={() => setPreviewReady(true)}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={() => setPlaying(false)}
              onWaiting={() => setPreviewReady(false)}
              onPlaying={() => setPreviewReady(true)}
              onSeeking={() => setPreviewReady(false)}
              onSeeked={() => setPreviewReady(true)}
              onTimeUpdate={(event) =>
                setCurrentTime(event.currentTarget.currentTime)
              }
            />
            {headlineVisible && (
              <div
                className="pointer-events-none absolute inset-x-[8%] flex justify-center"
                style={{ top: `${previewLayout.topPercent}%` }}
              >
                <div
                  className="font-dm text-center font-bold uppercase leading-[1.23] text-[#111]"
                  style={{
                    fontSize: `${previewLayout.fontSizeCqw}cqw`,
                    transform: `translateY(${
                      Math.max(
                        0,
                        1 - (currentTime - startSeconds) / PUNCH_IN_RAMP_SECONDS
                      ) * 0.45
                    }cqw)`,
                  }}
                >
                  {previewLines.map((line) => (
                    <div key={line} className="w-fit">
                      <span className="block bg-[#F6D743] px-[0.2em] py-[0.1em]">
                        {line}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {(!duration || !previewReady) && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                <div className="h-[24px] w-[24px] animate-spin rounded-full border-[3px] border-white border-t-transparent" />
              </div>
            )}
          </div>
          <div className="text-center text-[12px] text-newTextColor/50">
            Approximate preview
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-[16px]">
          {showHeadlineControls && (
            <>
              <div>
                <label
                  htmlFor="quick-effect-headline"
                  className="mb-[6px] block text-[13px] font-[600]"
                >
                  Headline
                </label>
                <input
                  id="quick-effect-headline"
                  type="text"
                  value={headlineText}
                  maxLength={HEADLINE_MAX_CHARS}
                  onChange={(event) => {
                    setHeadlineText(event.target.value);
                    setSubmitError(null);
                  }}
                  placeholder="Watch this"
                  className="h-[44px] w-full rounded-[8px] border border-newColColor bg-newBgColorInner px-[12px] text-[14px] outline-none placeholder:text-newTextColor/30 focus:border-[#612BD3]"
                />
                <div className="mt-[5px] flex justify-between gap-[10px] text-[12px] text-newTextColor/50">
                  <span>Shown in capitals. Up to two lines.</span>
                  <span className="shrink-0">
                    {cleanHeadline(headlineText).length}/{HEADLINE_MAX_CHARS}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-[14px]">
                <div>
                  <label
                    htmlFor="quick-effect-headline-duration"
                    className="mb-[6px] block text-[13px] font-[600]"
                  >
                    On screen for{' '}
                    <span className="text-newTextColor/60">
                      {headlineDuration.toFixed(1)}s
                    </span>
                  </label>
                  <input
                    id="quick-effect-headline-duration"
                    type="range"
                    min={HEADLINE_MIN_DURATION}
                    max={Math.max(
                      HEADLINE_MIN_DURATION,
                      Math.min(
                        HEADLINE_MAX_DURATION,
                        duration || HEADLINE_MAX_DURATION
                      )
                    )}
                    step={0.1}
                    value={headlineDuration}
                    onChange={(event) =>
                      setHeadlineDuration(Number(event.target.value))
                    }
                    className="w-full cursor-pointer accent-[#612BD3]"
                  />
                </div>
                <div>
                  <div className="mb-[6px] text-[13px] font-[600]">
                    Position
                  </div>
                  <div className="flex h-[30px] rounded-[8px] bg-newBgColor p-[2px]">
                    {(['top', 'lower'] as const).map((value) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={position === value}
                        onClick={() => setPosition(value)}
                        className={clsx(
                          'flex-1 cursor-pointer rounded-[6px] text-[12px] font-[600] transition-colors',
                          position === value
                            ? 'bg-[#612BD3] text-white'
                            : 'text-newTextColor/60'
                        )}
                      >
                        {value === 'top' ? 'Top' : 'Lower'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          <div>
            <label
              htmlFor="quick-effect-start"
              className="mb-[4px] flex items-center justify-between text-[13px] font-[600]"
            >
              <span>Starts at</span>
              <span className="font-[500] text-newTextColor/60">
                {formatTime(startSeconds)}
              </span>
            </label>
            <input
              id="quick-effect-start"
              type="range"
              min={0}
              max={maxStart}
              step={0.1}
              value={Math.min(startSeconds, maxStart)}
              disabled={!duration || maxStart <= 0}
              onChange={(event) => {
                setStartSeconds(Number(event.target.value));
                setSubmitError(null);
              }}
              className="w-full cursor-pointer accent-[#612BD3] disabled:cursor-not-allowed disabled:opacity-40"
            />
            <div className="mt-[5px] flex justify-between text-[11px] text-newTextColor/40">
              <span>{formatTime(0)}</span>
              <span>{formatTime(maxStart)}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-[10px]">
            <button
              type="button"
              onClick={togglePreview}
              disabled={!duration}
              className="h-[40px] cursor-pointer rounded-[8px] border border-newColColor px-[16px] text-[13px] font-[600] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {playing ? 'Pause preview' : 'Preview this moment'}
            </button>
            <span className="text-[12px] text-newTextColor/40">
              {effectType === 'punch-in'
                ? 'No face tracking: the zoom is centred.'
                : 'Rendered with the same typeface as the final video.'}
            </span>
          </div>

          {effectType === 'headline' && headlineIssue && (
            <div className="text-[13px] text-[#ff8d8d]">{headlineIssue}</div>
          )}
          {submitError && (
            <div className="text-[13px] text-[#ff8d8d]">{submitError}</div>
          )}

          <div className="mt-auto flex justify-end gap-[8px] pt-[4px] mobile:flex-col">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="h-[42px] cursor-pointer rounded-[8px] border border-newColColor px-[18px] text-[14px] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={submit}
              disabled={!canSubmit}
              className="flex h-[42px] cursor-pointer items-center justify-center gap-[7px] rounded-[8px] bg-[#612BD3] px-[18px] text-[14px] font-[600] text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              {submitting && (
                <span className="h-[14px] w-[14px] animate-spin rounded-full border-[2px] border-white border-t-transparent" />
              )}
              Render video
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
