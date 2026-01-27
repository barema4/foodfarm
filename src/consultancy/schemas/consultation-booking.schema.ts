import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { ConsultationMode, ConsultationStatus } from '../../common/enums';
import { PaymentStatus, PaymentMethod } from '../../common/enums';

export type ConsultationBookingDocument = ConsultationBooking & Document;

@Schema({ _id: false })
export class ConsultationStatusHistory {
  @Prop({ type: String, enum: ConsultationStatus, required: true })
  status: ConsultationStatus;

  @Prop({ default: Date.now })
  timestamp: Date;

  @Prop()
  note?: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  updatedBy?: Types.ObjectId;
}

export const ConsultationStatusHistorySchema = SchemaFactory.createForClass(
  ConsultationStatusHistory,
);

@Schema({ _id: false })
export class ConsultationPaymentInfo {
  @Prop({ required: true, min: 0 })
  amount: number;

  @Prop({ type: String, enum: PaymentMethod })
  method?: PaymentMethod;

  @Prop({ type: String, enum: PaymentStatus, default: PaymentStatus.PENDING })
  status: PaymentStatus;

  @Prop()
  transactionId?: string;

  @Prop()
  paidAt?: Date;
}

export const ConsultationPaymentInfoSchema = SchemaFactory.createForClass(
  ConsultationPaymentInfo,
);

@Schema({ timestamps: true })
export class ConsultationBooking {
  @Prop({ required: true, unique: true })
  bookingNumber: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  farmer: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'ConsultantProfile',
    required: true,
    index: true,
  })
  consultant: Types.ObjectId;

  @Prop({ required: true })
  consultantName: string;

  @Prop({ type: String, enum: ConsultationMode, required: true })
  mode: ConsultationMode;

  @Prop({ required: true })
  scheduledDate: Date;

  @Prop({ required: true })
  scheduledTime: string;

  @Prop({ required: true, min: 15 })
  durationMinutes: number;

  @Prop({ required: true })
  topic: string;

  @Prop()
  description?: string;

  @Prop({ type: [String], default: [] })
  cropTypes: string[];

  @Prop()
  farmLocation?: string;

  @Prop({
    type: String,
    enum: ConsultationStatus,
    default: ConsultationStatus.REQUESTED,
    index: true,
  })
  status: ConsultationStatus;

  @Prop({ type: [ConsultationStatusHistorySchema], default: [] })
  statusHistory: ConsultationStatusHistory[];

  @Prop({ type: ConsultationPaymentInfoSchema, required: true })
  payment: ConsultationPaymentInfo;

  @Prop()
  meetingLink?: string;

  @Prop()
  contactPhone?: string;

  @Prop()
  startedAt?: Date;

  @Prop()
  completedAt?: Date;

  @Prop()
  actualDuration?: number;

  @Prop()
  cancelReason?: string;

  @Prop()
  cancelledAt?: Date;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  cancelledBy?: Types.ObjectId;

  @Prop({ min: 1, max: 5 })
  rating?: number;

  @Prop()
  review?: string;

  @Prop()
  ratedAt?: Date;
}

export const ConsultationBookingSchema =
  SchemaFactory.createForClass(ConsultationBooking);

ConsultationBookingSchema.index({ farmer: 1, createdAt: -1 });
ConsultationBookingSchema.index({ consultant: 1, status: 1 });
ConsultationBookingSchema.index({ scheduledDate: 1, consultant: 1 });
ConsultationBookingSchema.index({ status: 1, scheduledDate: 1 });
ConsultationBookingSchema.index({ createdAt: -1 });

ConsultationBookingSchema.pre('save', async function () {
  if (!this.bookingNumber) {
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    const random = Math.floor(Math.random() * 10000)
      .toString()
      .padStart(4, '0');
    this.bookingNumber = `CB${year}${month}${day}${random}`;
  }
});
