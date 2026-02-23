import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Req,
  Headers,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
  RawBodyRequest,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { Request } from 'express';
import { PaymentsService } from './payments.service';
import { CheckoutDto } from './dto/checkout.dto';

@ApiTags('Payments')
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('checkout/stripe')
  @ApiBearerAuth('access-token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Create Stripe checkout session' })
  @ApiResponse({ status: 200, description: 'Checkout session created' })
  async checkoutStripe(@Body() checkoutDto: CheckoutDto) {
    return this.paymentsService.createStripeCheckout(checkoutDto);
  }

  @Post('checkout/paypal')
  @ApiBearerAuth('access-token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Create PayPal order' })
  @ApiResponse({ status: 200, description: 'PayPal order created' })
  async checkoutPaypal(@Body() checkoutDto: CheckoutDto) {
    return this.paymentsService.createPaypalCheckout(checkoutDto);
  }

  @Post('checkout/payos')
  @ApiBearerAuth('access-token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Create PayOS payment link' })
  @ApiResponse({ status: 200, description: 'PayOS payment link created' })
  async checkoutPayos(@Body() checkoutDto: CheckoutDto) {
    return this.paymentsService.createPayosCheckout(checkoutDto);
  }

  @Post('webhook/stripe')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Handle Stripe webhook' })
  @ApiResponse({ status: 200, description: 'Webhook processed' })
  async stripeWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature: string,
  ) {
    return this.paymentsService.handleStripeWebhook(req.rawBody!, signature);
  }

  @Post('webhook/paypal')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Handle PayPal webhook' })
  @ApiResponse({ status: 200, description: 'Webhook processed' })
  async paypalWebhook(@Body() body: Record<string, unknown>) {
    return this.paymentsService.handlePaypalWebhook(body);
  }

  @Post('webhook/payos')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Handle PayOS webhook' })
  @ApiResponse({ status: 200, description: 'Webhook processed' })
  async payosWebhook(@Body() body: Record<string, unknown>) {
    return this.paymentsService.handlePayosWebhook(body);
  }

  @Get('history/:userId')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get payment history for user' })
  @ApiParam({ name: 'userId', description: 'User ID' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiResponse({ status: 200, description: 'Payment history retrieved' })
  async getHistory(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.paymentsService.getPaymentHistory(userId, {
      page: page || 1,
      limit: limit || 10,
    });
  }

  @Get(':id')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get payment by ID' })
  @ApiParam({ name: 'id', description: 'Payment ID' })
  @ApiResponse({ status: 200, description: 'Payment details' })
  @ApiResponse({ status: 404, description: 'Payment not found' })
  async getById(@Param('id', ParseUUIDPipe) id: string) {
    return this.paymentsService.getPaymentById(id);
  }
}
