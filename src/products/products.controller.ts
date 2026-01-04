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
} from '@nestjs/swagger';
import { ProductsService } from './products.service';
import {
  CreateProductDto,
  UpdateProductDto,
  ProductFilterDto,
  StockUpdateDto,
  AddBatchDto,
} from './dto';
import { JwtAuthGuard, RolesGuard } from '../auth/guards';
import { Public, CurrentUser, Roles } from '../common/decorators';
import { Role, ProductCategory } from '../common/enums';

@ApiTags('Products')
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  // ============ PUBLIC ENDPOINTS ============

  @Public()
  @Get()
  @ApiOperation({ summary: 'Get all products with filters and pagination' })
  @ApiResponse({ status: 200, description: 'Products retrieved successfully' })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 10 })
  @ApiQuery({ name: 'search', required: false, example: 'fertilizer' })
  @ApiQuery({ name: 'category', required: false, enum: ProductCategory })
  @ApiQuery({ name: 'minPrice', required: false, example: 10000 })
  @ApiQuery({ name: 'maxPrice', required: false, example: 100000 })
  @ApiQuery({ name: 'isOrganic', required: false, type: Boolean })
  @ApiQuery({ name: 'inStock', required: false, type: Boolean })
  @ApiQuery({ name: 'isFeatured', required: false, type: Boolean })
  @ApiQuery({ name: 'brand', required: false })
  @ApiQuery({ name: 'sortBy', required: false, example: 'price' })
  @ApiQuery({ name: 'sortOrder', required: false, enum: ['asc', 'desc'] })
  async findAll(@Query() filterDto: ProductFilterDto) {
    return this.productsService.findAll(filterDto);
  }

  @Public()
  @Get('featured')
  @ApiOperation({ summary: 'Get featured products' })
  @ApiResponse({ status: 200, description: 'Featured products retrieved' })
  @ApiQuery({ name: 'limit', required: false, example: 10 })
  async getFeatured(@Query('limit') limit?: number) {
    return this.productsService.getFeaturedProducts(limit || 10);
  }

  @Public()
  @Get('category/:category')
  @ApiOperation({ summary: 'Get products by category' })
  @ApiResponse({ status: 200, description: 'Products retrieved by category' })
  async findByCategory(
    @Param('category') category: ProductCategory,
    @Query() filterDto: ProductFilterDto,
  ) {
    return this.productsService.findByCategory(category, filterDto);
  }

  @Public()
  @Get('sku/:sku')
  @ApiOperation({ summary: 'Get product by SKU' })
  @ApiResponse({ status: 200, description: 'Product found' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  async findBySku(@Param('sku') sku: string) {
    const product = await this.productsService.findBySku(sku);
    await this.productsService.incrementViewCount(product._id.toString());
    return product;
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get product by ID' })
  @ApiResponse({ status: 200, description: 'Product found' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  async findById(@Param('id') id: string) {
    const product = await this.productsService.findById(id);
    await this.productsService.incrementViewCount(id);
    return product;
  }

  // ============ ADMIN ENDPOINTS ============

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new product (Admin only)' })
  @ApiResponse({ status: 201, description: 'Product created successfully' })
  @ApiResponse({
    status: 409,
    description: 'Product with this SKU already exists',
  })
  async create(
    @Body() createProductDto: CreateProductDto,
    @CurrentUser('_id') userId: string,
  ) {
    return this.productsService.create(createProductDto, userId?.toString());
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update a product (Admin only)' })
  @ApiResponse({ status: 200, description: 'Product updated successfully' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  async update(
    @Param('id') id: string,
    @Body() updateProductDto: UpdateProductDto,
    @CurrentUser('_id') userId: string,
  ) {
    return this.productsService.update(
      id,
      updateProductDto,
      userId?.toString(),
    );
  }

  @Patch(':id/stock')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update product stock (Admin only)' })
  @ApiResponse({ status: 200, description: 'Stock updated successfully' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  async updateStock(
    @Param('id') id: string,
    @Body() stockUpdateDto: StockUpdateDto,
  ) {
    return this.productsService.updateStock(id, stockUpdateDto);
  }

  @Post(':id/batches')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Add a new batch to product (Admin only)' })
  @ApiResponse({ status: 201, description: 'Batch added successfully' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  async addBatch(@Param('id') id: string, @Body() batchDto: AddBatchDto) {
    return this.productsService.addBatch(id, batchDto);
  }

  @Patch(':id/activate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Activate a product (Admin only)' })
  @ApiResponse({ status: 200, description: 'Product activated' })
  async activate(@Param('id') id: string) {
    return this.productsService.activate(id);
  }

  @Patch(':id/deactivate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Deactivate a product (Admin only)' })
  @ApiResponse({ status: 200, description: 'Product deactivated' })
  async deactivate(@Param('id') id: string) {
    return this.productsService.deactivate(id);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete a product permanently (Admin only)' })
  @ApiResponse({ status: 200, description: 'Product deleted' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  async delete(@Param('id') id: string) {
    await this.productsService.delete(id);
    return { message: 'Product deleted successfully' };
  }

  // ============ INVENTORY MANAGEMENT (ADMIN) ============

  @Get('inventory/low-stock')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get low stock and out of stock products (Admin only)',
  })
  @ApiResponse({ status: 200, description: 'Low stock products retrieved' })
  async getLowStock() {
    return this.productsService.getLowStockProducts();
  }

  @Get('inventory/expiring')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get products with batches expiring soon (Admin only)',
  })
  @ApiResponse({ status: 200, description: 'Expiring batches retrieved' })
  @ApiQuery({ name: 'days', required: false, example: 30 })
  async getExpiringBatches(@Query('days') days?: number) {
    return this.productsService.getExpiringBatches(days || 30);
  }
}
