import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { ServiceType, ServiceCategory } from '../../common/enums';

export type ServiceDocument = Service & Document;

@Schema({ _id: false })
export class PricingGuide {
  @Prop({ required: true })
  minPrice: number;

  @Prop({ required: true })
  maxPrice: number;

  @Prop()
  pricePerUnit?: number;

  @Prop()
  unitDescription?: string;

  @Prop()
  description?: string;
}

export const PricingGuideSchema = SchemaFactory.createForClass(PricingGuide);

@Schema({ _id: false })
export class ServiceRequirement {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true })
  description: string;

  @Prop({ default: false })
  isRequired: boolean;
}

export const ServiceRequirementSchema =
  SchemaFactory.createForClass(ServiceRequirement);

@Schema({ timestamps: true })
export class Service {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true, unique: true })
  code: string;

  @Prop({ required: true })
  description: string;

  @Prop()
  shortDescription?: string;

  @Prop({
    type: String,
    enum: ServiceType,
    required: true,
    index: true,
  })
  serviceType: ServiceType;

  @Prop({
    type: String,
    enum: ServiceCategory,
    required: true,
    index: true,
  })
  category: ServiceCategory;

  @Prop({ type: PricingGuideSchema, required: true })
  pricingGuide: PricingGuide;

  @Prop({ type: [ServiceRequirementSchema], default: [] })
  requirements: ServiceRequirement[];

  @Prop({ type: [String], default: [] })
  includedServices: string[];

  @Prop()
  estimatedDuration?: string;

  @Prop()
  coverageArea?: string;

  @Prop({ type: [String], default: [] })
  images: string[];

  @Prop({ default: true, index: true })
  isActive: boolean;

  @Prop({ default: 0 })
  bookingCount: number;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  createdBy?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  updatedBy?: Types.ObjectId;
}

export const ServiceSchema = SchemaFactory.createForClass(Service);

ServiceSchema.index({ serviceType: 1, category: 1, isActive: 1 });
ServiceSchema.index({ name: 'text', description: 'text' });
