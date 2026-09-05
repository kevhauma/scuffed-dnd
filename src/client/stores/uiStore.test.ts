/**
 * UI Store Tests
 *
 * Unit tests for the UI store managing application state.
 */

import { beforeEach, describe, expect, it } from 'vitest';
import type { ValidationReport } from '#shared/engine/validator';
import { useUIStore } from './uiStore';

describe('UIStore', () => {
  beforeEach(() => {
    // Reset store state
    useUIStore.setState({
      mode: 'config',
      dialogs: {},
      validationReport: null,
    });
  });

  describe('Mode Management', () => {
    it('should initialize with config mode', () => {
      expect(useUIStore.getState().mode).toBe('config');
    });

    it('should switch to play mode', () => {
      useUIStore.getState().setMode('play');
      expect(useUIStore.getState().mode).toBe('play');
    });

    it('should switch back to config mode', () => {
      useUIStore.getState().setMode('play');
      useUIStore.getState().setMode('config');
      expect(useUIStore.getState().mode).toBe('config');
    });
  });

  describe('Dialog Management', () => {
    describe('openDialog', () => {
      it('should open dialog without type or data', () => {
        useUIStore.getState().openDialog('test-dialog');

        expect(useUIStore.getState().isDialogOpen('test-dialog')).toBe(true);
      });

      it('should open dialog with type', () => {
        useUIStore.getState().openDialog('test-dialog', 'confirmation');

        const dialog = useUIStore.getState().dialogs['test-dialog'];
        expect(dialog.isOpen).toBe(true);
        expect(dialog.type).toBe('confirmation');
      });

      it('should open dialog with data', () => {
        const data = { message: 'Are you sure?' };
        useUIStore.getState().openDialog('test-dialog', 'confirmation', data);

        const dialog = useUIStore.getState().dialogs['test-dialog'];
        expect(dialog.isOpen).toBe(true);
        expect(dialog.data).toEqual(data);
      });
    });

    describe('closeDialog', () => {
      it('should close open dialog', () => {
        useUIStore.getState().openDialog('test-dialog');
        useUIStore.getState().closeDialog('test-dialog');

        expect(useUIStore.getState().isDialogOpen('test-dialog')).toBe(false);
      });

      it('should preserve dialog type and data when closing', () => {
        const data = { message: 'Test' };
        useUIStore.getState().openDialog('test-dialog', 'info', data);
        useUIStore.getState().closeDialog('test-dialog');

        const dialog = useUIStore.getState().dialogs['test-dialog'];
        expect(dialog.isOpen).toBe(false);
        expect(dialog.type).toBe('info');
        expect(dialog.data).toEqual(data);
      });
    });

    describe('isDialogOpen', () => {
      it('should return false for non-existent dialog', () => {
        expect(useUIStore.getState().isDialogOpen('non-existent')).toBe(false);
      });

      it('should return true for open dialog', () => {
        useUIStore.getState().openDialog('test-dialog');
        expect(useUIStore.getState().isDialogOpen('test-dialog')).toBe(true);
      });

      it('should return false for closed dialog', () => {
        useUIStore.getState().openDialog('test-dialog');
        useUIStore.getState().closeDialog('test-dialog');
        expect(useUIStore.getState().isDialogOpen('test-dialog')).toBe(false);
      });
    });

    describe('getDialogData', () => {
      it('should return undefined for non-existent dialog', () => {
        expect(useUIStore.getState().getDialogData('non-existent')).toBeUndefined();
      });

      it('should return dialog data', () => {
        const data = { message: 'Test message' };
        useUIStore.getState().openDialog('test-dialog', 'info', data);

        expect(useUIStore.getState().getDialogData('test-dialog')).toEqual(data);
      });
    });
  });

  describe('Validation Results', () => {
    it('should initialize with null validation report', () => {
      expect(useUIStore.getState().validationReport).toBeNull();
    });

    it('should set validation report', () => {
      const report: ValidationReport = {
        isValid: false,
        errors: [
          {
            severity: 'error',
            category: 'Formula Validation',
            message: 'Invalid formula',
          },
        ],
        warnings: [],
        information: [],
        timestamp: '2024-01-01T00:00:00.000Z',
      };

      useUIStore.getState().setValidationReport(report);

      expect(useUIStore.getState().validationReport).toEqual(report);
    });

    it('should clear validation report', () => {
      const report: ValidationReport = {
        isValid: true,
        errors: [],
        warnings: [],
        information: [],
        timestamp: '2024-01-01T00:00:00.000Z',
      };

      useUIStore.getState().setValidationReport(report);
      useUIStore.getState().clearValidationReport();

      expect(useUIStore.getState().validationReport).toBeNull();
    });
  });
});
