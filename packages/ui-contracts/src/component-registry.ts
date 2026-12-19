import { UIContractError, type UIComponentDescriptor } from "./types";

const COMPONENT_NAME = /^[a-z][a-z0-9]*(?:\.[a-z][a-z0-9_-]*)+$/;
const PROP_NAME = /^[a-zA-Z][a-zA-Z0-9]*$/;
const SLOT_NAME = /^[a-z][a-zA-Z0-9]*$/;
const PERMISSION = /^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)+$/;
const FORBIDDEN_PROPS = new Set([
  "className", "style", "dangerouslySetInnerHTML", "innerHTML", "outerHTML", "srcDoc",
]);

export class UIComponentRegistry {
  private readonly components = new Map<string, UIComponentDescriptor>();
  private sealed = false;

  register(descriptor: UIComponentDescriptor): void {
    if (this.sealed) throw new UIContractError("REGISTRY_SEALED", "UI component registry is sealed");
    if (!COMPONENT_NAME.test(descriptor.name) || !Number.isInteger(descriptor.version) || descriptor.version < 1) {
      throw new UIContractError("INVALID_COMPONENT", "Component name or version is invalid");
    }
    if (this.components.has(descriptor.name)) throw new UIContractError("DUPLICATE_COMPONENT", `Component already registered: ${descriptor.name}`);
    if (new Set(descriptor.allowedProps).size !== descriptor.allowedProps.length ||
        descriptor.allowedProps.some((prop) => !PROP_NAME.test(prop) || FORBIDDEN_PROPS.has(prop) || /^on/i.test(prop))) {
      throw new UIContractError("INVALID_COMPONENT", `Component ${descriptor.name} declares an unsafe or duplicate prop`);
    }
    if (new Set(descriptor.slots ?? []).size !== (descriptor.slots ?? []).length ||
        (descriptor.slots ?? []).some((slot) => !SLOT_NAME.test(slot))) {
      throw new UIContractError("INVALID_COMPONENT", `Component ${descriptor.name} declares invalid or duplicate slots`);
    }
    if ((descriptor.requiredPermissions ?? []).some((permission) => !PERMISSION.test(permission))) {
      throw new UIContractError("INVALID_COMPONENT", `Component ${descriptor.name} declares an invalid permission key`);
    }
    this.components.set(descriptor.name, Object.freeze({
      ...descriptor,
      allowedProps: Object.freeze([...descriptor.allowedProps]),
      slots: Object.freeze([...(descriptor.slots ?? [])]),
      requiredPermissions: Object.freeze([...(descriptor.requiredPermissions ?? [])]),
    }));
  }

  seal(): void {
    this.sealed = true;
  }

  isSealed(): boolean {
    return this.sealed;
  }

  get(name: string): UIComponentDescriptor {
    const component = this.components.get(name);
    if (!component) throw new UIContractError("INVALID_COMPONENT", `Unregistered UI component: ${name}`);
    return component;
  }

  list(): readonly UIComponentDescriptor[] {
    return Object.freeze([...this.components.values()]);
  }
}
