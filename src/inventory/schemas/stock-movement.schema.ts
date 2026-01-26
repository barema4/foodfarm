import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema, Types } from 'mongoose';

export type StockMovementDocument = StockMovement & Document;

export enum MovementType {
  STOCK_IN = 'stock_in',
  STOCK_OUT = 'stock_out',
  ADJUSTMENT = 'adjustment',
  ORDER_DEDUCTION = 'order_deduction',
  ORDER_CANCELLATION_RESTORE = 'order_cancellation_restore',
  BATCH_ADDED = 'batch_added',
  BATCH_REMOVED = 'batch_removed',
  BATCH_EXPIRED = 'batch_expired',
  INITIAL_STOCK = 'initial_stock',
  TRANSFER = 'transfer',
  DAMAGE = 'damage',
  RETURN = 'return',
}

@Schema({ timestamps: true })
export class StockMovement {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Product', required: true })
  product: Types.ObjectId;

  @Prop({ required: true, enum: MovementType })
  type: MovementType;

  @Prop({ required: true })
  quantity: number;

  @Prop({ required: true })
  previousStock: number;

  @Prop({ required: true })
  newStock: number;

  @Prop()
  batchNumber?: string;

  @Prop()
  reason?: string;

  @Prop()
  referenceId?: string; // Order ID, Transfer ID, etc.

  @Prop()
  referenceType?: string; // 'order', 'transfer', 'adjustment', etc.

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  performedBy: Types.ObjectId;

  @Prop({ type: Object })
  metadata?: Record<string, unknown>;
}

export const StockMovementSchema = SchemaFactory.createForClass(StockMovement);

// Indexes for efficient querying
StockMovementSchema.index({ product: 1, createdAt: -1 });
StockMovementSchema.index({ type: 1 });
StockMovementSchema.index({ performedBy: 1 });
StockMovementSchema.index({ referenceId: 1 });
StockMovementSchema.index({ batchNumber: 1 });
