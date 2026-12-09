import 'reflect-metadata';

// Use lightweight constructors so the manager builds its real registry without
// loading the providers' SDKs or initializing any external services.
const providerModules = [
  ['x', 'XProvider', 'x'],
  ['linkedin', 'LinkedinProvider', 'linkedin'],
  ['reddit', 'RedditProvider', 'reddit'],
  ['dev.to', 'DevToProvider', 'devto'],
  ['hashnode', 'HashnodeProvider', 'hashnode'],
  ['medium', 'MediumProvider', 'medium'],
  ['facebook', 'FacebookProvider', 'facebook'],
  ['instagram', 'InstagramProvider', 'instagram'],
  ['youtube', 'YoutubeProvider', 'youtube'],
  ['tiktok', 'TiktokProvider', 'tiktok'],
  ['tiktok.business', 'TiktokBusinessProvider', 'tiktok-business'],
  ['pinterest', 'PinterestProvider', 'pinterest'],
  ['dribbble', 'DribbbleProvider', 'dribbble'],
  ['linkedin.page', 'LinkedinPageProvider', 'linkedin-page'],
  ['threads', 'ThreadsProvider', 'threads'],
  ['discord', 'DiscordProvider', 'discord'],
  ['slack', 'SlackProvider', 'slack'],
  ['mastodon', 'MastodonProvider', 'mastodon'],
  ['bluesky', 'BlueskyProvider', 'bluesky'],
  ['lemmy', 'LemmyProvider', 'lemmy'],
  [
    'instagram.standalone',
    'InstagramStandaloneProvider',
    'instagram-standalone',
  ],
  ['farcaster', 'FarcasterProvider', 'wrapcast'],
  ['telegram', 'TelegramProvider', 'telegram'],
  ['nostr', 'NostrProvider', 'nostr'],
  ['vk', 'VkProvider', 'vk'],
  ['wordpress', 'WordpressProvider', 'wordpress'],
  ['listmonk', 'ListmonkProvider', 'listmonk'],
  ['gmb', 'GmbProvider', 'gmb'],
  ['kick', 'KickProvider', 'kick'],
  ['twitch', 'TwitchProvider', 'twitch'],
  ['moltbook', 'MoltbookProvider', 'moltbook'],
  ['skool', 'SkoolProvider', 'skool'],
  ['whop', 'WhopProvider', 'whop'],
  ['mewe', 'MeweProvider', 'mewe'],
  ['tumblr', 'TumblrProvider', 'tumblr'],
];

for (const [moduleName, exportName, identifier] of providerModules) {
  jest.doMock(`./social/${moduleName}.provider`, () => ({
    [exportName]: class {
      readonly identifier = identifier;
      readonly name = identifier;
    },
  }));
}

const { IntegrationManager } = jest.requireActual<
  typeof import('./integration.manager')
>('./integration.manager');

const supportedIdentifiers = [
  'facebook',
  'instagram',
  'instagram-standalone',
  'linkedin',
  'linkedin-page',
  'pinterest',
  'threads',
  'tiktok',
  'tiktok-business',
  'youtube',
];

describe(IntegrationManager.name, () => {
  const manager = new IntegrationManager();

  beforeEach(() => {
    jest.replaceProperty(process, 'env', { ...process.env });
    delete process.env.HIDDEN_PROVIDERS;
    delete process.env.MIGRATE_PROVIDERS;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('offers only the ten supported provider identifiers in both discovery lists', async () => {
    const { social } = await manager.getAllIntegrations();

    expect(manager.getAllowedSocialsIntegrations().sort()).toEqual(
      supportedIdentifiers
    );
    expect(social.map(({ identifier }) => identifier).sort()).toEqual(
      supportedIdentifiers
    );
    expect(manager.getLinkableSocialsIntegrations().sort()).toEqual(
      supportedIdentifiers
    );
    // A legacy provider is still registered for existing consumers, not discoverable.
    expect(manager.getSocialIntegration('x').identifier).toBe('x');
  });

  it('hides only the configured connection variants without unregistering them', async () => {
    process.env.HIDDEN_PROVIDERS = ' instagram , tiktok-business ';
    const visible = supportedIdentifiers.filter(
      (identifier) =>
        identifier !== 'instagram' && identifier !== 'tiktok-business'
    );
    const { social } = await manager.getAllIntegrations();

    expect(social.map(({ identifier }) => identifier).sort()).toEqual(visible);
    expect(manager.getLinkableSocialsIntegrations().sort()).toEqual(visible);
    expect(manager.getAllowedSocialsIntegrations().sort()).toEqual(
      supportedIdentifiers
    );
    expect(manager.getSocialIntegration('instagram').identifier).toBe(
      'instagram'
    );
  });

  it('does not expose plugs from a registered but unsupported provider', () => {
    const plug = { fields: [] };
    const prototypes = ['x', 'instagram'].map((identifier) =>
      Object.getPrototypeOf(manager.getSocialIntegration(identifier))
    );
    prototypes.forEach((prototype) =>
      Reflect.defineMetadata('custom:plug', [plug], prototype)
    );
    try {
      expect(manager.getAllPlugs()).toEqual([
        { name: 'instagram', identifier: 'instagram', plugs: [plug] },
      ]);
    } finally {
      prototypes.forEach((prototype) =>
        Reflect.deleteMetadata('custom:plug', prototype)
      );
    }
  });

  it('enforces the allowlist for migration targets and source discovery', () => {
    process.env.MIGRATE_PROVIDERS =
      'instagram:x,tiktok:tiktok-business,x:tiktok-business';

    expect(manager.getMigrationTarget('instagram')).toBeUndefined();
    expect(manager.getMigrationTarget('tiktok')).toBe('tiktok-business');
    expect(manager.getMigrationSources('tiktok-business')).toEqual(['tiktok']);
  });
});
