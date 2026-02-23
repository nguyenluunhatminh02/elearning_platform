import React from 'react';
import { render, screen } from '@testing-library/react';
import PasswordStrength from '../PasswordStrength';

// ─── Mocks ───────────────────────────────────────────────────────────────────

jest.mock('lucide-react', () => ({
  Check: (props: Record<string, unknown>) => <svg data-testid="check-icon" {...props} />,
  X: (props: Record<string, unknown>) => <svg data-testid="x-icon" {...props} />,
}));

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('PasswordStrength', () => {
  it('should render nothing when password is empty', () => {
    const { container } = render(<PasswordStrength password="" />);
    expect(container.firstChild).toBeNull();
  });

  it('should show "Weak" for short lowercase-only passwords', () => {
    render(<PasswordStrength password="abc" />);

    expect(screen.getByText('Weak')).toBeInTheDocument();
  });

  it('should show "Weak" for passwords meeting only 1-2 requirements', () => {
    // Only lowercase + short = 1 requirement met (lowercase letter)
    render(<PasswordStrength password="hello" />);
    expect(screen.getByText('Weak')).toBeInTheDocument();
  });

  it('should show "Fair" for passwords meeting 3 requirements', () => {
    // length >= 8, lowercase, uppercase = 3 requirements
    render(<PasswordStrength password="Abcdefgh" />);
    expect(screen.getByText('Fair')).toBeInTheDocument();
  });

  it('should show "Good" for passwords meeting 4 requirements', () => {
    // length >= 8, lowercase, uppercase, number = 4 requirements
    render(<PasswordStrength password="Abcdefg1" />);
    expect(screen.getByText('Good')).toBeInTheDocument();
  });

  it('should show "Strong" for passwords meeting all 5 requirements', () => {
    // length >= 8, lowercase, uppercase, number, special char
    render(<PasswordStrength password="Abcdefg1!" />);
    expect(screen.getByText('Strong')).toBeInTheDocument();
  });

  it('should display all 5 requirement labels', () => {
    render(<PasswordStrength password="test" />);

    expect(screen.getByText('At least 8 characters')).toBeInTheDocument();
    expect(screen.getByText('Contains uppercase letter')).toBeInTheDocument();
    expect(screen.getByText('Contains lowercase letter')).toBeInTheDocument();
    expect(screen.getByText('Contains a number')).toBeInTheDocument();
    expect(screen.getByText('Contains special character')).toBeInTheDocument();
  });

  it('should show check icons for met requirements and x icons for unmet', () => {
    // "test" meets only lowercase requirement
    render(<PasswordStrength password="test" />);

    const checks = screen.getAllByTestId('check-icon');
    const exes = screen.getAllByTestId('x-icon');

    // Only lowercase met = 1 check
    expect(checks).toHaveLength(1);
    // 4 unmet requirements
    expect(exes).toHaveLength(4);
  });

  it('should show all checks when password meets all requirements', () => {
    render(<PasswordStrength password="MyStr0ng!Pass" />);

    const checks = screen.getAllByTestId('check-icon');
    const exes = screen.queryAllByTestId('x-icon');

    expect(checks).toHaveLength(5);
    expect(exes).toHaveLength(0);
  });

  it('should render the strength bar with correct width', () => {
    const { container } = render(<PasswordStrength password="Abc1!" />);

    // 4 requirements met (uppercase, lowercase, number, special) – not length
    // score = 4, width = (4/5)*100 = 80%
    const bar = container.querySelector('[style*="width"]');
    expect(bar).toBeTruthy();
    expect((bar as HTMLElement).style.width).toBe('80%');
  });

  it('should render full strength bar for strong password', () => {
    const { container } = render(<PasswordStrength password="Abcdefg1!" />);

    const bar = container.querySelector('[style*="width"]');
    expect((bar as HTMLElement).style.width).toBe('100%');
  });

  it('should have green color text for strong password', () => {
    render(<PasswordStrength password="Abcdefg1!" />);

    const label = screen.getByText('Strong');
    expect(label).toHaveClass('text-green-600');
  });

  it('should have red color text for weak password', () => {
    render(<PasswordStrength password="abc" />);

    const label = screen.getByText('Weak');
    expect(label).toHaveClass('text-red-600');
  });
});
