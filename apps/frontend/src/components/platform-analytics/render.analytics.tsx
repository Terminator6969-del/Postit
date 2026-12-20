// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import { FC, useCallback, useMemo } from 'react';
import { Integration } from '@prisma/client';
import useSWR from 'swr';
import { useFetch } from '@postitza/helpers/utils/custom.fetch';
import { ChartSocial } from '@postitza/frontend/components/analytics/chart-social';
import { LoadingComponent } from '@postitza/frontend/components/layout/loading';
import { useT } from '@postitza/react/translation/get.transation.service.client';
import { useUser } from '@postitza/frontend/components/layout/user.context';

interface AnalyticsDataItem {
  label: string;
  data: Array<{ total: number; date: string }>;
  average?: boolean;
  percentageChange?: number;
  aggregation?: 'latest';
}

const TrendIndicator: FC<{ value: number; average?: boolean }> = ({
  value,
  average,
}) => {
  if (value === 0) return null;

  const isPositive = value > 0;
  const displayValue = Math.abs(value).toFixed(1);

  return (
    <div
      title="Change across the selected period"
      className={`flex items-center gap-[4px] text-[13px] font-medium ${
        isPositive ? 'text-[#32d583]' : 'text-[#f97066]'
      }`}
    >
      <svg
        width="12"
        height="12"
        viewBox="0 0 12 12"
        fill="none"
        className={isPositive ? '' : 'rotate-180'}
      >
        <path
          d="M6 2.5L10 7.5H2L6 2.5Z"
          fill="currentColor"
        />
      </svg>
      <span>
        {displayValue}
        {average ? 'pp' : '%'}
      </span>
    </div>
  );
};

