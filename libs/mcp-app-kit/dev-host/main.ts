import {
  AppBridge,
  type McpUiHostContext,
  type McpUiStyles,
  PostMessageTransport,
} from '@modelcontextprotocol/ext-apps/app-bridge';
import { answerFor, inputOf, withoutAnswers } from './answers';
import { grantedDisplayMode } from './displayMode';
import { containerDimensions, frameSize } from './frameSize';
import { HOST_PRESETS, HostPresetId } from './presets';

declare const __MCP_APP_URL__: string;
declare const __MCP_DEFAULT_FIXTURE__: string;

const $ = <T extends HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const controls = {
  source: $<HTMLSelectElement>('source'),
  fixture: $<HTMLSelectElement>('fixture'),
  theme: $<HTMLSelectElement>('theme'),
  preset: $<HTMLSelectElement>('preset'),
  displayMode: $<HTMLSelectElement>('displayMode'),
  width: $<HTMLInputElement>('width'),
  delay: $<HTMLInputElement>('delay'),
};
const AVAILABLE_MODES: NonNullable<McpUiHostContext['availableDisplayModes']> =
  ['inline', 'fullscreen', 'pip'];
const stage = $<HTMLElement>('stage');
const log = $<HTMLOListElement>('log');

let bridge: AppBridge | undefined;
let iframe: HTMLIFrameElement | undefined;
let removeMessageLog: (() => void) | undefined;

const addLog = (direction: string, message: unknown) => {
  const item = document.createElement('li');
  const text = JSON.stringify(message);
  item.textContent = `${direction} ${text}`;
  if (text.includes('ui/open-link')) item.classList.add('highlight');
  log.prepend(item);
};

/**
 * The size the iframe's content can fill in the stage: its content box less
 * the iframe's own border, so a fullscreen frame neither overflows nor scrolls.
 */
const stageBox = () => {
  const style = getComputedStyle(stage);
  const frame = iframe ? getComputedStyle(iframe) : undefined;
  const border = (a: string, b: string) =>
    frame ? parseFloat(a) + parseFloat(b) : 0;
  return {
    width:
      stage.clientWidth -
      parseFloat(style.paddingLeft) -
      parseFloat(style.paddingRight) -
      border(frame?.borderLeftWidth ?? '0', frame?.borderRightWidth ?? '0'),
    height:
      stage.clientHeight -
      parseFloat(style.paddingTop) -
      parseFloat(style.paddingBottom) -
      border(frame?.borderTopWidth ?? '0', frame?.borderBottomWidth ?? '0'),
  };
};

const currentFrameSize = () =>
  frameSize(
    controls.displayMode.value as (typeof AVAILABLE_MODES)[number],
    Number(controls.width.value),
    stageBox(),
  );

const applyFrameSize = () => {
  if (!iframe) return;
  const size = currentFrameSize();
  iframe.style.width = `${size.width}px`;
  iframe.style.height = size.height === undefined ? '' : `${size.height}px`;
  iframe.style.maxHeight = size.maxHeight ? `${size.maxHeight}px` : '';
};

const buildHostContext = (): McpUiHostContext => {
  const theme = controls.theme.value as 'light' | 'dark';
  const preset = HOST_PRESETS[controls.preset.value as HostPresetId];
  return {
    theme,
    displayMode: controls.displayMode.value as McpUiHostContext['displayMode'],
    availableDisplayModes: AVAILABLE_MODES,
    platform: 'web',
    locale: navigator.language,
    containerDimensions: containerDimensions(currentFrameSize()),
    styles: { variables: preset[theme] as McpUiStyles },
    ...(preset.styleExtensions && { styleExtensions: preset.styleExtensions }),
  };
};

const loadFixture = async (): Promise<unknown> => {
  const response = await fetch(
    `/__fixtures/${encodeURIComponent(controls.fixture.value)}`,
  );
  if (!response.ok) {
    throw new Error(
      `fixture "${controls.fixture.value}" not found (${response.status})`,
    );
  }
  return response.json();
};

const sendResult = async () => {
  if (!bridge) return;
  const fixture = (await loadFixture()) as Record<string, unknown>;
  const payload = withoutAnswers(fixture);
  await bridge.sendToolInput({
    arguments: inputOf(fixture, controls.fixture.value),
  });
  setTimeout(() => {
    void bridge?.sendToolResult({
      content: [{ type: 'text', text: JSON.stringify(payload) }],
      structuredContent: payload,
    });
  }, Number(controls.delay.value));
};

