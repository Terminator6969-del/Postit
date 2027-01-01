import {
  normaliseVideoFilters,
  VideoLibraryService,
} from './video.library.service';

jest.mock(
  '@postitza/nestjs-libraries/database/prisma/integrations/integration.service',
  () => ({ IntegrationService: class IntegrationService {} })
);
jest.mock(
  '@postitza/nestjs-libraries/integrations/refresh.integration.service',
  () => ({ RefreshIntegrationService: class RefreshIntegrationService {} })
);

function video(index: number, overrides: Record<string, unknown> = {}) {
  return {
    id: `video-${index}`,
    researchId: 'run-1',
    platform: 'youtube',
    externalId: `ext-${index}`,
    url: `https://www.youtube.com/shorts/ext-${index}`,
    thumbnail: '',
    title: `Protein breakfast idea ${index}`,
    creatorId: `channel-${index % 2}`,
    creatorName: index % 2 ? 'Blue Kitchen' : 'Green Kitchen',
    creatorUrl: '',
    views: index * 1000,
    likes: index * 50,
    comments: index * 5,
    engagementRate: index,
    lengthSeconds: 40,
    ageDays: index * 30,
    outlierMultiple: index,
    isOutlier: index >= 2,
    formatName: null,
    whyItWorks: null,
    angle: null,
    hook: null,
    scriptBeats: [],
    description: null,
    inVault: index === 3,
    createdAt: new Date('2026-12-21T12:00:00.000Z'),
    updatedAt: new Date('2026-12-21T12:00:00.000Z'),
    organizationId: 'org-1',
    ...overrides,
  };
}

function setup(rows = [video(1), video(2), video(3), video(4)]) {
  const repo = {
    listVideos: jest.fn().mockResolvedValue(rows),
    importedResearchIds: jest.fn().mockResolvedValue(new Set(['run-1'])),
    importVideos: jest.fn(),
    setVault: jest.fn(),
    listTracked: jest.fn().mockResolvedValue([]),
    listFilters: jest.fn().mockResolvedValue([]),
    createFilter: jest.fn(),
    deleteFilter: jest.fn(),
  };
  const service = new VideoLibraryService(
    repo as any,
    { list: jest.fn().mockResolvedValue([]) } as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any
  );
  return { service, repo };
}

describe('VideoLibraryService filters', () => {
  it('normalises string query values and clamps the limit', () => {
    const filters = normaliseVideoFilters({
      q: ' protein ',
      channels: 'channel-0, channel-1',
      minOutlier: '3',
      maxViews: '25000',
      months: '9',
      vault: 'true',
      analyzed: 'true',
      sort: 'engagement',
      limit: '9999',
    });
    expect(filters).toMatchObject({
      q: 'protein',
      channels: ['channel-0', 'channel-1'],
      minOutlier: 3,
      maxViews: 25000,
      months: 9,
      vault: true,
      analyzed: true,
      sort: 'engagement',
      limit: 2000,
    });
    expect(filters.maxOutlier).toBeNull();
  });

  it('filters by keyword, outlier range, views, engagement, age and channel', async () => {
    const { service } = setup([video(1), video(2), video(3), video(4)]);
    const result = await service.listVideos('org-1', {
      q: 'protein',
      channels: 'channel-1',
      minOutlier: 2,
      maxOutlier: 4,
      minViews: 2000,
      maxViews: 4000,
      minEngagement: 2,
      months: 4,
    });
    expect(result.videos.map((v) => v.id)).toEqual(['video-3']);
    expect(result.total).toBe(1);
    expect(result.facets.channels.length).toBe(2);
  });

  it('returns vault entries and sorts by multiple, views or age', async () => {
    const { service } = setup();
    expect((await service.listVideos('org-1', { vault: 'true' })).videos.map((v) => v.id)).toEqual([
      'video-3',
    ]);
    expect((await service.listVideos('org-1', { sort: 'views' })).videos[0].id).toBe('video-4');
    expect((await service.listVideos('org-1', { sort: 'oldest' })).videos[0].id).toBe('video-4');
    expect((await service.listVideos('org-1', { sort: 'newest' })).videos[0].id).toBe('video-1');
  });

  it('shows only Instagram Reels from tracked creators in the Ideas feed', async () => {
    const { service, repo } = setup([
      video(1, {
        platform: 'instagram',
        creatorId: 'maya',
        creatorName: 'maya.moves',
      }),
      video(2, {
        platform: 'youtube',
        creatorId: 'maya',
        creatorName: 'maya.moves',
      }),
      video(3, {
        platform: 'instagram',
        creatorId: 'untracked',
        creatorName: 'someone.else',
      }),
    ]);
    repo.listTracked = jest.fn().mockResolvedValue([
      { platform: 'instagram', externalId: 'maya' },
      { platform: 'youtube', externalId: 'untracked' },
    ]);

    const result = await service.listTrackedInstagramVideos('org-1', {});

    expect(result.videos.map((v) => v.id)).toEqual(['video-1']);
  });

  it('turns a stored report into a video library when needed', async () => {
    const rows = [video(1)];
    const repo = {
      listVideos: jest.fn().mockResolvedValue(rows),
      importedResearchIds: jest.fn().mockResolvedValue(new Set()),
      importVideos: jest.fn().mockResolvedValue({ count: 1 }),
    };
    const researchRepo = {
      list: jest.fn().mockResolvedValue([
        {
          id: 'run-old',
          report: {
            outliers: [
              {
                id: 'ext-1',
                url: 'https://www.youtube.com/shorts/ext-1',
                title: 'Saved report video',
                views: 10000,
                channelId: 'channel-1',
                channelTitle: 'Creator',
                channelUrl: '',
                likes: null,
                comments: null,
                engagementRate: null,
                lengthSeconds: 30,
                ageDays: 15,
                outlierMultiple: 4,
                isOutlier: true,
                formatName: 'How to',
                whyItWorks: 'Clear promise',
                angle: 'Do this',
                hook: 'Stop scrolling',
                scriptBeats: ['Beat one'],
                description: null,
              },
            ],
          },
        },
      ]),
    };
    const service = new VideoLibraryService(
      repo as any,
      researchRepo as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any
    );
    await service.listVideos('org-1', {});
    expect(repo.importVideos).toHaveBeenCalledWith(
      'org-1',
      'run-old',
      expect.arrayContaining([
        expect.objectContaining({
          externalId: 'ext-1',
          creatorName: 'Creator',
          outlierMultiple: 4,
          isOutlier: true,
        }),
      ])
    );
  });
});
