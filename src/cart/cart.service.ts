import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Cart, CartDocument, CartItem } from './schemas/cart.schema';
import { ProductsService } from '../products/products.service';
import { AddToCartDto, UpdateCartItemDto } from './dto';
import { Role } from '../common/enums';

@Injectable()
export class CartService {
  constructor(
    @InjectModel(Cart.name) private cartModel: Model<CartDocument>,
    private productsService: ProductsService,
  ) {}

  async getCart(userId: string): Promise<CartDocument> {
    let cart = await this.cartModel.findOne({
      user: new Types.ObjectId(userId),
    });

    if (!cart) {
      cart = new this.cartModel({
        user: new Types.ObjectId(userId),
        items: [],
        subtotal: 0,
        itemCount: 0,
      });
      await cart.save();
    }

    return cart;
  }

  async addItem(
    userId: string,
    addToCartDto: AddToCartDto,
    userRoles: Role[] = [],
  ): Promise<CartDocument> {
    const { productId, quantity } = addToCartDto;

    // Get product details
    const product = await this.productsService.findById(productId);

    if (!product.isActive) {
      throw new BadRequestException('Product is not available');
    }

    if (product.stockQuantity < quantity) {
      throw new BadRequestException(
        `Insufficient stock. Only ${product.stockQuantity} available`,
      );
    }

    // Determine price based on user role
    const isDealer = userRoles.includes(Role.DEALER);
    const unitPrice =
      isDealer && product.dealerPrice ? product.dealerPrice : product.price;

    // Get or create cart
    let cart = await this.cartModel.findOne({
      user: new Types.ObjectId(userId),
    });

    if (!cart) {
      cart = new this.cartModel({
        user: new Types.ObjectId(userId),
        items: [],
        subtotal: 0,
        itemCount: 0,
      });
    }

    // Check if product already in cart
    const existingItemIndex = cart.items.findIndex(
      (item) => item.product.toString() === productId,
    );

    if (existingItemIndex > -1) {
      // Update existing item quantity
      const newQuantity = cart.items[existingItemIndex].quantity + quantity;

      if (product.stockQuantity < newQuantity) {
        throw new BadRequestException(
          `Insufficient stock. Only ${product.stockQuantity} available`,
        );
      }

      cart.items[existingItemIndex].quantity = newQuantity;
      cart.items[existingItemIndex].unitPrice = unitPrice;
      cart.items[existingItemIndex].totalPrice = unitPrice * newQuantity;
    } else {
      // Add new item
      const primaryImage = product.images?.find((img) => img.isPrimary);

      const cartItem: CartItem = {
        product: new Types.ObjectId(productId),
        productName: product.name,
        productSku: product.sku,
        productImage: primaryImage?.url || product.images?.[0]?.url,
        quantity,
        unitPrice,
        totalPrice: unitPrice * quantity,
        unit: product.unit,
      };

      cart.items.push(cartItem);
    }

    // Recalculate totals
    this.recalculateCart(cart);

    return cart.save();
  }

  async updateItemQuantity(
    userId: string,
    productId: string,
    updateDto: UpdateCartItemDto,
    userRoles: Role[] = [],
  ): Promise<CartDocument> {
    const { quantity } = updateDto;

    const cart = await this.cartModel.findOne({
      user: new Types.ObjectId(userId),
    });
    if (!cart) {
      throw new NotFoundException('Cart not found');
    }

    const itemIndex = cart.items.findIndex(
      (item) => item.product.toString() === productId,
    );

    if (itemIndex === -1) {
      throw new NotFoundException('Item not found in cart');
    }

    // Validate stock
    const product = await this.productsService.findById(productId);
    if (product.stockQuantity < quantity) {
      throw new BadRequestException(
        `Insufficient stock. Only ${product.stockQuantity} available`,
      );
    }

    // Update price in case it changed
    const isDealer = userRoles.includes(Role.DEALER);
    const unitPrice =
      isDealer && product.dealerPrice ? product.dealerPrice : product.price;

    cart.items[itemIndex].quantity = quantity;
    cart.items[itemIndex].unitPrice = unitPrice;
    cart.items[itemIndex].totalPrice = unitPrice * quantity;

    this.recalculateCart(cart);

    return cart.save();
  }

  async removeItem(userId: string, productId: string): Promise<CartDocument> {
    const cart = await this.cartModel.findOne({
      user: new Types.ObjectId(userId),
    });
    if (!cart) {
      throw new NotFoundException('Cart not found');
    }

    const itemIndex = cart.items.findIndex(
      (item) => item.product.toString() === productId,
    );

    if (itemIndex === -1) {
      throw new NotFoundException('Item not found in cart');
    }

    cart.items.splice(itemIndex, 1);
    this.recalculateCart(cart);

    return cart.save();
  }

  async clearCart(userId: string): Promise<CartDocument> {
    const cart = await this.cartModel.findOne({
      user: new Types.ObjectId(userId),
    });
    if (!cart) {
      throw new NotFoundException('Cart not found');
    }

    cart.items = [];
    cart.subtotal = 0;
    cart.itemCount = 0;

    return cart.save();
  }

  async validateCartForCheckout(userId: string): Promise<{
    valid: boolean;
    errors: string[];
    cart: CartDocument;
  }> {
    const cart = await this.getCart(userId);
    const errors: string[] = [];

    if (cart.items.length === 0) {
      errors.push('Cart is empty');
      return { valid: false, errors, cart };
    }

    // Validate each item's stock and price
    for (const item of cart.items) {
      try {
        const product = await this.productsService.findById(
          item.product.toString(),
        );

        if (!product.isActive) {
          errors.push(`${item.productName} is no longer available`);
        } else if (product.stockQuantity < item.quantity) {
          errors.push(
            `${item.productName}: Only ${product.stockQuantity} available (requested ${item.quantity})`,
          );
        }
      } catch {
        errors.push(`${item.productName} is no longer available`);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      cart,
    };
  }

  private recalculateCart(cart: CartDocument): void {
    cart.subtotal = cart.items.reduce((sum, item) => sum + item.totalPrice, 0);
    cart.itemCount = cart.items.reduce(
      (count, item) => count + item.quantity,
      0,
    );
  }
}