const mount = async () => {
  await bridge?.teardownResource({}, { timeout: 1000 }).catch(() => undefined);
  await bridge?.close().catch(() => undefined);
  log.replaceChildren();

  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms');
  stage.replaceChildren(frame);
  stage.dataset.theme = controls.theme.value;
  stage.dataset.displayMode = controls.displayMode.value;
  iframe = frame;
  applyFrameSize();

  const transport = new PostMessageTransport(
    frame.contentWindow!,
    frame.contentWindow!,
  );
  const send = transport.send.bind(transport);
  transport.send = (message, options) => {
    addLog('host → app', message);
    return send(message, options);
  };
  removeMessageLog?.();
  const logAppMessage = (event: MessageEvent) => {
    if (event.source === frame.contentWindow) addLog('app → host', event.data);
  };
  window.addEventListener('message', logAppMessage);
  removeMessageLog = () => window.removeEventListener('message', logAppMessage);

  const next = new AppBridge(
    null,
    { name: 'mcp-app-dev-host', version: '0.0.0' },
    { openLinks: {}, serverTools: {} },
    { hostContext: buildHostContext() },
  );
  next.onopenlink = async ({ url }) => {
    addLog('open-link handled (no navigation):', url);
    return {};
  };
  next.addEventListener('sizechange', ({ height }) => {
    if (
      typeof height === 'number' &&
      iframe &&
      currentFrameSize().height === undefined
    ) {
      iframe.style.height = `${height}px`;
    }
  });
  next.onrequestdisplaymode = async ({ mode }) => {
    const current = controls.displayMode
      .value as (typeof AVAILABLE_MODES)[number];
    const granted = grantedDisplayMode(
      mode,
      current,
      AVAILABLE_MODES,
      next.getAppCapabilities()?.availableDisplayModes,
    );
    if (granted !== current) {
      controls.displayMode.value = granted;
      pushHostContext();
    }
    return { mode: granted };
  };
  next.oncalltool = async (params) => {
    addLog('tool call answered from the fixture (whatever its name):', params);
    try {
      const fixture = (await loadFixture()) as Record<string, unknown>;
      return answerFor(fixture, params.arguments);
    } catch (error) {
      return {
        isError: true,
        content: [
          {
            type: 'text',
            text: `The dev host could not answer from the fixture: ${String(error)}`,
          },
        ],
      };
    }
  };
  next.onmessage = async () => ({});
  next.addEventListener('initialized', () => {
    void sendResult();
  });
  bridge = next;

  await next.connect(transport);

  if (controls.source.value === 'built') {
    const response = await fetch('/__built');
    frame.srcdoc = await response.text();
  } else {
    frame.src = __MCP_APP_URL__;
  }
};

const pushHostContext = () => {
  stage.dataset.theme = controls.theme.value;
  stage.dataset.displayMode = controls.displayMode.value;
  applyFrameSize();
  bridge?.setHostContext(buildHostContext());
};

/**
 * Applies `?theme=dark&fixture=…` style query parameters to the controls, one
 * per control id, so a page can be opened (or screenshotted) in a given state.
 * `panel=0` hides the controls panel.
 */
const applyQuery = () => {
  const query = new URLSearchParams(location.search);
  for (const [id, el] of Object.entries(controls)) {
    const value = query.get(id);
    if (value === null) continue;
    const isKnown =
      el instanceof HTMLSelectElement
        ? [...el.options].some((option) => option.value === value)
        : Number.isFinite(Number(value)) &&
          Number(value) >= Number((el as HTMLInputElement).min || 0);
    if (isKnown) el.value = value;
  }
  if (query.get('panel') === '0') document.body.classList.add('bare');
};

const init = async () => {
  Object.entries(HOST_PRESETS).forEach(([id, preset]) =>
    controls.preset.add(new Option(preset.label, id)),
  );
  controls.preset.value = HostPresetId.Dial;
  const fixtures: string[] = await (await fetch('/__fixtures')).json();
  fixtures.forEach((name) => controls.fixture.add(new Option(name, name)));
  if (fixtures.includes(__MCP_DEFAULT_FIXTURE__)) {
    controls.fixture.value = __MCP_DEFAULT_FIXTURE__;
  }

  applyQuery();

  [
    controls.theme,
    controls.preset,
    controls.displayMode,
    controls.width,
  ].forEach((el) => el.addEventListener('change', pushHostContext));
  window.addEventListener('resize', () => {
    if (controls.displayMode.value === 'fullscreen') pushHostContext();
  });
  controls.source.addEventListener('change', () => void mount());
  $<HTMLButtonElement>('reload').addEventListener('click', () => void mount());
  $<HTMLButtonElement>('send').addEventListener(
    'click',
    () => void sendResult(),
  );
  $<HTMLButtonElement>('cancel').addEventListener(
    'click',
    () => void bridge?.sendToolCancelled({ reason: 'cancelled from dev host' }),
  );

  await mount();
};

void init();
