import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { RecommendationType } from '../../common/enums';

export type SessionNotesDocument = SessionNotes & Document;

@Schema({ _id: false })
export class FollowUpAction {
  @Prop({ required: true })
  action: string;

  @Prop()
  dueDate?: Date;

  @Prop({ default: false })
  isCompleted: boolean;
}

export const FollowUpActionSchema =
  SchemaFactory.createForClass(FollowUpAction);

@Schema({ _id: false })
export class ProductRecommendation {
  @Prop({ type: Types.ObjectId, ref: 'Product' })
  product?: Types.ObjectId;

  @Prop({ required: true })
  productName: string;

  @Prop()
  quantity?: number;

  @Prop()
  applicationInstructions?: string;

  @Prop({
    type: String,
    enum: RecommendationType,
    default: RecommendationType.PRODUCT,
  })
  type: RecommendationType;

  @Prop()
  priority?: string;

  @Prop()
  estimatedCost?: number;

  @Prop()
  expectedBenefit?: string;

  @Prop()
  timeframe?: string;
}

export const ProductRecommendationSchema = SchemaFactory.createForClass(
  ProductRecommendation,
);

@Schema({ timestamps: true })
export class SessionNotes {
  @Prop({
    type: Types.ObjectId,
    ref: 'ConsultationBooking',
    required: true,
    unique: true,
    index: true,
  })
  booking: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: 'ConsultantProfile',
    required: true,
    index: true,
  })
  consultant: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  farmer: Types.ObjectId;

  @Prop({ required: true })
  summary: string;

  @Prop({ required: true })
  detailedNotes: string;

  @Prop({ type: [String], default: [] })
  keyObservations: string[];

  @Prop({ type: [String], default: [] })
  recommendations: string[];

  @Prop({ type: [ProductRecommendationSchema], default: [] })
  productRecommendations: ProductRecommendation[];

  @Prop({ type: [FollowUpActionSchema], default: [] })
  followUpActions: FollowUpAction[];

  @Prop()
  nextFollowUpDate?: Date;

  @Prop({ type: [String], default: [] })
  attachments: string[];

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  createdBy: Types.ObjectId;
}

export const SessionNotesSchema = SchemaFactory.createForClass(SessionNotes);

SessionNotesSchema.index({ consultant: 1, createdAt: -1 });
SessionNotesSchema.index({ farmer: 1, createdAt: -1 });
