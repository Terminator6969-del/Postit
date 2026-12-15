import { Global, Injectable, Module, OnModuleInit } from '@nestjs/common';
import { TemporalService } from 'nestjs-temporal-core';
import { Connection } from '@temporalio/client';

// The temporalio/auto-setup image seeds these demo Text attributes into a new
// namespace. The SQL visibility store allows only three Text attributes in
// total and the app needs two of them, so the demo ones have to go first.
const DEMO_TEXT_ATTRIBUTES = ['CustomTextField', 'CustomStringField'];
const TEXT_SEARCH_ATTRIBUTE = 1; // temporal.api.enums.v1.IndexedValueType.TEXT

@Injectable()
export class TemporalRegister implements OnModuleInit {
  constructor(private _client: TemporalService) {}

  async onModuleInit(): Promise<void> {
    if (process.env.TEMPORAL_TLS === 'true') {
      return;
    }
    const connection = this._client?.client?.getRawClient()
      ?.connection as Connection;

    const namespace = process.env.TEMPORAL_NAMESPACE || 'default';
    const { customAttributes } =
      await connection.operatorService.listSearchAttributes({ namespace });

    const neededAttribute = ['organizationId', 'postId'];
    const missingAttributes = neededAttribute.filter(
      (attr) => !customAttributes[attr]
    );

    if (missingAttributes.length === 0) {
      return;
    }

    const textAttributes = Object.entries(customAttributes)
      .filter(([, type]) => type === TEXT_SEARCH_ATTRIBUTE)
      .map(([key]) => key);
    const demoTextAttributes = DEMO_TEXT_ATTRIBUTES.filter((attr) =>
      textAttributes.includes(attr)
    );

    if (
      textAttributes.length + missingAttributes.length > 3 &&
      demoTextAttributes.length
    ) {
      await connection.operatorService.removeSearchAttributes({
        namespace,
        searchAttributes: demoTextAttributes,
      });
    }

    await connection.operatorService.addSearchAttributes({
      namespace,
      searchAttributes: missingAttributes.reduce((all, current) => {
        // @ts-ignore
        all[current] = 1;
        return all;
      }, {}),
    });
  }
}

@Global()
@Module({
  imports: [],
  controllers: [],
  providers: [TemporalRegister],
  get exports() {
    return this.providers;
  },
})
export class TemporalRegisterMissingSearchAttributesModule {}
