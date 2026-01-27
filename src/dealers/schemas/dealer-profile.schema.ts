import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { ApiProperty } from '@nestjs/swagger';
import { DealerStatus, DealerTier, CreditTerms } from '../../common/enums';

export type DealerProfileDocument = DealerProfile & Document;

@Schema({ _id: false })
export class CreditAccount {
  @ApiProperty({ description: 'Maximum credit limit in UGX' })
  @Prop({ type: Number, default: 0 })
  creditLimit: number;

  @ApiProperty({ description: 'Available credit in UGX' })
  @Prop({ type: Number, default: 0 })
  availableCredit: number;

  @ApiProperty({ description: 'Outstanding balance in UGX' })
  @Prop({ type: Number, default: 0 })
  outstandingBalance: number;

  @ApiProperty({ description: 'Overdue amount in UGX' })
  @Prop({ type: Number, default: 0 })
  overdueAmount: number;

  @ApiProperty({ enum: CreditTerms, description: 'Credit payment terms' })
  @Prop({ type: String, enum: CreditTerms, default: CreditTerms.NET_30 })
  terms: CreditTerms;
}

@Schema({ _id: false })
export class CreditLimitHistory {
  @ApiProperty({ description: 'Previous credit limit' })
  @Prop({ type: Number, required: true })
  previousLimit: number;

  @ApiProperty({ description: 'New credit limit' })
  @Prop({ type: Number, required: true })
  newLimit: number;

  @ApiProperty({ description: 'Reason for change' })
  @Prop()
  reason?: string;

  @ApiProperty({ description: 'User who made the change' })
  @Prop({ type: Types.ObjectId, ref: 'User' })
  changedBy?: Types.ObjectId;

  @ApiProperty({ description: 'Timestamp of change' })
  @Prop({ type: Date, default: Date.now })
  changedAt: Date;
}

@Schema({ _id: false })
export class TierHistory {
  @ApiProperty({ enum: DealerTier, description: 'Previous tier' })
  @Prop({ type: String, enum: DealerTier, required: true })
  previousTier: DealerTier;

  @ApiProperty({ enum: DealerTier, description: 'New tier' })
  @Prop({ type: String, enum: DealerTier, required: true })
  newTier: DealerTier;

  @ApiProperty({ description: 'Reason for change' })
  @Prop()
  reason?: string;

  @ApiProperty({ description: 'User who made the change' })
  @Prop({ type: Types.ObjectId, ref: 'User' })
  changedBy?: Types.ObjectId;

  @ApiProperty({ description: 'Timestamp of change' })
  @Prop({ type: Date, default: Date.now })
  changedAt: Date;
}

@Schema({ timestamps: true })
export class DealerProfile {
  @ApiProperty({ description: 'Unique dealer code (DLR-XXXXXX)' })
  @Prop({ required: true, unique: true })
  dealerCode: string;

  @ApiProperty({ description: 'User associated with this dealer profile' })
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true })
  user: Types.ObjectId;

  @ApiProperty({ description: 'Application that led to this profile' })
  @Prop({ type: Types.ObjectId, ref: 'DealerApplication', required: true })
  application: Types.ObjectId;

  @ApiProperty({ enum: DealerTier, description: 'Dealer tier level' })
  @Prop({ type: String, enum: DealerTier, default: DealerTier.BRONZE })
  tier: DealerTier;

  @ApiProperty({ enum: DealerStatus, description: 'Dealer account status' })
  @Prop({ type: String, enum: DealerStatus, default: DealerStatus.ACTIVE })
  status: DealerStatus;

  @ApiProperty({ type: CreditAccount, description: 'Credit account details' })
  @Prop({ type: CreditAccount, default: () => ({}) })
  creditAccount: CreditAccount;

  @ApiProperty({
    type: [CreditLimitHistory],
    description: 'Credit limit change history',
  })
  @Prop({ type: [CreditLimitHistory], default: [] })
  creditLimitHistory: CreditLimitHistory[];

  @ApiProperty({ type: [TierHistory], description: 'Tier change history' })
  @Prop({ type: [TierHistory], default: [] })
  tierHistory: TierHistory[];

  @ApiProperty({ description: 'Discount percentage for this dealer' })
  @Prop({ type: Number, default: 0, min: 0, max: 100 })
  discountPercentage: number;

  @ApiProperty({ description: 'Total number of orders' })
  @Prop({ type: Number, default: 0 })
  totalOrders: number;

  @ApiProperty({ description: 'Total purchase amount in UGX' })
  @Prop({ type: Number, default: 0 })
  totalPurchaseAmount: number;

  @ApiProperty({ description: 'Total credit orders' })
  @Prop({ type: Number, default: 0 })
  totalCreditOrders: number;

  @ApiProperty({ description: 'Total credit amount used in UGX' })
  @Prop({ type: Number, default: 0 })
  totalCreditAmount: number;

  @ApiProperty({ description: 'Date of last order' })
  @Prop({ type: Date })
  lastOrderDate?: Date;

  @ApiProperty({ description: 'Date of last payment' })
  @Prop({ type: Date })
  lastPaymentDate?: Date;

  @ApiProperty({ description: 'Notes about the dealer' })
  @Prop()
  notes?: string;

  @ApiProperty({ description: 'Reason for suspension if suspended' })
  @Prop()
  suspensionReason?: string;

  @ApiProperty({ description: 'Date when dealer was suspended' })
  @Prop({ type: Date })
  suspendedAt?: Date;

  @ApiProperty({ description: 'User who suspended the dealer' })
  @Prop({ type: Types.ObjectId, ref: 'User' })
  suspendedBy?: Types.ObjectId;
}

export const DealerProfileSchema = SchemaFactory.createForClass(DealerProfile);

DealerProfileSchema.index({ dealerCode: 1 });
DealerProfileSchema.index({ user: 1 });
DealerProfileSchema.index({ status: 1 });
DealerProfileSchema.index({ tier: 1 });
DealerProfileSchema.index({ 'creditAccount.overdueAmount': 1 });
DealerProfileSchema.index({ createdAt: -1 });
