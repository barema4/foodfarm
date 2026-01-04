import { IsNumber, IsMongoId, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AddToCartDto {
  @ApiProperty({ example: '507f1f77bcf86cd799439011' })
  @IsMongoId()
  productId: string;

  @ApiProperty({ example: 2 })
  @IsNumber()
  @Min(1)
  quantity: number;
}

export class UpdateCartItemDto {
  @ApiProperty({ example: 5 })
  @IsNumber()
  @Min(1)
  quantity: number;
}

export class CartItemResponseDto {
  product: string;
  productName: string;
  productSku: string;
  productImage?: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  unit: string;
}

export class CartResponseDto {
  _id: string;
  user: string;
  items: CartItemResponseDto[];
  subtotal: number;
  itemCount: number;
  createdAt: Date;
  updatedAt: Date;
}
