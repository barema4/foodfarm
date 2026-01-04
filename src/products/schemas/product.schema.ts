import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import {
  ProductCategory,
  StockStatus,
  ProductUnit,
} from '../../common/enums';

export type ProductDocument = Product & Document;

@Schema({ _id: false })
export class ProductImage {
  @Prop({ required: true })
  url: string;

  @Prop()
  alt: string;

  @Prop({ default: false })
  isPrimary: boolean;
}

const ProductImageSchema = SchemaFactory.createForClass(ProductImage);

@Schema({ _id: false })
export class BatchInfo {
  @Prop({ required: true })
  batchNumber: string;

  @Prop({ required: true })
  quantity: number;

  @Prop()
  manufacturingDate?: Date;

  @Prop()
  expiryDate?: Date;

  @Prop({ default: Date.now })
  receivedDate: Date;
}

const BatchInfoSchema = SchemaFactory.createForClass(BatchInfo);

@Schema({ _id: false })
export class DosageInfo {
  @Prop()
  applicationRate: string; // e.g., "50kg/hectare" or "10ml/litre"

  @Prop()
  dilutionRatio: string; // e.g., "1:100"

  @Prop()
  instructions: string;

  @Prop({ type: [String], default: [] })
  safetyPrecautions: string[];

  @Prop({ type: [String], default: [] })
  ppeRequired: string[]; // Personal Protective Equipment
}

const DosageInfoSchema = SchemaFactory.createForClass(DosageInfo);

@Schema({ _id: false })
export class PricingTier {
  @Prop({ required: true })
  minQuantity: number;

  @Prop({ required: true })
  price: number;

  @Prop()
  label: string; // e.g., "Retail", "Wholesale", "Dealer"
}

const PricingTierSchema = SchemaFactory.createForClass(PricingTier);

@Schema({ timestamps: true })
export class Product {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true, unique: true })
  sku: string;

  @Prop({ required: true })
  description: string;

  @Prop()
  shortDescription: string;

  @Prop({
    type: String,
    enum: ProductCategory,
    required: true,
    index: true,
  })
  category: ProductCategory;

  @Prop({ type: [ProductImageSchema], default: [] })
  images: ProductImage[];

  @Prop({ required: true })
  price: number; // Retail price

  @Prop()
  dealerPrice: number; // Dealer/B2B price

  @Prop({ type: [PricingTierSchema], default: [] })
  pricingTiers: PricingTier[]; // Bulk pricing

  @Prop({ type: String, enum: ProductUnit, required: true })
  unit: ProductUnit;

  @Prop({ required: true, default: 0 })
  stockQuantity: number;

  @Prop({ default: 10 })
  lowStockThreshold: number;

  @Prop({
    type: String,
    enum: StockStatus,
    default: StockStatus.IN_STOCK,
  })
  stockStatus: StockStatus;

  @Prop({ type: [BatchInfoSchema], default: [] })
  batches: BatchInfo[];

  @Prop({ default: false, index: true })
  isOrganic: boolean;

  @Prop({ type: DosageInfoSchema })
  dosageInfo: DosageInfo;

  @Prop()
  manufacturer: string;

  @Prop()
  brand: string;

  @Prop({ type: [String], default: [] })
  tags: string[];

  @Prop({ type: [String], default: [] })
  usageInstructions: string[];

  @Prop({ type: [String], default: [] })
  safetyInfo: string[];

  @Prop()
  weight: number; // in grams

  @Prop({ type: Object })
  dimensions: {
    length: number;
    width: number;
    height: number;
  };

  @Prop({ default: true, index: true })
  isActive: boolean;

  @Prop({ default: false })
  isFeatured: boolean;

  @Prop({ default: 0 })
  viewCount: number;

  @Prop({ default: 0 })
  soldCount: number;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  createdBy: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  updatedBy: Types.ObjectId;
}

export const ProductSchema = SchemaFactory.createForClass(Product);

// Create text index for search
ProductSchema.index({
  name: 'text',
  description: 'text',
  sku: 'text',
  tags: 'text',
  manufacturer: 'text',
  brand: 'text',
});

// Compound indexes for common queries
ProductSchema.index({ category: 1, isActive: 1 });
ProductSchema.index({ price: 1 });
ProductSchema.index({ isOrganic: 1, isActive: 1 });
ProductSchema.index({ stockStatus: 1, isActive: 1 });

// Pre-save hook to update stock status
ProductSchema.pre('save', function () {
  if (this.stockQuantity <= 0) {
    this.stockStatus = StockStatus.OUT_OF_STOCK;
  } else if (this.stockQuantity <= this.lowStockThreshold) {
    this.stockStatus = StockStatus.LOW_STOCK;
  } else {
    this.stockStatus = StockStatus.IN_STOCK;
  }
});
