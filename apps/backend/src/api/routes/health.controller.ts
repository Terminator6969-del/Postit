// Unauthenticated because monitoring runs outside the app: Caddy, the VPS
// uptime check and the pre-deploy smoke test. It reveals no configuration, only
// whether each dependency answers.
import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { PrismaService } from '@postitza/nestjs-libraries/database/prisma/prisma.service';
import { ioRedis } from '@postitza/nestjs-libraries/redis/redis.service';
import * as net from 'node:net';

type Check = { ok: boolean; ms: number; error?: string };

const timed = async (run: () => Promise<unknown>): Promise<Check> => {
  const started = Date.now();
  try {
    await run();
    return { ok: true, ms: Date.now() - started };
  } catch (error: any) {
    return {
      ok: false,
      ms: Date.now() - started,
      error: error?.message?.slice(0, 120) || 'failed',
    };
  }
};

// Temporal is only reachable as gRPC; a TCP connect is enough to know the box
// can talk to it, without pulling the workflow service into a health check.
const tcp = (address: string) =>
  new Promise<void>((resolve, reject) => {
    const [host, port] = address.split(':');
    const socket = net.connect({ host, port: Number(port || 7233) });
    socket.setTimeout(1500);
    socket.once('connect', () => {
      socket.destroy();
      resolve();
    });
    socket.once('timeout', () => {
      socket.destroy();
      reject(new Error('timed out'));
    });
    socket.once('error', (error) => {
      socket.destroy();
      reject(error);
    });
  });

@ApiTags('Health')
@Controller('/health')
export class HealthController {
  constructor(private _prisma: PrismaService) {}

  @Get('/')
  async health(@Res() res: Response) {
    const [database, redis, temporal] = await Promise.all([
      timed(() => this._prisma.$queryRaw`SELECT 1`),
      timed(() => ioRedis.ping()),
      timed(() =>
        tcp(process.env.TEMPORAL_ADDRESS || 'localhost:7233')
      ),
    ]);

    const checks = { database, redis, temporal };
    const ok = Object.values(checks).every((check) => check.ok);

    return res.status(ok ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE).json({
      ok,
      uptimeSeconds: Math.round(process.uptime()),
      checks,
    });
  }
}
