// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { videoWrapper } from '@postitza/frontend/components/videos/video.wrapper';
import { FC, useState } from 'react';
import { useFormContext } from 'react-hook-form';
import { useVideo } from '@postitza/frontend/components/videos/video.context.wrapper';
import { Textarea } from '@postitza/react/form/textarea';
import { MultiMediaComponent } from '@postitza/frontend/components/media/media.component';
import { hasExtension } from '@postitza/helpers/utils/has.extension';

export interface Voice {
  id: string;
  name: string;
  preview_url: string;
}

const SeedanceSettings: FC = () => {
  const { register, watch, setValue, formState } = useFormContext();
  const { value } = useVideo();

  const media = register('media', {
    value: [],
  });

  const mediaValue = watch('media');

  return (
    <div>
      <Textarea
        label="Prompt"
        name="prompt"
        {...register('prompt', {
          required: true,
          minLength: 5,
          value,
        })}
        error={formState?.errors?.prompt?.message}
      />
      <div className="mb-[6px]">Images (max 3)</div>
      <MultiMediaComponent
        allData={[]}
        dummy={true}
        text="Images"
        description="Images"
        name="images"
        label="Media"
        value={mediaValue}
        onChange={(val) =>
          setValue(
            'images',
            val.target.value
              .filter((f) => !hasExtension(f.path, 'mp4'))
              .slice(0, 3)
          )
        }
        error={formState?.errors?.media?.message}
      />
    </div>
  );
};

const SeedanceComponent = () => {
  return <SeedanceSettings />;
};

videoWrapper('seedance', SeedanceComponent);
