import React, { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import Modal from './Modal';

describe('Modal component', () => {
  it('does not render when open=false', () => {
    render(
      <Modal open={false} onClose={() => {}}>
        Modal content
      </Modal>
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders dialog with role="dialog" and aria-modal="true" when open=true', () => {
    render(
      <Modal open={true} title="Modal Title" onClose={() => {}}>
        Modal content
      </Modal>
    );
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('Modal Title')).toBeInTheDocument();
    expect(screen.getByText('Modal content')).toBeInTheDocument();
  });

  it('calls onClose when Escape key is pressed', () => {
    const handleClose = vi.fn();
    render(
      <Modal open={true} onClose={handleClose}>
        Content
      </Modal>
    );
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('calls onClose when overlay is clicked and closeOnOverlay=true', () => {
    const handleClose = vi.fn();
    render(
      <Modal open={true} closeOnOverlay={true} onClose={handleClose}>
        Content
      </Modal>
    );
    const overlay = screen.getByTestId('modal-overlay');
    fireEvent.click(overlay);
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('does NOT call onClose when overlay is clicked and closeOnOverlay=false', () => {
    const handleClose = vi.fn();
    render(
      <Modal open={true} closeOnOverlay={false} onClose={handleClose}>
        Content
      </Modal>
    );
    const overlay = screen.getByTestId('modal-overlay');
    fireEvent.click(overlay);
    expect(handleClose).not.toHaveBeenCalled();
  });

  it('close button has aria-label="Close" and triggers onClose', async () => {
    const handleClose = vi.fn();
    const user = userEvent.setup();
    render(
      <Modal open={true} onClose={handleClose}>
        Content
      </Modal>
    );
    const closeBtn = screen.getByRole('button', { name: /close/i });
    expect(closeBtn).toBeInTheDocument();
    await user.click(closeBtn);
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('restores focus to previous active element after closing', () => {
    function TestWrapper() {
      const [open, setOpen] = useState(false);
      return (
        <div>
          <button id="trigger-btn" onClick={() => setOpen(true)}>
            Open
          </button>
          <Modal open={open} onClose={() => setOpen(false)}>
            <button id="inside-btn" onClick={() => setOpen(false)}>
              Inside
            </button>
          </Modal>
        </div>
      );
    }

    render(<TestWrapper />);
    const trigger = screen.getByText('Open');
    trigger.focus();
    expect(document.activeElement).toBe(trigger);

    fireEvent.click(trigger);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    const insideBtn = screen.getByText('Inside');
    fireEvent.click(insideBtn);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(trigger);
  });
});
