import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { ExecutionContext } from '@nestjs/common';
import { CurrentUser } from './current-user.decorator';

describe('CurrentUser Decorator', () => {
  const mockUser = {
    _id: 'user-123',
    email: 'test@example.com',
    firstName: 'John',
    lastName: 'Doe',
    roles: ['farmer'],
  };

  // Helper to get the factory function from the decorator
  function getParamDecoratorFactory(decorator: () => ParameterDecorator) {
    class TestController {
      testMethod(@decorator() _user: unknown) {
        return _user;
      }
    }

    const args = Reflect.getMetadata(
      ROUTE_ARGS_METADATA,
      TestController,
      'testMethod',
    ) as Record<
      string,
      { factory: (data: unknown, ctx: ExecutionContext) => unknown }
    >;

    // Get the first parameter decorator's factory
    const key = Object.keys(args)[0];
    return args[key].factory;
  }

  const createMockContext = (user: unknown): ExecutionContext => {
    return {
      switchToHttp: () => ({
        getRequest: () => ({
          user,
        }),
      }),
    } as ExecutionContext;
  };

  describe('when no data parameter is provided', () => {
    it('should return the entire user object', () => {
      const factory = getParamDecoratorFactory(CurrentUser);
      const ctx = createMockContext(mockUser);

      const result = factory(undefined, ctx);

      expect(result).toEqual(mockUser);
    });

    it('should return undefined when user is not present', () => {
      const factory = getParamDecoratorFactory(CurrentUser);
      const ctx = createMockContext(undefined);

      const result = factory(undefined, ctx);

      expect(result).toBeUndefined();
    });

    it('should return null when user is null', () => {
      const factory = getParamDecoratorFactory(CurrentUser);
      const ctx = createMockContext(null);

      const result = factory(undefined, ctx);

      expect(result).toBeNull();
    });
  });

  describe('when data parameter is provided', () => {
    it('should return the specified property from user', () => {
      const factory = getParamDecoratorFactory(() => CurrentUser('email'));
      const ctx = createMockContext(mockUser);

      const result = factory('email', ctx);

      expect(result).toBe('test@example.com');
    });

    it('should return firstName when requested', () => {
      const factory = getParamDecoratorFactory(() => CurrentUser('firstName'));
      const ctx = createMockContext(mockUser);

      const result = factory('firstName', ctx);

      expect(result).toBe('John');
    });

    it('should return undefined for non-existent property', () => {
      const factory = getParamDecoratorFactory(() =>
        CurrentUser('nonExistent'),
      );
      const ctx = createMockContext(mockUser);

      const result = factory('nonExistent', ctx);

      expect(result).toBeUndefined();
    });

    it('should return undefined when user is null and data is requested', () => {
      const factory = getParamDecoratorFactory(() => CurrentUser('email'));
      const ctx = createMockContext(null);

      const result = factory('email', ctx);

      expect(result).toBeUndefined();
    });
  });
});
