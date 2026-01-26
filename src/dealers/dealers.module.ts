import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  DealerApplication,
  DealerApplicationSchema,
} from './schemas/dealer-application.schema';
import {
  DealerProfile,
  DealerProfileSchema,
} from './schemas/dealer-profile.schema';
import {
  DealerPayment,
  DealerPaymentSchema,
} from './schemas/dealer-payment.schema';
import { Order, OrderSchema } from '../orders/schemas/order.schema';
import { DealersService } from './dealers.service';
import { DealersController } from './dealers.controller';
import { DealersAdminController } from './dealers-admin.controller';
import { UsersModule } from '../users/users.module';
import { EmailModule } from '../email/email.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: DealerApplication.name, schema: DealerApplicationSchema },
      { name: DealerProfile.name, schema: DealerProfileSchema },
      { name: DealerPayment.name, schema: DealerPaymentSchema },
      { name: Order.name, schema: OrderSchema },
    ]),
    UsersModule,
    EmailModule,
  ],
  controllers: [DealersController, DealersAdminController],
  providers: [DealersService],
  exports: [DealersService],
})
export class DealersModule {}
