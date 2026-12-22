import * as THREE from 'three';

export const ELEVATOR_WORLD_BOX = new THREE.Box3(
  new THREE.Vector3(-5.8, 0.12, -4.8),
  new THREE.Vector3(5.8, 4.25, 8.8),
);

export const ESCALATOR_WORLD_BOX = new THREE.Box3(
  new THREE.Vector3(-11.6, 0.12, -15.6),
  new THREE.Vector3(11.6, 11.6, 15.6),
);
