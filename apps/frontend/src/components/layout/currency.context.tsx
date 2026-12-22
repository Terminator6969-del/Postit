'use client';

import {
  createContext,
  FC,
  ReactNode,
  useContext,
} from 'react';
import { type DisplayCurrency } from '@postitza/nestjs-libraries/services/payment/display.currency';

const CurrencyContext = createContext<DisplayCurrency>('USD');

export const CurrencyProvider: FC<{
  initialCurrency: DisplayCurrency;
  children: ReactNode;
}> = ({ initialCurrency, children }) => {
  return (
    <CurrencyContext.Provider value={initialCurrency}>
      {children}
    </CurrencyContext.Provider>
  );
};

export const useCurrency = () => useContext(CurrencyContext);
