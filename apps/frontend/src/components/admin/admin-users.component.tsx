// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import React, { FC, useCallback, useState } from 'react';
import useSWR from 'swr';
import { useFetch } from '@postitza/helpers/utils/custom.fetch';
import { useUser } from '@postitza/frontend/components/layout/user.context';

interface AdminUserSubscription {
  subscriptionTier: string;
  period: string;
  totalChannels: number;
  isLifetime: boolean;
}

interface AdminUserCreditBalance {
  remaining: number;
  total: number;
  used: number;
}

interface AdminUserOrganization {
  role: string;
  organization: {
    id: string;
    name: string;
    subscription: AdminUserSubscription | null;
    creditBalance: AdminUserCreditBalance | null;
  };
}

interface AdminUser {
  id: string;
  email: string;
  name: string | null;
  providerName: string;
  createdAt: string;
  lastOnline: string;
  activated: boolean;
  isSuperAdmin: boolean;
  organizations: AdminUserOrganization[];
}

interface AdminUsersResponse {
  users: AdminUser[];
  total: number;
  page: number;
  limit: number;
}

const PAGE_SIZE = 50;

const useAdminUsers = (search: string, page: number) => {
  const fetch = useFetch();
  const query = new URLSearchParams({
    page: String(page),
    limit: String(PAGE_SIZE),
  });
  if (search.trim()) {
    query.set('search', search.trim());
  }
  return useSWR<AdminUsersResponse>(
    `/admin/users?${query.toString()}`,
    async (url: string) => {
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error('Failed to load users');
      }
      return res.json();
    },
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
    }
  );
};

const formatDate = (value: string) => new Date(value).toLocaleDateString();

const creditBalanceOf = (user: AdminUser) =>
  user.organizations[0]?.organization?.creditBalance ?? null;

const planOf = (user: AdminUser) => {
  const subscription = user.organizations[0]?.organization?.subscription;
  if (!subscription) {
    return 'FREE';
  }
  return subscription.isLifetime
    ? `${subscription.subscriptionTier} (lifetime)`
    : subscription.subscriptionTier;
};

