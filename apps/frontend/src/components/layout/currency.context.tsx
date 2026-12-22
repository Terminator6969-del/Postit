'use client';

import {
  createContext,
  FC,
  ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import {
  CURRENCY_COOKIE,
  type DisplayCurrency,
  isDisplayCurrency,
} from '@postitza/nestjs-libraries/services/payment/display.currency';

type CurrencyContextValue = {
  currency: DisplayCurrency;
  setCurrency: (currency: DisplayCurrency) => void;
};

const CurrencyContext = createContext<CurrencyContextValue>({
  currency: 'USD',
  setCurrency: () => undefined,
});

export const CurrencyProvider: FC<{
  initialCurrency: DisplayCurrency;
  children: ReactNode;
}> = ({ initialCurrency, children }) => {
  const [currency, setCurrencyState] = useState<DisplayCurrency>(initialCurrency);

  const setCurrency = useCallback((next: DisplayCurrency) => {
    if (!isDisplayCurrency(next)) return;
    setCurrencyState(next);
    document.cookie =
      `${CURRENCY_COOKIE}=${next}; Path=/; Max-Age=31536000; SameSite=Lax` +
      (window.location.protocol === 'https:' ? '; Secure' : '');
  }, []);

  const value = useMemo(
    () => ({ currency, setCurrency }),
    [currency, setCurrency]
  );

  return (
    <CurrencyContext.Provider value={value}>
      {children}
    </CurrencyContext.Provider>
  );
};

export const useCurrency = () => useContext(CurrencyContext);
