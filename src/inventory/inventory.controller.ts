import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
  ApiParam,
} from '@nestjs/swagger';
import { InventoryService } from './inventory.service';
import {
  UpdateBatchDto,
  RemoveBatchDto,
  ConsumeBatchDto,
} from './dto/update-batch.dto';
import {
  StockAdjustmentDto,
  LowStockThresholdDto,
} from './dto/stock-adjustment.dto';
import {
  StockMovementFilterDto,
  ExpiryAlertFilterDto,
  ExpiryAlertLevel,
  InventoryReportFilterDto,
} from './dto/inventory-filter.dto';
import { MovementType } from './schemas/stock-movement.schema';
import { JwtAuthGuard, RolesGuard } from '../auth/guards';
import { CurrentUser, Roles } from '../common/decorators';
import { Role } from '../common/enums';

@ApiTags('Inventory')
@Controller('inventory')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  // ==================== STOCK MOVEMENTS ====================

  @Get('movements')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Get stock movement history with filters' })
  @ApiResponse({
    status: 200,
    description: 'Stock movements retrieved successfully',
  })
  @ApiQuery({
    name: 'productId',
    required: false,
    description: 'Filter by product ID',
  })
  @ApiQuery({ name: 'type', required: false, enum: MovementType })
  @ApiQuery({
    name: 'startDate',
    required: false,
    description: 'Filter from date',
  })
  @ApiQuery({ name: 'endDate', required: false, description: 'Filter to date' })
  @ApiQuery({
    name: 'performedBy',
    required: false,
    description: 'Filter by user ID',
  })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  async getStockMovements(@Query() filterDto: StockMovementFilterDto) {
    return this.inventoryService.getStockMovements(filterDto);
  }

  @Get('movements/product/:productId')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Get stock movements for a specific product' })
  @ApiResponse({ status: 200, description: 'Product movements retrieved' })
  @ApiParam({ name: 'productId', description: 'Product ID' })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  async getProductMovements(
    @Param('productId') productId: string,
    @Query() filterDto: StockMovementFilterDto,
  ) {
    return this.inventoryService.getStockMovements({
      ...filterDto,
      productId,
    });
  }

  // ==================== BATCH OPERATIONS ====================

  @Get('batches/:productId')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Get all batches for a product' })
  @ApiResponse({ status: 200, description: 'Batches retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  @ApiParam({ name: 'productId', description: 'Product ID' })
  async getBatches(@Param('productId') productId: string) {
    return this.inventoryService.getBatches(productId);
  }

  @Patch('batches/:productId/:batchNumber')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Update a specific batch' })
  @ApiResponse({ status: 200, description: 'Batch updated successfully' })
  @ApiResponse({ status: 404, description: 'Product or batch not found' })
  @ApiParam({ name: 'productId', description: 'Product ID' })
  @ApiParam({ name: 'batchNumber', description: 'Batch number' })
  async updateBatch(
    @Param('productId') productId: string,
    @Param('batchNumber') batchNumber: string,
    @Body() updateDto: UpdateBatchDto,
    @CurrentUser('_id') userId: string,
  ) {
    return this.inventoryService.updateBatch(
      productId,
      batchNumber,
      updateDto,
      userId?.toString(),
    );
  }

  @Delete('batches/:productId/:batchNumber')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Remove a batch from product' })
  @ApiResponse({ status: 200, description: 'Batch removed successfully' })
  @ApiResponse({ status: 404, description: 'Product or batch not found' })
  @ApiParam({ name: 'productId', description: 'Product ID' })
  @ApiParam({ name: 'batchNumber', description: 'Batch number' })
  async removeBatch(
    @Param('productId') productId: string,
    @Param('batchNumber') batchNumber: string,
    @Body() removeDto: RemoveBatchDto,
    @CurrentUser('_id') userId: string,
  ) {
    return this.inventoryService.removeBatch(
      productId,
      batchNumber,
      removeDto,
      userId?.toString(),
    );
  }

  @Post('batches/:productId/consume')
  @Roles(Role.ADMIN)
  @ApiOperation({
    summary: 'Consume stock using FIFO (First Expiry First Out)',
  })
  @ApiResponse({ status: 200, description: 'Stock consumed successfully' })
  @ApiResponse({ status: 400, description: 'Insufficient stock' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  @ApiParam({ name: 'productId', description: 'Product ID' })
  async consumeStock(
    @Param('productId') productId: string,
    @Body() consumeDto: ConsumeBatchDto,
    @CurrentUser('_id') userId: string,
  ) {
    return this.inventoryService.consumeStockFIFO(
      productId,
      consumeDto,
      userId?.toString(),
    );
  }

  // ==================== STOCK ADJUSTMENTS ====================

  @Post('adjustments/:productId')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Make a stock adjustment with audit trail' })
  @ApiResponse({ status: 200, description: 'Stock adjusted successfully' })
  @ApiResponse({
    status: 400,
    description: 'Invalid adjustment (stock cannot be negative)',
  })
  @ApiResponse({ status: 404, description: 'Product not found' })
  @ApiParam({ name: 'productId', description: 'Product ID' })
  async adjustStock(
    @Param('productId') productId: string,
    @Body() adjustmentDto: StockAdjustmentDto,
    @CurrentUser('_id') userId: string,
  ) {
    return this.inventoryService.adjustStock(
      productId,
      adjustmentDto,
      userId?.toString(),
    );
  }

  @Patch('threshold/:productId')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Update low stock threshold for a product' })
  @ApiResponse({ status: 200, description: 'Threshold updated successfully' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  @ApiParam({ name: 'productId', description: 'Product ID' })
  async updateThreshold(
    @Param('productId') productId: string,
    @Body() thresholdDto: LowStockThresholdDto,
    @CurrentUser('_id') userId: string,
  ) {
    return this.inventoryService.updateLowStockThreshold(
      productId,
      thresholdDto,
      userId?.toString(),
    );
  }

  // ==================== EXPIRY ALERTS ====================

  @Get('expiry-alerts')
  @Roles(Role.ADMIN)
  @ApiOperation({
    summary: 'Get products with expiring batches by severity level',
  })
  @ApiResponse({
    status: 200,
    description: 'Expiry alerts retrieved successfully',
  })
  @ApiQuery({
    name: 'level',
    required: false,
    enum: ExpiryAlertLevel,
    description: 'Filter by alert level',
  })
  @ApiQuery({
    name: 'days',
    required: false,
    example: 30,
    description: 'Days until expiry threshold',
  })
  @ApiQuery({
    name: 'category',
    required: false,
    description: 'Filter by category',
  })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  async getExpiryAlerts(@Query() filterDto: ExpiryAlertFilterDto) {
    return this.inventoryService.getExpiryAlerts(filterDto);
  }

  @Post('expiry-alerts/process')
  @Roles(Role.ADMIN)
  @ApiOperation({
    summary: 'Process expired batches (mark as expired, update stock)',
  })
  @ApiResponse({ status: 200, description: 'Expired batches processed' })
  async processExpiredBatches(@CurrentUser('_id') userId: string) {
    return this.inventoryService.processExpiredBatches(userId?.toString());
  }

  // ==================== INVENTORY REPORTS ====================

  @Get('reports/summary')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Get inventory summary report' })
  @ApiResponse({ status: 200, description: 'Inventory summary retrieved' })
  async getInventorySummary() {
    return this.inventoryService.getInventorySummary();
  }

  @Get('reports/movements')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Get stock movement report with totals' })
  @ApiResponse({ status: 200, description: 'Movement report retrieved' })
  @ApiQuery({
    name: 'startDate',
    required: false,
    description: 'Report start date',
  })
  @ApiQuery({
    name: 'endDate',
    required: false,
    description: 'Report end date',
  })
  @ApiQuery({
    name: 'category',
    required: false,
    description: 'Filter by category',
  })
  async getMovementReport(@Query() filterDto: InventoryReportFilterDto) {
    return this.inventoryService.getMovementReport(filterDto);
  }

  @Get('reports/batch-aging')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Get batch aging report' })
  @ApiResponse({ status: 200, description: 'Batch aging report retrieved' })
  async getBatchAgingReport() {
    return this.inventoryService.getBatchAgingReport();
  }
}
