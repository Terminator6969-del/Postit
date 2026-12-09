// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import {
  Controller,
  HttpException,
  HttpStatus,
  Logger,
  Param,
  Post,
  RawBodyRequest,
  Req,
  Res,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { PaymentService } from '@postitza/nestjs-libraries/services/payment/payment.service';

@ApiTags('Payment')
@Controller('/payment')
export class PaymentController {
  private readonly logger = new Logger(PaymentController.name);

  constructor(private readonly _paymentService: PaymentService) {}

  @Post('/:provider')
  async webhook(
    @Param('provider') provider: string,
    @Req() req: RawBodyRequest<Request>,
    @Res() response: Response
  ) {
    try {
      const result = await this._paymentService.webhook(
        provider,
        req.rawBody,
        req.headers
      );
      const status =
        result?.ok === false
          ? HttpStatus.SERVICE_UNAVAILABLE
          : HttpStatus.CREATED;
      return response.status(status).json(result);
    } catch (error) {
      const status =
        error instanceof HttpException
          ? error.getStatus()
          : HttpStatus.INTERNAL_SERVER_ERROR;
      if (status >= 500) {
        this.logger.error(`Payment webhook processing failed (${status})`);
      }
      return response.status(status).json({ ok: false });
    }
  }
}
