// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { Command } from 'nestjs-command';
import { Injectable } from '@nestjs/common';
import { AgentGraphService } from '@postitza/nestjs-libraries/agent/agent.graph.service';

@Injectable()
export class AgentRun {
  constructor(private _agentGraphService: AgentGraphService) {}
  @Command({
    command: 'run:agent',
    describe: 'Run the agent',
  })
  async agentRun() {
    console.log(await this._agentGraphService.start('hello', {} as any));
  }
}
