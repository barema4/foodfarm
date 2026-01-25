import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { CartController } from './cart.controller';
import { CartService } from './cart.service';
import { Role } from '../common/enums';
import type { UserDocument } from '../users/schemas/user.schema';

describe('CartController', () => {
  let controller: CartController;
  let _cartService: CartService;

  const mockUserId = new Types.ObjectId();
  const mockProductId = new Types.ObjectId().toString();

  const mockUser = {
    _id: mockUserId,
    email: 'test@example.com',
    firstName: 'Test',
    lastName: 'User',
    roles: [Role.FARMER],
  } as unknown as UserDocument;

  const mockDealerUser = {
    _id: mockUserId,
    email: 'dealer@example.com',
    firstName: 'Dealer',
    lastName: 'User',
    roles: [Role.DEALER],
  } as unknown as UserDocument;

  const mockCartItem = {
    product: new Types.ObjectId(mockProductId),
    productName: 'Test Fertilizer',
    productSku: 'FERT-001',
    productImage: 'image.jpg',
    quantity: 2,
    unitPrice: 50000,
    totalPrice: 100000,
    unit: 'kg',
  };

  const mockCart = {
    _id: new Types.ObjectId(),
    user: mockUserId,
    items: [mockCartItem],
    subtotal: 100000,
    itemCount: 2,
  };

  const mockEmptyCart = {
    _id: new Types.ObjectId(),
    user: mockUserId,
    items: [],
    subtotal: 0,
    itemCount: 0,
  };

  const mockCartService = {
    getCart: jest.fn(),
    addItem: jest.fn(),
    updateItemQuantity: jest.fn(),
    removeItem: jest.fn(),
    clearCart: jest.fn(),
    validateCartForCheckout: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CartController],
      providers: [
        {
          provide: CartService,
          useValue: mockCartService,
        },
      ],
    }).compile();

    controller = module.get<CartController>(CartController);
    _cartService = module.get<CartService>(CartService);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getCart', () => {
    it('should return user cart', async () => {
      mockCartService.getCart.mockResolvedValue(mockCart);

      const result = await controller.getCart(mockUser);

      expect(result).toEqual(mockCart);
      expect(mockCartService.getCart).toHaveBeenCalledWith(
        mockUserId.toString(),
      );
    });

    it('should return empty cart for new user', async () => {
      mockCartService.getCart.mockResolvedValue(mockEmptyCart);

      const result = await controller.getCart(mockUser);

      expect(result.items).toEqual([]);
      expect(result.subtotal).toBe(0);
      expect(result.itemCount).toBe(0);
    });
  });

  describe('addItem', () => {
    it('should add item to cart', async () => {
      const addToCartDto = {
        productId: mockProductId,
        quantity: 2,
      };
      mockCartService.addItem.mockResolvedValue(mockCart);

      const result = await controller.addItem(mockUser, addToCartDto);

      expect(result).toEqual(mockCart);
      expect(mockCartService.addItem).toHaveBeenCalledWith(
        mockUserId.toString(),
        addToCartDto,
        mockUser.roles,
      );
    });

    it('should pass dealer roles for dealer pricing', async () => {
      const addToCartDto = {
        productId: mockProductId,
        quantity: 2,
      };
      const dealerCart = {
        ...mockCart,
        items: [{ ...mockCartItem, unitPrice: 45000, totalPrice: 90000 }],
        subtotal: 90000,
      };
      mockCartService.addItem.mockResolvedValue(dealerCart);

      const result = await controller.addItem(mockDealerUser, addToCartDto);

      expect(result.items[0].unitPrice).toBe(45000);
      expect(mockCartService.addItem).toHaveBeenCalledWith(
        mockUserId.toString(),
        addToCartDto,
        mockDealerUser.roles,
      );
    });

    it('should handle adding quantity to existing item', async () => {
      const addToCartDto = {
        productId: mockProductId,
        quantity: 3,
      };
      const updatedCart = {
        ...mockCart,
        items: [{ ...mockCartItem, quantity: 5, totalPrice: 250000 }],
        subtotal: 250000,
        itemCount: 5,
      };
      mockCartService.addItem.mockResolvedValue(updatedCart);

      const result = await controller.addItem(mockUser, addToCartDto);

      expect(result.items[0].quantity).toBe(5);
      expect(result.subtotal).toBe(250000);
    });
  });

  describe('updateItemQuantity', () => {
    it('should update item quantity in cart', async () => {
      const updateDto = { quantity: 5 };
      const updatedCart = {
        ...mockCart,
        items: [{ ...mockCartItem, quantity: 5, totalPrice: 250000 }],
        subtotal: 250000,
        itemCount: 5,
      };
      mockCartService.updateItemQuantity.mockResolvedValue(updatedCart);

      const result = await controller.updateItemQuantity(
        mockUser,
        mockProductId,
        updateDto,
      );

      expect(result.items[0].quantity).toBe(5);
      expect(mockCartService.updateItemQuantity).toHaveBeenCalledWith(
        mockUserId.toString(),
        mockProductId,
        updateDto,
        mockUser.roles,
      );
    });

    it('should apply dealer pricing on quantity update', async () => {
      const updateDto = { quantity: 5 };
      const updatedCart = {
        ...mockCart,
        items: [
          {
            ...mockCartItem,
            quantity: 5,
            unitPrice: 45000,
            totalPrice: 225000,
          },
        ],
        subtotal: 225000,
        itemCount: 5,
      };
      mockCartService.updateItemQuantity.mockResolvedValue(updatedCart);

      const result = await controller.updateItemQuantity(
        mockDealerUser,
        mockProductId,
        updateDto,
      );

      expect(result.items[0].unitPrice).toBe(45000);
      expect(mockCartService.updateItemQuantity).toHaveBeenCalledWith(
        mockUserId.toString(),
        mockProductId,
        updateDto,
        mockDealerUser.roles,
      );
    });
  });

  describe('removeItem', () => {
    it('should remove item from cart', async () => {
      mockCartService.removeItem.mockResolvedValue(mockEmptyCart);

      const result = await controller.removeItem(mockUser, mockProductId);

      expect(result.items).toEqual([]);
      expect(mockCartService.removeItem).toHaveBeenCalledWith(
        mockUserId.toString(),
        mockProductId,
      );
    });

    it('should keep other items when removing one', async () => {
      const secondProductId = new Types.ObjectId().toString();
      const cartWithOneItem = {
        ...mockCart,
        items: [
          {
            ...mockCartItem,
            product: new Types.ObjectId(secondProductId),
            productName: 'Remaining Product',
          },
        ],
        subtotal: 100000,
        itemCount: 2,
      };
      mockCartService.removeItem.mockResolvedValue(cartWithOneItem);

      const result = await controller.removeItem(mockUser, mockProductId);

      expect(result.items.length).toBe(1);
      expect(result.items[0].productName).toBe('Remaining Product');
    });
  });

  describe('clearCart', () => {
    it('should clear entire cart', async () => {
      mockCartService.clearCart.mockResolvedValue(mockEmptyCart);

      const result = await controller.clearCart(mockUser);

      expect(result.items).toEqual([]);
      expect(result.subtotal).toBe(0);
      expect(result.itemCount).toBe(0);
      expect(mockCartService.clearCart).toHaveBeenCalledWith(
        mockUserId.toString(),
      );
    });
  });

  describe('validateCart', () => {
    it('should return valid for cart with available products', async () => {
      const validationResult = {
        valid: true,
        errors: [],
        cart: mockCart,
      };
      mockCartService.validateCartForCheckout.mockResolvedValue(
        validationResult,
      );

      const result = await controller.validateCart(mockUser);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
      expect(mockCartService.validateCartForCheckout).toHaveBeenCalledWith(
        mockUserId.toString(),
      );
    });

    it('should return invalid for empty cart', async () => {
      const validationResult = {
        valid: false,
        errors: ['Cart is empty'],
        cart: mockEmptyCart,
      };
      mockCartService.validateCartForCheckout.mockResolvedValue(
        validationResult,
      );

      const result = await controller.validateCart(mockUser);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Cart is empty');
    });

    it('should return errors for unavailable products', async () => {
      const validationResult = {
        valid: false,
        errors: ['Test Fertilizer is no longer available'],
        cart: mockCart,
      };
      mockCartService.validateCartForCheckout.mockResolvedValue(
        validationResult,
      );

      const result = await controller.validateCart(mockUser);

      expect(result.valid).toBe(false);
      expect(result.errors[0]).toContain('no longer available');
    });

    it('should return errors for insufficient stock', async () => {
      const validationResult = {
        valid: false,
        errors: ['Test Fertilizer: Only 5 available (requested 10)'],
        cart: mockCart,
      };
      mockCartService.validateCartForCheckout.mockResolvedValue(
        validationResult,
      );

      const result = await controller.validateCart(mockUser);

      expect(result.valid).toBe(false);
      expect(result.errors[0]).toContain('Only 5 available');
    });

    it('should return multiple errors when applicable', async () => {
      const validationResult = {
        valid: false,
        errors: [
          'Product A: Only 5 available (requested 10)',
          'Product B is no longer available',
        ],
        cart: mockCart,
      };
      mockCartService.validateCartForCheckout.mockResolvedValue(
        validationResult,
      );

      const result = await controller.validateCart(mockUser);

      expect(result.valid).toBe(false);
      expect(result.errors.length).toBe(2);
    });
  });
});
