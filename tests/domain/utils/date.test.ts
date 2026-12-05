import { describe, expect, it, vi } from 'vitest';
import { fileDateStamp, isCompleteIsoDateString, parseIsoLocal } from '@/domain/utils/date';

describe('isCompleteIsoDateString', () => {
  it('accepte une date ISO complète et crédible', () => {
    expect(isCompleteIsoDateString('2019-01-01')).toBe(true);
    expect(isCompleteIsoDateString('2024-06-15')).toBe(true);
  });

  it('rejette une année à 2 chiffres interprétée comme 0020', () => {
    expect(isCompleteIsoDateString('0020-01-01')).toBe(false);
  });

  it('rejette les formats incomplets ou invalides', () => {
    expect(isCompleteIsoDateString('')).toBe(false);
    expect(isCompleteIsoDateString('2019-01')).toBe(false);
    expect(isCompleteIsoDateString('2019-13-01')).toBe(false);
    expect(isCompleteIsoDateString('2019-02-30')).toBe(false);
  });
});

describe('parseIsoLocal et fileDateStamp', () => {
  it('lit AAAA-MM-JJ à minuit heure locale', () => {
    const d = parseIsoLocal('2025-03-01')!;
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2025, 2, 1, 0]);
    expect(parseIsoLocal('pas une date')).toBeNull();
    expect(parseIsoLocal('')).toBeNull();
  });

  it('nom de fichier daté du jour local, même juste après minuit', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 0, 15, 0, 30));
    expect(fileDateStamp()).toBe('2026-01-15');
    vi.useRealTimers();
  });
});
