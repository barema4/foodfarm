import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { ApiProperty } from '@nestjs/swagger';
import {
  DealerPaymentStatus,
  DealerPaymentType,
  DealerPaymentMethod,
} from '../../common/enums';

export type DealerPaymentDocument = DealerPayment & Document;

@Schema({ _id: false })
export class PaymentAllocation {
  @ApiProperty({ description: 'Order this payment is allocated to' })
  @Prop({ type: Types.ObjectId, ref: 'Order', required: true })
  order: Types.ObjectId;

  @ApiProperty({ description: 'Order number for reference' })
  @Prop({ required: true })
  orderNumber: string;

  @ApiProperty({ description: 'Amount allocated to this order' })
  @Prop({ type: Number, required: true, min: 0 })
  allocatedAmount: number;

  @ApiProperty({ description: 'Due date of the order' })
  @Prop({ type: Date })
  dueDate?: Date;

  @ApiProperty({ description: 'Timestamp of allocation' })
  @Prop({ type: Date, default: Date.now })
  allocatedAt: Date;
}

@Schema({ timestamps: true })
export class DealerPayment {
  @ApiProperty({ description: 'Unique payment number (PAY-[YYMMDD]-XXXX)' })
  @Prop({ required: true, unique: true })
  paymentNumber: string;

  @ApiProperty({ description: 'Dealer profile this payment belongs to' })
  @Prop({ type: Types.ObjectId, ref: 'DealerProfile', required: true })
  dealerProfile: Types.ObjectId;

  @ApiProperty({ description: 'User (dealer) who made the payment' })
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  dealer: Types.ObjectId;

  @ApiProperty({ description: 'Payment amount in UGX' })
  @Prop({ type: Number, required: true, min: 0 })
  amount: number;

  @ApiProperty({
    enum: DealerPaymentMethod,
    description: 'Method of payment',
  })
  @Prop({ type: String, enum: DealerPaymentMethod, required: true })
  paymentMethod: DealerPaymentMethod;

  @ApiProperty({ enum: DealerPaymentType, description: 'Type of payment' })
  @Prop({
    type: String,
    enum: DealerPaymentType,
    default: DealerPaymentType.CREDIT_PAYMENT,
  })
  type: DealerPaymentType;

  @ApiProperty({ enum: DealerPaymentStatus, description: 'Payment status' })
  @Prop({
    type: String,
    enum: DealerPaymentStatus,
    default: DealerPaymentStatus.PENDING,
  })
  status: DealerPaymentStatus;

  @ApiProperty({ description: 'Transaction reference number' })
  @Prop()
  transactionReference?: string;

  @ApiProperty({
    type: [PaymentAllocation],
    description: 'Order allocations for this payment',
  })
  @Prop({ type: [PaymentAllocation], default: [] })
  allocations: PaymentAllocation[];

  @ApiProperty({ description: 'Outstanding balance before payment' })
  @Prop({ type: Number, required: true })
  balanceBefore: number;

  @ApiProperty({ description: 'Outstanding balance after payment' })
  @Prop({ type: Number, required: true })
  balanceAfter: number;

  @ApiProperty({ description: 'Notes about the payment' })
  @Prop()
  notes?: string;

  @ApiProperty({ description: 'Admin who recorded/confirmed the payment' })
  @Prop({ type: Types.ObjectId, ref: 'User' })
  processedBy?: Types.ObjectId;

  @ApiProperty({ description: 'Date when payment was processed' })
  @Prop({ type: Date })
  processedAt?: Date;

  @ApiProperty({ description: 'Rejection reason if payment was rejected' })
  @Prop()
  rejectionReason?: string;

  @ApiProperty({ description: 'URL to payment proof/receipt' })
  @Prop()
  proofUrl?: string;
}

export const DealerPaymentSchema = SchemaFactory.createForClass(DealerPayment);

DealerPaymentSchema.index({ paymentNumber: 1 });
DealerPaymentSchema.index({ dealerProfile: 1 });
DealerPaymentSchema.index({ dealer: 1 });
DealerPaymentSchema.index({ status: 1 });
DealerPaymentSchema.index({ createdAt: -1 });
DealerPaymentSchema.index({ 'allocations.order': 1 });