export const AdminUsersComponent: FC = () => {
  const user = useUser();
  const fetch = useFetch();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data, isLoading, error } = useAdminUsers(search, page);

  const impersonate = useCallback(
    async (target: AdminUser) => {
      setBusyId(target.id);
      setActionError(null);
      try {
        const res = await fetch('/user/impersonate', {
          method: 'POST',
          body: JSON.stringify({ id: target.id }),
        });
        if (!res.ok) {
          throw new Error((await res.text()) || `HTTP ${res.status}`);
        }
        window.location.href = '/';
      } catch (e) {
        setBusyId(null);
        setActionError(
          e instanceof Error ? e.message : 'Could not switch to this user'
        );
      }
    },
    [fetch]
  );

  if (!user?.isSuperAdmin) {
    return (
      <div className="text-textColor p-[20px]">
        You do not have access to this page.
      </div>
    );
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <div className="flex flex-col gap-[16px] text-textColor">
      <div className="flex flex-wrap items-center justify-between gap-[12px]">
        <div className="text-[20px] font-[600]">
          Users
          {data && (
            <span className="ml-[8px] text-[13px] font-[400] opacity-70">
              {data.total.toLocaleString()} total
            </span>
          )}
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
          placeholder="Search email, name or workspace"
          className="bg-newBgColorInner border border-newTableBorder rounded-[8px] px-[12px] py-[8px] text-[13px] text-textColor outline-none w-[320px] max-w-full"
        />
      </div>

      <p className="text-[12px] opacity-70">
        Every account that has signed up. &ldquo;Log in as user&rdquo; opens the
        app as that user so you can reproduce a billing or feature issue; the
        &ldquo;Currently Impersonating&rdquo; bar at the top exits it again.
      </p>

      {actionError && (
        <div className="text-[13px] text-red-400">{actionError}</div>
      )}

      {error && (
        <div className="text-[13px] text-red-400">
          Could not load users. Refresh and try again.
        </div>
      )}

      <div className="border border-newTableBorder rounded-[8px] overflow-x-auto">
        <div className="min-w-[1040px]">
          <div className="grid grid-cols-[minmax(200px,1.5fr)_minmax(160px,1fr)_100px_150px_110px_110px_130px] gap-[12px] px-[12px] py-[10px] bg-newBgColorInner text-[12px] uppercase opacity-70 border-b border-newTableBorder">
            <div>User</div>
            <div>Workspace</div>
            <div>Plan</div>
            <div>Credits left</div>
            <div>Joined</div>
            <div>Last online</div>
            <div />
          </div>

          {isLoading && !data && (
            <div className="px-[12px] py-[16px] text-[13px] opacity-70">
              Loading users…
            </div>
          )}

          {data && data.users.length === 0 && (
            <div className="px-[12px] py-[16px] text-[13px] opacity-70">
              No users found.
            </div>
          )}

          {data?.users.map((row) => (
            <div
              key={row.id}
              className="grid grid-cols-[minmax(200px,1.5fr)_minmax(160px,1fr)_100px_150px_110px_110px_130px] gap-[12px] items-center px-[12px] py-[10px] text-[13px] border-b border-newTableBorder last:border-b-0"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-[6px]">
                  <span className="font-[600] truncate">
                    {row.name || row.email}
                  </span>
                  {row.isSuperAdmin && (
                    <span className="text-[10px] uppercase bg-purple-700 text-white rounded-[4px] px-[6px] py-[1px]">
                      Super admin
                    </span>
                  )}
                  {!row.activated && (
                    <span className="text-[10px] uppercase bg-amber-700 text-white rounded-[4px] px-[6px] py-[1px]">
                      Not activated
                    </span>
                  )}
                </div>
                {row.name && (
                  <div className="opacity-70 truncate">{row.email}</div>
                )}
              </div>
              <div className="min-w-0">
                {row.organizations.length === 0 ? (
                  <span className="opacity-70">No workspace</span>
                ) : (
                  <>
                    <div className="truncate">
                      {row.organizations
                        .map((item) => item.organization.name)
                        .join(', ')}
                    </div>
                    <div className="opacity-70 text-[12px]">
                      {row.organizations
                        .map((item) => item.role)
                        .join(', ')}
                    </div>
                  </>
                )}
              </div>
              <div>{planOf(row)}</div>
              <div>
                {(() => {
                  const credit = creditBalanceOf(row);
                  if (!credit) {
                    return <span className="opacity-60">—</span>;
                  }
                  return (
                    <>
                      <div className="font-[600]">
                        {credit.remaining.toLocaleString()} left
                      </div>
                      <div className="opacity-60 text-[12px]">
                        {credit.used.toLocaleString()} used of{' '}
                        {credit.total.toLocaleString()}
                      </div>
                    </>
                  );
                })()}
              </div>
              <div>{formatDate(row.createdAt)}</div>
              <div>{formatDate(row.lastOnline)}</div>
              <div className="flex justify-end">
                {row.isSuperAdmin ? (
                  <span className="text-[12px] opacity-60">—</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => impersonate(row)}
                    disabled={busyId === row.id}
                    className="px-[10px] py-[6px] rounded-[6px] bg-teal-700 text-white text-[12px] whitespace-nowrap disabled:opacity-50"
                  >
                    {busyId === row.id ? 'Logging in…' : 'Log in as user'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {data && pages > 1 && (
        <div className="flex items-center justify-between text-[12px] opacity-70">
          <div>
            Page {page + 1} of {pages}
          </div>
          <div className="flex gap-[8px]">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => setPage((current) => Math.max(0, current - 1))}
              className="px-[10px] py-[5px] rounded-[6px] border border-newTableBorder disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page + 1 >= pages}
              onClick={() => setPage((current) => current + 1)}
              className="px-[10px] py-[5px] rounded-[6px] border border-newTableBorder disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
