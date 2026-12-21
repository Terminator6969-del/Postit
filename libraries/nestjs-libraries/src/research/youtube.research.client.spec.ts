import {
  getYoutubeVideoEvidence,
  medianBaseline,
  outlierMultiple,
  parseAgeLabel,
  parseViewLabel,
  searchYoutubeShorts,
} from './youtube.research.client';

describe('YouTube research client', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('parses the compact view labels used on Shorts cards', () => {
    expect(parseViewLabel('202K views')).toBe(202_000);
    expect(parseViewLabel('1.2M views')).toBe(1_200_000);
    expect(parseViewLabel('983 views')).toBe(983);
    expect(parseViewLabel('1,204 views')).toBe(1204);
    expect(parseViewLabel('No views')).toBe(0);
  });

  it('parses relative ages into days for freshness weighting', () => {
    expect(parseAgeLabel('1y ago')).toBe(365);
    expect(parseAgeLabel('2mo ago')).toBe(60);
    expect(parseAgeLabel('15 hours ago')).toBe(0.6);
    expect(parseAgeLabel('1d ago')).toBe(1);
    expect(parseAgeLabel('unknown')).toBeNull();
  });

  it('compares a candidate with the median of recent uploads and excludes itself', () => {
    const uploads = [
      { id: 'candidate', views: 900_000 },
      { id: 'other-1', views: 1_000 },
      { id: 'other-2', views: 2_000 },
      { id: 'other-3', views: 10_000 },
    ];
    const result = medianBaseline(uploads, 'candidate');
    expect(result).toEqual({ baseline: 2_000, sampleSize: 3 });
    expect(outlierMultiple(900_000, result.baseline)).toBe(450);
    expect(outlierMultiple(900_000, null)).toBeNull();
    expect(outlierMultiple(1_000, 0)).toBeNull();
  });

  it('extracts real Shorts cards from ytInitialData without an API key', async () => {
    const data = {
      contents: {
        twoColumnSearchResultsRenderer: {
          primaryContents: {
            sectionListRenderer: {
              contents: [
                {
                  richItemRenderer: {
                    content: {
                      shortsLockupViewModel: {
                        entityId: 'shorts-shelf-item-abc123',
                        overlayMetadata: {
                          primaryText: { content: 'Fibre first: a breakfast fix' },
                          secondRow: {
                            metadataParts: [
                              { text: { content: '202K views · 1d ago' } },
                            ],
                          },
                        },
                      },
                    },
                  },
                },
                {
                  richItemRenderer: {
                    content: {
                      shortsLockupViewModel: {
                        entityId: 'shorts-shelf-item-abc123',
                        overlayMetadata: {
                          primaryText: { content: 'Duplicate should be removed' },
                          secondRow: {
                            metadataParts: [
                              { text: { content: '50K views · 2d ago' } },
                            ],
                          },
                        },
                      },
                    },
                  },
                },
              ],
            },
          },
        },
      },
    };
    const html = `<html><script>var ytInitialData = ${JSON.stringify(data)};</script></html>`;
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      text: async () => html,
    } as any);

    const items = await searchYoutubeShorts('fibre breakfast', 10);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      id: 'abc123',
      title: 'Fibre first: a breakfast fix',
      views: 202_000,
      viewsLabel: '202K views',
      ageLabel: '1d ago',
      ageDays: 1,
    });
  });

  it('reads exact views and channel identity from ytInitialPlayerResponse', async () => {
    const player = {
      videoDetails: {
        videoId: 'abc123',
        title: 'Fibre first: a breakfast fix',
        viewCount: '202687',
        channelId: 'UC123',
        author: 'Test Creator',
        shortDescription: '',
        lengthSeconds: '45',
      },
      microformat: {
        playerMicroformatRenderer: {
          publishDate: '2026-11-21',
          ownerChannelName: 'Test Creator',
        },
      },
    };
    const html = `<html><script>var ytInitialPlayerResponse = ${JSON.stringify(player)};</script></html>`;
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      text: async () => html,
    } as any);

    const evidence = await getYoutubeVideoEvidence('abc123');
    expect(evidence).toMatchObject({
      id: 'abc123',
      views: 202687,
      channelId: 'UC123',
      channelTitle: 'Test Creator',
      channelUrl: 'https://www.youtube.com/channel/UC123',
      lengthSeconds: 45,
    });
    expect(evidence.ageDays).not.toBeNull();
  });
});
