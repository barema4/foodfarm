import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { CartService } from './cart.service';
import { AddToCartDto, UpdateCartItemDto } from './dto';
import { JwtAuthGuard } from '../auth/guards';
import { CurrentUser } from '../common/decorators';
import type { UserDocument } from '../users/schemas/user.schema';

@ApiTags('Cart')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  @ApiOperation({ summary: 'Get current user cart' })
  @ApiResponse({ status: 200, description: 'Cart retrieved successfully' })
  async getCart(@CurrentUser() user: UserDocument) {
    return this.cartService.getCart(user._id.toString());
  }

  @Post('items')
  @ApiOperation({ summary: 'Add item to cart' })
  @ApiResponse({ status: 201, description: 'Item added to cart' })
  @ApiResponse({
    status: 400,
    description: 'Invalid product or insufficient stock',
  })
  async addItem(
    @CurrentUser() user: UserDocument,
    @Body() addToCartDto: AddToCartDto,
  ) {
    return this.cartService.addItem(
      user._id.toString(),
      addToCartDto,
      user.roles,
    );
  }

  @Patch('items/:productId')
  @ApiOperation({ summary: 'Update item quantity in cart' })
  @ApiResponse({ status: 200, description: 'Item quantity updated' })
  @ApiResponse({ status: 404, description: 'Item not found in cart' })
  async updateItemQuantity(
    @CurrentUser() user: UserDocument,
    @Param('productId') productId: string,
    @Body() updateDto: UpdateCartItemDto,
  ) {
    return this.cartService.updateItemQuantity(
      user._id.toString(),
      productId,
      updateDto,
      user.roles,
    );
  }

  @Delete('items/:productId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove item from cart' })
  @ApiResponse({ status: 200, description: 'Item removed from cart' })
  @ApiResponse({ status: 404, description: 'Item not found in cart' })
  async removeItem(
    @CurrentUser() user: UserDocument,
    @Param('productId') productId: string,
  ) {
    return this.cartService.removeItem(user._id.toString(), productId);
  }

  @Delete()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Clear entire cart' })
  @ApiResponse({ status: 200, description: 'Cart cleared' })
  async clearCart(@CurrentUser() user: UserDocument) {
    return this.cartService.clearCart(user._id.toString());
  }

  @Get('validate')
  @ApiOperation({ summary: 'Validate cart for checkout' })
  @ApiResponse({ status: 200, description: 'Cart validation result' })
  async validateCart(@CurrentUser() user: UserDocument) {
    return this.cartService.validateCartForCheckout(user._id.toString());
  }
}
