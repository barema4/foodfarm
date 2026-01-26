import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { InventoryService } from './inventory.service';
import { StockMovement, MovementType } from './schemas/stock-movement.schema';
import { Product } from '../products/schemas/product.schema';
import { AdjustmentReason } from './dto/stock-adjustment.dto';
import { ExpiryAlertLevel } from './dto/inventory-filter.dto';
import { StockStatus } from '../common/enums';

describe('InventoryService', () => {
  let service: InventoryService;

  const mockProductId = new Types.ObjectId().toString();
  const mockUserId = new Types.ObjectId().toString();

  const mockBatch = {
    batchNumber: 'BATCH-001',
    quantity: 50,
    manufacturingDate: new Date('2025-01-01'),
    expiryDate: new Date('2026-06-01'),
    receivedDate: new Date('2025-01-15'),
  };

  const mockProduct = {
    _id: new Types.ObjectId(mockProductId),
    name: 'Test Fertilizer',
    sku: 'FERT-001',
    stockQuantity: 100,
    lowStockThreshold: 10,
    stockStatus: StockStatus.IN_STOCK,
    isActive: true,
    batches: [mockBatch],
    category: 'fertilizers',
    price: 50000,
    save: jest.fn().mockImplementation(function () {
      return Promise.resolve(this);
    }),
  };

  const mockStockMovement = {
    _id: new Types.ObjectId(),
    product: new Types.ObjectId(mockProductId),
    type: MovementType.STOCK_IN,
    quantity: 50,
    previousStock: 50,
    newStock: 100,
    performedBy: new Types.ObjectId(mockUserId),
    batchNumber: 'BATCH-001',
    reason: 'Test stock in',
    createdAt: new Date(),
    save: jest.fn().mockImplementation(function () {
      return Promise.resolve(this);
    }),
  };

  const mockStockMovementModel = {
    find: jest.fn(),
    findOne: jest.fn(),
    countDocuments: jest.fn(),
    aggregate: jest.fn(),
  };

  const mockProductModel = {
    find: jest.fn(),
    findOne: jest.fn(),
    findById: jest.fn(),
    countDocuments: jest.fn(),
    aggregate: jest.fn(),
  };

  beforeEach(async () => {
    const MockStockMovementModelClass = jest
      .fn()
      .mockImplementation((data) => ({
        ...data,
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      }));
    Object.assign(MockStockMovementModelClass, mockStockMovementModel);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InventoryService,
        {
          provide: getModelToken(StockMovement.name),
          useValue: MockStockMovementModelClass,
        },
        {
          provide: getModelToken(Product.name),
          useValue: mockProductModel,
        },
      ],
    }).compile();

    service = module.get<InventoryService>(InventoryService);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ==================== RECORD MOVEMENT ====================

  describe('recordMovement', () => {
    it('should record a stock movement', async () => {
      const result = await service.recordMovement(
        mockProductId,
        MovementType.STOCK_IN,
        50,
        50,
        100,
        mockUserId,
        { batchNumber: 'BATCH-001', reason: 'Test stock in' },
      );

      expect(result).toBeDefined();
      expect(result.product).toEqual(new Types.ObjectId(mockProductId));
      expect(result.type).toBe(MovementType.STOCK_IN);
      expect(result.quantity).toBe(50);
    });

    it('should record movement without options', async () => {
      const result = await service.recordMovement(
        mockProductId,
        MovementType.ADJUSTMENT,
        10,
        100,
        90,
        mockUserId,
      );

      expect(result).toBeDefined();
      expect(result.type).toBe(MovementType.ADJUSTMENT);
    });
  });

  // ==================== GET STOCK MOVEMENTS ====================

  describe('getStockMovements', () => {
    it('should return paginated stock movements', async () => {
      const movements = [mockStockMovement];
      const execMock = jest.fn().mockResolvedValue(movements);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });
      const populateMock2 = jest.fn().mockReturnValue({ sort: sortMock });
      const populateMock1 = jest
        .fn()
        .mockReturnValue({ populate: populateMock2 });

      mockStockMovementModel.find.mockReturnValue({ populate: populateMock1 });
      mockStockMovementModel.countDocuments.mockResolvedValue(1);

      const result = await service.getStockMovements({ page: 1, limit: 20 });

      expect(result.data).toEqual(movements);
      expect(result.meta.total).toBe(1);
      expect(result.meta.page).toBe(1);
    });

    it('should filter by productId', async () => {
      const movements = [mockStockMovement];
      const execMock = jest.fn().mockResolvedValue(movements);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });
      const populateMock2 = jest.fn().mockReturnValue({ sort: sortMock });
      const populateMock1 = jest
        .fn()
        .mockReturnValue({ populate: populateMock2 });

      mockStockMovementModel.find.mockReturnValue({ populate: populateMock1 });
      mockStockMovementModel.countDocuments.mockResolvedValue(1);

      await service.getStockMovements({
        page: 1,
        limit: 20,
        productId: mockProductId,
      });

      expect(mockStockMovementModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          product: new Types.ObjectId(mockProductId),
        }),
      );
    });

    it('should filter by movement type', async () => {
      const movements = [mockStockMovement];
      const execMock = jest.fn().mockResolvedValue(movements);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });
      const populateMock2 = jest.fn().mockReturnValue({ sort: sortMock });
      const populateMock1 = jest
        .fn()
        .mockReturnValue({ populate: populateMock2 });

      mockStockMovementModel.find.mockReturnValue({ populate: populateMock1 });
      mockStockMovementModel.countDocuments.mockResolvedValue(1);

      await service.getStockMovements({
        page: 1,
        limit: 20,
        type: MovementType.STOCK_IN,
      });

      expect(mockStockMovementModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          type: MovementType.STOCK_IN,
        }),
      );
    });

    it('should filter by date range', async () => {
      const movements = [mockStockMovement];
      const execMock = jest.fn().mockResolvedValue(movements);
      const limitMock = jest.fn().mockReturnValue({ exec: execMock });
      const skipMock = jest.fn().mockReturnValue({ limit: limitMock });
      const sortMock = jest.fn().mockReturnValue({ skip: skipMock });
      const populateMock2 = jest.fn().mockReturnValue({ sort: sortMock });
      const populateMock1 = jest
        .fn()
        .mockReturnValue({ populate: populateMock2 });

      mockStockMovementModel.find.mockReturnValue({ populate: populateMock1 });
      mockStockMovementModel.countDocuments.mockResolvedValue(1);

      await service.getStockMovements({
        page: 1,
        limit: 20,
        startDate: '2025-01-01',
        endDate: '2025-12-31',
      });

      expect(mockStockMovementModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          createdAt: expect.objectContaining({
            $gte: expect.any(Date),
            $lte: expect.any(Date),
          }),
        }),
      );
    });
  });

  // ==================== BATCH OPERATIONS ====================

  describe('getBatches', () => {
    it('should return batches for a product', async () => {
      mockProductModel.findById.mockResolvedValue(mockProduct);

      const result = await service.getBatches(mockProductId);

      expect(result).toEqual(mockProduct.batches);
    });

    it('should throw NotFoundException when product not found', async () => {
      mockProductModel.findById.mockResolvedValue(null);

      await expect(service.getBatches(mockProductId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('updateBatch', () => {
    it('should update batch quantity', async () => {
      const productToUpdate = {
        ...mockProduct,
        batches: [{ ...mockBatch }],
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };
      mockProductModel.findById.mockResolvedValue(productToUpdate);

      const result = await service.updateBatch(
        mockProductId,
        'BATCH-001',
        { quantity: 60, reason: 'Quantity correction' },
        mockUserId,
      );

      expect(result.batches[0].quantity).toBe(60);
      expect(result.stockQuantity).toBe(110);
    });

    it('should update batch dates', async () => {
      const productToUpdate = {
        ...mockProduct,
        batches: [{ ...mockBatch }],
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };
      mockProductModel.findById.mockResolvedValue(productToUpdate);

      const newExpiry = '2027-01-01';
      const result = await service.updateBatch(
        mockProductId,
        'BATCH-001',
        { expiryDate: newExpiry },
        mockUserId,
      );

      expect(result.batches[0].expiryDate).toEqual(new Date(newExpiry));
    });

    it('should throw NotFoundException when product not found', async () => {
      mockProductModel.findById.mockResolvedValue(null);

      await expect(
        service.updateBatch(
          mockProductId,
          'BATCH-001',
          { quantity: 60 },
          mockUserId,
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException when batch not found', async () => {
      mockProductModel.findById.mockResolvedValue({
        ...mockProduct,
        batches: [],
      });

      await expect(
        service.updateBatch(
          mockProductId,
          'NONEXISTENT',
          { quantity: 60 },
          mockUserId,
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('removeBatch', () => {
    it('should remove batch and update stock', async () => {
      const productToUpdate = {
        ...mockProduct,
        batches: [{ ...mockBatch }],
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };
      mockProductModel.findById.mockResolvedValue(productToUpdate);

      const result = await service.removeBatch(
        mockProductId,
        'BATCH-001',
        { reason: 'Expired batch' },
        mockUserId,
      );

      expect(result.batches.length).toBe(0);
      expect(result.stockQuantity).toBe(50);
    });

    it('should throw NotFoundException when batch not found', async () => {
      mockProductModel.findById.mockResolvedValue({
        ...mockProduct,
        batches: [],
      });

      await expect(
        service.removeBatch(
          mockProductId,
          'NONEXISTENT',
          { reason: 'Test' },
          mockUserId,
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('consumeStockFIFO', () => {
    it('should consume stock using FIFO order', async () => {
      const productToUpdate = {
        ...mockProduct,
        stockQuantity: 100,
        batches: [
          {
            batchNumber: 'BATCH-002',
            quantity: 30,
            expiryDate: new Date('2026-12-01'),
            receivedDate: new Date('2025-01-10'),
          },
          {
            batchNumber: 'BATCH-001',
            quantity: 70,
            expiryDate: new Date('2026-06-01'),
            receivedDate: new Date('2025-01-15'),
          },
        ],
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };
      mockProductModel.findById.mockResolvedValue(productToUpdate);

      const result = await service.consumeStockFIFO(
        mockProductId,
        { quantity: 50 },
        mockUserId,
      );

      expect(result.product.stockQuantity).toBe(50);
      expect(result.consumedBatches.length).toBeGreaterThan(0);
    });

    it('should throw BadRequestException for insufficient stock', async () => {
      const productToUpdate = {
        ...mockProduct,
        stockQuantity: 20,
        batches: [{ ...mockBatch, quantity: 20 }],
      };
      mockProductModel.findById.mockResolvedValue(productToUpdate);

      await expect(
        service.consumeStockFIFO(mockProductId, { quantity: 100 }, mockUserId),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when product not found', async () => {
      mockProductModel.findById.mockResolvedValue(null);

      await expect(
        service.consumeStockFIFO(mockProductId, { quantity: 10 }, mockUserId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should remove depleted batches', async () => {
      const productToUpdate = {
        ...mockProduct,
        stockQuantity: 50,
        batches: [
          {
            batchNumber: 'BATCH-001',
            quantity: 50,
            expiryDate: new Date('2026-06-01'),
            receivedDate: new Date('2025-01-15'),
          },
        ],
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };
      mockProductModel.findById.mockResolvedValue(productToUpdate);

      const result = await service.consumeStockFIFO(
        mockProductId,
        { quantity: 50 },
        mockUserId,
      );

      expect(result.product.batches.length).toBe(0);
      expect(result.product.stockQuantity).toBe(0);
    });
  });

  // ==================== STOCK ADJUSTMENTS ====================

  describe('adjustStock', () => {
    it('should adjust stock positively', async () => {
      const productToUpdate = {
        ...mockProduct,
        stockQuantity: 100,
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };
      mockProductModel.findById.mockResolvedValue(productToUpdate);

      const result = await service.adjustStock(
        mockProductId,
        { quantity: 20, reason: AdjustmentReason.RETURN },
        mockUserId,
      );

      expect(result.stockQuantity).toBe(120);
    });

    it('should adjust stock negatively', async () => {
      const productToUpdate = {
        ...mockProduct,
        stockQuantity: 100,
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };
      mockProductModel.findById.mockResolvedValue(productToUpdate);

      const result = await service.adjustStock(
        mockProductId,
        { quantity: -30, reason: AdjustmentReason.DAMAGE },
        mockUserId,
      );

      expect(result.stockQuantity).toBe(70);
    });

    it('should throw BadRequestException if stock would be negative', async () => {
      const productToUpdate = {
        ...mockProduct,
        stockQuantity: 20,
      };
      mockProductModel.findById.mockResolvedValue(productToUpdate);

      await expect(
        service.adjustStock(
          mockProductId,
          { quantity: -50, reason: AdjustmentReason.DAMAGE },
          mockUserId,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should adjust specific batch quantity', async () => {
      const productToUpdate = {
        ...mockProduct,
        stockQuantity: 100,
        batches: [{ ...mockBatch, quantity: 50 }],
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };
      mockProductModel.findById.mockResolvedValue(productToUpdate);

      const result = await service.adjustStock(
        mockProductId,
        {
          quantity: -10,
          reason: AdjustmentReason.DAMAGE,
          batchNumber: 'BATCH-001',
        },
        mockUserId,
      );

      expect(result.batches[0].quantity).toBe(40);
      expect(result.stockQuantity).toBe(90);
    });

    it('should throw NotFoundException when batch not found', async () => {
      const productToUpdate = {
        ...mockProduct,
        batches: [],
      };
      mockProductModel.findById.mockResolvedValue(productToUpdate);

      await expect(
        service.adjustStock(
          mockProductId,
          {
            quantity: -10,
            reason: AdjustmentReason.DAMAGE,
            batchNumber: 'NONEXISTENT',
          },
          mockUserId,
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateLowStockThreshold', () => {
    it('should update threshold', async () => {
      const productToUpdate = {
        ...mockProduct,
        lowStockThreshold: 10,
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };
      mockProductModel.findById.mockResolvedValue(productToUpdate);

      const result = await service.updateLowStockThreshold(
        mockProductId,
        { threshold: 20 },
        mockUserId,
      );

      expect(result.lowStockThreshold).toBe(20);
    });

    it('should throw NotFoundException when product not found', async () => {
      mockProductModel.findById.mockResolvedValue(null);

      await expect(
        service.updateLowStockThreshold(
          mockProductId,
          { threshold: 20 },
          mockUserId,
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ==================== EXPIRY ALERTS ====================

  describe('getExpiryAlerts', () => {
    it('should return expiry alerts with summary', async () => {
      const alertResults = [
        {
          _id: new Types.ObjectId(),
          name: 'Test Product',
          batches: mockBatch,
          alertLevel: ExpiryAlertLevel.WARNING,
          daysUntilExpiry: 15,
        },
      ];

      mockProductModel.aggregate
        .mockResolvedValueOnce([{ total: 1 }])
        .mockResolvedValueOnce(alertResults)
        .mockResolvedValueOnce([
          { _id: null, expired: 0, critical: 1, warning: 2, notice: 3 },
        ]);

      const result = await service.getExpiryAlerts({ page: 1, limit: 20 });

      expect(result.data.length).toBeGreaterThanOrEqual(0);
      expect(result.summary).toBeDefined();
      expect(result.meta.page).toBe(1);
    });

    it('should filter by alert level', async () => {
      mockProductModel.aggregate
        .mockResolvedValueOnce([{ total: 0 }])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([
          { _id: null, expired: 0, critical: 0, warning: 0, notice: 0 },
        ]);

      const result = await service.getExpiryAlerts({
        page: 1,
        limit: 20,
        level: ExpiryAlertLevel.CRITICAL,
      });

      expect(result).toBeDefined();
      expect(mockProductModel.aggregate).toHaveBeenCalled();
    });

    it('should return empty summary when no data', async () => {
      mockProductModel.aggregate
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      const result = await service.getExpiryAlerts({ page: 1, limit: 20 });

      expect(result.summary.expired).toBe(0);
      expect(result.summary.critical).toBe(0);
      expect(result.summary.warning).toBe(0);
      expect(result.summary.notice).toBe(0);
    });
  });

  describe('processExpiredBatches', () => {
    it('should process expired batches', async () => {
      const expiredProduct = {
        _id: new Types.ObjectId(),
        stockQuantity: 100,
        batches: [
          {
            batchNumber: 'BATCH-EXPIRED',
            quantity: 30,
            expiryDate: new Date('2024-01-01'),
          },
        ],
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };

      mockProductModel.find.mockResolvedValue([expiredProduct]);

      const result = await service.processExpiredBatches(mockUserId);

      expect(result.processed).toBe(1);
      expect(result.products.length).toBe(1);
    });

    it('should return zero when no expired batches', async () => {
      mockProductModel.find.mockResolvedValue([]);

      const result = await service.processExpiredBatches(mockUserId);

      expect(result.processed).toBe(0);
      expect(result.products).toEqual([]);
    });
  });

  // ==================== INVENTORY REPORTS ====================

  describe('getInventorySummary', () => {
    it('should return inventory summary', async () => {
      mockProductModel.countDocuments.mockResolvedValue(50);
      mockProductModel.aggregate
        .mockResolvedValueOnce([
          {
            _id: null,
            totalStock: 5000,
            totalValue: 25000000,
            inStock: 40,
            lowStock: 5,
            outOfStock: 5,
          },
        ])
        .mockResolvedValueOnce([
          { _id: 'fertilizers', count: 20, totalStock: 2000, value: 10000000 },
          { _id: 'seeds', count: 30, totalStock: 3000, value: 15000000 },
        ]);

      const result = await service.getInventorySummary();

      expect(result.totalProducts).toBe(50);
      expect(result.totalStock).toBe(5000);
      expect(result.stockStatus.inStock).toBe(40);
      expect(result.byCategory.length).toBe(2);
    });

    it('should handle empty inventory', async () => {
      mockProductModel.countDocuments.mockResolvedValue(0);
      mockProductModel.aggregate
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      const result = await service.getInventorySummary();

      expect(result.totalProducts).toBe(0);
      expect(result.totalStock).toBe(0);
      expect(result.byCategory).toEqual([]);
    });
  });

  describe('getMovementReport', () => {
    it('should return movement report with summary', async () => {
      mockStockMovementModel.aggregate
        .mockResolvedValueOnce([
          { _id: MovementType.STOCK_IN, count: 10, totalQuantity: 500 },
          { _id: MovementType.STOCK_OUT, count: 5, totalQuantity: 200 },
        ])
        .mockResolvedValueOnce([
          { _id: '2025-01-01', in: 100, out: 50 },
          { _id: '2025-01-02', in: 200, out: 100 },
        ]);

      const result = await service.getMovementReport({});

      expect(result.summary.totalIn).toBe(500);
      expect(result.summary.totalOut).toBe(200);
      expect(result.summary.netChange).toBe(300);
      expect(result.byType.length).toBe(2);
      expect(result.byDay.length).toBe(2);
    });

    it('should filter by date range', async () => {
      mockStockMovementModel.aggregate
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      await service.getMovementReport({
        startDate: '2025-01-01',
        endDate: '2025-12-31',
      });

      expect(mockStockMovementModel.aggregate).toHaveBeenCalled();
    });
  });

  describe('getBatchAgingReport', () => {
    it('should return batch aging report', async () => {
      mockProductModel.aggregate.mockResolvedValue([
        {
          totalBatches: 100,
          totalQuantity: 5000,
          avgAge: 45,
          lessThan30: 1000,
          between30And60: 2000,
          between60And90: 1500,
          moreThan90: 500,
          lessThan30Count: 20,
          between30And60Count: 40,
          between60And90Count: 30,
          moreThan90Count: 10,
        },
      ]);

      const result = await service.getBatchAgingReport();

      expect(result.summary.totalBatches).toBe(100);
      expect(result.summary.totalQuantity).toBe(5000);
      expect(result.summary.averageAge).toBe(45);
      expect(result.aging.length).toBe(4);
      expect(result.aging[0].range).toBe('0-30 days');
    });

    it('should handle empty data', async () => {
      mockProductModel.aggregate.mockResolvedValue([]);

      const result = await service.getBatchAgingReport();

      expect(result.summary.totalBatches).toBe(0);
      expect(result.summary.totalQuantity).toBe(0);
      expect(result.aging.every((a) => a.batchCount === 0)).toBe(true);
    });
  });
});
