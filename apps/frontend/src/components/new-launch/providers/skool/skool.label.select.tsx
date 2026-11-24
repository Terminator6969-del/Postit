// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import { FC, useEffect, useState } from 'react';
import { useCustomProviderFunction } from '@postitza/frontend/components/launches/helpers/use.custom.provider.function';
import { Select } from '@postitza/react/form/select';
import { useSettings } from '@postitza/frontend/components/launches/helpers/use.values';
import { useT } from '@postitza/react/translation/get.transation.service.client';
export const SkoolLabelSelect: FC<{
  name: string;
  groupId: string | undefined;
  onChange: (event: {
    target: {
      value: string;
      name: string;
    };
  }) => void;
}> = (props) => {
  const { onChange, name, groupId } = props;
  const t = useT();
  const customFunc = useCustomProviderFunction();
  const [labels, setLabels] = useState([]);
  const { getValues } = useSettings();
  const [currentLabel, setCurrentLabel] = useState<string | undefined>();
  const onChangeInner = (event: {
    target: {
      value: string;
      name: string;
    };
  }) => {
    setCurrentLabel(event.target.value);
    onChange(event);
  };
  useEffect(() => {
    if (!groupId) {
      setLabels([]);
      setCurrentLabel(undefined);
      return;
    }
    customFunc.get('label', { id: groupId }).then((data) => setLabels(data));
  }, [groupId]);
  useEffect(() => {
    const settings = getValues()[name];
    if (settings) {
      setCurrentLabel(settings);
    }
  }, []);
  if (!groupId || !labels.length) {
    return null;
  }
  return (
    <Select
      name={name}
      label="Select Label"
      onChange={onChangeInner}
      value={currentLabel}
    >
      <option value="">{t('select_1', '--Select--')}</option>
      {labels.map((label: any) => (
        <option key={label.id} value={label.id}>
          {label.name}
        </option>
      ))}
    </Select>
  );
};
