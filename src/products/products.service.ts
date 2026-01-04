import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Product, ProductDocument } from './schemas/product.schema';
import {
  CreateProductDto,
  UpdateProductDto,
  ProductFilterDto,
  StockUpdateDto,
  StockUpdateType,
  AddBatchDto,
} from './dto';
import { PaginatedResult } from '../common/dto';
import { StockStatus, ProductCategory } from '../common/enums';

@Injectable()
export class ProductsService {
  constructor(
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
  ) {}

  async create(
    createProductDto: CreateProductDto,
    userId?: string,
  ): Promise<ProductDocument> {
    // Check if SKU already exists
    const existingSku = await this.productModel.findOne({
      sku: createProductDto.sku,
    });
    if (existingSku) {
      throw new ConflictException('Product with this SKU already exists');
    }

    const product = new this.productModel({
      ...createProductDto,
      createdBy: userId ? new Types.ObjectId(userId) : undefined,
    });

    return product.save();
  }

  async findAll(
    filterDto: ProductFilterDto,
  ): Promise<PaginatedResult<ProductDocument>> {
    const {
      page = 1,
      limit = 10,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      search,
      category,
      minPrice,
      maxPrice,
      isOrganic,
      stockStatus,
      inStock,
      isFeatured,
      brand,
      tag,
    } = filterDto;

    const skip = (page - 1) * limit;

    // Build filter query
    const query: Record<string, unknown> = { isActive: true };

    // Text search
    if (search) {
      query.$text = { $search: search };
    }

    // Category filter
    if (category) {
      query.category = category;
    }

    // Price range filter
    if (minPrice !== undefined || maxPrice !== undefined) {
      query.price = {};
      if (minPrice !== undefined) {
        (query.price as Record<string, unknown>).$gte = minPrice;
      }
      if (maxPrice !== undefined) {
        (query.price as Record<string, unknown>).$lte = maxPrice;
      }
    }

    // Organic filter
    if (isOrganic !== undefined) {
      query.isOrganic = isOrganic;
    }

    // Stock status filter
    if (stockStatus) {
      query.stockStatus = stockStatus;
    }

    // In stock filter (convenience filter)
    if (inStock !== undefined) {
      if (inStock) {
        query.stockStatus = { $ne: StockStatus.OUT_OF_STOCK };
      } else {
        query.stockStatus = StockStatus.OUT_OF_STOCK;
      }
    }

    // Featured filter
    if (isFeatured !== undefined) {
      query.isFeatured = isFeatured;
    }

    // Brand filter
    if (brand) {
      query.brand = { $regex: brand, $options: 'i' };
    }

    // Tag filter
    if (tag) {
      query.tags = { $in: [tag] };
    }

    // Build sort object
    const sort: Record<string, 1 | -1> = {
      [sortBy]: sortOrder === 'asc' ? 1 : -1,
    };

    const [data, total] = await Promise.all([
      this.productModel.find(query).sort(sort).skip(skip).limit(limit).exec(),
      this.productModel.countDocuments(query),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  async findById(id: string): Promise<ProductDocument> {
    const product = await this.productModel.findById(id);
    if (!product) {
      throw new NotFoundException('Product not found');
    }
    return product;
  }

  async findBySku(sku: string): Promise<ProductDocument> {
    const product = await this.productModel.findOne({ sku });
    if (!product) {
      throw new NotFoundException('Product not found');
    }
    return product;
  }

  async findByCategory(
    category: ProductCategory,
    filterDto: ProductFilterDto,
  ): Promise<PaginatedResult<ProductDocument>> {
    return this.findAll({ ...filterDto, category });
  }

  async update(
    id: string,
    updateProductDto: UpdateProductDto,
    userId?: string,
  ): Promise<ProductDocument> {
    // Check if SKU is being changed to an existing one
    if (updateProductDto.sku) {
      const existingSku = await this.productModel.findOne({
        sku: updateProductDto.sku,
        _id: { $ne: id },
      });
      if (existingSku) {
        throw new ConflictException('Product with this SKU already exists');
      }
    }

    const product = await this.productModel.findByIdAndUpdate(
      id,
      {
        ...updateProductDto,
        updatedBy: userId ? new Types.ObjectId(userId) : undefined,
      },
      { new: true },
    );

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    return product;
  }

  async updateStock(
    id: string,
    stockUpdateDto: StockUpdateDto,
  ): Promise<ProductDocument> {
    const product = await this.productModel.findById(id);
    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const { type, quantity } = stockUpdateDto;

    switch (type) {
      case StockUpdateType.ADD:
        product.stockQuantity += quantity;
        break;
      case StockUpdateType.REMOVE:
        if (product.stockQuantity < quantity) {
          throw new BadRequestException('Insufficient stock');
        }
        product.stockQuantity -= quantity;
        break;
      case StockUpdateType.SET:
        product.stockQuantity = quantity;
        break;
    }

    // Update stock status based on quantity
    if (product.stockQuantity <= 0) {
      product.stockStatus = StockStatus.OUT_OF_STOCK;
    } else if (product.stockQuantity <= product.lowStockThreshold) {
      product.stockStatus = StockStatus.LOW_STOCK;
    } else {
      product.stockStatus = StockStatus.IN_STOCK;
    }

    return product.save();
  }

  async addBatch(id: string, batchDto: AddBatchDto): Promise<ProductDocument> {
    const product = await this.productModel.findById(id);
    if (!product) {
      throw new NotFoundException('Product not found');
    }

    product.batches.push({
      batchNumber: batchDto.batchNumber,
      quantity: batchDto.quantity,
      manufacturingDate: batchDto.manufacturingDate,
      expiryDate: batchDto.expiryDate,
      receivedDate: new Date(),
    });

    // Update stock quantity
    product.stockQuantity += batchDto.quantity;

    // Update stock status
    if (product.stockQuantity > product.lowStockThreshold) {
      product.stockStatus = StockStatus.IN_STOCK;
    } else if (product.stockQuantity > 0) {
      product.stockStatus = StockStatus.LOW_STOCK;
    }

    return product.save();
  }

  async delete(id: string): Promise<void> {
    const result = await this.productModel.findByIdAndDelete(id);
    if (!result) {
      throw new NotFoundException('Product not found');
    }
  }

  async deactivate(id: string): Promise<ProductDocument> {
    const product = await this.productModel.findByIdAndUpdate(
      id,
      { isActive: false },
      { new: true },
    );
    if (!product) {
      throw new NotFoundException('Product not found');
    }
    return product;
  }

  async activate(id: string): Promise<ProductDocument> {
    const product = await this.productModel.findByIdAndUpdate(
      id,
      { isActive: true },
      { new: true },
    );
    if (!product) {
      throw new NotFoundException('Product not found');
    }
    return product;
  }

  async incrementViewCount(id: string): Promise<void> {
    await this.productModel.findByIdAndUpdate(id, { $inc: { viewCount: 1 } });
  }

  async getLowStockProducts(): Promise<ProductDocument[]> {
    return this.productModel.find({
      isActive: true,
      $or: [
        { stockStatus: StockStatus.LOW_STOCK },
        { stockStatus: StockStatus.OUT_OF_STOCK },
      ],
    });
  }

  async getExpiringBatches(daysAhead: number = 30): Promise<any[]> {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + daysAhead);

    return this.productModel.aggregate([
      { $unwind: '$batches' },
      {
        $match: {
          'batches.expiryDate': { $lte: futureDate, $gte: new Date() },
        },
      },
      {
        $project: {
          name: 1,
          sku: 1,
          batch: '$batches',
        },
      },
      { $sort: { 'batch.expiryDate': 1 } },
    ]);
  }

  async getFeaturedProducts(limit: number = 10): Promise<ProductDocument[]> {
    return this.productModel
      .find({ isActive: true, isFeatured: true })
      .limit(limit);
  }

  async getProductsByIds(ids: string[]): Promise<ProductDocument[]> {
    return this.productModel.find({
      _id: { $in: ids.map((id) => new Types.ObjectId(id)) },
      isActive: true,
    });
  }
}
