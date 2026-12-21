/**
 * Side-channel flags for the debug bridge. The zustand store contract has no
 * `instant` parameter, so the bridge sets these flags right before dispatching
 * the store action; CameraRig / DoorAssembly consume and reset them.
 */
export const sceneCommands = {
  cameraInstant: false,
  doorInstant: false,
};
