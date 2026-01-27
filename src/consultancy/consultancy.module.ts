import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  ConsultantProfile,
  ConsultantProfileSchema,
} from './schemas/consultant-profile.schema';
import {
  ConsultationBooking,
  ConsultationBookingSchema,
} from './schemas/consultation-booking.schema';
import {
  SessionNotes,
  SessionNotesSchema,
} from './schemas/session-notes.schema';
import { ConsultancyService } from './consultancy.service';
import { ConsultancyController } from './consultancy.controller';
import { ConsultancyConsultantController } from './consultancy-consultant.controller';
import { ConsultancyAdminController } from './consultancy-admin.controller';
import { UsersModule } from '../users/users.module';
import { EmailModule } from '../email';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ConsultantProfile.name, schema: ConsultantProfileSchema },
      { name: ConsultationBooking.name, schema: ConsultationBookingSchema },
      { name: SessionNotes.name, schema: SessionNotesSchema },
    ]),
    UsersModule,
    EmailModule,
  ],
  controllers: [
    ConsultancyController,
    ConsultancyConsultantController,
    ConsultancyAdminController,
  ],
  providers: [ConsultancyService],
  exports: [ConsultancyService],
})
export class ConsultancyModule {}
