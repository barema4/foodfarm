import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { Role } from '../../common/enums';

export type UserDocument = User & Document;

@Schema({ _id: false })
export class BusinessDetails {
  @Prop()
  businessName: string;

  @Prop()
  businessType: string;

  @Prop()
  registrationNumber: string;

  @Prop()
  taxId: string;
}

const BusinessDetailsSchema = SchemaFactory.createForClass(BusinessDetails);

@Schema({ _id: false })
export class Address {
  @Prop({ required: true })
  label: string;

  @Prop({ required: true })
  addressLine1: string;

  @Prop()
  addressLine2: string;

  @Prop({ required: true })
  city: string;

  @Prop({ required: true })
  district: string;

  @Prop()
  region: string;

  @Prop({ default: 'Uganda' })
  country: string;

  @Prop()
  postalCode: string;

  @Prop()
  latitude: number;

  @Prop()
  longitude: number;

  @Prop({ default: false })
  isDefault: boolean;
}

const AddressSchema = SchemaFactory.createForClass(Address);

@Schema({ timestamps: true })
export class User {
  @Prop({ required: true })
  firstName: string;

  @Prop({ required: true })
  lastName: string;

  @Prop({ unique: true, sparse: true })
  email: string;

  @Prop({ unique: true, sparse: true })
  phone: string;

  @Prop({ required: true, select: false })
  password: string;

  @Prop({ type: [String], enum: Role, default: [Role.FARMER] })
  roles: Role[];

  @Prop({ type: [AddressSchema], default: [] })
  addresses: Address[];

  @Prop({ type: BusinessDetailsSchema })
  businessDetails: BusinessDetails;

  @Prop()
  profileImage: string;

  @Prop({ default: false })
  isEmailVerified: boolean;

  @Prop({ default: false })
  isPhoneVerified: boolean;

  @Prop({ default: true })
  isActive: boolean;

  @Prop()
  lastLoginAt: Date;

  @Prop()
  refreshToken: string;
}

export const UserSchema = SchemaFactory.createForClass(User);

// Index for roles queries (email and phone already indexed via unique constraint)
UserSchema.index({ roles: 1 });
