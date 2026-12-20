// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import React, { FC, useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import ImageWithFallback from '@postitza/react/helpers/image.with.fallback';

type ApprovalStatus = 'pending' | 'approved' | 'changes';

type ApprovalPost = {
  id: string;
  content: string;
  scheduledFor: string;
  state: string;
  status: ApprovalStatus;
  note: string | null;
  approvalUpdatedAt: string | null;
  integration: {
    id: string | null;
    name: string;
    provider: string;
    picture: string | null;
  };
};

type ApprovalBoard = {
  organizationName: string;
  expiresAt: string;
  posts: ApprovalPost[];
};

const formatDate = (value: string) =>
  new Date(value).toLocaleString('en-ZA', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export const ClientApprovalView: FC = () => {
  const params = useParams<{ token: string }>();
  const token = typeof params?.token === 'string' ? params.token : '';
  const [board, setBoard] = useState<ApprovalBoard | null>(null);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [changeId, setChangeId] = useState('');
  const [changeNote, setChangeNote] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (!token) return;
    let alive = true;
    (async () => {
      try {
        const response = await fetch(
          `/api/public/approval/${encodeURIComponent(token)}`
        );
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(
            data?.message || 'This approval link is invalid or has expired.'
          );
        }
        if (alive) setBoard(data);
      } catch (err: any) {
        if (alive) {
          setError(
            err?.message || 'This approval link is invalid or has expired.'
          );
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [token]);

  const counts = useMemo(() => {
    const posts = board?.posts || [];
    return {
      pending: posts.filter((post) => post.status === 'pending').length,
      approved: posts.filter((post) => post.status === 'approved').length,
      changes: posts.filter((post) => post.status === 'changes').length,
    };
  }, [board]);

  const decide = useCallback(
    async (post: ApprovalPost, status: ApprovalStatus, note?: string) => {
      if (busyId) return;
      setBusyId(post.id);
      setFeedback('');
      try {
        const response = await fetch(
          `/api/public/approval/${encodeURIComponent(token)}/posts/${encodeURIComponent(post.id)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status, ...(note ? { note } : {}) }),
          }
        );
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(data?.message || 'Could not save your decision.');
        }
        setBoard((current) =>
          current
            ? {
                ...current,
                posts: current.posts.map((item) =>
                  item.id === post.id
                    ? {
                        ...item,
                        status: data.status,
                        note: data.note,
                        approvalUpdatedAt: data.approvalUpdatedAt,
                      }
                    : item
                ),
              }
            : current
        );
        setChangeId('');
        setChangeNote('');
        setFeedback(
          status === 'approved'
            ? 'Approval saved.'
            : status === 'changes'
            ? 'Change request sent.'
            : 'Decision reset.'
        );
      } catch (err: any) {
        setFeedback(err?.message || 'Could not save your decision.');
      } finally {
        setBusyId('');
      }
    },
    [busyId, token]
  );

  if (error) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0B0B0F] px-6 text-white">
        <div className="max-w-md text-center">
          <img src="/postit-icon.png?v=5" alt="Postit" className="mx-auto mb-5 h-12 w-12 rounded-xl" />
          <h1 className="text-2xl font-semibold">This link isn&apos;t available</h1>
          <p className="mt-3 text-sm text-white/60">{error}</p>
        </div>
      </main>
    );
  }

  if (!board) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0B0B0F] text-sm text-white/60">
        Loading the review…
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#0B0B0F] px-4 pb-16 pt-5 text-white">
      <div className="mx-auto max-w-[860px]">
        <header className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2">
            <img src="/postit-icon.png?v=5" alt="" className="h-8 w-8 rounded-lg" />
            <span className="text-sm font-semibold">Postit</span>
          </div>
          <span className="text-xs uppercase tracking-wider text-white/50">
            Client review
          </span>
        </header>
        <section className="pb-6 pt-8">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#B69DEC]">
            {board.organizationName}
          </div>
          <h1 className="mt-1 text-3xl font-semibold">Upcoming content for review</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-white/60">
            Please approve each post or request changes. Your decision is saved
            immediately. If you request changes, add a short note so the team
            knows what to adjust.
          </p>
          <div className="mt-4 flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-white/10 px-3 py-1">Pending: {counts.pending}</span>
            <span className="rounded-full bg-[#143D2B] px-3 py-1 text-[#6CE9A6]">Approved: {counts.approved}</span>
            <span className="rounded-full bg-[#4A1F1F] px-3 py-1 text-[#FFB0B0]">Changes requested: {counts.changes}</span>
          </div>
          {feedback && <div className="mt-3 text-sm text-[#B69DEC]">{feedback}</div>}
        </section>
        {board.posts.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#141418] p-8 text-center text-sm text-white/60">
            There are no upcoming draft or scheduled posts to review yet.
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {board.posts.map((post) => {
              const statusLabel =
                post.status === 'approved'
                  ? 'Approved'
                  : post.status === 'changes'
                  ? 'Changes requested'
                  : 'Awaiting review';
              const statusClass =
                post.status === 'approved'
                  ? 'bg-[#143D2B] text-[#6CE9A6]'
                  : post.status === 'changes'
                  ? 'bg-[#4A1F1F] text-[#FFB0B0]'
                  : 'bg-white/10 text-white/70';
              return (
                <article key={post.id} className="rounded-2xl border border-white/10 bg-[#141418] p-5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-white/60">
                    <ImageWithFallback
                      fallbackSrc="/no-picture.jpg"
                      src={post.integration.picture || '/no-picture.jpg'}
                      alt=""
                      width={24}
                      height={24}
                      className="rounded-md"
                    />
                    <span className="font-semibold text-white">{post.integration.name}</span>
                    <span>{formatDate(post.scheduledFor)}</span>
                    <span className={`rounded-full px-2.5 py-1 ${statusClass}`}>{statusLabel}</span>
                  </div>
                  <p className="mt-4 whitespace-pre-wrap text-[15px] leading-7">{post.content}</p>
                  {post.note && (
                    <div className="mt-4 rounded-lg bg-[#2A1D2B] p-3 text-sm text-[#E7C7FF]">
                      <span className="font-semibold">Change requested: </span>
                      {post.note}
                    </div>
                  )}
                  {changeId === post.id ? (
                    <div className="mt-4 flex flex-col gap-2">
                      <textarea
                        value={changeNote}
                        onChange={(event) => setChangeNote(event.target.value)}
                        rows={3}
                        maxLength={1000}
                        placeholder="What should the team change?"
                        className="w-full rounded-lg border border-white/15 bg-[#0B0B0F] p-3 text-sm text-white placeholder:text-white/30 outline-none focus:border-[#B69DEC]"
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busyId === post.id}
                          onClick={() => decide(post, 'changes', changeNote)}
                          className="rounded-lg bg-[#D82D7E] px-4 py-2 text-sm font-semibold disabled:opacity-50"
                        >
                          Send change request
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setChangeId('');
                            setChangeNote('');
                          }}
                          className="rounded-lg border border-white/15 px-4 py-2 text-sm"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-5 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busyId === post.id || post.status === 'approved'}
                        onClick={() => decide(post, 'approved')}
                        className="rounded-lg bg-[#5E35B1] px-4 py-2 text-sm font-semibold disabled:cursor-default disabled:opacity-50"
                      >
                        {post.status === 'approved' ? 'Approved ✓' : 'Approve'}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === post.id}
                        onClick={() => {
                          setChangeId(post.id);
                          setChangeNote(post.note || '');
                        }}
                        className="rounded-lg border border-white/15 px-4 py-2 text-sm"
                      >
                        Request changes
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
        <footer className="mt-8 text-center text-xs text-white/40">
          This private review link expires {new Date(board.expiresAt).toLocaleDateString('en-ZA')}.
        </footer>
      </div>
    </main>
  );
};
