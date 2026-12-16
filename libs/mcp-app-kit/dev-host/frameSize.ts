import type { McpUiHostContext } from '@modelcontextprotocol/ext-apps/app-bridge';

type DisplayMode = NonNullable<McpUiHostContext['displayMode']>;

export const INLINE_MAX_HEIGHT = 2000;
export const PIP_WIDTH = 360;
export const PIP_MAX_HEIGHT = 480;

export type FrameSize = {
  width: number;
  /** Set when the host fixes the height; otherwise the app sets it by `size-changed`. */
  height?: number;
  maxHeight?: number;
};

/**
 * The size of the app's iframe in a display mode, the one source for both the
 * iframe's style and the `containerDimensions` the host reports to the app.
 * @param mode - the display mode
 * @param controlWidth - the harness's Width control, the inline width
 * @param box - the content box of the stage (its size less padding), the
 * fullscreen size
 */
export const frameSize = (
  mode: DisplayMode,
  controlWidth: number,
  box: { width: number; height: number },
): FrameSize => {
  if (mode === 'fullscreen') {
    return { width: box.width, height: box.height };
  }
  if (mode === 'pip') {
    return { width: PIP_WIDTH, maxHeight: PIP_MAX_HEIGHT };
  }
  return { width: controlWidth, maxHeight: INLINE_MAX_HEIGHT };
};

/**
 * The `containerDimensions` of the host context for a frame size.
 * @param size - the frame size
 */
export const containerDimensions = (
  size: FrameSize,
): NonNullable<McpUiHostContext['containerDimensions']> =>
  size.height === undefined
    ? { width: size.width, maxHeight: size.maxHeight ?? INLINE_MAX_HEIGHT }
    : { width: size.width, height: size.height };
