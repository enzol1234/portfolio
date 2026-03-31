import { gsap } from "../../lib/index";
import template from "./about.html?raw";
import ENTER, { setEntranceHidden } from "../../animations/Enter";
export default function AboutPage() {
  return template;
}

export function init(options = {}) {
  const container =
    options.container ||
    document.querySelector('[data-transition="container"]');

  if (options.isTransition) {
    setEntranceHidden(container);
    return;
  }

  const enterData = ENTER(container, 0.32);
  if (enterData?.splitInstance) {
    container._splitInstance = enterData.splitInstance;
  }
}

export function afterTransition(options = {}) {
  const container =
    options.container ||
    document.querySelector('[data-transition="container"]');

  const enterData = ENTER(container, 0);
  if (enterData?.splitInstance) {
    container._splitInstance = enterData.splitInstance;
  }
}

export function cleanup() {
  ENTER.revertSplits();

  const container = document.querySelector('[data-transition="container"]');
  if (container) {
    container._splitInstance = null;
  }
}
