// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import { ReactNode } from 'react';
import {
  DecisionEverywhere,
  ModalManager,
} from '@postitza/frontend/components/layout/new-modal';
export const MantineWrapper = (props: { children: ReactNode }) => {
  return (
    <ModalManager>
      <DecisionEverywhere />
      {props.children}
    </ModalManager>
  );
};
