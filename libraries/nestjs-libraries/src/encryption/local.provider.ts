// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { EncryptionInterface } from '@postitza/nestjs-libraries/encryption/encryption.interface';

export class LocalProvider implements EncryptionInterface {
  name = 'local';
  validateEnvKeys = ['ENCRYPTION_KEY'];
  // ENCRYPTION_KEY is the key itself in base64 (openssl rand -base64 32)
  async getKey() {
    return Buffer.from(process.env.ENCRYPTION_KEY || '', 'base64');
  }
}
