import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { InventoryController } from './inventory.controller';
import { InventoryService } from './inventory.service';
import { MovementType } from './schemas/stock-movement.schema';
import { AdjustmentReason } from './dto/stock-adjustment.dto';
import { ExpiryAlertLevel } from './dto/inventory-filter.dto';
import { StockStatus } from '../common/enums';

describe('InventoryController', () => {
  let controller: InventoryController;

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
    stockQuantity: 100,
    lowStockThreshold: 10,
    stockStatus: StockStatus.IN_STOCK,
    batches: [mockBatch],
  };

  const mockStockMovement = {
    _id: new Types.ObjectId(),
    product: new Types.ObjectId(mockProductId),
    type: MovementType.STOCK_IN,
    quantity: 50,
    previousStock: 50,
    newStock: 100,
    performedBy: new Types.ObjectId(mockUserId),
  };

  const mockInventoryService = {
    getStockMovements: jest.fn(),
    getBatches: jest.fn(),
    updateBatch: jest.fn(),
    removeBatch: jest.fn(),
    consumeStockFIFO: jest.fn(),
    adjustStock: jest.fn(),
    updateLowStockThreshold: jest.fn(),
    getExpiryAlerts: jest.fn(),
    processExpiredBatches: jest.fn(),
    getInventorySummary: jest.fn(),
    getMovementReport: jest.fn(),
    getBatchAgingReport: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [InventoryController],
      providers: [
        {
          provide: InventoryService,
          useValue: mockInventoryService,
        },
      ],
    }).compile();

    controller = module.get<InventoryController>(InventoryController);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ==================== STOCK MOVEMENTS ====================

  describe('getStockMovements', () => {
    it('should return paginated stock movements', async () => {
      const expectedResult = {
        data: [mockStockMovement],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      };
      mockInventoryService.getStockMovements.mockResolvedValue(expectedResult);

      const result = await controller.getStockMovements({ page: 1, limit: 20 });

      expect(result).toEqual(expectedResult);
      expect(mockInventoryService.getStockMovements).toHaveBeenCalledWith({
        page: 1,
        limit: 20,
      });
    });

    it('should filter by movement type', async () => {
      const expectedResult = {
        data: [mockStockMovement],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      };
      mockInventoryService.getStockMovements.mockResolvedValue(expectedResult);

      await controller.getStockMovements({
        page: 1,
        limit: 20,
        type: MovementType.STOCK_IN,
      });

      expect(mockInventoryService.getStockMovements).toHaveBeenCalledWith({
        page: 1,
        limit: 20,
        type: MovementType.STOCK_IN,
      });
    });
  });

  describe('getProductMovements', () => {
    it('should return movements for a specific product', async () => {
      const expectedResult = {
        data: [mockStockMovement],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      };
      mockInventoryService.getStockMovements.mockResolvedValue(expectedResult);

      const result = await controller.getProductMovements(mockProductId, {
        page: 1,
        limit: 20,
      });

      expect(result).toEqual(expectedResult);
      expect(mockInventoryService.getStockMovements).toHaveBeenCalledWith({
        page: 1,
        limit: 20,
        productId: mockProductId,
      });
    });
  });

  // ==================== BATCH OPERATIONS ====================

  describe('getBatches', () => {
    it('should return batches for a product', async () => {
      mockInventoryService.getBatches.mockResolvedValue([mockBatch]);

      const result = await controller.getBatches(mockProductId);

      expect(result).toEqual([mockBatch]);
      expect(mockInventoryService.getBatches).toHaveBeenCalledWith(
        mockProductId,
      );
    });
  });

  describe('updateBatch', () => {
    it('should update a batch', async () => {
      mockInventoryService.updateBatch.mockResolvedValue(mockProduct);

      const result = await controller.updateBatch(
        mockProductId,
        'BATCH-001',
        { quantity: 60 },
        mockUserId,
      );

      expect(result).toEqual(mockProduct);
      expect(mockInventoryService.updateBatch).toHaveBeenCalledWith(
        mockProductId,
        'BATCH-001',
        { quantity: 60 },
        mockUserId,
      );
    });
  });

  describe('removeBatch', () => {
    it('should remove a batch', async () => {
      const updatedProduct = { ...mockProduct, batches: [] };
      mockInventoryService.removeBatch.mockResolvedValue(updatedProduct);

      const result = await controller.removeBatch(
        mockProductId,
        'BATCH-001',
        { reason: 'Expired' },
        mockUserId,
      );

      expect(result.batches).toEqual([]);
      expect(mockInventoryService.removeBatch).toHaveBeenCalledWith(
        mockProductId,
        'BATCH-001',
        { reason: 'Expired' },
        mockUserId,
      );
    });
  });

  describe('consumeStock', () => {
    it('should consume stock using FIFO', async () => {
      const consumeResult = {
        product: { ...mockProduct, stockQuantity: 50 },
        consumedBatches: [{ batchNumber: 'BATCH-001', quantity: 50 }],
      };
      mockInventoryService.consumeStockFIFO.mockResolvedValue(consumeResult);

      const result = await controller.consumeStock(
        mockProductId,
        { quantity: 50 },
        mockUserId,
      );

      expect(result).toEqual(consumeResult);
      expect(mockInventoryService.consumeStockFIFO).toHaveBeenCalledWith(
        mockProductId,
        { quantity: 50 },
        mockUserId,
      );
    });
  });

  // ==================== STOCK ADJUSTMENTS ====================

  describe('adjustStock', () => {
    it('should adjust stock', async () => {
      const adjustedProduct = { ...mockProduct, stockQuantity: 120 };
      mockInventoryService.adjustStock.mockResolvedValue(adjustedProduct);

      const result = await controller.adjustStock(
        mockProductId,
        { quantity: 20, reason: AdjustmentReason.RETURN },
        mockUserId,
      );

      expect(result.stockQuantity).toBe(120);
      expect(mockInventoryService.adjustStock).toHaveBeenCalledWith(
        mockProductId,
        { quantity: 20, reason: AdjustmentReason.RETURN },
        mockUserId,
      );
    });
  });

  describe('updateThreshold', () => {
    it('should update low stock threshold', async () => {
      const updatedProduct = { ...mockProduct, lowStockThreshold: 25 };
      mockInventoryService.updateLowStockThreshold.mockResolvedValue(
        updatedProduct,
      );

      const result = await controller.updateThreshold(
        mockProductId,
        { threshold: 25 },
        mockUserId,
      );

      expect(result.lowStockThreshold).toBe(25);
      expect(mockInventoryService.updateLowStockThreshold).toHaveBeenCalledWith(
        mockProductId,
        { threshold: 25 },
        mockUserId,
      );
    });
  });

  // ==================== EXPIRY ALERTS ====================

  describe('getExpiryAlerts', () => {
    it('should return expiry alerts', async () => {
      const expectedResult = {
        data: [
          {
            product: mockProduct,
            batch: mockBatch,
            alertLevel: ExpiryAlertLevel.WARNING,
            daysUntilExpiry: 15,
          },
        ],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
        summary: { expired: 0, critical: 1, warning: 2, notice: 3 },
      };
      mockInventoryService.getExpiryAlerts.mockResolvedValue(expectedResult);

      const result = await controller.getExpiryAlerts({ page: 1, limit: 20 });

      expect(result).toEqual(expectedResult);
      expect(mockInventoryService.getExpiryAlerts).toHaveBeenCalledWith({
        page: 1,
        limit: 20,
      });
    });

    it('should filter by alert level', async () => {
      const expectedResult = {
        data: [],
        meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
        summary: { expired: 0, critical: 0, warning: 0, notice: 0 },
      };
      mockInventoryService.getExpiryAlerts.mockResolvedValue(expectedResult);

      await controller.getExpiryAlerts({
        page: 1,
        limit: 20,
        level: ExpiryAlertLevel.CRITICAL,
      });

      expect(mockInventoryService.getExpiryAlerts).toHaveBeenCalledWith({
        page: 1,
        limit: 20,
        level: ExpiryAlertLevel.CRITICAL,
      });
    });
  });

  describe('processExpiredBatches', () => {
    it('should process expired batches', async () => {
      const expectedResult = { processed: 5, products: [mockProductId] };
      mockInventoryService.processExpiredBatches.mockResolvedValue(
        expectedResult,
      );

      const result = await controller.processExpiredBatches(mockUserId);

      expect(result).toEqual(expectedResult);
      expect(mockInventoryService.processExpiredBatches).toHaveBeenCalledWith(
        mockUserId,
      );
    });
  });

  // ==================== INVENTORY REPORTS ====================

  describe('getInventorySummary', () => {
    it('should return inventory summary', async () => {
      const expectedResult = {
        totalProducts: 50,
        totalStock: 5000,
        totalValue: 25000000,
        stockStatus: { inStock: 40, lowStock: 5, outOfStock: 5 },
        byCategory: [
          {
            category: 'fertilizers',
            count: 20,
            totalStock: 2000,
            value: 10000000,
          },
        ],
      };
      mockInventoryService.getInventorySummary.mockResolvedValue(
        expectedResult,
      );

      const result = await controller.getInventorySummary();

      expect(result).toEqual(expectedResult);
      expect(mockInventoryService.getInventorySummary).toHaveBeenCalled();
    });
  });

  describe('getMovementReport', () => {
    it('should return movement report', async () => {
      const expectedResult = {
        summary: { totalIn: 500, totalOut: 200, netChange: 300 },
        byType: [
          { type: MovementType.STOCK_IN, count: 10, totalQuantity: 500 },
        ],
        byDay: [{ date: '2025-01-01', in: 100, out: 50 }],
      };
      mockInventoryService.getMovementReport.mockResolvedValue(expectedResult);

      const result = await controller.getMovementReport({});

      expect(result).toEqual(expectedResult);
      expect(mockInventoryService.getMovementReport).toHaveBeenCalledWith({});
    });

    it('should filter by date range', async () => {
      mockInventoryService.getMovementReport.mockResolvedValue({
        summary: { totalIn: 0, totalOut: 0, netChange: 0 },
        byType: [],
        byDay: [],
      });

      await controller.getMovementReport({
        startDate: '2025-01-01',
        endDate: '2025-12-31',
      });

      expect(mockInventoryService.getMovementReport).toHaveBeenCalledWith({
        startDate: '2025-01-01',
        endDate: '2025-12-31',
      });
    });
  });

  describe('getBatchAgingReport', () => {
    it('should return batch aging report', async () => {
      const expectedResult = {
        summary: { totalBatches: 100, totalQuantity: 5000, averageAge: 45 },
        aging: [
          {
            range: '0-30 days',
            batchCount: 20,
            totalQuantity: 1000,
            percentage: 20,
          },
          {
            range: '30-60 days',
            batchCount: 40,
            totalQuantity: 2000,
            percentage: 40,
          },
          {
            range: '60-90 days',
            batchCount: 30,
            totalQuantity: 1500,
            percentage: 30,
          },
          {
            range: '90+ days',
            batchCount: 10,
            totalQuantity: 500,
            percentage: 10,
          },
        ],
      };
      mockInventoryService.getBatchAgingReport.mockResolvedValue(
        expectedResult,
      );

      const result = await controller.getBatchAgingReport();

      expect(result).toEqual(expectedResult);
      expect(mockInventoryService.getBatchAgingReport).toHaveBeenCalled();
    });
  });
});
