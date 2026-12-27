import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { AgeNumber, FactionId } from '../data/types';
import { createDetailedBuilding } from './BuildingFactory';
import { createDetailedTree } from './EnvironmentBuilder';
import { modelRegistry } from './ModelRegistry';
import { applyOutdoorHDRI } from './PostFX';
import { getPBRMaterials } from './TextureAtlas';

/**
 * 3D Home City ("Het Verbond & De Raad") — AoE III living sanctuary diorama
 * built with full PBR masonry, foliage, and Age I–V evolution.
 */
export class HomeCityScene {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private dioramaGroup = new THREE.Group();
  private rafId = 0;
  private angle = 0.4;
  private curFaction: FactionId = 'juda';
  private curAge: AgeNumber = 3;
  private unsubModels?: () => void;

  constructor(private container: HTMLElement) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1f1811);
    this.scene.fog = new THREE.FogExp2(0x1f1811, 0.022);

    this.camera = new THREE.PerspectiveCamera(
      38,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.5,
      140
    );

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    container.appendChild(this.renderer.domElement);

    const hemi = new THREE.HemisphereLight(0xffecc2, 0x453220, 0.9);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffe6b0, 1.95);
    sun.position.set(16, 24, 12);
    sun.castShadow = true;
    this.scene.add(sun);

    // Physical Sky + Real Poly Haven HDRI IBL in the Home City!
    applyOutdoorHDRI(this.renderer, this.scene);
    const sky = new Sky();
    sky.scale.setScalar(220);
    sky.material.uniforms['turbidity'].value = 5.5;
    sky.material.uniforms['rayleigh'].value = 1.7;
    const sv = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(68), THREE.MathUtils.degToRad(140));
    sky.material.uniforms['sunPosition'].value.copy(sv);
    this.scene.add(sky);

    this.scene.add(this.dioramaGroup);
    modelRegistry.preloadAll();
    this.unsubModels = modelRegistry.onAssetLoaded(() => this.setFactionAndAge(this.curFaction, this.curAge));
    this.setFactionAndAge('juda', 3);
    this.loop();
  }

  public setFactionAndAge(faction: FactionId, age: AgeNumber): void {
    this.curFaction = faction;
    this.curAge = age;
    while (this.dioramaGroup.children.length > 0) {
      this.dioramaGroup.remove(this.dioramaGroup.children[0]);
    }
    const mats = getPBRMaterials();

    // Textured courtyard pedestal using real Poly Haven PBR maps
    const ground = new THREE.Mesh(
      new THREE.CylinderGeometry(13.5, 14.5, 1.4, 36),
      age === 1
        ? new THREE.MeshStandardMaterial({
            map: mats.phSand.diff,
            normalMap: mats.phSand.nor,
            roughnessMap: mats.phSand.rough,
            roughness: 0.92,
          })
        : mats.courtyard
    );
    ground.position.y = -0.7;
    ground.receiveShadow = true;
    this.dioramaGroup.add(ground);

    // Centerpiece evolves visibly across Ages I–V
    const centerKind =
      age === 1 ? 'tent_camp'
      : age === 2 ? 'tabernacle'
      : age === 3 ? 'temple'
      : age === 4 ? 'town_center'
      : 'wonder';

    const center = createDetailedBuilding(centerKind, faction, age, true);
    center.scale.setScalar(1.15);
    this.dioramaGroup.add(center);

    // Supporting buildings & trees around the plaza
    const side1 = createDetailedBuilding(age === 1 ? 'altar' : 'tower', faction, age, true);
    side1.position.set(-7.5, 0, -4.5);
    this.dioramaGroup.add(side1);

    const side2 = createDetailedBuilding(age === 1 ? 'well' : 'granary', faction, age, true);
    side2.position.set(7.2, 0, -3.5);
    this.dioramaGroup.add(side2);

    const t1 = createDetailedTree(age === 1 || faction === 'egypte' || faction === 'midian');
    t1.position.set(-7.8, 0, 5.2);
    this.dioramaGroup.add(t1);

    const t2 = createDetailedTree(faction === 'egypte' || faction === 'midian');
    t2.position.set(8.0, 0, 4.8);
    this.dioramaGroup.add(t2);
  }

  private loop = (): void => {
    this.rafId = requestAnimationFrame(this.loop);
    this.angle += 0.004;
    this.camera.position.set(Math.cos(this.angle) * 21, 13.5, Math.sin(this.angle) * 21);
    this.camera.lookAt(0, 2.5, 0);
    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    this.unsubModels?.();
    cancelAnimationFrame(this.rafId);
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement) {
      this.renderer.domElement.parentElement.removeChild(this.renderer.domElement);
    }
  }
}
