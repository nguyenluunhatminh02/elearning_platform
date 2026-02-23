import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import RatingStars from '../RatingStars';

// ─── Mocks ───────────────────────────────────────────────────────────────────

jest.mock('lucide-react', () => ({
  Star: ({ className, ...rest }: { className?: string; [k: string]: unknown }) => (
    <svg data-testid="star-icon" className={className} {...rest} />
  ),
}));

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('RatingStars', () => {
  it('should render 5 star buttons by default', () => {
    render(<RatingStars rating={3} />);

    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(5);
  });

  it('should render the correct number of stars based on maxRating', () => {
    render(<RatingStars rating={2} maxRating={10} />);

    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(10);
  });

  it('should handle a rating of 0 (all empty)', () => {
    const { container } = render(<RatingStars rating={0} />);

    // With rating 0, no fill overlay should be rendered (fillPercentage = 0 for all)
    const fillOverlays = container.querySelectorAll('.absolute.inset-0.overflow-hidden');
    expect(fillOverlays.length).toBe(0);
  });

  it('should handle a rating of 5 (all filled)', () => {
    const { container } = render(<RatingStars rating={5} />);

    // All 5 stars should have fill overlay at 100%
    const fillOverlays = container.querySelectorAll('.absolute.inset-0.overflow-hidden');
    expect(fillOverlays.length).toBe(5);
    fillOverlays.forEach((overlay) => {
      expect((overlay as HTMLElement).style.width).toBe('100%');
    });
  });

  it('should handle a rating of 3.5 (3 full + 1 half)', () => {
    const { container } = render(<RatingStars rating={3.5} />);

    const fillOverlays = container.querySelectorAll('.absolute.inset-0.overflow-hidden');
    // Stars 1-3 = 100%, star 4 = 50%, star 5 = 0% => 4 overlays
    expect(fillOverlays.length).toBe(4);

    // First three at 100%
    expect((fillOverlays[0] as HTMLElement).style.width).toBe('100%');
    expect((fillOverlays[1] as HTMLElement).style.width).toBe('100%');
    expect((fillOverlays[2] as HTMLElement).style.width).toBe('100%');
    // Fourth at 50%
    expect((fillOverlays[3] as HTMLElement).style.width).toBe('50%');
  });

  it('should call onChange in interactive mode when a star is clicked', () => {
    const onChange = jest.fn();
    render(<RatingStars rating={2} interactive onChange={onChange} />);

    const buttons = screen.getAllByRole('button');
    // Click star #4
    fireEvent.click(buttons[3]);

    expect(onChange).toHaveBeenCalledWith(4);
  });

  it('should not call onChange when not interactive', () => {
    const onChange = jest.fn();
    render(<RatingStars rating={2} onChange={onChange} />);

    const buttons = screen.getAllByRole('button');
    fireEvent.click(buttons[3]);

    expect(onChange).not.toHaveBeenCalled();
  });

  it('should disable buttons when not interactive', () => {
    render(<RatingStars rating={3} />);

    const buttons = screen.getAllByRole('button');
    buttons.forEach((btn) => {
      expect(btn).toBeDisabled();
    });
  });

  it('should enable buttons when interactive', () => {
    render(<RatingStars rating={3} interactive />);

    const buttons = screen.getAllByRole('button');
    buttons.forEach((btn) => {
      expect(btn).not.toBeDisabled();
    });
  });

  it('should show value when showValue is true', () => {
    render(<RatingStars rating={4.2} showValue />);

    expect(screen.getByText('4.2')).toBeInTheDocument();
  });

  it('should have correct aria-labels', () => {
    render(<RatingStars rating={3} />);

    expect(screen.getByLabelText('1 star')).toBeInTheDocument();
    expect(screen.getByLabelText('2 stars')).toBeInTheDocument();
    expect(screen.getByLabelText('5 stars')).toBeInTheDocument();
  });

  it('should handle hover on interactive stars', () => {
    const { container } = render(<RatingStars rating={1} interactive />);

    const buttons = screen.getAllByRole('button');
    // Hover over star 4 – should visually fill stars 1–4
    fireEvent.mouseEnter(buttons[3]);

    const fillOverlays = container.querySelectorAll('.absolute.inset-0.overflow-hidden');
    expect(fillOverlays.length).toBe(4);

    // On mouse leave, revert to rating=1
    fireEvent.mouseLeave(buttons[3]);
    const afterLeave = container.querySelectorAll('.absolute.inset-0.overflow-hidden');
    expect(afterLeave.length).toBe(1);
  });
});
