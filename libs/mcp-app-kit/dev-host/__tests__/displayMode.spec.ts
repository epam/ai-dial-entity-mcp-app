import { describe, expect, it } from 'vitest';
import { grantedDisplayMode } from '../displayMode';

const HOST = ['inline', 'fullscreen', 'pip'] as const;

describe('grantedDisplayMode', () => {
  it('grants a mode the host offers and the app declared', () => {
    expect(
      grantedDisplayMode('fullscreen', 'inline', HOST, [
        'inline',
        'fullscreen',
      ]),
    ).toBe('fullscreen');
  });

  it('keeps the current mode for a mode the app never declared', () => {
    expect(grantedDisplayMode('fullscreen', 'inline', HOST, ['inline'])).toBe(
      'inline',
    );
  });

  it('keeps the current mode for a mode the host does not offer', () => {
    expect(
      grantedDisplayMode('pip', 'inline', ['inline', 'fullscreen'], undefined),
    ).toBe('inline');
  });

  it('grants any host mode while the app has declared none', () => {
    expect(grantedDisplayMode('pip', 'inline', HOST, undefined)).toBe('pip');
  });
});
