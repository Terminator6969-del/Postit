// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { Global, Module } from '@nestjs/common';
import { LoadToolsService } from '@postitza/nestjs-libraries/chat/load.tools.service';
import { MastraService } from '@postitza/nestjs-libraries/chat/mastra.service';
import { toolList } from '@postitza/nestjs-libraries/chat/tools/tool.list';
import { McpRelayService } from '@postitza/nestjs-libraries/chat/mcp.relay.service';

@Global()
@Module({
  providers: [MastraService, LoadToolsService, McpRelayService, ...toolList],
  get exports() {
    return this.providers;
  },
})
export class ChatModule {}
