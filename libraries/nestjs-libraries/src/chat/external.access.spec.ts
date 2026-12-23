import {
  isExternalConnectorRequest,
  runWithContext,
} from './async.storage';

describe('external connector context', () => {
  it('is off for normal dashboard requests', () => {
    expect(isExternalConnectorRequest()).toBe(false);
  });

  it('is on inside a Public API / MCP / AI Agent request', async () => {
    expect(
      await runWithContext(
        { requestId: 'mcp-1', auth: {}, externalConnector: true },
        () => isExternalConnectorRequest()
      )
    ).toBe(true);
    expect(isExternalConnectorRequest()).toBe(false);
  });
});
