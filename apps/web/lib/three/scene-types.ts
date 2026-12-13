/** Imperative bridge between GSAP and WebGL, kept outside React's render state. */
export class SceneMotion {
  progress = 0;
  pointerX = 0;
  pointerY = 0;
  stage = 0;
  private renderFrame = () => {};
  constructor(progress = 0) {
    this.progress = progress;
  }
  setPointer(x: number, y: number) {
    this.pointerX = x;
    this.pointerY = y;
    this.invalidate();
  }
  setStage(stage: number, progress = stage / 3) {
    this.stage = stage;
    this.progress = progress;
    this.invalidate();
  }
  bindRenderer(render: () => void) {
    this.renderFrame = render;
    render();
    return () => {
      if (this.renderFrame === render) this.renderFrame = () => {};
    };
  }
  invalidate() {
    this.renderFrame();
  }
}
export type SceneVariant = 'hero' | 'workflow' | 'finale';
