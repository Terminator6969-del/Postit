// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { KMSClient, DecryptCommand } from '@aws-sdk/client-kms';
import { EncryptionInterface } from '@postitza/nestjs-libraries/encryption/encryption.interface';

// Without ENCRYPTION_KMS_ACCESS_KEY the default AWS credential chain is used
// (AWS_* env vars, ECS task role, EC2 instance profile)
const kms = new KMSClient({
  region: process.env.ENCRYPTION_KMS_REGION,
  ...(process.env.ENCRYPTION_KMS_ACCESS_KEY
    ? {
        credentials: {
          accessKeyId: process.env.ENCRYPTION_KMS_ACCESS_KEY,
          secretAccessKey: process.env.ENCRYPTION_KMS_SECRET_ACCESS_KEY!,
        },
      }
    : {}),
});

export class AwsKmsProvider implements EncryptionInterface {
  name = 'aws-kms';
  validateEnvKeys = [
    'ENCRYPTION_KMS_REGION',
    'ENCRYPTION_KMS_DATA_KEY',
    ...(process.env.ENCRYPTION_KMS_ACCESS_KEY
      ? ['ENCRYPTION_KMS_SECRET_ACCESS_KEY']
      : []),
  ];
  // ENCRYPTION_KMS_DATA_KEY is the key encrypted by a KMS key (the
  // CiphertextBlob of generate-data-key-without-plaintext), so the key itself
  // is never stored anywhere and only KMS can give it back
  async getKey() {
    let key: Buffer;
    try {
      const { Plaintext } = await kms.send(
        new DecryptCommand({
          CiphertextBlob: Buffer.from(
            process.env.ENCRYPTION_KMS_DATA_KEY || '',
            'base64'
          ),
        })
      );

      key = Buffer.from(Plaintext || []);
    } catch {
      // AWS errors may include request or credential details; don't log them at startup.
      throw new Error(
        'AWS KMS could not decrypt ENCRYPTION_KMS_DATA_KEY. Check ENCRYPTION_KMS_REGION, credentials and kms:Decrypt permissions.'
      );
    }

    if (key.length !== 32) {
      throw new Error('ENCRYPTION_KMS_DATA_KEY must decrypt to 32 bytes');
    }
    return key;
  }
}