const AnalyticsCard: FC<{
  item: AnalyticsDataItem;
  total: string | number;
  index: number;
  showTrends: boolean;
}> = ({ item, total, index, showTrends }) => {
  const colorVariants = ['purple', 'green', 'blue'] as const;
  const color = colorVariants[index % colorVariants.length];

  const hasDataPoints = item.data.length >= 1;
  let trend: number | undefined;
  if (showTrends && item.data.length >= 2) {
    const first = Number(item.data[0].total);
    const last = Number(item.data[item.data.length - 1].total);
    if (Number.isFinite(first) && Number.isFinite(last)) {
      if (item.average) {
        trend = last - first;
      } else if (first > 0) {
        trend = ((last - first) / first) * 100;
      }
    }
  }

  return (
    <div className="group relative">
      <div
        className={`
          flex flex-col h-full
          bg-newTableHeader
          border border-newTableBorder
          rounded-[12px]
          overflow-hidden
          transition-all duration-200
          hover:border-[#612bd3]/50
        `}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-[16px] pt-[14px] pb-[8px]">
          <div className="flex items-center gap-[10px]">
            <div
              className={`
                w-[8px] h-[8px] rounded-full
                ${color === 'purple' ? 'bg-[#612bd3]' : ''}
                ${color === 'green' ? 'bg-[#32d583]' : ''}
                ${color === 'blue' ? 'bg-[#1d9bf0]' : ''}
              `}
            />
            <span className="text-[15px] font-medium text-newTableText">
              {item.label}
            </span>
          </div>
          {trend !== undefined && (
            <TrendIndicator value={trend} average={item.average} />
          )}
        </div>

        {/* Content */}
        {hasDataPoints ? (
          <>
            {/* Chart */}
            <div className="flex-1 px-[12px] py-[8px]">
              <div className="h-[120px] relative">
                <ChartSocial data={item.data} color={color} key={`chart-${index}`} />
              </div>
            </div>

            {/* Value */}
            <div className="px-[16px] pb-[14px]">
              <div className="text-[36px] leading-[42px] font-semibold tracking-tight">
                {total}
              </div>
            </div>
          </>
        ) : (
          /* Single value display */
          <div className="flex-1 flex flex-col items-center justify-center py-[32px] px-[16px]">
            <div className="text-[48px] leading-[56px] font-semibold tracking-tight">
              {total}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const EmptyState: FC<{ onRefresh: () => void }> = ({ onRefresh }) => {
  const t = useT();

  return (
    <div className="col-span-full flex flex-col items-center justify-center py-[48px] px-[24px] bg-newTableHeader border border-newTableBorder rounded-[12px]">
      <div className="w-[48px] h-[48px] mb-[16px] rounded-full bg-[#612bd3]/10 flex items-center justify-center">
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="text-[#612bd3]"
        >
          <path d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          <path d="M12 8v4l2 2" />
        </svg>
      </div>
      <p className="text-[15px] text-newTableText text-center mb-[12px]">
        {t(
          'no_analytics_to_show_for_this_channel',
          'No analytics to show for this channel. If you expected to see data, try reconnecting the channel.'
        )}
      </p>
      <button
        onClick={onRefresh}
        className="inline-flex items-center gap-[6px] px-[16px] py-[8px] text-[14px] font-medium text-white bg-[#612bd3] hover:bg-[#5023b8] rounded-[8px] transition-colors"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="M23 4v6h-6M1 20v-6h6" />
          <path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15" />
        </svg>
        {t('reconnect_channel', 'Reconnect channel')}
      </button>
    </div>
  );
};

const ErrorState: FC<{
  message: string;
  onRetry: () => void;
  onRefresh: () => void;
}> = ({ message, onRetry, onRefresh }) => {
  const t = useT();
  return (
    <div className="col-span-full flex flex-col items-center justify-center rounded-[12px] border border-newTableBorder bg-newTableHeader px-[24px] py-[48px]">
      <div className="mb-[16px] flex h-[48px] w-[48px] items-center justify-center rounded-full bg-[#612bd3]/10">
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="text-[#612bd3]"
        >
          <path d="M12 8v5M12 16.5v.01" />
          <circle cx="12" cy="12" r="9" />
        </svg>
      </div>
      <p className="mb-[6px] text-center text-[15px] text-newTableText">
        {t(
          'analytics_load_failed',
          'Could not load analytics for this channel.'
        )}
      </p>
      <p className="mb-[16px] max-w-[560px] text-center text-[13px] text-textItemBlur">
        {message}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-[8px]">
        <button
          type="button"
          onClick={onRetry}
          className="rounded-[8px] border border-newTableBorder px-[16px] py-[8px] text-[14px] font-medium text-newTableText hover:bg-boxHover"
        >
          {t('try_again', 'Try again')}
        </button>
        <button
          type="button"
          onClick={onRefresh}
          className="rounded-[8px] bg-[#612bd3] px-[16px] py-[8px] text-[14px] font-medium text-white hover:bg-[#5023b8]"
        >
          {t('reconnect_channel', 'Reconnect channel')}
        </button>
      </div>
    </div>
  );
};

export const RenderAnalytics: FC<{
  integration: Integration;
  date: number;
}> = (props) => {
  const { integration, date } = props;
  const fetch = useFetch();
  const user = useUser();
  const t = useT();
  const showTrends = !!user?.tier?.advanced_analytics;

  const load = useCallback(async () => {
    const response = await fetch(`/analytics/${integration.id}?date=${date}`);
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(
        payload?.message ||
          t('analytics_load_failed', 'Could not load analytics for this channel.')
      );
    }
    return payload;
  }, [date, fetch, integration.id, t]);

  const { data, error, isLoading, mutate } = useSWR(
    `/analytics-${integration?.id}-${date}`,
    load,
    {
      refreshInterval: 0,
      refreshWhenHidden: false,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      revalidateIfStale: false,
      refreshWhenOffline: false,
      revalidateOnMount: true,
    }
  );

  const refreshChannel = useCallback(
    (
        integrationData: Integration & {
          identifier: string;
        }
      ) =>
      async () => {
        const { url } = await (
          await fetch(
            `/integrations/social/${integrationData.identifier}?refresh=${integrationData.internalId}`,
            {
              method: 'GET',
            }
          )
        ).json();
        window.location.href = url;
      },
    []
  );

  const totals = useMemo(() => {
    return data?.map((p: AnalyticsDataItem) => {
      const summed =
        p?.data.reduce((acc: number, curr: { total: number }) => acc + curr.total, 0) || 0;
      const latest = Number(p?.data[p.data.length - 1]?.total ?? 0);
      const value =
        p?.aggregation === 'latest'
          ? latest
          : summed / (p.average && p.data.length ? p.data.length : 1);
      if (p.average) {
        return value.toFixed(2) + '%';
      }
      return new Intl.NumberFormat().format(Math.round(value));
    });
  }, [data]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-[48px]">
        <LoadingComponent />
      </div>
    );
  }

  if (error) {
    return (
      <div className="grid grid-cols-1">
        <ErrorState
          message={error?.message || t('analytics_load_failed', 'Could not load analytics for this channel.')}
          onRetry={() => mutate()}
          onRefresh={refreshChannel(integration as any)}
        />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[16px]">
      {data?.length === 0 && (
        <EmptyState onRefresh={refreshChannel(integration as any)} />
      )}
      {data?.map((item: AnalyticsDataItem, index: number) => (
        <AnalyticsCard
          key={`analytics-${index}`}
          item={item}
          total={totals[index]}
          index={index}
          showTrends={showTrends}
        />
      ))}
      {!showTrends && !!data?.length && (
        <div className="col-span-full text-[12px] text-textItemBlur">
          {t(
            'analytics_trends_pro',
            'Trend comparisons are available on Pro and Ultimate.'
          )}
        </div>
      )}
    </div>
  );
};
