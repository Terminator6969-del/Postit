// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  useCopilotChatInternal,
  useCopilotContext,
  useCopilotReadable,
} from '@copilotkit/react-core';
import AutoResizingTextarea from '@postitza/frontend/components/agents/agent.textarea';
import { useChatContext, InputProps } from '@copilotkit/react-ui';
import { useT } from '@postitza/react/translation/get.transation.service.client';
const MAX_NEWLINES = 6;

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: any) => void) | null;
  onerror: ((event: any) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

const getSpeechRecognition = (): (new () => SpeechRecognitionLike) | null => {
  if (typeof window === 'undefined') return null;
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
};

export const Input = ({
  inProgress,
  onSend,
  isVisible = false,
  onStop,
  onUpload,
  hideStopButton = false,
  onChange,
  toolbar,
  quickPrompts,
}: InputProps & {
  onChange: (value: string) => void;
  toolbar?: React.ReactNode;
  quickPrompts?: { label: string; prompt: string }[];
}) => {
  const context = useChatContext();
  const copilotContext = useCopilotContext();
  const t = useT();
  const showPoweredBy = !copilotContext.copilotApiConfig?.publicApiKey;

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [isComposing, setIsComposing] = useState(false);

  const handleDivClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;

    // If the user clicked a button or inside a button, don't focus the textarea
    if (target.closest('button')) return;

    // If the user clicked the textarea, do nothing (it's already focused)
    if (target.tagName === 'TEXTAREA') return;

    // Otherwise, focus the textarea
    textareaRef.current?.focus();
  };

  const [text, setText] = useState('');
  const textRef = useRef('');
  const [listening, setListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const baseTextRef = useRef('');
  const finalTextRef = useRef('');

  useEffect(() => {
    setVoiceSupported(!!getSpeechRecognition());
    return () => {
      recognitionRef.current?.stop?.();
      recognitionRef.current = null;
    };
  }, []);

  const updateText = useCallback(
    (value: string) => {
      textRef.current = value;
      setText(value);
      onChange(value);
    },
    [onChange]
  );

  const stopVoice = useCallback(() => {
    recognitionRef.current?.stop?.();
    recognitionRef.current = null;
    setListening(false);
  }, []);

  const startVoice = useCallback(() => {
    const SpeechRecognition = getSpeechRecognition();
    if (!SpeechRecognition || recognitionRef.current) return;

    const recognition = new SpeechRecognition();
    recognition.lang = navigator.language || 'en-ZA';
    recognition.continuous = true;
    recognition.interimResults = true;
    baseTextRef.current = textRef.current;
    finalTextRef.current = '';

    recognition.onresult = (event: any) => {
      let interim = '';
      let final = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          final += result[0]?.transcript ?? '';
        } else {
          interim += result[0]?.transcript ?? '';
        }
      }
      if (final) {
        finalTextRef.current += final;
      }
      const base = baseTextRef.current;
      const spoken = (finalTextRef.current + interim).trim();
      const joiner = base && spoken && !/\s$/.test(base) ? ' ' : '';
      updateText(`${base}${joiner}${spoken}`);
    };
    recognition.onerror = () => {
      recognitionRef.current = null;
      setListening(false);
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      setListening(false);
    };

    recognitionRef.current = recognition;
    setListening(true);
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setListening(false);
    }
  }, [updateText]);

  const toggleVoice = useCallback(() => {
    if (listening) {
      stopVoice();
    } else {
      startVoice();
    }
  }, [listening, startVoice, stopVoice]);

  const send = (value?: string) => {
    const content = value ?? textRef.current;
    if (inProgress || !content.trim()) return;
    stopVoice();
    onSend(content);
    updateText('');

    textareaRef.current?.focus();
  };

  const isInProgress = inProgress;
  const buttonIcon =
    isInProgress && !hideStopButton
      ? context.icons.stopIcon
      : context.icons.sendIcon;

  const { interrupt } = useCopilotChatInternal();
  const canSend = useMemo(() => {
    return !isInProgress && text.trim().length > 0 && !interrupt;
  }, [interrupt, isInProgress, text]);

  const canStop = useMemo(() => {
    return isInProgress && !hideStopButton;
  }, [isInProgress, hideStopButton]);

  const sendDisabled = !canSend && !canStop;

  return (
    <div
      className={`copilotKitInputContainer ${
        showPoweredBy ? 'poweredByContainer' : ''
      }`}
    >
      {!!quickPrompts?.length && !text && !inProgress && (
        <div className="flex flex-wrap items-center gap-[8px] px-[8px] pb-[8px]">
          <span className="text-[12px] text-textItemBlur">
            {t('try_asking', 'Try asking:')}
          </span>
          {quickPrompts.map((quickPrompt) => (
            <button
              key={quickPrompt.label}
              type="button"
              onClick={() => send(quickPrompt.prompt)}
              className="cursor-pointer px-[10px] py-[6px] text-[12px] rounded-full border border-newColColor bg-newBgColorInner hover:border-btnPrimary hover:text-btnPrimary"
            >
              {quickPrompt.label}
            </button>
          ))}
        </div>
      )}
      <div className="copilotKitInput" onClick={handleDivClick}>
        {toolbar && <div className="copilotKitInputBar">{toolbar}</div>}
        <AutoResizingTextarea
          ref={textareaRef}
          placeholder={context.labels.placeholder}
          autoFocus={false}
          maxRows={MAX_NEWLINES}
          value={text}
          onChange={(event) => {
            updateText(event.target.value);
          }}
          onCompositionStart={() => setIsComposing(true)}
          onCompositionEnd={() => setIsComposing(false)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !isComposing) {
              event.preventDefault();
              if (canSend) {
                send();
              }
            }
          }}
        />
        <div className="copilotKitInputControls">
          {onUpload && (
            <button onClick={onUpload} className="copilotKitInputControlButton">
              {context.icons.uploadIcon}
            </button>
          )}

          <div style={{ flexGrow: 1 }} />
          {voiceSupported && (
            <button
              type="button"
              onClick={toggleVoice}
              data-tooltip-id="tooltip"
              data-tooltip-content={
                listening
                  ? t('stop_voice_input', 'Stop voice input')
                  : t('voice_input', 'Voice input')
              }
              aria-label={
                listening
                  ? t('stop_voice_input', 'Stop voice input')
                  : t('voice_input', 'Voice input')
              }
              className={`cursor-pointer h-[30px] min-w-[32px] rounded-[6px] flex justify-center items-center px-[8px] ${
                listening
                  ? 'bg-btnPrimary text-white'
                  : 'bg-newColColor text-textColor'
              }`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth="1.5"
                stroke="currentColor"
                width="16"
                height="16"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z"
                />
              </svg>
            </button>
          )}
          <button
            disabled={sendDisabled}
            onClick={isInProgress && !hideStopButton ? onStop : () => send()}
            data-copilotkit-in-progress={inProgress}
            data-test-id={
              inProgress
                ? 'copilot-chat-request-in-progress'
                : 'copilot-chat-ready'
            }
            className="copilotKitInputControlButton"
          >
            {buttonIcon}
          </button>
        </div>
      </div>
    </div>
  );
};
