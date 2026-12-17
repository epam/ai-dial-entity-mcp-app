import type { McpUiHostContext } from '@modelcontextprotocol/ext-apps/app-bridge';

type DisplayMode = NonNullable<McpUiHostContext['displayMode']>;

/**
 * The display mode a compliant host answers a `ui/request-display-mode` with:
 * the requested one if both the host offers it and the app declared it in
 * `availableDisplayModes`, else the current one. An app that declared no modes
 * is treated as accepting any, as the SDK does before the handshake.
 * @param requested - the mode the app asked for
 * @param current - the mode the stage is in now
 * @param hostModes - the modes this host can show
 * @param appModes - the modes the app declared, if it did
 */
export const grantedDisplayMode = (
  requested: DisplayMode,
  current: DisplayMode,
  hostModes: readonly DisplayMode[],
  appModes: readonly DisplayMode[] | undefined,
): DisplayMode =>
  hostModes.includes(requested) && (!appModes || appModes.includes(requested))
    ? requested
    : current;
