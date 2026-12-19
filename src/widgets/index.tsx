import {
  declareIndexPlugin,
  ReactRNPlugin,
  WidgetLocation,
} from '@remnote/plugin-sdk';

async function onActivate(plugin: ReactRNPlugin) {
  await plugin.app.registerWidget('exportar', WidgetLocation.RightSidebar, {
    dimensions: { height: 'auto', width: 350 },
    widgetTabTitle: 'Muse — Flashcards',
  });
}

async function onDeactivate(_plugin: ReactRNPlugin) {}

declareIndexPlugin(onActivate, onDeactivate);
