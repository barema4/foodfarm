import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types, PipelineStage } from 'mongoose';
import {
  StockMovement,
  StockMovementDocument,
  MovementType,
} from './schemas/stock-movement.schema';
import { Product, ProductDocument } from '../products/schemas/product.schema';
import {
  UpdateBatchDto,
  RemoveBatchDto,
  ConsumeBatchDto,
} from './dto/update-batch.dto';
import {
  StockAdjustmentDto,
  AdjustmentReason,
  LowStockThresholdDto,
} from './dto/stock-adjustment.dto';
import {
  StockMovementFilterDto,
  ExpiryAlertFilterDto,
  ExpiryAlertLevel,
  InventoryReportFilterDto,
} from './dto/inventory-filter.dto';
import { StockStatus } from '../common/enums';

export interface BatchInfo {
  batchNumber: string;
  quantity: number;
  manufacturingDate?: Date;
  expiryDate?: Date;
  receivedDate: Date;
}

@Injectable()
export class InventoryService {
  private readonly logger = new Logger(InventoryService.name);

  constructor(
    @InjectModel(StockMovement.name)
    private stockMovementModel: Model<StockMovementDocument>,
    @InjectModel(Product.name)
    private productModel: Model<ProductDocument>,
  ) {}

  // ==================== STOCK MOVEMENT TRACKING ====================

  /**
   * Record a stock movement in the audit trail
   */
  async recordMovement(
    productId: string,
    type: MovementType,
    quantity: number,
    previousStock: number,
    newStock: number,
    performedBy: string,
    options?: {
      batchNumber?: string;
      reason?: string;
      referenceId?: string;
      referenceType?: string;
      metadata?: Record<string, unknown>;
    },
  ): Promise<StockMovementDocument> {
    const movement = new this.stockMovementModel({
      product: new Types.ObjectId(productId),
      type,
      quantity,
      previousStock,
      newStock,
      performedBy: new Types.ObjectId(performedBy),
      batchNumber: options?.batchNumber,
      reason: options?.reason,
      referenceId: options?.referenceId,
      referenceType: options?.referenceType,
      metadata: options?.metadata,
    });

    return movement.save();
  }

