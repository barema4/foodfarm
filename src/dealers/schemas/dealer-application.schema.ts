import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { ApiProperty } from '@nestjs/swagger';
import { ApplicationStatus, CreditTerms } from '../../common/enums';

export type DealerApplicationDocument = DealerApplication & Document;

@Schema({ _id: false })
export class ApplicationDocuments {
  @ApiProperty({ description: 'URL to business registration certificate' })
  @Prop()
  registrationCertificateUrl?: string;

  @ApiProperty({ description: 'URL to tax certificate' })
  @Prop()
  taxCertificateUrl?: string;

  @ApiProperty({ description: 'URL to business license' })
  @Prop()
  businessLicenseUrl?: string;

  @ApiProperty({ description: 'URL to additional supporting document' })
  @Prop()
  additionalDocumentUrl?: string;
}

@Schema({ _id: false })
export class ApplicationStatusHistory {
  @ApiProperty({ enum: ApplicationStatus })
  @Prop({ type: String, enum: ApplicationStatus, required: true })
  status: ApplicationStatus;

  @ApiProperty({ description: 'Notes for status change' })
  @Prop()
  notes?: string;

  @ApiProperty({ description: 'User who changed the status' })
  @Prop({ type: Types.ObjectId, ref: 'User' })
  changedBy?: Types.ObjectId;

  @ApiProperty({ description: 'Timestamp of status change' })
  @Prop({ type: Date, default: Date.now })
  changedAt: Date;
}

@Schema({ timestamps: true })
export class DealerApplication {
  @ApiProperty({ description: 'Unique application number (DA[YY][MM][XXXX])' })
  @Prop({ required: true, unique: true })
  applicationNumber: string;

  @ApiProperty({ description: 'User applying for dealer status' })
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  user: Types.ObjectId;

  @ApiProperty({ description: 'Business name' })
  @Prop({ required: true })
  businessName: string;

  @ApiProperty({ description: 'Type of business' })
  @Prop({ required: true })
  businessType: string;

  @ApiProperty({ description: 'Business registration number' })
  @Prop({ required: true })
  registrationNumber: string;

  @ApiProperty({ description: 'Tax identification number' })
  @Prop()
  taxId?: string;

  @ApiProperty({ description: 'Number of years in business' })
  @Prop({ type: Number, min: 0 })
  yearsInBusiness?: number;

  @ApiProperty({ description: 'Estimated monthly purchase amount in UGX' })
  @Prop({ type: Number, min: 0 })
  estimatedMonthlyPurchase?: number;

  @ApiProperty({ description: 'Business address' })
  @Prop()
  businessAddress?: string;

  @ApiProperty({ description: 'Business phone number' })
  @Prop()
  businessPhone?: string;

  @ApiProperty({ description: 'Business email' })
  @Prop()
  businessEmail?: string;

  @ApiProperty({ type: ApplicationDocuments })
  @Prop({ type: ApplicationDocuments })
  documents?: ApplicationDocuments;

  @ApiProperty({ enum: ApplicationStatus })
  @Prop({
    type: String,
    enum: ApplicationStatus,
    default: ApplicationStatus.PENDING,
  })
  status: ApplicationStatus;

  @ApiProperty({ type: [ApplicationStatusHistory] })
  @Prop({ type: [ApplicationStatusHistory], default: [] })
  statusHistory: ApplicationStatusHistory[];

  @ApiProperty({ description: 'Requested credit limit in UGX' })
  @Prop({ type: Number, min: 0 })
  requestedCreditLimit?: number;

  @ApiProperty({ enum: CreditTerms, description: 'Requested credit terms' })
  @Prop({ type: String, enum: CreditTerms })
  requestedCreditTerms?: CreditTerms;

  @ApiProperty({ description: 'Admin notes for internal use' })
  @Prop()
  adminNotes?: string;

  @ApiProperty({ description: 'Rejection reason if application was rejected' })
  @Prop()
  rejectionReason?: string;

  @ApiProperty({ description: 'Additional info requested from applicant' })
  @Prop()
  additionalInfoRequested?: string;

  @ApiProperty({ description: 'Applicant response to additional info request' })
  @Prop()
  additionalInfoResponse?: string;

  @ApiProperty({ description: 'Admin who reviewed the application' })
  @Prop({ type: Types.ObjectId, ref: 'User' })
  reviewedBy?: Types.ObjectId;

  @ApiProperty({ description: 'Date when application was reviewed' })
  @Prop({ type: Date })
  reviewedAt?: Date;
}

export const DealerApplicationSchema =
  SchemaFactory.createForClass(DealerApplication);

DealerApplicationSchema.index({ applicationNumber: 1 });
DealerApplicationSchema.index({ user: 1 });
DealerApplicationSchema.index({ status: 1 });
DealerApplicationSchema.index({ businessName: 'text' });
DealerApplicationSchema.index({ createdAt: -1 });
