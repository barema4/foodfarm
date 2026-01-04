import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';
import { StockUpdateType } from './dto';
import { ProductCategory, ProductUnit, StockStatus } from '../common/enums';

describe('ProductsController', () => {
  let controller: ProductsController;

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
  };

  const mockPaginatedResult = {
    data: [mockProduct],
    meta: {
      total: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
      hasNextPage: false,
      hasPrevPage: false,
    },
  };

  const mockProductsService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findById: jest.fn(),
    findBySku: jest.fn(),
    findByCategory: jest.fn(),
    update: jest.fn(),
    updateStock: jest.fn(),
    addBatch: jest.fn(),
    delete: jest.fn(),
    deactivate: jest.fn(),
    activate: jest.fn(),
    incrementViewCount: jest.fn(),
    getLowStockProducts: jest.fn(),
    getExpiringBatches: jest.fn(),
    getFeaturedProducts: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ProductsController],
      providers: [
        {
          provide: ProductsService,
          useValue: mockProductsService,
        },
      ],
    }).compile();

    controller = module.get<ProductsController>(ProductsController);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('Public Endpoints', () => {
    describe('findAll', () => {
      it('should return paginated products', async () => {
        mockProductsService.findAll.mockResolvedValue(mockPaginatedResult);

        const result = await controller.findAll({ page: 1, limit: 10 });

        expect(result).toEqual(mockPaginatedResult);
        expect(mockProductsService.findAll).toHaveBeenCalledWith({
          page: 1,
          limit: 10,
        });
      });

      it('should pass filter parameters', async () => {
        mockProductsService.findAll.mockResolvedValue(mockPaginatedResult);

        await controller.findAll({
          page: 1,
          limit: 10,
          category: ProductCategory.FERTILIZERS,
          minPrice: 10000,
          maxPrice: 100000,
          isOrganic: true,
        });

        expect(mockProductsService.findAll).toHaveBeenCalledWith({
          page: 1,
          limit: 10,
          category: ProductCategory.FERTILIZERS,
          minPrice: 10000,
          maxPrice: 100000,
          isOrganic: true,
        });
      });

      it('should pass search parameter', async () => {
        mockProductsService.findAll.mockResolvedValue(mockPaginatedResult);

        await controller.findAll({
          page: 1,
          limit: 10,
          search: 'fertilizer',
        });

        expect(mockProductsService.findAll).toHaveBeenCalledWith({
          page: 1,
          limit: 10,
          search: 'fertilizer',
        });
      });
    });

    describe('getFeatured', () => {
      it('should return featured products with default limit', async () => {
        const featuredProducts = [{ ...mockProduct, isFeatured: true }];
        mockProductsService.getFeaturedProducts.mockResolvedValue(
          featuredProducts,
        );

        const result = await controller.getFeatured();

        expect(result).toEqual(featuredProducts);
        expect(mockProductsService.getFeaturedProducts).toHaveBeenCalledWith(
          10,
        );
      });

      it('should return featured products with custom limit', async () => {
        const featuredProducts = [{ ...mockProduct, isFeatured: true }];
        mockProductsService.getFeaturedProducts.mockResolvedValue(
          featuredProducts,
        );

        const result = await controller.getFeatured(5);

        expect(result).toEqual(featuredProducts);
        expect(mockProductsService.getFeaturedProducts).toHaveBeenCalledWith(5);
      });
    });

    describe('findByCategory', () => {
      it('should return products by category', async () => {
        mockProductsService.findByCategory.mockResolvedValue(
          mockPaginatedResult,
        );

        const result = await controller.findByCategory(
          ProductCategory.FERTILIZERS,
          { page: 1, limit: 10 },
        );

        expect(result).toEqual(mockPaginatedResult);
        expect(mockProductsService.findByCategory).toHaveBeenCalledWith(
          ProductCategory.FERTILIZERS,
          { page: 1, limit: 10 },
        );
      });
    });

    describe('findBySku', () => {
      it('should return product by SKU and increment view count', async () => {
        mockProductsService.findBySku.mockResolvedValue(mockProduct);
        mockProductsService.incrementViewCount.mockResolvedValue(undefined);

        const result = await controller.findBySku('FERT-001');

        expect(result).toEqual(mockProduct);
        expect(mockProductsService.findBySku).toHaveBeenCalledWith('FERT-001');
        expect(mockProductsService.incrementViewCount).toHaveBeenCalledWith(
          mockProductId,
        );
      });
    });

    describe('findById', () => {
      it('should return product by ID and increment view count', async () => {
        mockProductsService.findById.mockResolvedValue(mockProduct);
        mockProductsService.incrementViewCount.mockResolvedValue(undefined);

        const result = await controller.findById(mockProductId);

        expect(result).toEqual(mockProduct);
        expect(mockProductsService.findById).toHaveBeenCalledWith(
          mockProductId,
        );
        expect(mockProductsService.incrementViewCount).toHaveBeenCalledWith(
          mockProductId,
        );
      });
    });
  });

  describe('Admin Endpoints', () => {
    describe('create', () => {
      it('should create a new product', async () => {
        const createDto = {
          name: 'New Fertilizer',
          sku: 'FERT-002',
          description: 'A new fertilizer',
          category: ProductCategory.FERTILIZERS,
          price: 60000,
          unit: ProductUnit.KG,
        };
        mockProductsService.create.mockResolvedValue({
          ...mockProduct,
          ...createDto,
        });

        const result = await controller.create(createDto, mockUserId);

        expect(result.name).toBe('New Fertilizer');
        expect(mockProductsService.create).toHaveBeenCalledWith(
          createDto,
          mockUserId,
        );
      });

      it('should handle undefined userId', async () => {
        const createDto = {
          name: 'New Fertilizer',
          sku: 'FERT-002',
          description: 'A new fertilizer',
          category: ProductCategory.FERTILIZERS,
          price: 60000,
          unit: ProductUnit.KG,
        };
        mockProductsService.create.mockResolvedValue({
          ...mockProduct,
          ...createDto,
        });

        await controller.create(createDto, undefined as unknown as string);

        expect(mockProductsService.create).toHaveBeenCalledWith(
          createDto,
          undefined,
        );
      });
    });

    describe('update', () => {
      it('should update a product', async () => {
        const updateDto = { name: 'Updated Fertilizer' };
        mockProductsService.update.mockResolvedValue({
          ...mockProduct,
          name: 'Updated Fertilizer',
        });

        const result = await controller.update(
          mockProductId,
          updateDto,
          mockUserId,
        );

        expect(result.name).toBe('Updated Fertilizer');
        expect(mockProductsService.update).toHaveBeenCalledWith(
          mockProductId,
          updateDto,
          mockUserId,
        );
      });
    });

    describe('updateStock', () => {
      it('should update product stock - ADD', async () => {
        const stockUpdateDto = {
          type: StockUpdateType.ADD,
          quantity: 50,
        };
        mockProductsService.updateStock.mockResolvedValue({
          ...mockProduct,
          stockQuantity: 150,
        });

        const result = await controller.updateStock(
          mockProductId,
          stockUpdateDto,
        );

        expect(result.stockQuantity).toBe(150);
        expect(mockProductsService.updateStock).toHaveBeenCalledWith(
          mockProductId,
          stockUpdateDto,
        );
      });

      it('should update product stock - REMOVE', async () => {
        const stockUpdateDto = {
          type: StockUpdateType.REMOVE,
          quantity: 30,
        };
        mockProductsService.updateStock.mockResolvedValue({
          ...mockProduct,
          stockQuantity: 70,
        });

        const result = await controller.updateStock(
          mockProductId,
          stockUpdateDto,
        );

        expect(result.stockQuantity).toBe(70);
      });

      it('should update product stock - SET', async () => {
        const stockUpdateDto = {
          type: StockUpdateType.SET,
          quantity: 200,
        };
        mockProductsService.updateStock.mockResolvedValue({
          ...mockProduct,
          stockQuantity: 200,
        });

        const result = await controller.updateStock(
          mockProductId,
          stockUpdateDto,
        );

        expect(result.stockQuantity).toBe(200);
      });
    });

    describe('addBatch', () => {
      it('should add a batch to product', async () => {
        const batchDto = {
          batchNumber: 'BATCH-001',
          quantity: 50,
          expiryDate: new Date('2026-01-01'),
        };
        const updatedProduct = {
          ...mockProduct,
          batches: [{ ...batchDto, receivedDate: new Date() }],
          stockQuantity: 150,
        };
        mockProductsService.addBatch.mockResolvedValue(updatedProduct);

        const result = await controller.addBatch(mockProductId, batchDto);

        expect(result.batches.length).toBe(1);
        expect(result.stockQuantity).toBe(150);
        expect(mockProductsService.addBatch).toHaveBeenCalledWith(
          mockProductId,
          batchDto,
        );
      });
    });

    describe('activate', () => {
      it('should activate a product', async () => {
        mockProductsService.activate.mockResolvedValue({
          ...mockProduct,
          isActive: true,
        });

        const result = await controller.activate(mockProductId);

        expect(result.isActive).toBe(true);
        expect(mockProductsService.activate).toHaveBeenCalledWith(
          mockProductId,
        );
      });
    });

    describe('deactivate', () => {
      it('should deactivate a product', async () => {
        mockProductsService.deactivate.mockResolvedValue({
          ...mockProduct,
          isActive: false,
        });

        const result = await controller.deactivate(mockProductId);

        expect(result.isActive).toBe(false);
        expect(mockProductsService.deactivate).toHaveBeenCalledWith(
          mockProductId,
        );
      });
    });

    describe('delete', () => {
      it('should delete a product', async () => {
        mockProductsService.delete.mockResolvedValue(undefined);

        const result = await controller.delete(mockProductId);

        expect(result).toEqual({ message: 'Product deleted successfully' });
        expect(mockProductsService.delete).toHaveBeenCalledWith(mockProductId);
      });
    });
  });

  describe('Inventory Management Endpoints', () => {
    describe('getLowStock', () => {
      it('should return low stock products', async () => {
        const lowStockProducts = [
          { ...mockProduct, stockStatus: StockStatus.LOW_STOCK },
          { ...mockProduct, stockStatus: StockStatus.OUT_OF_STOCK },
        ];
        mockProductsService.getLowStockProducts.mockResolvedValue(
          lowStockProducts,
        );

        const result = await controller.getLowStock();

        expect(result).toEqual(lowStockProducts);
        expect(mockProductsService.getLowStockProducts).toHaveBeenCalled();
      });

      it('should return empty array when no low stock products', async () => {
        mockProductsService.getLowStockProducts.mockResolvedValue([]);

        const result = await controller.getLowStock();

        expect(result).toEqual([]);
      });
    });

    describe('getExpiringBatches', () => {
      it('should return expiring batches with default days', async () => {
        const expiringBatches = [
          {
            name: 'Test Product',
            sku: 'FERT-001',
            batch: { batchNumber: 'BATCH-001', expiryDate: new Date() },
          },
        ];
        mockProductsService.getExpiringBatches.mockResolvedValue(
          expiringBatches,
        );

        const result = await controller.getExpiringBatches();

        expect(result).toEqual(expiringBatches);
        expect(mockProductsService.getExpiringBatches).toHaveBeenCalledWith(30);
      });

      it('should return expiring batches with custom days', async () => {
        const expiringBatches = [
          {
            name: 'Test Product',
            sku: 'FERT-001',
            batch: { batchNumber: 'BATCH-001', expiryDate: new Date() },
          },
        ];
        mockProductsService.getExpiringBatches.mockResolvedValue(
          expiringBatches,
        );

        const result = await controller.getExpiringBatches(60);

        expect(result).toEqual(expiringBatches);
        expect(mockProductsService.getExpiringBatches).toHaveBeenCalledWith(60);
      });

      it('should return empty array when no expiring batches', async () => {
        mockProductsService.getExpiringBatches.mockResolvedValue([]);

        const result = await controller.getExpiringBatches();

        expect(result).toEqual([]);
      });
    });
  });
});