  /**
   * Get stock movement history with filters
   */
  async getStockMovements(filterDto: StockMovementFilterDto): Promise<{
    data: StockMovementDocument[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }> {
    const {
      productId,
      type,
      startDate,
      endDate,
      performedBy,
      page = 1,
      limit = 20,
    } = filterDto;

    const query: Record<string, unknown> = {};

    if (productId) {
      query.product = new Types.ObjectId(productId);
    }
    if (type) {
      query.type = type;
    }
    if (performedBy) {
      query.performedBy = new Types.ObjectId(performedBy);
    }
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) {
        (query.createdAt as Record<string, Date>).$gte = new Date(startDate);
      }
      if (endDate) {
        (query.createdAt as Record<string, Date>).$lte = new Date(endDate);
      }
    }

    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.stockMovementModel
        .find(query)
        .populate('product', 'name sku')
        .populate('performedBy', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.stockMovementModel.countDocuments(query),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // ==================== BATCH OPERATIONS ====================

  /**
   * Update a specific batch
   */
  async updateBatch(
    productId: string,
    batchNumber: string,
    updateDto: UpdateBatchDto,
    userId: string,
  ): Promise<ProductDocument> {
    const product = await this.productModel.findById(productId);
    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const batchIndex = product.batches.findIndex(
      (b: BatchInfo) => b.batchNumber === batchNumber,
    );
    if (batchIndex === -1) {
      throw new NotFoundException('Batch not found');
    }

    const oldBatch = product.batches[batchIndex];
    const previousStock = product.stockQuantity;

    // Update batch fields
    if (updateDto.quantity !== undefined) {
      const quantityDiff = updateDto.quantity - oldBatch.quantity;
      product.batches[batchIndex].quantity = updateDto.quantity;
      product.stockQuantity += quantityDiff;

      // Record movement if quantity changed
      if (quantityDiff !== 0) {
        await this.recordMovement(
          productId,
          quantityDiff > 0 ? MovementType.ADJUSTMENT : MovementType.ADJUSTMENT,
          Math.abs(quantityDiff),
          previousStock,
          product.stockQuantity,
          userId,
          {
            batchNumber,
            reason: updateDto.reason || 'Batch quantity adjustment',
          },
        );
      }
    }

    if (updateDto.manufacturingDate) {
      product.batches[batchIndex].manufacturingDate = new Date(
        updateDto.manufacturingDate,
      );
    }
    if (updateDto.expiryDate) {
      product.batches[batchIndex].expiryDate = new Date(updateDto.expiryDate);
    }

    // Update stock status
    this.updateStockStatus(product);

    await product.save();

    this.logger.log(`Batch ${batchNumber} updated for product ${productId}`);
    return product;
  }

  /**
   * Remove a batch from product
   */
  async removeBatch(
    productId: string,
    batchNumber: string,
    removeDto: RemoveBatchDto,
    userId: string,
  ): Promise<ProductDocument> {
    const product = await this.productModel.findById(productId);
    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const batchIndex = product.batches.findIndex(
      (b: BatchInfo) => b.batchNumber === batchNumber,
    );
    if (batchIndex === -1) {
      throw new NotFoundException('Batch not found');
    }

    const batch = product.batches[batchIndex];
    const previousStock = product.stockQuantity;

    // Remove batch and update stock
    product.batches.splice(batchIndex, 1);
    product.stockQuantity -= batch.quantity;

    // Record movement
    await this.recordMovement(
      productId,
      MovementType.BATCH_REMOVED,
      batch.quantity,
      previousStock,
      product.stockQuantity,
      userId,
      {
        batchNumber,
        reason: removeDto.reason,
        metadata: {
          removedBatch: {
            quantity: batch.quantity,
            expiryDate: batch.expiryDate,
            manufacturingDate: batch.manufacturingDate,
          },
        },
      },
    );

    // Update stock status
    this.updateStockStatus(product);

    await product.save();

    this.logger.log(`Batch ${batchNumber} removed from product ${productId}`);
    return product;
  }

  /**
   * Consume stock using FIFO (First Expiry First Out) method
   */
  async consumeStockFIFO(
    productId: string,
    consumeDto: ConsumeBatchDto,
    userId: string,
  ): Promise<{
    product: ProductDocument;
    consumedBatches: { batchNumber: string; quantity: number }[];
  }> {
    const product = await this.productModel.findById(productId);
    if (!product) {
      throw new NotFoundException('Product not found');
    }

    if (product.stockQuantity < consumeDto.quantity) {
      throw new BadRequestException(
        `Insufficient stock. Available: ${product.stockQuantity}, Requested: ${consumeDto.quantity}`,
      );
    }

    const previousStock = product.stockQuantity;
    let remainingToConsume = consumeDto.quantity;
    const consumedBatches: { batchNumber: string; quantity: number }[] = [];

    // Sort batches by expiry date (earliest first), then by received date
    const sortedBatches = [...product.batches].sort(
      (a: BatchInfo, b: BatchInfo) => {
        if (a.expiryDate && b.expiryDate) {
          return (
            new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime()
          );
        }
        if (a.expiryDate) return -1;
        if (b.expiryDate) return 1;
        return (
          new Date(a.receivedDate).getTime() -
          new Date(b.receivedDate).getTime()
        );
      },
    );

    // Consume from batches in FIFO order
    for (const sortedBatch of sortedBatches) {
      if (remainingToConsume <= 0) break;

      const batchIndex = product.batches.findIndex(
        (b: BatchInfo) => b.batchNumber === sortedBatch.batchNumber,
      );
      if (batchIndex === -1) continue;

      const batch = product.batches[batchIndex];
      const consumeFromBatch = Math.min(batch.quantity, remainingToConsume);

      batch.quantity -= consumeFromBatch;
      remainingToConsume -= consumeFromBatch;

      consumedBatches.push({
        batchNumber: batch.batchNumber,
        quantity: consumeFromBatch,
      });

      // Remove batch if depleted
      if (batch.quantity === 0) {
        product.batches.splice(batchIndex, 1);
      }
    }

    // Update total stock
    product.stockQuantity -= consumeDto.quantity;

    // Record movement
    await this.recordMovement(
      productId,
      MovementType.STOCK_OUT,
      consumeDto.quantity,
      previousStock,
      product.stockQuantity,
      userId,
      {
        reason: consumeDto.reason || 'Stock consumption (FIFO)',
        referenceId: consumeDto.referenceId,
        referenceType: consumeDto.referenceType,
        metadata: { consumedBatches },
      },
    );

    // Update stock status
    this.updateStockStatus(product);

    await product.save();

    this.logger.log(
      `Consumed ${consumeDto.quantity} units from product ${productId} using FIFO`,
    );

    return { product, consumedBatches };
  }

  /**
   * Get batch details for a product
   */
  async getBatches(productId: string): Promise<BatchInfo[]> {
    const product = await this.productModel.findById(productId);
    if (!product) {
      throw new NotFoundException('Product not found');
    }
    return product.batches;
  }

  // ==================== STOCK ADJUSTMENTS ====================

  /**
   * Make a stock adjustment with audit trail
   */
  async adjustStock(
    productId: string,
    adjustmentDto: StockAdjustmentDto,
    userId: string,
  ): Promise<ProductDocument> {
    const product = await this.productModel.findById(productId);
    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const previousStock = product.stockQuantity;
    const newStock = previousStock + adjustmentDto.quantity;

    if (newStock < 0) {
      throw new BadRequestException('Stock cannot be negative');
    }

    // If batch specified, adjust that specific batch
    if (adjustmentDto.batchNumber) {
      const batchIndex = product.batches.findIndex(
        (b: BatchInfo) => b.batchNumber === adjustmentDto.batchNumber,
      );
      if (batchIndex === -1) {
        throw new NotFoundException('Batch not found');
      }

      const newBatchQty =
        product.batches[batchIndex].quantity + adjustmentDto.quantity;
      if (newBatchQty < 0) {
        throw new BadRequestException('Batch quantity cannot be negative');
      }
      product.batches[batchIndex].quantity = newBatchQty;
    }

    product.stockQuantity = newStock;

    // Determine movement type based on adjustment
    let movementType = MovementType.ADJUSTMENT;
    if (adjustmentDto.reason === AdjustmentReason.DAMAGE) {
      movementType = MovementType.DAMAGE;
    } else if (adjustmentDto.reason === AdjustmentReason.RETURN) {
      movementType = MovementType.RETURN;
    } else if (adjustmentDto.reason === AdjustmentReason.EXPIRY) {
      movementType = MovementType.BATCH_EXPIRED;
    }

    // Record movement
    await this.recordMovement(
      productId,
      movementType,
      Math.abs(adjustmentDto.quantity),
      previousStock,
      newStock,
      userId,
      {
        batchNumber: adjustmentDto.batchNumber,
        reason: `${adjustmentDto.reason}${adjustmentDto.notes ? ': ' + adjustmentDto.notes : ''}`,
      },
    );

    // Update stock status
    this.updateStockStatus(product);

    await product.save();

    this.logger.log(
      `Stock adjusted for product ${productId}: ${previousStock} -> ${newStock}`,
    );

    return product;
  }

  /**
   * Update low stock threshold for a product
   */
  async updateLowStockThreshold(
    productId: string,
    thresholdDto: LowStockThresholdDto,
    _userId: string,
  ): Promise<ProductDocument> {
    const product = await this.productModel.findById(productId);
    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const oldThreshold = product.lowStockThreshold;
    product.lowStockThreshold = thresholdDto.threshold;

    // Update stock status with new threshold
    this.updateStockStatus(product);

    await product.save();

    this.logger.log(
      `Low stock threshold updated for product ${productId}: ${oldThreshold} -> ${thresholdDto.threshold}`,
    );

    return product;
  }

  // ==================== EXPIRY ALERTS ====================

  /**
   * Get products with expiring batches with severity levels
   */
  async getExpiryAlerts(filterDto: ExpiryAlertFilterDto): Promise<{
    data: Array<{
      product: ProductDocument;
      batch: BatchInfo;
      alertLevel: ExpiryAlertLevel;
      daysUntilExpiry: number;
    }>;
    meta: { total: number; page: number; limit: number; totalPages: number };
    summary: {
      expired: number;
      critical: number;
      warning: number;
      notice: number;
    };
  }> {
    const { level, days = 30, category, page = 1, limit = 20 } = filterDto;

    const now = new Date();
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + days);

    // Build aggregation pipeline
    const pipeline: PipelineStage[] = [
      { $unwind: '$batches' },
      {
        $match: {
          'batches.expiryDate': { $exists: true, $ne: null },
          isActive: true,
        },
      },
    ];

    // Category filter
    if (category) {
      pipeline.push({
        $match: { category },
      });
    }

    // Calculate days until expiry and alert level
    pipeline.push({
      $addFields: {
        daysUntilExpiry: {
          $divide: [
            { $subtract: ['$batches.expiryDate', now] },
            1000 * 60 * 60 * 24,
          ],
        },
      },
    });

    pipeline.push({
      $addFields: {
        alertLevel: {
          $switch: {
            branches: [
              { case: { $lt: ['$daysUntilExpiry', 0] }, then: 'expired' },
              { case: { $lt: ['$daysUntilExpiry', 7] }, then: 'critical' },
              { case: { $lt: ['$daysUntilExpiry', 30] }, then: 'warning' },
              { case: { $lt: ['$daysUntilExpiry', 60] }, then: 'notice' },
            ],
            default: 'ok',
          },
        },
      },
    });

    // Filter by alert level or include all alerts within date range
    if (level) {
      pipeline.push({ $match: { alertLevel: level } });
    } else {
      pipeline.push({
        $match: {
          $or: [
            { daysUntilExpiry: { $lt: 0 } }, // Expired
            { daysUntilExpiry: { $lte: days } }, // Within alert window
          ],
        },
      });
    }

    // Sort by expiry date (most urgent first)
    pipeline.push({ $sort: { daysUntilExpiry: 1 } });

    // Get total count before pagination
    const countPipeline = [...pipeline, { $count: 'total' }];
    const countResult = await this.productModel.aggregate(countPipeline);
    const total = countResult[0]?.total || 0;

    // Add pagination
    const skip = (page - 1) * limit;
    pipeline.push({ $skip: skip }, { $limit: limit });

    // Execute main query
    const results = await this.productModel.aggregate(pipeline);

    // Get summary counts
    const summaryPipeline = [
      { $unwind: '$batches' },
      {
        $match: {
          'batches.expiryDate': { $exists: true, $ne: null },
          isActive: true,
        },
      },
      {
        $addFields: {
          daysUntilExpiry: {
            $divide: [
              { $subtract: ['$batches.expiryDate', now] },
              1000 * 60 * 60 * 24,
            ],
          },
        },
      },
      {
        $group: {
          _id: null,
          expired: {
            $sum: { $cond: [{ $lt: ['$daysUntilExpiry', 0] }, 1, 0] },
          },
          critical: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $gte: ['$daysUntilExpiry', 0] },
                    { $lt: ['$daysUntilExpiry', 7] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          warning: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $gte: ['$daysUntilExpiry', 7] },
                    { $lt: ['$daysUntilExpiry', 30] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          notice: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $gte: ['$daysUntilExpiry', 30] },
                    { $lt: ['$daysUntilExpiry', 60] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ];

    const summaryResult = await this.productModel.aggregate(summaryPipeline);
    const summary = summaryResult[0] || {
      expired: 0,
      critical: 0,
      warning: 0,
      notice: 0,
    };

    // Format results
    const data = results.map((item) => ({
      product: item as ProductDocument,
      batch: item.batches as BatchInfo,
      alertLevel: item.alertLevel as ExpiryAlertLevel,
      daysUntilExpiry: Math.floor(item.daysUntilExpiry as number),
    }));

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
      summary,
    };
  }

  /**
   * Mark expired batches and update stock
   */
  async processExpiredBatches(userId: string): Promise<{
    processed: number;
    products: string[];
  }> {
    const now = new Date();

    // Find all products with expired batches
    const productsWithExpired = await this.productModel.find({
      'batches.expiryDate': { $lt: now },
      'batches.quantity': { $gt: 0 },
      isActive: true,
    });

    let processed = 0;
    const productIds: string[] = [];

    for (const product of productsWithExpired) {
      let stockReduction = 0;

      for (const batch of product.batches) {
        if (batch.expiryDate && batch.expiryDate < now && batch.quantity > 0) {
          stockReduction += batch.quantity;

          // Record the expiry
          await this.recordMovement(
            product._id.toString(),
            MovementType.BATCH_EXPIRED,
            batch.quantity,
            product.stockQuantity,
            product.stockQuantity - batch.quantity,
            userId,
            {
              batchNumber: batch.batchNumber,
              reason: 'Batch expired - automatic processing',
              metadata: {
                expiryDate: batch.expiryDate,
              },
            },
          );

          // Zero out the batch
          batch.quantity = 0;
          processed++;
        }
      }

      if (stockReduction > 0) {
        product.stockQuantity -= stockReduction;
        this.updateStockStatus(product);
        await product.save();
        productIds.push(product._id.toString());
      }
    }

    this.logger.log(
      `Processed ${processed} expired batches from ${productIds.length} products`,
    );

    return { processed, products: productIds };
  }

  // ==================== INVENTORY REPORTS ====================

  /**
   * Get inventory summary report
   */
  async getInventorySummary(): Promise<{
    totalProducts: number;
    totalStock: number;
    totalValue: number;
    stockStatus: { inStock: number; lowStock: number; outOfStock: number };
    byCategory: Array<{
      category: string;
      count: number;
      totalStock: number;
      value: number;
    }>;
  }> {
    const [totalProducts, stockSummary, categorySummary] = await Promise.all([
      this.productModel.countDocuments({ isActive: true }),
      this.productModel.aggregate([
        { $match: { isActive: true } },
        {
          $group: {
            _id: null,
            totalStock: { $sum: '$stockQuantity' },
            totalValue: { $sum: { $multiply: ['$stockQuantity', '$price'] } },
            inStock: {
              $sum: {
                $cond: [{ $eq: ['$stockStatus', StockStatus.IN_STOCK] }, 1, 0],
              },
            },
            lowStock: {
              $sum: {
                $cond: [{ $eq: ['$stockStatus', StockStatus.LOW_STOCK] }, 1, 0],
              },
            },
            outOfStock: {
              $sum: {
                $cond: [
                  { $eq: ['$stockStatus', StockStatus.OUT_OF_STOCK] },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]),
      this.productModel.aggregate([
        { $match: { isActive: true } },
        {
          $group: {
            _id: '$category',
            count: { $sum: 1 },
            totalStock: { $sum: '$stockQuantity' },
            value: { $sum: { $multiply: ['$stockQuantity', '$price'] } },
          },
        },
        { $sort: { value: -1 } },
      ]),
    ]);

    const summary = stockSummary[0] || {
      totalStock: 0,
      totalValue: 0,
      inStock: 0,
      lowStock: 0,
      outOfStock: 0,
    };

    return {
      totalProducts,
      totalStock: summary.totalStock,
      totalValue: summary.totalValue,
      stockStatus: {
        inStock: summary.inStock,
        lowStock: summary.lowStock,
        outOfStock: summary.outOfStock,
      },
      byCategory: categorySummary.map((c) => ({
        category: c._id,
        count: c.count,
        totalStock: c.totalStock,
        value: c.value,
      })),
    };
  }

  /**
   * Get stock movement report
   */
  async getMovementReport(filterDto: InventoryReportFilterDto): Promise<{
    summary: {
      totalIn: number;
      totalOut: number;
      netChange: number;
    };
    byType: Array<{ type: MovementType; count: number; totalQuantity: number }>;
    byDay: Array<{ date: string; in: number; out: number }>;
  }> {
    const { startDate, endDate } = filterDto;

    const dateFilter: Record<string, unknown> = {};
    if (startDate) {
      dateFilter.$gte = new Date(startDate);
    }
    if (endDate) {
      dateFilter.$lte = new Date(endDate);
    }

    const matchStage: Record<string, unknown> = {};
    if (Object.keys(dateFilter).length > 0) {
      matchStage.createdAt = dateFilter;
    }

    const [typeSummary, dailySummary] = await Promise.all([
      this.stockMovementModel.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$type',
            count: { $sum: 1 },
            totalQuantity: { $sum: '$quantity' },
          },
        },
        { $sort: { totalQuantity: -1 } },
      ]),
      this.stockMovementModel.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: {
              $dateToString: { format: '%Y-%m-%d', date: '$createdAt' },
            },
            in: {
              $sum: {
                $cond: [
                  {
                    $in: [
                      '$type',
                      [
                        MovementType.STOCK_IN,
                        MovementType.BATCH_ADDED,
                        MovementType.RETURN,
                        MovementType.ORDER_CANCELLATION_RESTORE,
                      ],
                    ],
                  },
                  '$quantity',
                  0,
                ],
              },
            },
            out: {
              $sum: {
                $cond: [
                  {
                    $in: [
                      '$type',
                      [
                        MovementType.STOCK_OUT,
                        MovementType.ORDER_DEDUCTION,
                        MovementType.BATCH_EXPIRED,
                        MovementType.DAMAGE,
                      ],
                    ],
                  },
                  '$quantity',
                  0,
                ],
              },
            },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    // Calculate summary
    let totalIn = 0;
    let totalOut = 0;

    const inTypes = [
      MovementType.STOCK_IN,
      MovementType.BATCH_ADDED,
      MovementType.RETURN,
      MovementType.ORDER_CANCELLATION_RESTORE,
      MovementType.INITIAL_STOCK,
    ];
    const outTypes = [
      MovementType.STOCK_OUT,
      MovementType.ORDER_DEDUCTION,
      MovementType.BATCH_EXPIRED,
      MovementType.BATCH_REMOVED,
      MovementType.DAMAGE,
    ];

    for (const item of typeSummary) {
      if (inTypes.includes(item._id as MovementType)) {
        totalIn += item.totalQuantity as number;
      } else if (outTypes.includes(item._id as MovementType)) {
        totalOut += item.totalQuantity as number;
      }
    }

    return {
      summary: {
        totalIn,
        totalOut,
        netChange: totalIn - totalOut,
      },
      byType: typeSummary.map((t) => ({
        type: t._id,
        count: t.count,
        totalQuantity: t.totalQuantity,
      })),
      byDay: dailySummary.map((d) => ({
        date: d._id,
        in: d.in,
        out: d.out,
      })),
    };
  }

  /**
   * Get batch aging report
   */
  async getBatchAgingReport(): Promise<{
    summary: {
      totalBatches: number;
      totalQuantity: number;
      averageAge: number;
    };
    aging: Array<{
      range: string;
      batchCount: number;
      totalQuantity: number;
      percentage: number;
    }>;
  }> {
    const now = new Date();

    const result = await this.productModel.aggregate([
      { $match: { isActive: true } },
      { $unwind: '$batches' },
      { $match: { 'batches.quantity': { $gt: 0 } } },
      {
        $addFields: {
          ageInDays: {
            $divide: [
              { $subtract: [now, '$batches.receivedDate'] },
              1000 * 60 * 60 * 24,
            ],
          },
        },
      },
      {
        $group: {
          _id: null,
          totalBatches: { $sum: 1 },
          totalQuantity: { $sum: '$batches.quantity' },
          avgAge: { $avg: '$ageInDays' },
          lessThan30: {
            $sum: {
              $cond: [{ $lt: ['$ageInDays', 30] }, '$batches.quantity', 0],
            },
          },
          between30And60: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $gte: ['$ageInDays', 30] },
                    { $lt: ['$ageInDays', 60] },
                  ],
                },
                '$batches.quantity',
                0,
              ],
            },
          },
          between60And90: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $gte: ['$ageInDays', 60] },
                    { $lt: ['$ageInDays', 90] },
                  ],
                },
                '$batches.quantity',
                0,
              ],
            },
          },
          moreThan90: {
            $sum: {
              $cond: [{ $gte: ['$ageInDays', 90] }, '$batches.quantity', 0],
            },
          },
          lessThan30Count: {
            $sum: { $cond: [{ $lt: ['$ageInDays', 30] }, 1, 0] },
          },
          between30And60Count: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $gte: ['$ageInDays', 30] },
                    { $lt: ['$ageInDays', 60] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          between60And90Count: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $gte: ['$ageInDays', 60] },
                    { $lt: ['$ageInDays', 90] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          moreThan90Count: {
            $sum: { $cond: [{ $gte: ['$ageInDays', 90] }, 1, 0] },
          },
        },
      },
    ]);

    const data = result[0] || {
      totalBatches: 0,
      totalQuantity: 0,
      avgAge: 0,
      lessThan30: 0,
      between30And60: 0,
      between60And90: 0,
      moreThan90: 0,
      lessThan30Count: 0,
      between30And60Count: 0,
      between60And90Count: 0,
      moreThan90Count: 0,
    };

    const totalQty = data.totalQuantity || 1; // Avoid division by zero

    return {
      summary: {
        totalBatches: data.totalBatches,
        totalQuantity: data.totalQuantity,
        averageAge: Math.round((data.avgAge as number) || 0),
      },
      aging: [
        {
          range: '0-30 days',
          batchCount: data.lessThan30Count,
          totalQuantity: data.lessThan30,
          percentage: Math.round((data.lessThan30 / totalQty) * 100),
        },
        {
          range: '30-60 days',
          batchCount: data.between30And60Count,
          totalQuantity: data.between30And60,
          percentage: Math.round((data.between30And60 / totalQty) * 100),
        },
        {
          range: '60-90 days',
          batchCount: data.between60And90Count,
          totalQuantity: data.between60And90,
          percentage: Math.round((data.between60And90 / totalQty) * 100),
        },
        {
          range: '90+ days',
          batchCount: data.moreThan90Count,
          totalQuantity: data.moreThan90,
          percentage: Math.round((data.moreThan90 / totalQty) * 100),
        },
      ],
    };
  }

  // ==================== HELPER METHODS ====================

  private updateStockStatus(product: ProductDocument): void {
    if (product.stockQuantity <= 0) {
      product.stockStatus = StockStatus.OUT_OF_STOCK;
    } else if (product.stockQuantity <= product.lowStockThreshold) {
      product.stockStatus = StockStatus.LOW_STOCK;
    } else {
      product.stockStatus = StockStatus.IN_STOCK;
    }
  }
}
