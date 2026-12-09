import { KMSClient } from '@aws-sdk/client-kms';
import { AwsKmsProvider } from './aws.kms.provider';

describe('AwsKmsProvider', () => {
  afterEach(() => jest.restoreAllMocks());

  it('redacts SDK errors thrown while loading the encryption key', async () => {
    jest
      .spyOn(KMSClient.prototype, 'send')
      .mockRejectedValue(
        new Error('SDK error containing private-credential-data') as never
      );

    await expect(new AwsKmsProvider().getKey()).rejects.toEqual(
      new Error(
        'AWS KMS could not decrypt ENCRYPTION_KMS_DATA_KEY. Check ENCRYPTION_KMS_REGION, credentials and kms:Decrypt permissions.'
      )
    );
  });

  it('rejects a decrypted data key of the wrong length', async () => {
    jest.spyOn(KMSClient.prototype, 'send').mockResolvedValue({
      Plaintext: Buffer.from('wrong-length'),
    } as never);

    await expect(new AwsKmsProvider().getKey()).rejects.toThrow(
      'ENCRYPTION_KMS_DATA_KEY must decrypt to 32 bytes'
    );
  });
});
