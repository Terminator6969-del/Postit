import { aiImage } from './ai.config';
import { OpenaiService } from './openai.service';

jest.mock('./ai.config', () => ({
  aiChat: jest.fn(),
  aiParse: jest.fn(),
  aiImage: jest.fn(),
}));

const mockedImage = aiImage as unknown as jest.Mock;

describe('image generation through a gateway', () => {
  const service = new OpenaiService();

  afterEach(() => {
    jest.resetAllMocks();
    // @ts-ignore - test-only global
    delete global.fetch;
  });

  it('returns base64 straight through when the model answers with it', async () => {
    mockedImage.mockResolvedValue({ data: [{ b64_json: 'AAAA' }] });

    await expect(service.generateImage('a coffee shop')).resolves.toBe('AAAA');
    expect(mockedImage).toHaveBeenCalledWith(
      expect.objectContaining({ size: '1024x1024', n: 1 })
    );
  });

  it('asks for a portrait size when the post is vertical', async () => {
    mockedImage.mockResolvedValue({ data: [{ b64_json: 'AAAA' }] });

    await service.generateImage('a coffee shop', true);

    expect(mockedImage).toHaveBeenCalledWith(
      expect.objectContaining({ size: '1024x1536' })
    );
  });

  it('downloads and encodes the image when the provider answers with a URL', async () => {
    mockedImage.mockResolvedValue({
      data: [{ url: 'https://cdn.example.com/a.png' }],
    });
    // @ts-ignore - test-only global
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: async () => Buffer.from('image-bytes'),
    });

    await expect(service.generateImage('a coffee shop')).resolves.toBe(
      Buffer.from('image-bytes').toString('base64')
    );
    expect(global.fetch).toHaveBeenCalledWith('https://cdn.example.com/a.png');
  });

  it('fails loudly when the provider returns nothing usable', async () => {
    mockedImage.mockResolvedValue({ data: [{}] });

    await expect(service.generateImage('a coffee shop')).rejects.toThrow(
      'no image data'
    );
  });
});
