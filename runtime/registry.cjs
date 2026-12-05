'use strict';
const path = require('node:path');

const APP_IDS = ['salesdesk', 'growthpulse', 'launchpad', 'orgmail', 'teamchat', 'workcal'];

function loadApps(appsRoot = path.resolve(__dirname, '..', 'apps')) {
  const apps = {};
  const toolOwner = new Map();
  const eventOwner = new Map();
  const allTools = [];

  for (const appId of APP_IDS) {
    const mod = require(path.join(appsRoot, appId, 'index.cjs'));
    apps[appId] = mod;
    for (const tool of mod.tools || []) {
      if (toolOwner.has(tool.name)) throw new Error(`Duplicate MCP tool name: ${tool.name}`);
      toolOwner.set(tool.name, { appId, tool });
      allTools.push({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
        effect: tool.effect || 'read',
      });
    }
    for (const evType of mod.eventTypes || []) {
      if (eventOwner.has(evType)) throw new Error(`Duplicate event type: ${evType}`);
      eventOwner.set(evType, appId);
    }
  }
  return { apps, toolOwner, eventOwner, allTools };
}

module.exports = { APP_IDS, loadApps };
