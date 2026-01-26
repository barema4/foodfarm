import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import {
  BookingStatus,
  PaymentStatus,
  PaymentMethod,
} from '../../common/enums';

export type ServiceBookingDocument = ServiceBooking & Document;

@Schema({ _id: false })
export class SiteDetails {
  @Prop({ required: true })
  addressLine1: string;

  @Prop()
  addressLine2?: string;

  @Prop({ required: true })
  city: string;

  @Prop({ required: true })
  district: string;

  @Prop()
  region?: string;

  @Prop({ default: 'Uganda' })
  country: string;

  @Prop()
  latitude?: number;

  @Prop()
  longitude?: number;

  @Prop()
  landmarkDescription?: string;

  @Prop({ required: true })
  farmSize: number;

  @Prop({ default: 'acres' })
  farmSizeUnit: string;

  @Prop()
  waterSourceType?: string;

  @Prop()
  waterSourceDistance?: number;

  @Prop()
  soilType?: string;

  @Prop({ type: [String], default: [] })
  existingInfrastructure: string[];

  @Prop({ type: [String], default: [] })
  cropTypes: string[];

  @Prop()
  livestockCount?: number;

  @Prop()
  livestockType?: string;

  @Prop()
  additionalNotes?: string;
}

export const SiteDetailsSchema = SchemaFactory.createForClass(SiteDetails);

@Schema({ _id: false })
export class PreferredSchedule {
  @Prop({ required: true })
  preferredDate: Date;

  @Prop()
  alternateDate?: Date;

  @Prop()
  preferredTimeSlot?: string;

  @Prop()
  flexibilityNotes?: string;
}

export const PreferredScheduleSchema =
  SchemaFactory.createForClass(PreferredSchedule);

@Schema({ _id: false })
export class QuoteDetails {
  @Prop({ required: true })
  quotedAmount: number;

  @Prop()
  laborCost?: number;

  @Prop()
  materialsCost?: number;

  @Prop()
  transportCost?: number;

  @Prop({ type: [String], default: [] })
  includedItems: string[];

  @Prop({ type: [String], default: [] })
  excludedItems: string[];

  @Prop({ required: true })
  validUntil: Date;

  @Prop()
  notes?: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  quotedBy: Types.ObjectId;

  @Prop({ default: Date.now })
  quotedAt: Date;
}

export const QuoteDetailsSchema = SchemaFactory.createForClass(QuoteDetails);

@Schema({ _id: false })
export class BookingStatusHistory {
  @Prop({ type: String, enum: BookingStatus, required: true })
  status: BookingStatus;

  @Prop({ default: Date.now })
  timestamp: Date;

  @Prop()
  note?: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  updatedBy?: Types.ObjectId;
}

export const BookingStatusHistorySchema =
  SchemaFactory.createForClass(BookingStatusHistory);

@Schema({ _id: false })
export class BookingPaymentInfo {
  @Prop({ type: String, enum: PaymentMethod })
  method?: PaymentMethod;

  @Prop({ type: String, enum: PaymentStatus, default: PaymentStatus.PENDING })
  status: PaymentStatus;

  @Prop()
  transactionId?: string;

  @Prop()
  mpesaReceiptNumber?: string;

  @Prop()
  depositAmount?: number;

  @Prop()
  depositPaidAt?: Date;

  @Prop()
  finalAmount?: number;

  @Prop()
  finalPaidAt?: Date;

  @Prop()
  totalPaid?: number;
}

export const BookingPaymentInfoSchema =
  SchemaFactory.createForClass(BookingPaymentInfo);

@Schema({ _id: false })
export class TechnicianAssignment {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  technician: Types.ObjectId;

  @Prop({ default: Date.now })
  assignedAt: Date;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  assignedBy?: Types.ObjectId;

  @Prop()
  notes?: string;
}

export const TechnicianAssignmentSchema =
  SchemaFactory.createForClass(TechnicianAssignment);

@Schema({ timestamps: true })
export class ServiceBooking {
  @Prop({ required: true, unique: true })
  bookingNumber: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  user: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Service', required: true, index: true })
  service: Types.ObjectId;

  @Prop({ required: true })
  serviceName: string;

  @Prop({ required: true })
  serviceCode: string;

  @Prop({ type: SiteDetailsSchema, required: true })
  siteDetails: SiteDetails;

  @Prop({ type: PreferredScheduleSchema, required: true })
  preferredSchedule: PreferredSchedule;

  @Prop()
  customerRequirements?: string;

  @Prop({ required: true })
  contactName: string;

  @Prop({ required: true })
  contactPhone: string;

  @Prop()
  contactEmail?: string;

  @Prop({
    type: String,
    enum: BookingStatus,
    default: BookingStatus.REQUESTED,
    index: true,
  })
  status: BookingStatus;

  @Prop({ type: [BookingStatusHistorySchema], default: [] })
  statusHistory: BookingStatusHistory[];

  @Prop({ type: QuoteDetailsSchema })
  quote?: QuoteDetails;

  @Prop()
  quoteAcceptedAt?: Date;

  @Prop()
  quoteRejectionReason?: string;

  @Prop({ type: BookingPaymentInfoSchema })
  payment?: BookingPaymentInfo;

  @Prop()
  scheduledDate?: Date;

  @Prop()
  scheduledTimeSlot?: string;

  @Prop()
  estimatedCompletionDate?: Date;

  @Prop({ type: TechnicianAssignmentSchema })
  technicianAssignment?: TechnicianAssignment;

  @Prop()
  startedAt?: Date;

  @Prop()
  completedAt?: Date;

  @Prop()
  completionNotes?: string;

  @Prop({ type: [String], default: [] })
  completionPhotos: string[];

  @Prop()
  cancelReason?: string;

  @Prop()
  cancelledAt?: Date;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  cancelledBy?: Types.ObjectId;

  @Prop()
  adminNotes?: string;

  @Prop()
  installerNotes?: string;

  @Prop({ min: 1, max: 5 })
  rating?: number;

  @Prop()
  feedback?: string;
}

export const ServiceBookingSchema =
  SchemaFactory.createForClass(ServiceBooking);

// Indexes
ServiceBookingSchema.index({ user: 1, createdAt: -1 });
ServiceBookingSchema.index({ status: 1, createdAt: -1 });
ServiceBookingSchema.index({ 'technicianAssignment.technician': 1, status: 1 });
ServiceBookingSchema.index({ scheduledDate: 1 });
ServiceBookingSchema.index({ createdAt: -1 });

// Pre-save hook to generate booking number
ServiceBookingSchema.pre('save', async function () {
  if (!this.bookingNumber) {
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    const random = Math.floor(Math.random() * 10000)
      .toString()
      .padStart(4, '0');
    this.bookingNumber = `SB${year}${month}${day}${random}`;
  }
});
