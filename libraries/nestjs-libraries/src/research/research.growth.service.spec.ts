import { aiParse } from '@postitza/nestjs-libraries/openai/ai.config';
import { ResearchGrowthService } from './research.growth.service';

jest.mock(
  '@postitza/nestjs-libraries/database/prisma/integrations/integration.service',
  () => ({ IntegrationService: class IntegrationService {} })
);
jest.mock(
  '@postitza/nestjs-libraries/integrations/refresh.integration.service',
  () => ({ RefreshIntegrationService: class RefreshIntegrationService {} })
);
jest.mock('@postitza/nestjs-libraries/openai/ai.config', () => ({
  aiParse: jest.fn(),
  hasAiApiKey: () => true,
}));

function libraryVideo(overrides: Record<string, unknown>) {
  return {
    id: 'row-1',
    researchId: 'run-1',
    platform: 'youtube',
    externalId: 'video-1',
    url: 'https://www.youtube.com/shorts/video-1',
    thumbnail: '',
    title: 'Sample video',
    creatorId: 'channel-a',
    creatorName: 'Channel A',
    creatorUrl: 'https://www.youtube.com/channel/channel-a',
    views: 1000,
    likes: 10,
    comments: 0,
    engagementRate: 1,
    lengthSeconds: 30,
    ageDays: 5,
    outlierMultiple: 10,
    isOutlier: true,
    formatName: 'Format A',
    whyItWorks: null,
    angle: null,
    hook: null,
    scriptBeats: [],
    description: null,
    inVault: false,
    createdAt: '2026-12-21T00:00:00.000Z',
    ...overrides,
  };
}

const videos = [
  libraryVideo({ id: 'row-1', externalId: 'video-1', creatorId: 'channel-a', creatorName: 'Channel A', views: 1000, outlierMultiple: 10, engagementRate: 5, hook: 'The hook for channel A' }),
  libraryVideo({ id: 'row-2', externalId: 'video-2', creatorId: 'channel-a', creatorName: 'Channel A', views: 300, outlierMultiple: 1, isOutlier: false, engagementRate: 1 }),
  libraryVideo({ id: 'row-3', externalId: 'video-3', creatorId: 'channel-b', creatorName: 'Channel B', views: 500, outlierMultiple: 3, engagementRate: 2, formatName: 'Format B' }),
];

const report = {
  brief: { brandName: 'Postit', niche: 'SA social scheduling', audience: 'Small businesses', offer: 'Schedule once' },
  provenFormats: [
    { id: 'format-1', name: 'Format A', hookFormula: 'Stop [pain] with [fix]', whyItWorks: 'Clear promise', evidenceVideoIds: ['video-1'] },
    { id: 'format-2', name: 'Format B', hookFormula: 'Why your [thing] fails', whyItWorks: 'Contrarian', evidenceVideoIds: ['video-3'] },
  ],
};

function setup() {
  const videoRepository = {
    listTracked: jest.fn().mockResolvedValue([{ platform: 'youtube', externalId: 'channel-a' }]),
    trackChannel: jest.fn().mockResolvedValue({ id: 'tracked-1' }),
    untrackChannel: jest.fn().mockResolvedValue({ count: 1 }),
  };
  const service = new ResearchGrowthService(
    { listVideos: jest.fn().mockResolvedValue({ videos, facets: { channels: [], platforms: [] }, total: videos.length }) } as any,
    videoRepository as any,
    { list: jest.fn().mockResolvedValue([{ id: 'run-1', report }]) } as any,
    { chargeAction: jest.fn().mockResolvedValue('charge-1'), refundAction: jest.fn() } as any
  );
  return { service, videoRepository };
}

describe('ResearchGrowthService', () => {
  afterEach(() => jest.clearAllMocks());

  it('aggregates successful channels from the video library', async () => {
    const { service } = setup();
    const result = await service.listChannels('org-1', {});
    expect(result.total).toBe(2);
    expect(result.trackedCount).toBe(1);
    expect(result.channels[0]).toMatchObject({
      id: 'channel-a',
      name: 'Channel A',
      videoCount: 2,
      outlierCount: 1,
      totalViews: 1300,
      bestOutlierMultiple: 10,
      averageEngagement: 3,
      isTracked: true,
      topVideo: { id: 'row-1', hook: 'The hook for channel A' },
    });
    expect(result.channels[1]).toMatchObject({ id: 'channel-b', isTracked: false });
  });

  it('persists tracking and supports untracking', async () => {
    const { service, videoRepository } = setup();
    expect(
      await service.setTracked('org-1', {
        tracked: true,
        platform: 'youtube',
        externalId: 'channel-b',
        name: 'Channel B',
        url: 'https://www.youtube.com/channel/channel-b',
      })
    ).toMatchObject({ tracked: true, id: 'tracked-1' });
    expect(videoRepository.trackChannel).toHaveBeenCalledWith(
      'org-1',
      'youtube',
      'channel-b',
      'Channel B',
      'https://www.youtube.com/channel/channel-b'
    );
    await service.setTracked('org-1', {
      tracked: false,
      platform: 'youtube',
      externalId: 'channel-b',
      name: 'Channel B',
      url: 'https://www.youtube.com/channel/channel-b',
    });
    expect(videoRepository.untrackChannel).toHaveBeenCalledWith('org-1', 'youtube', 'channel-b');
  });

  it('builds hook proof and templates, then generates 20 hooks with the AI writer', async () => {
    const { service } = setup();
    const proof = await service.getHooks('org-1');
    expect(proof.templates.map((template) => template.name)).toEqual(['Format A', 'Format B']);
    expect(proof.templates[0]).toMatchObject({ evidenceCount: 1, totalViews: 1000 });
    expect(proof.hooks[0].text).toBe('The hook for channel A');

    (aiParse as jest.Mock).mockResolvedValue({
      choices: [{ message: { parsed: { hooks: Array.from({ length: 22 }, (_, i) => ({
        text: `Original hook ${i + 1}`,
        style: 'curiosity',
        sourceFormat: i % 2 ? 'Format B' : 'Format A',
        whyItWorks: 'Specific promise.',
      })) } } }],
    });
    const generated = await service.generateHooks(
      { id: 'org-1', brandKit: null } as any,
      { topic: 'a 20-minute scheduling routine' }
    );
    expect(generated.hooks).toHaveLength(20);
    expect(generated.hooks[0].text).toBe('Original hook 1');
    expect(generated.topic).toContain('20-minute scheduling routine');
  });
});
