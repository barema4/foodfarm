import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { CartService } from './cart.service';
import { Cart, CartDocument } from './schemas/cart.schema';
import { ProductsService } from '../products/products.service';
import { Role } from '../common/enums';

describe('CartService', () => {
  let service: CartService;
  let _cartModel: Model<CartDocument>;
  let _productsService: ProductsService;

  const mockUserId = new Types.ObjectId().toString();
  const mockProductId = new Types.ObjectId().toString();

  const mockProduct = {
    _id: new Types.ObjectId(mockProductId),
    name: 'Test Fertilizer',
    sku: 'FERT-001',
    price: 50000,
    dealerPrice: 45000,
    stockQuantity: 100,
    isActive: true,
    unit: 'kg',
    images: [{ url: 'image.jpg', isPrimary: true }],
  };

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
    user: new Types.ObjectId(mockUserId),
    items: [mockCartItem],
    subtotal: 100000,
    itemCount: 2,
    save: jest.fn().mockImplementation(function () {
      return Promise.resolve(this);
    }),
  };

  const mockEmptyCart = {
    _id: new Types.ObjectId(),
    user: new Types.ObjectId(mockUserId),
    items: [],
    subtotal: 0,
    itemCount: 0,
    save: jest.fn().mockImplementation(function () {
      return Promise.resolve(this);
    }),
  };

  const mockCartModel = {
    findOne: jest.fn(),
    new: jest.fn(),
  };

  const mockProductsService = {
    findById: jest.fn(),
  };

  beforeEach(async () => {
    // Create a mock constructor for the cart model
    const MockCartModelClass = jest.fn().mockImplementation((data) => ({
      ...data,
      save: jest.fn().mockImplementation(function () {
        return Promise.resolve(this);
      }),
    }));
    Object.assign(MockCartModelClass, mockCartModel);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CartService,
        {
          provide: getModelToken(Cart.name),
          useValue: MockCartModelClass,
        },
        {
          provide: ProductsService,
          useValue: mockProductsService,
        },
      ],
    }).compile();

    service = module.get<CartService>(CartService);
    _cartModel = module.get<Model<CartDocument>>(getModelToken(Cart.name));
    _productsService = module.get<ProductsService>(ProductsService);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getCart', () => {
    it('should return existing cart', async () => {
      mockCartModel.findOne.mockResolvedValue(mockCart);

      const result = await service.getCart(mockUserId);

      expect(result).toEqual(mockCart);
      expect(mockCartModel.findOne).toHaveBeenCalledWith({
        user: new Types.ObjectId(mockUserId),
      });
    });

    it('should create new cart if none exists', async () => {
      mockCartModel.findOne.mockResolvedValue(null);

      const result = await service.getCart(mockUserId);

      expect(result).toBeDefined();
      expect(result.items).toEqual([]);
      expect(result.subtotal).toBe(0);
      expect(result.itemCount).toBe(0);
    });
  });

  describe('addItem', () => {
    it('should add new item to empty cart', async () => {
      mockCartModel.findOne.mockResolvedValue(null);
      mockProductsService.findById.mockResolvedValue(mockProduct);

      const result = await service.addItem(
        mockUserId,
        { productId: mockProductId, quantity: 2 },
        [Role.FARMER],
      );

      expect(result.items.length).toBe(1);
      expect(result.items[0].productName).toBe('Test Fertilizer');
      expect(result.items[0].quantity).toBe(2);
      expect(result.items[0].unitPrice).toBe(50000);
    });

    it('should use dealer price for dealers', async () => {
      mockCartModel.findOne.mockResolvedValue(null);
      mockProductsService.findById.mockResolvedValue(mockProduct);

      const result = await service.addItem(
        mockUserId,
        { productId: mockProductId, quantity: 2 },
        [Role.DEALER],
      );

      expect(result.items[0].unitPrice).toBe(45000);
      expect(result.items[0].totalPrice).toBe(90000);
    });

    it('should update quantity if product already in cart', async () => {
      const existingCart = {
        ...mockCart,
        items: [{ ...mockCartItem }],
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };
      mockCartModel.findOne.mockResolvedValue(existingCart);
      mockProductsService.findById.mockResolvedValue(mockProduct);

      const result = await service.addItem(
        mockUserId,
        { productId: mockProductId, quantity: 3 },
        [Role.FARMER],
      );

      expect(result.items[0].quantity).toBe(5); // 2 + 3
    });

    it('should throw BadRequestException for inactive product', async () => {
      mockCartModel.findOne.mockResolvedValue(null);
      mockProductsService.findById.mockResolvedValue({
        ...mockProduct,
        isActive: false,
      });

      await expect(
        service.addItem(
          mockUserId,
          { productId: mockProductId, quantity: 2 },
          [],
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for insufficient stock', async () => {
      mockCartModel.findOne.mockResolvedValue(null);
      mockProductsService.findById.mockResolvedValue({
        ...mockProduct,
        stockQuantity: 1,
      });

      await expect(
        service.addItem(
          mockUserId,
          { productId: mockProductId, quantity: 5 },
          [],
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when updating exceeds stock', async () => {
      const existingCart = {
        ...mockCart,
        items: [{ ...mockCartItem, quantity: 95 }],
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };
      mockCartModel.findOne.mockResolvedValue(existingCart);
      mockProductsService.findById.mockResolvedValue(mockProduct);

      await expect(
        service.addItem(
          mockUserId,
          { productId: mockProductId, quantity: 10 },
          [],
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should use regular price when dealer has no special price', async () => {
      mockCartModel.findOne.mockResolvedValue(null);
      mockProductsService.findById.mockResolvedValue({
        ...mockProduct,
        dealerPrice: undefined,
      });

      const result = await service.addItem(
        mockUserId,
        { productId: mockProductId, quantity: 2 },
        [Role.DEALER],
      );

      expect(result.items[0].unitPrice).toBe(50000);
    });
  });

  describe('updateItemQuantity', () => {
    it('should update item quantity', async () => {
      const existingCart = {
        ...mockCart,
        items: [{ ...mockCartItem }],
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };
      mockCartModel.findOne.mockResolvedValue(existingCart);
      mockProductsService.findById.mockResolvedValue(mockProduct);

      const result = await service.updateItemQuantity(
        mockUserId,
        mockProductId,
        { quantity: 5 },
        [Role.FARMER],
      );

      expect(result.items[0].quantity).toBe(5);
      expect(result.items[0].totalPrice).toBe(250000);
    });

    it('should throw NotFoundException if cart not found', async () => {
      mockCartModel.findOne.mockResolvedValue(null);

      await expect(
        service.updateItemQuantity(
          mockUserId,
          mockProductId,
          { quantity: 5 },
          [],
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException if item not in cart', async () => {
      const emptyCart = {
        ...mockEmptyCart,
        save: jest.fn(),
      };
      mockCartModel.findOne.mockResolvedValue(emptyCart);

      await expect(
        service.updateItemQuantity(
          mockUserId,
          mockProductId,
          { quantity: 5 },
          [],
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException for insufficient stock', async () => {
      const existingCart = {
        ...mockCart,
        items: [{ ...mockCartItem }],
        save: jest.fn(),
      };
      mockCartModel.findOne.mockResolvedValue(existingCart);
      mockProductsService.findById.mockResolvedValue({
        ...mockProduct,
        stockQuantity: 3,
      });

      await expect(
        service.updateItemQuantity(
          mockUserId,
          mockProductId,
          { quantity: 10 },
          [],
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should apply dealer price when updating quantity', async () => {
      const existingCart = {
        ...mockCart,
        items: [{ ...mockCartItem }],
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };
      mockCartModel.findOne.mockResolvedValue(existingCart);
      mockProductsService.findById.mockResolvedValue(mockProduct);

      const result = await service.updateItemQuantity(
        mockUserId,
        mockProductId,
        { quantity: 5 },
        [Role.DEALER],
      );

      expect(result.items[0].unitPrice).toBe(45000);
      expect(result.items[0].totalPrice).toBe(225000);
    });
  });

  describe('removeItem', () => {
    it('should remove item from cart', async () => {
      const existingCart = {
        ...mockCart,
        items: [{ ...mockCartItem }],
        subtotal: 100000,
        itemCount: 2,
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };
      mockCartModel.findOne.mockResolvedValue(existingCart);

      const result = await service.removeItem(mockUserId, mockProductId);

      expect(result.items.length).toBe(0);
      expect(result.subtotal).toBe(0);
      expect(result.itemCount).toBe(0);
    });

    it('should throw NotFoundException if cart not found', async () => {
      mockCartModel.findOne.mockResolvedValue(null);

      await expect(
        service.removeItem(mockUserId, mockProductId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException if item not in cart', async () => {
      mockCartModel.findOne.mockResolvedValue({
        ...mockEmptyCart,
        save: jest.fn(),
      });

      await expect(
        service.removeItem(mockUserId, mockProductId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should keep other items when removing one', async () => {
      const secondProductId = new Types.ObjectId().toString();
      const existingCart = {
        ...mockCart,
        items: [
          { ...mockCartItem },
          {
            ...mockCartItem,
            product: new Types.ObjectId(secondProductId),
            productName: 'Second Product',
          },
        ],
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };
      mockCartModel.findOne.mockResolvedValue(existingCart);

      const result = await service.removeItem(mockUserId, mockProductId);

      expect(result.items.length).toBe(1);
      expect(result.items[0].productName).toBe('Second Product');
    });
  });

  describe('clearCart', () => {
    it('should clear all items from cart', async () => {
      const existingCart = {
        ...mockCart,
        items: [{ ...mockCartItem }],
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };
      mockCartModel.findOne.mockResolvedValue(existingCart);

      const result = await service.clearCart(mockUserId);

      expect(result.items).toEqual([]);
      expect(result.subtotal).toBe(0);
      expect(result.itemCount).toBe(0);
    });

    it('should throw NotFoundException if cart not found', async () => {
      mockCartModel.findOne.mockResolvedValue(null);

      await expect(service.clearCart(mockUserId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('validateCartForCheckout', () => {
    it('should return valid for cart with available products', async () => {
      mockCartModel.findOne.mockResolvedValue(mockCart);
      mockProductsService.findById.mockResolvedValue(mockProduct);

      const result = await service.validateCartForCheckout(mockUserId);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
      expect(result.cart).toEqual(mockCart);
    });

    it('should return invalid for empty cart', async () => {
      mockCartModel.findOne.mockResolvedValue(null);

      const result = await service.validateCartForCheckout(mockUserId);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Cart is empty');
    });

    it('should return invalid for inactive product', async () => {
      mockCartModel.findOne.mockResolvedValue(mockCart);
      mockProductsService.findById.mockResolvedValue({
        ...mockProduct,
        isActive: false,
      });

      const result = await service.validateCartForCheckout(mockUserId);

      expect(result.valid).toBe(false);
      expect(result.errors[0]).toContain('no longer available');
    });

    it('should return invalid for insufficient stock', async () => {
      const cartWithHighQuantity = {
        ...mockCart,
        items: [{ ...mockCartItem, quantity: 150 }],
      };
      mockCartModel.findOne.mockResolvedValue(cartWithHighQuantity);
      mockProductsService.findById.mockResolvedValue(mockProduct);

      const result = await service.validateCartForCheckout(mockUserId);

      expect(result.valid).toBe(false);
      expect(result.errors[0]).toContain('Only 100 available');
    });

    it('should handle product not found error', async () => {
      mockCartModel.findOne.mockResolvedValue(mockCart);
      mockProductsService.findById.mockRejectedValue(
        new NotFoundException('Product not found'),
      );

      const result = await service.validateCartForCheckout(mockUserId);

      expect(result.valid).toBe(false);
      expect(result.errors[0]).toContain('no longer available');
    });

    it('should validate multiple items and collect all errors', async () => {
      const secondProductId = new Types.ObjectId().toString();
      const cartWithMultipleItems = {
        ...mockCart,
        items: [
          { ...mockCartItem, quantity: 150 },
          {
            ...mockCartItem,
            product: new Types.ObjectId(secondProductId),
            productName: 'Second Product',
          },
        ],
      };
      mockCartModel.findOne.mockResolvedValue(cartWithMultipleItems);
      mockProductsService.findById
        .mockResolvedValueOnce(mockProduct) // First product has insufficient stock
        .mockResolvedValueOnce({ ...mockProduct, isActive: false }); // Second product is inactive

      const result = await service.validateCartForCheckout(mockUserId);

      expect(result.valid).toBe(false);
      expect(result.errors.length).toBe(2);
    });
  });

  describe('recalculateCart (private method via public methods)', () => {
    it('should correctly calculate subtotal and itemCount', async () => {
      const cartWithMultipleItems = {
        ...mockCart,
        items: [
          { ...mockCartItem, quantity: 2, totalPrice: 100000 },
          { ...mockCartItem, quantity: 3, totalPrice: 150000 },
        ],
        subtotal: 0,
        itemCount: 0,
        save: jest.fn().mockImplementation(function () {
          return Promise.resolve(this);
        }),
      };
      mockCartModel.findOne.mockResolvedValue(cartWithMultipleItems);

      // Trigger recalculation via removeItem (which calls recalculateCart)
      // First, let's test via clearCart
      const result = await service.clearCart(mockUserId);

      // After clearing, subtotal and itemCount should be 0
      expect(result.subtotal).toBe(0);
      expect(result.itemCount).toBe(0);
    });
  });
});
