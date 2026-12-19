// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import React, { FC, useCallback, useEffect, useState } from 'react';
import useSWR from 'swr';
import { useFetch } from '@postitza/helpers/utils/custom.fetch';
import { useT } from '@postitza/react/translation/get.transation.service.client';
import { useToaster } from '@postitza/react/toaster/toaster';
import clsx from 'clsx';

type BrandKit = {
  about?: string;
  audience?: string;
  voice?: string;
  offer?: string;
  hashtags?: string;
  avoid?: string;
  visualStyle?: string;
  colors?: string;
};

const FIELDS: {
  key: keyof BrandKit;
  label: string;
  placeholder: string;
  rows?: number;
}[] = [
  {
    key: 'about',
    label: 'What does your business do?',
    placeholder:
      'e.g. We are a family-run bakery in Cape Town, making fresh bread and pastries every morning.',
    rows: 3,
  },
  {
    key: 'audience',
    label: 'Who are you talking to?',
    placeholder:
      'e.g. busy parents, local coffee lovers and offices in the Southern Suburbs.',
    rows: 2,
  },
  {
    key: 'voice',
    label: 'Brand voice and personality',
    placeholder:
      'e.g. warm, confident and a little playful — never corporate or pushy.',
    rows: 2,
  },
  {
    key: 'offer',
    label: 'Main offer or call to action',
    placeholder:
      'e.g. Order before Friday for weekend collection. WhatsApp us to book.',
    rows: 2,
  },
  {
    key: 'hashtags',
    label: 'Preferred hashtags',
    placeholder: 'e.g. #CapeTownEats #FreshlyBaked #SupportLocal',
    rows: 2,
  },
  {
    key: 'avoid',
    label: 'Words, topics or claims to avoid',
    placeholder:
      'e.g. no exclamation marks, no health claims, never mention competitors.',
    rows: 2,
  },
  {
    key: 'visualStyle',
    label: 'Visual style',
    placeholder:
      'e.g. natural light, warm tones, real people, clean product close-ups.',
    rows: 2,
  },
  {
    key: 'colors',
    label: 'Brand colours',
    placeholder: 'e.g. forest green #1E3A2F, warm yellow #F6C453',
    rows: 1,
  },
];

const useBrandKit = () => {
  const fetch = useFetch();
  return useSWR<{ brandKit: BrandKit }>(
    '/user/brand-kit',
    async () => {
      const response = await fetch('/user/brand-kit');
      if (!response.ok) {
        throw new Error('Could not load your brand kit');
      }
      return response.json();
    },
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      refreshWhenHidden: false,
    }
  );
};

export const BrandKitComponent: FC = () => {
  const t = useT();
  const fetch = useFetch();
  const toaster = useToaster();
  const { data, isLoading, mutate } = useBrandKit();
  const [form, setForm] = useState<BrandKit>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data?.brandKit) {
      setForm(data.brandKit);
    }
  }, [data]);

  const save = useCallback(async () => {
    setSaving(true);
    try {
      const response = await fetch('/user/brand-kit', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      if (!response.ok) {
        throw new Error('Could not save your brand kit');
      }
      const updated = await response.json();
      setForm(updated.brandKit || {});
      await mutate();
      toaster.show(
        t('brand_kit_saved', 'Brand Kit saved. The AI will use it from now on.')
      );
    } catch (error) {
      toaster.show(
        t('brand_kit_save_failed', 'Could not save your Brand Kit. Try again.'),
        'warning'
      );
    } finally {
      setSaving(false);
    }
  }, [fetch, form, mutate, t, toaster]);

  if (isLoading) {
    return (
      <div className="text-[14px] text-textItemBlur">
        {t('loading_brand_kit', 'Loading your Brand Kit…')}
      </div>
    );
  }

  return (
    <div className="flex w-full max-w-[760px] flex-col gap-[18px]">
      <div>
        <h3 className="text-[20px]">
          {t('brand_kit', 'Brand Kit')}
        </h3>
        <p className="mt-[6px] text-[14px] text-textItemBlur">
          {t(
            'brand_kit_description',
            'Give the AI your brand memory. Your Agent and AI image prompts will use this automatically.'
          )}
        </p>
      </div>
      {FIELDS.map((field) => (
        <label key={field.key} className="flex flex-col gap-[6px]">
          <span className="text-[14px]">{t(`brand_kit_${field.key}`, field.label)}</span>
          <textarea
            value={form[field.key] || ''}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                [field.key]: event.target.value,
              }))
            }
            rows={field.rows || 2}
            placeholder={field.placeholder}
            className={clsx(
              'w-full resize-y rounded-[4px] border border-fifth bg-input p-[12px] text-[14px] text-inputText placeholder-inputText outline-none focus:border-btnPrimary'
            )}
          />
        </label>
      ))}
      <div className="flex items-center gap-[12px]">
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="h-[42px] rounded-[8px] bg-btnPrimary px-[20px] text-[14px] font-[600] text-white disabled:opacity-60"
        >
          {saving
            ? t('saving', 'Saving…')
            : t('save_brand_kit', 'Save Brand Kit')}
        </button>
        <span className="text-[12px] text-textItemBlur">
          {t(
            'brand_kit_usage_note',
            'Only your workspace can see this. Blank fields are ignored.'
          )}
        </span>
      </div>
    </div>
  );
};
