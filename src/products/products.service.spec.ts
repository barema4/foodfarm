import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { ProductsService } from './products.service';
import { Product, ProductDocument } from './schemas/product.schema';
import { StockUpdateType } from './dto';
import { StockStatus, ProductCategory, ProductUnit } from '../common/enums';

describe('ProductsService', () => {
  let service: ProductsService;

  const mockProductId = new Types.ObjectId().toString();
  const mockUserId = new Types.ObjectId().toString();

  const mockProduct = {
    _id: new Types.ObjectId(mockProductId),
    name: 'Test Fertilizer',
    sku: 'FERT-001',
    description: 'A test fertilizer for crops',
    category: ProductCategory.FERTILIZERS,
    price: 50000,
    dealerPrice: 45000,
    unit: ProductUnit.KG,
    stockQuantity: 100,
    lowStockThreshold: 10,
    stockStatus: StockStatus.IN_STOCK,
    isActive: true,
    isFeatured: false,
    isOrganic: false,
    batches: [],
    images: [{ url: 'image.jpg', isPrimary: true }],
    viewCount: 0,
    save: jest.fn().mockImplementation(function () {
      return Promise.resolve(this);
    }),
  };

  const mockProductModel = {
    find: jest.fn(),
    findOne: jest.fn(),
    findById: jest.fn(),
    findByIdAndUpdate: jest.fn(),
    findByIdAndDelete: jest.fn(),
    countDocuments: jest.fn(),
    aggregate: jest.fn(),
  };

  beforeEach(async () => {
    const MockProductModelClass = jest.fn().mockImplementation((data) => ({
      ...data,
      save: jest.fn().mockImplementation(function () {
        return Promise.resolve(this);
      }),
    }));
    Object.assign(MockProductModelClass, mockProductModel);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        {
          provide: getModelToken(Product.name),
          useValue: MockProductModelClass,
        },
      ],
    }).compile();

    service = module.get<ProductsService>(ProductsService);
    module.get<Model<ProductDocument>>(getModelToken(Product.name));

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    const createProductDto = {
      name: 'New Fertilizer',
      sku: 'FERT-002',
      description: 'A new fertilizer',
      category: ProductCategory.FERTILIZERS,
      price: 60000,
      unit: ProductUnit.KG,
    };

    it('should create a new product', async () => {
      mockProductModel.findOne.mockResolvedValue(null);

      const result = await service.create(createProductDto, mockUserId);

      expect(result.name).toBe('New Fertilizer');
      expect(result.sku).toBe('FERT-002');
    });

    it('should throw ConflictException for duplicate SKU', async () => {
      mockProductModel.findOne.mockResolvedValue(mockProduct);

      await expect(
        service.create(createProductDto, mockUserId),
      ).rejects.toThrow(ConflictException);
    });

    it('should create product without userId', async () => {
      mockProductModel.findOne.mockResolvedValue(null);

      const result = await service.create(createProductDto);

      expect(result.name).toBe('New Fertilizer');
      expect(result.createdBy).toBeUndefined();
    });
  });

  describe('findAll', () => {
    it('should return paginated products', async () => {
      const products = [mockProduct];
      const execMock = jest.fn().mockResolvedValue(products);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });

      mockProductModel.find.mockReturnValue({ sort: sortMock });
      mockProductModel.countDocuments.mockResolvedValue(1);

      const result = await service.findAll({ page: 1, limit: 10 });

      expect(result.data).toEqual(products);
      expect(result.meta.total).toBe(1);
      expect(result.meta.page).toBe(1);
      expect(result.meta.totalPages).toBe(1);
    });

    it('should filter by category', async () => {
      const products = [mockProduct];
      const execMock = jest.fn().mockResolvedValue(products);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });

      mockProductModel.find.mockReturnValue({ sort: sortMock });
      mockProductModel.countDocuments.mockResolvedValue(1);

      await service.findAll({
        page: 1,
        limit: 10,
        category: ProductCategory.FERTILIZERS,
      });

      expect(mockProductModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          category: ProductCategory.FERTILIZERS,
        }),
      );
    });

    it('should filter by price range', async () => {
      const products = [mockProduct];
      const execMock = jest.fn().mockResolvedValue(products);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });

      mockProductModel.find.mockReturnValue({ sort: sortMock });
      mockProductModel.countDocuments.mockResolvedValue(1);

      await service.findAll({
        page: 1,
        limit: 10,
        minPrice: 10000,
        maxPrice: 100000,
      });

      expect(mockProductModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          price: { $gte: 10000, $lte: 100000 },
        }),
      );
    });

    it('should filter by organic products', async () => {
      const products = [mockProduct];
      const execMock = jest.fn().mockResolvedValue(products);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });

      mockProductModel.find.mockReturnValue({ sort: sortMock });
      mockProductModel.countDocuments.mockResolvedValue(1);

      await service.findAll({ page: 1, limit: 10, isOrganic: true });

      expect(mockProductModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          isOrganic: true,
        }),
      );
    });

    it('should filter by stock status', async () => {
      const products = [mockProduct];
      const execMock = jest.fn().mockResolvedValue(products);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });

      mockProductModel.find.mockReturnValue({ sort: sortMock });
      mockProductModel.countDocuments.mockResolvedValue(1);

      await service.findAll({
        page: 1,
        limit: 10,
        stockStatus: StockStatus.IN_STOCK,
      });

      expect(mockProductModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          stockStatus: StockStatus.IN_STOCK,
        }),
      );
    });

    it('should filter inStock = true', async () => {
      const products = [mockProduct];
      const execMock = jest.fn().mockResolvedValue(products);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });

      mockProductModel.find.mockReturnValue({ sort: sortMock });
      mockProductModel.countDocuments.mockResolvedValue(1);

      await service.findAll({ page: 1, limit: 10, inStock: true });

      expect(mockProductModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          stockStatus: { $ne: StockStatus.OUT_OF_STOCK },
        }),
      );
    });

    it('should filter inStock = false', async () => {
      const products = [mockProduct];
      const execMock = jest.fn().mockResolvedValue(products);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });

      mockProductModel.find.mockReturnValue({ sort: sortMock });
      mockProductModel.countDocuments.mockResolvedValue(1);

      await service.findAll({ page: 1, limit: 10, inStock: false });

      expect(mockProductModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          stockStatus: StockStatus.OUT_OF_STOCK,
        }),
      );
    });

    it('should filter by featured products', async () => {
      const products = [mockProduct];
      const execMock = jest.fn().mockResolvedValue(products);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });

      mockProductModel.find.mockReturnValue({ sort: sortMock });
      mockProductModel.countDocuments.mockResolvedValue(1);

      await service.findAll({ page: 1, limit: 10, isFeatured: true });

      expect(mockProductModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          isFeatured: true,
        }),
      );
    });

    it('should filter by brand', async () => {
      const products = [mockProduct];
      const execMock = jest.fn().mockResolvedValue(products);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });

      mockProductModel.find.mockReturnValue({ sort: sortMock });
      mockProductModel.countDocuments.mockResolvedValue(1);

      await service.findAll({ page: 1, limit: 10, brand: 'TestBrand' });

      expect(mockProductModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          brand: { $regex: 'TestBrand', $options: 'i' },
        }),
      );
    });

    it('should filter by tag', async () => {
      const products = [mockProduct];
      const execMock = jest.fn().mockResolvedValue(products);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });

      mockProductModel.find.mockReturnValue({ sort: sortMock });
      mockProductModel.countDocuments.mockResolvedValue(1);

      await service.findAll({ page: 1, limit: 10, tag: 'organic' });

      expect(mockProductModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          tags: { $in: ['organic'] },
        }),
      );
    });

    it('should apply text search', async () => {
      const products = [mockProduct];
      const execMock = jest.fn().mockResolvedValue(products);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });

      mockProductModel.find.mockReturnValue({ sort: sortMock });
      mockProductModel.countDocuments.mockResolvedValue(1);

      await service.findAll({ page: 1, limit: 10, search: 'fertilizer' });

      expect(mockProductModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          $text: { $search: 'fertilizer' },
        }),
      );
    });

    it('should sort ascending', async () => {
      const products = [mockProduct];
      const execMock = jest.fn().mockResolvedValue(products);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });

      mockProductModel.find.mockReturnValue({ sort: sortMock });
      mockProductModel.countDocuments.mockResolvedValue(1);

      await service.findAll({
        page: 1,
        limit: 10,
        sortBy: 'price',
        sortOrder: 'asc',
      });

      expect(sortMock).toHaveBeenCalledWith({ price: 1 });
    });
  });

  describe('findById', () => {
    it('should return product when found', async () => {
      mockProductModel.findById.mockResolvedValue(mockProduct);

      const result = await service.findById(mockProductId);

      expect(result).toEqual(mockProduct);
    });

    it('should throw NotFoundException when product not found', async () => {
      mockProductModel.findById.mockResolvedValue(null);

      await expect(service.findById(mockProductId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findBySku', () => {
    it('should return product when found', async () => {
      mockProductModel.findOne.mockResolvedValue(mockProduct);

      const result = await service.findBySku('FERT-001');

      expect(result).toEqual(mockProduct);
      expect(mockProductModel.findOne).toHaveBeenCalledWith({
        sku: 'FERT-001',
      });
    });

    it('should throw NotFoundException when product not found', async () => {
      mockProductModel.findOne.mockResolvedValue(null);

      await expect(service.findBySku('INVALID')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findByCategory', () => {
    it('should return products by category', async () => {
      const products = [mockProduct];
      const execMock = jest.fn().mockResolvedValue(products);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });

      mockProductModel.find.mockReturnValue({ sort: sortMock });
      mockProductModel.countDocuments.mockResolvedValue(1);

      const result = await service.findByCategory(ProductCategory.FERTILIZERS, {
        page: 1,
        limit: 10,
      });

      expect(result.data).toEqual(products);
      expect(mockProductModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          category: ProductCategory.FERTILIZERS,
        }),
      );
    });
  });

  describe('update', () => {
    it('should update product successfully', async () => {
      const updateDto = { name: 'Updated Fertilizer' };
      mockProductModel.findOne.mockResolvedValue(null);
      mockProductModel.findByIdAndUpdate.mockResolvedValue({
        ...mockProduct,
        name: 'Updated Fertilizer',
      });

      const result = await service.update(mockProductId, updateDto, mockUserId);

      expect(result.name).toBe('Updated Fertilizer');
    });

    it('should throw NotFoundException when product not found', async () => {
      mockProductModel.findOne.mockResolvedValue(null);
      mockProductModel.findByIdAndUpdate.mockResolvedValue(null);

      await expect(
        service.update(mockProductId, { name: 'Test' }, mockUserId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException when SKU already exists', async () => {
      const updateDto = { sku: 'EXISTING-SKU' };
      mockProductModel.findOne.mockResolvedValue(mockProduct);

      await expect(
        service.update(mockProductId, updateDto, mockUserId),
      ).rejects.toThrow(ConflictException);
    });

    it('should allow updating to same SKU', async () => {
      const updateDto = { sku: 'FERT-001' };
      mockProductModel.findOne.mockResolvedValue(null);
      mockProductModel.findByIdAndUpdate.mockResolvedValue(mockProduct);

      const result = await service.update(mockProductId, updateDto, mockUserId);

      expect(result.sku).toBe('FERT-001');
    });
  });

  describe('updateStock', () => {
    it('should add stock quantity', async () => {
      const productToUpdate = {
        ...mockProduct,
        stockQuantity: 100,
        lowStockThreshold: 10,
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };
      mockProductModel.findById.mockResolvedValue(productToUpdate);

      await service.updateStock(mockProductId, {
        type: StockUpdateType.ADD,
        quantity: 50,
      });

      expect(productToUpdate.stockQuantity).toBe(150);
      expect(productToUpdate.stockStatus).toBe(StockStatus.IN_STOCK);
    });

    it('should remove stock quantity', async () => {
      const productToUpdate = {
        ...mockProduct,
        stockQuantity: 100,
        lowStockThreshold: 10,
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };
      mockProductModel.findById.mockResolvedValue(productToUpdate);

      await service.updateStock(mockProductId, {
        type: StockUpdateType.REMOVE,
        quantity: 50,
      });

      expect(productToUpdate.stockQuantity).toBe(50);
    });

    it('should set stock quantity', async () => {
      const productToUpdate = {
        ...mockProduct,
        stockQuantity: 100,
        lowStockThreshold: 10,
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };
      mockProductModel.findById.mockResolvedValue(productToUpdate);

      await service.updateStock(mockProductId, {
        type: StockUpdateType.SET,
        quantity: 200,
      });

      expect(productToUpdate.stockQuantity).toBe(200);
    });

    it('should throw BadRequestException for insufficient stock', async () => {
      const productToUpdate = {
        ...mockProduct,
        stockQuantity: 10,
        save: jest.fn(),
      };
      mockProductModel.findById.mockResolvedValue(productToUpdate);

      await expect(
        service.updateStock(mockProductId, {
          type: StockUpdateType.REMOVE,
          quantity: 50,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should set OUT_OF_STOCK status when quantity is 0', async () => {
      const productToUpdate = {
        ...mockProduct,
        stockQuantity: 50,
        lowStockThreshold: 10,
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };
      mockProductModel.findById.mockResolvedValue(productToUpdate);

      await service.updateStock(mockProductId, {
        type: StockUpdateType.REMOVE,
        quantity: 50,
      });

      expect(productToUpdate.stockStatus).toBe(StockStatus.OUT_OF_STOCK);
    });

    it('should set LOW_STOCK status when quantity is at threshold', async () => {
      const productToUpdate = {
        ...mockProduct,
        stockQuantity: 100,
        lowStockThreshold: 10,
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };
      mockProductModel.findById.mockResolvedValue(productToUpdate);

      await service.updateStock(mockProductId, {
        type: StockUpdateType.SET,
        quantity: 5,
      });

      expect(productToUpdate.stockStatus).toBe(StockStatus.LOW_STOCK);
    });

    it('should throw NotFoundException when product not found', async () => {
      mockProductModel.findById.mockResolvedValue(null);

      await expect(
        service.updateStock(mockProductId, {
          type: StockUpdateType.ADD,
          quantity: 50,
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('addBatch', () => {
    it('should add batch and update stock', async () => {
      const productToUpdate = {
        ...mockProduct,
        stockQuantity: 100,
        lowStockThreshold: 10,
        batches: [],
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };
      mockProductModel.findById.mockResolvedValue(productToUpdate);

      await service.addBatch(mockProductId, {
        batchNumber: 'BATCH-001',
        quantity: 50,
        expiryDate: new Date('2026-01-01'),
      });

      expect(productToUpdate.batches.length).toBe(1);
      expect(productToUpdate.batches[0].batchNumber).toBe('BATCH-001');
      expect(productToUpdate.stockQuantity).toBe(150);
    });

    it('should throw NotFoundException when product not found', async () => {
      mockProductModel.findById.mockResolvedValue(null);

      await expect(
        service.addBatch(mockProductId, {
          batchNumber: 'BATCH-001',
          quantity: 50,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should update stock status to IN_STOCK when adding batch', async () => {
      const productToUpdate = {
        ...mockProduct,
        stockQuantity: 5,
        lowStockThreshold: 10,
        stockStatus: StockStatus.LOW_STOCK,
        batches: [],
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };
      mockProductModel.findById.mockResolvedValue(productToUpdate);

      await service.addBatch(mockProductId, {
        batchNumber: 'BATCH-001',
        quantity: 50,
      });

      expect(productToUpdate.stockStatus).toBe(StockStatus.IN_STOCK);
    });
  });

  describe('delete', () => {
    it('should delete product successfully', async () => {
      mockProductModel.findByIdAndDelete.mockResolvedValue(mockProduct);

      await expect(service.delete(mockProductId)).resolves.not.toThrow();
    });

    it('should throw NotFoundException when product not found', async () => {
      mockProductModel.findByIdAndDelete.mockResolvedValue(null);

      await expect(service.delete(mockProductId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('deactivate', () => {
    it('should deactivate product', async () => {
      mockProductModel.findByIdAndUpdate.mockResolvedValue({
        ...mockProduct,
        isActive: false,
      });

      const result = await service.deactivate(mockProductId);

      expect(result.isActive).toBe(false);
      expect(mockProductModel.findByIdAndUpdate).toHaveBeenCalledWith(
        mockProductId,
        { isActive: false },
        { new: true },
      );
    });

    it('should throw NotFoundException when product not found', async () => {
      mockProductModel.findByIdAndUpdate.mockResolvedValue(null);

      await expect(service.deactivate(mockProductId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('activate', () => {
    it('should activate product', async () => {
      mockProductModel.findByIdAndUpdate.mockResolvedValue({
        ...mockProduct,
        isActive: true,
      });

      const result = await service.activate(mockProductId);

      expect(result.isActive).toBe(true);
      expect(mockProductModel.findByIdAndUpdate).toHaveBeenCalledWith(
        mockProductId,
        { isActive: true },
        { new: true },
      );
    });

    it('should throw NotFoundException when product not found', async () => {
      mockProductModel.findByIdAndUpdate.mockResolvedValue(null);

      await expect(service.activate(mockProductId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('incrementViewCount', () => {
    it('should increment view count', async () => {
      mockProductModel.findByIdAndUpdate.mockResolvedValue(mockProduct);

      await service.incrementViewCount(mockProductId);

      expect(mockProductModel.findByIdAndUpdate).toHaveBeenCalledWith(
        mockProductId,
        { $inc: { viewCount: 1 } },
      );
    });
  });

  describe('getLowStockProducts', () => {
    it('should return low stock and out of stock products', async () => {
      const lowStockProducts = [
        { ...mockProduct, stockStatus: StockStatus.LOW_STOCK },
        { ...mockProduct, stockStatus: StockStatus.OUT_OF_STOCK },
      ];
      mockProductModel.find.mockResolvedValue(lowStockProducts);

      const result = await service.getLowStockProducts();

      expect(result).toEqual(lowStockProducts);
      expect(mockProductModel.find).toHaveBeenCalledWith({
        isActive: true,
        $or: [
          { stockStatus: StockStatus.LOW_STOCK },
          { stockStatus: StockStatus.OUT_OF_STOCK },
        ],
      });
    });
  });

  describe('getExpiringBatches', () => {
    it('should return expiring batches', async () => {
      const expiringBatches = [
        {
          name: 'Test Product',
          sku: 'FERT-001',
          batch: { batchNumber: 'BATCH-001', expiryDate: new Date() },
        },
      ];
      mockProductModel.aggregate.mockResolvedValue(expiringBatches);

      const result = await service.getExpiringBatches(30);

      expect(result).toEqual(expiringBatches);
      expect(mockProductModel.aggregate).toHaveBeenCalled();
    });

    it('should use default 30 days if not specified', async () => {
      mockProductModel.aggregate.mockResolvedValue([]);

      await service.getExpiringBatches();

      expect(mockProductModel.aggregate).toHaveBeenCalled();
    });
  });

  describe('getFeaturedProducts', () => {
    it('should return featured products', async () => {
      const featuredProducts = [{ ...mockProduct, isFeatured: true }];
      const limitMock = jest.fn().mockResolvedValue(featuredProducts);
      mockProductModel.find.mockReturnValue({ limit: limitMock });

      const result = await service.getFeaturedProducts(10);

      expect(result).toEqual(featuredProducts);
      expect(mockProductModel.find).toHaveBeenCalledWith({
        isActive: true,
        isFeatured: true,
      });
      expect(limitMock).toHaveBeenCalledWith(10);
    });

    it('should use default limit of 10', async () => {
      const featuredProducts = [{ ...mockProduct, isFeatured: true }];
      const limitMock = jest.fn().mockResolvedValue(featuredProducts);
      mockProductModel.find.mockReturnValue({ limit: limitMock });

      await service.getFeaturedProducts();

      expect(limitMock).toHaveBeenCalledWith(10);
    });
  });

  describe('getProductsByIds', () => {
    it('should return products by IDs', async () => {
      const productIds = [mockProductId, new Types.ObjectId().toString()];
      mockProductModel.find.mockResolvedValue([mockProduct]);

      const result = await service.getProductsByIds(productIds);

      expect(result).toEqual([mockProduct]);
      expect(mockProductModel.find).toHaveBeenCalledWith({
        _id: { $in: expect.any(Array) },
        isActive: true,
      });
    });

    it('should return empty array for no matching IDs', async () => {
      mockProductModel.find.mockResolvedValue([]);

      const result = await service.getProductsByIds([]);

      expect(result).toEqual([]);
    });
  });
});
