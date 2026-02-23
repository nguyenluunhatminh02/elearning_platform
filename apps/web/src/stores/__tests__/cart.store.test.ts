import { useCartStore } from '../cart.store';
import type { CartItem } from '@/types';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function makeItem(overrides: Partial<CartItem> = {}): CartItem {
  return {
    courseId: 'course-1',
    title: 'React Masterclass',
    slug: 'react-masterclass',
    thumbnail: 'https://img.example.com/thumb.jpg',
    price: 49.99,
    discountPrice: null,
    instructorName: 'John Doe',
    ...overrides,
  };
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('useCartStore', () => {
  beforeEach(() => {
    // Reset store between tests
    useCartStore.setState({ items: [] });
  });

  it('should initialize with empty cart', () => {
    const state = useCartStore.getState();
    expect(state.items).toEqual([]);
    expect(state.getItemCount()).toBe(0);
    expect(state.getTotal()).toBe(0);
  });

  it('should add item to cart', () => {
    const item = makeItem();
    useCartStore.getState().addToCart(item);

    const state = useCartStore.getState();
    expect(state.items).toHaveLength(1);
    expect(state.items[0]).toEqual(item);
  });

  it('should not add duplicate items (same courseId)', () => {
    const item = makeItem({ courseId: 'course-1' });
    useCartStore.getState().addToCart(item);
    useCartStore.getState().addToCart(item);

    expect(useCartStore.getState().items).toHaveLength(1);
  });

  it('should add different courses as separate items', () => {
    const item1 = makeItem({ courseId: 'course-1', title: 'Course 1' });
    const item2 = makeItem({ courseId: 'course-2', title: 'Course 2' });

    useCartStore.getState().addToCart(item1);
    useCartStore.getState().addToCart(item2);

    expect(useCartStore.getState().items).toHaveLength(2);
  });

  it('should remove item from cart', () => {
    const item1 = makeItem({ courseId: 'course-1' });
    const item2 = makeItem({ courseId: 'course-2', title: 'Course 2' });

    useCartStore.getState().addToCart(item1);
    useCartStore.getState().addToCart(item2);
    useCartStore.getState().removeFromCart('course-1');

    const state = useCartStore.getState();
    expect(state.items).toHaveLength(1);
    expect(state.items[0].courseId).toBe('course-2');
  });

  it('should handle removing non-existent item gracefully', () => {
    const item = makeItem();
    useCartStore.getState().addToCart(item);
    useCartStore.getState().removeFromCart('non-existent');

    expect(useCartStore.getState().items).toHaveLength(1);
  });

  it('should clear cart', () => {
    useCartStore.getState().addToCart(makeItem({ courseId: 'c1' }));
    useCartStore.getState().addToCart(makeItem({ courseId: 'c2' }));
    useCartStore.getState().addToCart(makeItem({ courseId: 'c3' }));

    useCartStore.getState().clearCart();

    expect(useCartStore.getState().items).toHaveLength(0);
  });

  it('should calculate total correctly with no discounts', () => {
    useCartStore.getState().addToCart(makeItem({ courseId: 'c1', price: 49.99, discountPrice: null }));
    useCartStore.getState().addToCart(makeItem({ courseId: 'c2', price: 29.99, discountPrice: null }));

    const total = useCartStore.getState().getTotal();
    expect(total).toBeCloseTo(79.98, 2);
  });

  it('should calculate total using discountPrice when available', () => {
    useCartStore.getState().addToCart(makeItem({ courseId: 'c1', price: 49.99, discountPrice: 19.99 }));
    useCartStore.getState().addToCart(makeItem({ courseId: 'c2', price: 29.99, discountPrice: null }));

    const total = useCartStore.getState().getTotal();
    // 19.99 + 29.99 = 49.98
    expect(total).toBeCloseTo(49.98, 2);
  });

  it('should handle free courses in total calculation', () => {
    useCartStore.getState().addToCart(makeItem({ courseId: 'c1', price: 0, discountPrice: null }));
    useCartStore.getState().addToCart(makeItem({ courseId: 'c2', price: 29.99, discountPrice: null }));

    expect(useCartStore.getState().getTotal()).toBeCloseTo(29.99, 2);
  });

  it('should return correct item count', () => {
    useCartStore.getState().addToCart(makeItem({ courseId: 'c1' }));
    useCartStore.getState().addToCart(makeItem({ courseId: 'c2' }));
    useCartStore.getState().addToCart(makeItem({ courseId: 'c3' }));

    expect(useCartStore.getState().getItemCount()).toBe(3);
  });

  it('should report isInCart correctly', () => {
    useCartStore.getState().addToCart(makeItem({ courseId: 'c1' }));

    expect(useCartStore.getState().isInCart('c1')).toBe(true);
    expect(useCartStore.getState().isInCart('c2')).toBe(false);
  });

  it('should update isInCart after removal', () => {
    useCartStore.getState().addToCart(makeItem({ courseId: 'c1' }));
    expect(useCartStore.getState().isInCart('c1')).toBe(true);

    useCartStore.getState().removeFromCart('c1');
    expect(useCartStore.getState().isInCart('c1')).toBe(false);
  });

  it('should return 0 total for empty cart', () => {
    expect(useCartStore.getState().getTotal()).toBe(0);
  });

  it('should return 0 item count for empty cart', () => {
    expect(useCartStore.getState().getItemCount()).toBe(0);
  });
});
