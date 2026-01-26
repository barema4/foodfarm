import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ServicesController } from './services.controller';
import { ServicesAdminController } from './services-admin.controller';
import { ServicesInstallerController } from './services-installer.controller';
import { ServicesService } from './services.service';
import { Service, ServiceSchema } from './schemas/service.schema';
import {
  ServiceBooking,
  ServiceBookingSchema,
} from './schemas/service-booking.schema';
import { UsersModule } from '../users/users.module';
import { EmailModule } from '../email';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Service.name, schema: ServiceSchema },
      { name: ServiceBooking.name, schema: ServiceBookingSchema },
    ]),
    UsersModule,
    EmailModule,
  ],
  controllers: [
    ServicesController,
    ServicesAdminController,
    ServicesInstallerController,
  ],
  providers: [ServicesService],
  exports: [ServicesService],
})
export class ServicesModule {}
