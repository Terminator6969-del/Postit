// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { Global, Module } from '@nestjs/common';
import { AgentGraphService } from '@postitza/nestjs-libraries/agent/agent.graph.service';
import { AgentGraphInsertService } from '@postitza/nestjs-libraries/agent/agent.graph.insert.service';

@Global()
@Module({
  providers: [AgentGraphService, AgentGraphInsertService],
  get exports() {
    return this.providers;
  },
})
export class AgentModule {}
