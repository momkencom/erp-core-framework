import { UIComponentRegistry } from "./component-registry";

export function createCoreUIComponentRegistry(): UIComponentRegistry {
  const registry = new UIComponentRegistry();
  registry.register({
    name: "ui.text",
    version: 1,
    allowedProps: ["value", "tone"],
  });
  registry.register({
    name: "ui.card",
    version: 1,
    allowedProps: ["title", "description"],
  });
  registry.register({
    name: "ui.stack",
    version: 1,
    allowedProps: ["direction", "gap"],
  });
  registry.register({
    name: "ui.button",
    version: 1,
    allowedProps: ["action", "label", "variant"],
  });
  registry.register({
    name: "ui.table",
    version: 1,
    allowedProps: ["dataSource", "action", "compact"],
  });
  registry.seal();
  return registry;
}
