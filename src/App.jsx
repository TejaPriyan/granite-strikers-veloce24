import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import * as THREE from 'three';
import {
  Zap, Trophy, Users, Settings, Volume2, VolumeX, Download, Play, Pause,
  RotateCcw, Gamepad2, Radio, Film, Shield, ChevronRight, Crosshair,
  Sparkles, Activity, Gauge, Flame, Eye, ArrowLeft
} from 'lucide-react';
import stageConfig from './stage-config.json';

// ═══════════════════════════════════════════════════════════════
// CONSTANTS & THEMES
// ═══════════════════════════════════════════════════════════════
const COLORS = {
  GOLD: '#FFD700',
  GOLD_DARK: '#B8860B',
  NEON_PINK: '#FF1493',
  ELECTRIC_BLUE: '#00BFFF',
  YELLOW: '#FFE100',
  GRANITE_DARK: '#121224',
  GRANITE_MID: '#1c1c38',
  GRANITE_LIGHT: '#25254a',
  BG: '#080814',
  WHITE: '#ffffff',
  RED: '#ff3355',
  GREEN: '#00ff88',
  CYAN: '#00ffff',
};

const STAGES = {
  1: {
    id: 1,
    name: 'Obsidian Granite',
    subtitle: 'Classic High-Gloss Racing Slate',
    floorColor: 0x141426,
    speckleA: '#2a2a50',
    speckleB: '#ffd700',
    ambientLight: 0x334466,
    ...stageConfig.physicsConfig,
    friction: 0.983,
    bounce: 1.38,
  },
  2: {
    id: 2,
    name: 'Imperial Gold Granite',
    subtitle: 'High-Friction Golden Veined Marble',
    floorColor: 0x221a10,
    speckleA: '#553c15',
    speckleB: '#ffdf50',
    ambientLight: 0x664422,
    ...stageConfig.physicsConfig,
    friction: 0.985,
    bounce: 1.34,
  },
  3: {
    id: 3,
    name: 'Cyber Warp Granite',
    subtitle: 'Bioluminescent Low-Resistance Composite',
    floorColor: 0x0c1a2e,
    speckleA: '#0077aa',
    speckleB: '#00bfff',
    ambientLight: 0x113355,
    ...stageConfig.physicsConfig,
    friction: 0.988,
    bounce: 1.42,
  },
};

const ARENA = { W: 28, H: 18, WALL: 0.6, FLOOR_Y: 0 };
const PUCK_R = 0.55;
const CAR_R = 0.85;
const GOAL_W = 5.2;
const BOOST_CD = 1400;
const MAX_SCORE = 5;

// ═══════════════════════════════════════════════════════════════
// PROCEDURAL AUDIO ENGINE (Web Audio API)
// ═══════════════════════════════════════════════════════════════
class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineSub = null;
    this.engineGain = null;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    this.ctx = new AudioContextClass();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.35;
    this.master.connect(this.ctx.destination);

    // Continuous engine synthesizer
    this.engineOsc = this.ctx.createOscillator();
    this.engineSub = this.ctx.createOscillator();
    this.engineGain = this.ctx.createGain();

    this.engineOsc.type = 'sawtooth';
    this.engineSub.type = 'sine';
    this.engineOsc.frequency.value = 65;
    this.engineSub.frequency.value = 32.5;

    this.engineGain.gain.value = 0;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 450;

    this.engineOsc.connect(filter);
    this.engineSub.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.master);

    this.engineOsc.start();
    this.engineSub.start();
  }

  setMuted(m) {
    this.muted = m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.35, this.ctx.currentTime, 0.05);
    }
  }

  updateEngine(speed, isBoosting) {
    if (!this.engineOsc || !this.ctx || this.muted) return;
    const normSpeed = Math.min(speed / 82, 1.2);
    const targetFreq = 55 + normSpeed * 180 + (isBoosting ? 50 : 0);
    const targetGain = Math.min(0.04 + normSpeed * 0.12 + (isBoosting ? 0.08 : 0), 0.25);

    this.engineOsc.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.06);
    this.engineSub.frequency.setTargetAtTime(targetFreq * 0.5, this.ctx.currentTime, 0.06);
    this.engineGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.06);
  }

  playKineticStrike(force) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Punchy metallic clack
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(70, now + 0.18);
    g.gain.setValueAtTime(Math.min(force / 30, 0.5), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.2);

    // Deep sub-bass boom
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, now);
    sub.frequency.exponentialRampToValueAtTime(30, now + 0.25);
    subG.gain.setValueAtTime(0.4, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    sub.connect(subG);
    subG.connect(this.master);
    sub.start(now);
    sub.stop(now + 0.25);
  }

  playMagnusWhistle() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.linearRampToValueAtTime(780, now + 0.15);
    osc.frequency.linearRampToValueAtTime(520, now + 0.35);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.35);
  }

  playBoost() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.35);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(600, now);
    filter.Q.value = 2.0;

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  playWallBounce() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(80, now + 0.08);
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playGoal() {
    if (!this.ctx || this.muted) return;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, idx) => {
      const now = this.ctx.currentTime + idx * 0.08;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.2, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.5);
    });
  }

  destroy() {
    try {
      if (this.engineOsc) this.engineOsc.stop();
      if (this.engineSub) this.engineSub.stop();
      if (this.ctx) this.ctx.close();
    } catch (_) {}
    this.ctx = null;
  }
}

// ═══════════════════════════════════════════════════════════════
// PROCEDURAL HOT WHEELS DIMACHINNI VELOCE #24 GENERATOR
// ═══════════════════════════════════════════════════════════════
function createLiveryTexture(carNumber = '24', isP1 = true) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Base metallic paint
  ctx.fillStyle = isP1 ? '#FFD700' : '#00BFFF';
  ctx.fillRect(0, 0, 512, 512);

  // Twin center racing stripes
  ctx.fillStyle = isP1 ? '#111118' : '#ffffff';
  ctx.fillRect(230, 0, 24, 512);
  ctx.fillRect(258, 0, 24, 512);

  // Pink highlight pinstripes
  ctx.fillStyle = '#FF1493';
  ctx.fillRect(224, 0, 4, 512);
  ctx.fillRect(284, 0, 4, 512);

  // Hood badge roundel
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(256, 140, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#FF1493';
  ctx.stroke();

  // Number 24
  ctx.fillStyle = '#111122';
  ctx.font = '900 64px "Orbitron", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(carNumber, 256, 140);

  // HW GRFX Tampo logos on side sills
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px monospace';
  ctx.save();
  ctx.translate(60, 320);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('HW GRFX // VELOCE', 0, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(452, 320);
  ctx.rotate(Math.PI / 2);
  ctx.fillText('HW GRFX // VELOCE', 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  return tex;
}

function buildDimachinniVeloce(isPlayer1 = true) {
  const car = new THREE.Group();
  const baseColor = isPlayer1 ? 0xffd700 : 0x00bfff;
  const underglowColor = isPlayer1 ? 0xff1493 : 0x00ffff;
  const liveryTex = createLiveryTexture('24', isPlayer1);

  // 1. Sleek aerodynamic wedge body
  const bodyGeo = new THREE.BoxGeometry(1.05, 0.32, 2.0);
  const bodyMat = new THREE.MeshStandardMaterial({
    map: liveryTex,
    color: baseColor,
    metalness: 0.88,
    roughness: 0.22,
  });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = 0.26;
  body.castShadow = true;
  body.receiveShadow = true;
  car.add(body);

  // 2. Tapered Front Nose Splitter
  const noseGeo = new THREE.BoxGeometry(0.98, 0.1, 0.5);
  const noseMat = new THREE.MeshStandardMaterial({
    color: 0x11111a,
    metalness: 0.9,
    roughness: 0.3,
  });
  const nose = new THREE.Mesh(noseGeo, noseMat);
  nose.position.set(0, 0.12, 1.15);
  nose.castShadow = true;
  car.add(nose);

  // 3. Tinted Cockpit Glass Canopy
  const canopyGeo = new THREE.BoxGeometry(0.78, 0.26, 0.95);
  const canopyMat = new THREE.MeshPhysicalMaterial({
    color: 0x0a1220,
    metalness: 0.2,
    roughness: 0.08,
    transmission: 0.7,
    thickness: 0.5,
    transparent: true,
    opacity: 0.85,
  });
  const canopy = new THREE.Mesh(canopyGeo, canopyMat);
  canopy.position.set(0, 0.44, -0.15);
  car.add(canopy);

  // 4. NEON PINK KINETIC CORE (Mid-Engine Bay)
  const coreGroup = new THREE.Group();
  const coreGeo = new THREE.OctahedronGeometry(0.18, 0);
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xff1493,
    wireframe: true,
  });
  const coreInnerGeo = new THREE.SphereGeometry(0.1, 16, 16);
  const coreInnerMat = new THREE.MeshBasicMaterial({
    color: 0xff69b4,
  });
  const coreWire = new THREE.Mesh(coreGeo, coreMat);
  const coreBall = new THREE.Mesh(coreInnerGeo, coreInnerMat);
  coreGroup.add(coreWire);
  coreGroup.add(coreBall);
  coreGroup.position.set(0, 0.36, -0.65);

  const coreLight = new THREE.PointLight(0xff1493, 1.2, 3);
  coreLight.position.copy(coreGroup.position);
  car.add(coreGroup);
  car.add(coreLight);

  // 5. Aggressive Rear Wing Spoiler
  const wingDeckGeo = new THREE.BoxGeometry(1.2, 0.05, 0.28);
  const wingDeckMat = new THREE.MeshStandardMaterial({
    color: 0x111116,
    metalness: 0.95,
    roughness: 0.15,
  });
  const wingDeck = new THREE.Mesh(wingDeckGeo, wingDeckMat);
  wingDeck.position.set(0, 0.62, -0.96);

  const strutGeo = new THREE.BoxGeometry(0.06, 0.25, 0.08);
  const strutL = new THREE.Mesh(strutGeo, wingDeckMat);
  strutL.position.set(-0.4, 0.48, -0.96);
  const strutR = new THREE.Mesh(strutGeo, wingDeckMat);
  strutR.position.set(0.4, 0.48, -0.96);
  car.add(wingDeck, strutL, strutR);

  // 6. Dual Exhausts (Boost Flame Anchors)
  const exhaustGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.15, 12);
  const exhaustMat = new THREE.MeshStandardMaterial({ color: 0x444444, metalness: 0.9 });
  const exhL = new THREE.Mesh(exhaustGeo, exhaustMat);
  exhL.rotation.x = Math.PI / 2;
  exhL.position.set(-0.25, 0.22, -1.02);
  const exhR = new THREE.Mesh(exhaustGeo, exhaustMat);
  exhR.rotation.x = Math.PI / 2;
  exhR.position.set(0.25, 0.22, -1.02);
  car.add(exhL, exhR);

  // 7. Headlight Projectors & Taillight Bar
  const headGeo = new THREE.BoxGeometry(0.2, 0.06, 0.04);
  const headMat = new THREE.MeshBasicMaterial({ color: 0x00ffff });
  const headL = new THREE.Mesh(headGeo, headMat);
  headL.position.set(-0.35, 0.28, 1.0);
  const headR = new THREE.Mesh(headGeo, headMat);
  headR.position.set(0.35, 0.28, 1.0);

  const tailGeo = new THREE.BoxGeometry(0.9, 0.05, 0.04);
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff0044 });
  const tail = new THREE.Mesh(tailGeo, tailMat);
  tail.position.set(0, 0.32, -1.01);
  car.add(headL, headR, tail);

  // 8. 4 Realistic Wheels with Gold Rims
  const wheelMeshes = [];
  const tireGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.14, 18);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x181818, roughness: 0.8 });
  const rimGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.142, 12);
  const rimMat = new THREE.MeshStandardMaterial({ color: baseColor, metalness: 0.9, roughness: 0.2 });

  const wheelCoords = [
    [-0.56, 0.2, 0.65],  // FL
    [0.56, 0.2, 0.65],   // FR
    [-0.56, 0.2, -0.65], // RL
    [0.56, 0.2, -0.65],  // RR
  ];

  wheelCoords.forEach(([wx, wy, wz]) => {
    const wheelGroup = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, tireMat);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    tire.rotation.z = Math.PI / 2;
    rim.rotation.z = Math.PI / 2;
    wheelGroup.add(tire);
    wheelGroup.add(rim);
    wheelGroup.position.set(wx, wy, wz);
    wheelGroup.castShadow = true;
    car.add(wheelGroup);
    wheelMeshes.push(wheelGroup);
  });

  // 9. Ground Neon Underglow
  const glowGeo = new THREE.PlaneGeometry(1.6, 2.6);
  const glowMat = new THREE.MeshBasicMaterial({
    color: underglowColor,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
  });
  const underglow = new THREE.Mesh(glowGeo, glowMat);
  underglow.rotation.x = -Math.PI / 2;
  underglow.position.y = 0.03;
  car.add(underglow);

  return {
    group: car,
    coreGroup,
    coreLight,
    underglow,
    wheelMeshes,
    bodyMat,
  };
}

// ═══════════════════════════════════════════════════════════════
// THREE.JS SCENE BUILDER
// ═══════════════════════════════════════════════════════════════
function buildScene(container, stageId = 1) {
  const stage = STAGES[stageId] || STAGES[1];

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COLORS.BG);
  scene.fog = new THREE.FogExp2(COLORS.BG, 0.012);

  const camera = new THREE.PerspectiveCamera(
    52,
    container.clientWidth / container.clientHeight,
    0.1,
    250
  );
  camera.position.set(0, 24, 20);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    alpha: false,
  });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;
  container.appendChild(renderer.domElement);

  // Lighting
  const ambientLight = new THREE.AmbientLight(stage.ambientLight, 0.7);
  scene.add(ambientLight);

  const sunLight = new THREE.DirectionalLight(0xffffff, 1.4);
  sunLight.position.set(12, 28, 14);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 60;
  sunLight.shadow.camera.left = -18;
  sunLight.shadow.camera.right = 18;
  sunLight.shadow.camera.top = 14;
  sunLight.shadow.camera.bottom = -14;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  // Accent Corner Lights
  const pinkLight = new THREE.PointLight(0xff1493, 1.5, 35);
  pinkLight.position.set(-10, 6, -6);
  scene.add(pinkLight);

  const blueLight = new THREE.PointLight(0x00bfff, 1.5, 35);
  blueLight.position.set(10, 6, 6);
  scene.add(blueLight);

  // High-Gloss Polished Granite Floor
  const floorCanvas = document.createElement('canvas');
  floorCanvas.width = 1024;
  floorCanvas.height = 1024;
  const fctx = floorCanvas.getContext('2d');
  fctx.fillStyle = `#${stage.floorColor.toString(16).padStart(6, '0')}`;
  fctx.fillRect(0, 0, 1024, 1024);

  // Granite crystalline specks & swirls
  for (let i = 0; i < 18000; i++) {
    const gx = Math.random() * 1024;
    const gy = Math.random() * 1024;
    const r = Math.random() * 2.8 + 0.6;
    fctx.fillStyle = Math.random() > 0.4 ? stage.speckleA : stage.speckleB;
    fctx.globalAlpha = Math.random() * 0.4 + 0.15;
    fctx.beginPath();
    fctx.arc(gx, gy, r, 0, Math.PI * 2);
    fctx.fill();
  }
  // Polished quartz mirror streaks
  fctx.globalAlpha = 0.08;
  fctx.strokeStyle = '#ffffff';
  fctx.lineWidth = 1.2;
  for (let i = 0; i < 40; i++) {
    fctx.beginPath();
    fctx.moveTo(Math.random() * 1024, Math.random() * 1024);
    fctx.bezierCurveTo(
      Math.random() * 1024, Math.random() * 1024,
      Math.random() * 1024, Math.random() * 1024,
      Math.random() * 1024, Math.random() * 1024
    );
    fctx.stroke();
  }
  fctx.globalAlpha = 1.0;

  const floorTex = new THREE.CanvasTexture(floorCanvas);
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(3, 2);

  const floorGeo = new THREE.BoxGeometry(ARENA.W, 0.4, ARENA.H);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    color: stage.floorColor,
    roughness: 0.18,
    metalness: 0.45,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = -0.2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Outer Granite Bumpers / Walls
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x141428,
    roughness: 0.4,
    metalness: 0.7,
  });
  const wallH = new THREE.BoxGeometry(ARENA.W, 0.9, ARENA.WALL);
  const wallV = new THREE.BoxGeometry(ARENA.WALL, 0.9, ARENA.H);

  const wallN = new THREE.Mesh(wallH, wallMat);
  wallN.position.set(0, 0.35, -ARENA.H / 2);
  wallN.castShadow = true;

  const wallS = new THREE.Mesh(wallH, wallMat);
  wallS.position.set(0, 0.35, ARENA.H / 2);
  wallS.castShadow = true;

  const wallW = new THREE.Mesh(wallV, wallMat);
  wallW.position.set(-ARENA.W / 2, 0.35, 0);
  wallW.castShadow = true;

  const wallE = new THREE.Mesh(wallV, wallMat);
  wallE.position.set(ARENA.W / 2, 0.35, 0);
  wallE.castShadow = true;

  scene.add(wallN, wallS, wallW, wallE);

  // Official Yellow L-Shaped Perimeter Lines
  const yellowLineMat = new THREE.MeshBasicMaterial({ color: 0xffe100 });
  const cornerArmA = new THREE.BoxGeometry(4.8, 0.04, 0.09);
  const cornerArmB = new THREE.BoxGeometry(0.09, 0.04, 3.8);

  const corners = [
    { x: -ARENA.W / 2 + 2.7, z: -ARENA.H / 2 + 0.45, ox: -2.35, oz: 1.85 },
    { x: ARENA.W / 2 - 2.7, z: -ARENA.H / 2 + 0.45, ox: 2.35, oz: 1.85 },
    { x: -ARENA.W / 2 + 2.7, z: ARENA.H / 2 - 0.45, ox: -2.35, oz: -1.85 },
    { x: ARENA.W / 2 - 2.7, z: ARENA.H / 2 - 0.45, ox: 2.35, oz: -1.85 },
  ];

  corners.forEach(c => {
    const arm1 = new THREE.Mesh(cornerArmA, yellowLineMat);
    arm1.position.set(c.x, 0.02, c.z);
    const arm2 = new THREE.Mesh(cornerArmB, yellowLineMat);
    arm2.position.set(c.x + c.ox, 0.02, c.z + c.oz);
    scene.add(arm1, arm2);
  });

  // Center Field Orbit Line & Center Strike Spot
  const centerRingGeo = new THREE.RingGeometry(3.1, 3.22, 64);
  const centerRingMat = new THREE.MeshBasicMaterial({
    color: 0xffe100,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.8,
  });
  const centerRing = new THREE.Mesh(centerRingGeo, centerRingMat);
  centerRing.rotation.x = -Math.PI / 2;
  centerRing.position.y = 0.02;
  scene.add(centerRing);

  // BLUE CIRCULAR WARP RING (Floating Animated 3D Torus)
  const warpRingGeo = new THREE.TorusGeometry(3.4, 0.1, 16, 80);
  const warpRingMat = new THREE.MeshBasicMaterial({
    color: 0x00bfff,
    transparent: true,
    opacity: 0.65,
  });
  const warpRing = new THREE.Mesh(warpRingGeo, warpRingMat);
  warpRing.rotation.x = Math.PI / 2;
  warpRing.position.set(0, 0.6, 0);
  scene.add(warpRing);

  // Goal Lines & Pocket Forcefields
  const goalGeo = new THREE.PlaneGeometry(GOAL_W, 0.8);
  const goalNorthMat = new THREE.MeshBasicMaterial({
    color: 0x00bfff,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
  });
  const goalSouthMat = new THREE.MeshBasicMaterial({
    color: 0xff1493,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
  });

  const goalN = new THREE.Mesh(goalGeo, goalNorthMat);
  goalN.position.set(0, 0.4, -ARENA.H / 2 + 0.1);
  const goalS = new THREE.Mesh(goalGeo, goalSouthMat);
  goalS.position.set(0, 0.4, ARENA.H / 2 - 0.1);
  scene.add(goalN, goalS);

  // Construct Car 1 (Gold #24 Veloce) & Car 2 (Cyan Rival)
  const car1Data = buildDimachinniVeloce(true);
  car1Data.group.position.set(0, 0, 5.5);
  scene.add(car1Data.group);

  const car2Data = buildDimachinniVeloce(false);
  car2Data.group.position.set(0, 0, -5.5);
  car2Data.group.rotation.y = Math.PI;
  scene.add(car2Data.group);

  // Puck Group
  const puckGroup = new THREE.Group();
  scene.add(puckGroup);

  function createPuckMesh() {
    const pGroup = new THREE.Group();
    // Puck cylinder body
    const pGeo = new THREE.CylinderGeometry(PUCK_R, PUCK_R, 0.22, 28);
    const pMat = new THREE.MeshStandardMaterial({
      color: 0xff2244,
      metalness: 0.8,
      roughness: 0.25,
      emissive: 0x990022,
      emissiveIntensity: 0.5,
    });
    const puckMesh = new THREE.Mesh(pGeo, pMat);
    puckMesh.position.y = 0.11;
    puckMesh.castShadow = true;
    pGroup.add(puckMesh);

    // Glowing Neon Rim
    const rimGeo = new THREE.TorusGeometry(PUCK_R * 0.95, 0.035, 8, 28);
    const rimMat = new THREE.MeshBasicMaterial({ color: 0xffe100 });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.22;
    pGroup.add(rim);

    // Under-puck repulsion glow
    const underGeo = new THREE.RingGeometry(0.1, PUCK_R * 1.3, 24);
    const underMat = new THREE.MeshBasicMaterial({
      color: 0xff1493,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
    });
    const under = new THREE.Mesh(underGeo, underMat);
    under.rotation.x = -Math.PI / 2;
    under.position.y = 0.02;
    pGroup.add(under);

    return {
      group: pGroup,
      mesh: puckMesh,
      mat: pMat,
      under,
    };
  }

  // Particle System (Sparks, Exhaust Flames, Goal Confetti)
  const MAX_PARTICLES = 350;
  const pPositions = new Float32Array(MAX_PARTICLES * 3);
  const pVelocities = new Float32Array(MAX_PARTICLES * 3);
  const pLifetimes = new Float32Array(MAX_PARTICLES);
  const pColors = new Float32Array(MAX_PARTICLES * 3);

  for (let i = 0; i < MAX_PARTICLES; i++) {
    pPositions[i * 3 + 1] = -50;
    pLifetimes[i] = 0;
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pColors, 3));

  const pMat = new THREE.PointsMaterial({
    size: 0.22,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
  });
  const particleSystem = new THREE.Points(pGeo, pMat);
  scene.add(particleSystem);

  let particleHead = 0;
  function emitParticles(x, z, r, g, b, count = 18, speedMult = 1.0) {
    for (let i = 0; i < count; i++) {
      const idx = particleHead % MAX_PARTICLES;
      pPositions[idx * 3] = x + (Math.random() - 0.5) * 0.3;
      pPositions[idx * 3 + 1] = 0.25;
      pPositions[idx * 3 + 2] = z + (Math.random() - 0.5) * 0.3;

      const angle = Math.random() * Math.PI * 2;
      const spd = (Math.random() * 6 + 2) * speedMult;
      pVelocities[idx * 3] = Math.cos(angle) * spd;
      pVelocities[idx * 3 + 1] = Math.random() * 5 + 2;
      pVelocities[idx * 3 + 2] = Math.sin(angle) * spd;

      pColors[idx * 3] = r;
      pColors[idx * 3 + 1] = g;
      pColors[idx * 3 + 2] = b;

      pLifetimes[idx] = 1.0;
      particleHead++;
    }
  }

  function updateParticles(dt) {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (pLifetimes[i] > 0) {
        pLifetimes[i] -= dt * 2.2;
        pPositions[i * 3] += pVelocities[i * 3] * dt;
        pPositions[i * 3 + 1] += pVelocities[i * 3 + 1] * dt;
        pPositions[i * 3 + 2] += pVelocities[i * 3 + 2] * dt;
        pVelocities[i * 3 + 1] -= 9.8 * dt; // Gravity
        if (pPositions[i * 3 + 1] < 0.05) {
          pPositions[i * 3 + 1] = 0.05;
          pVelocities[i * 3 + 1] *= -0.3;
        }
        if (pLifetimes[i] <= 0) {
          pPositions[i * 3 + 1] = -50;
        }
      }
    }
    pGeo.attributes.position.needsUpdate = true;
    pGeo.attributes.color.needsUpdate = true;
  }

  return {
    scene,
    camera,
    renderer,
    car1Data,
    car2Data,
    puckGroup,
    createPuckMesh,
    warpRing,
    pinkLight,
    blueLight,
    goalN,
    goalS,
    emitParticles,
    updateParticles,
  };
}

// ═══════════════════════════════════════════════════════════════
// PHYSICS ENGINE (120Hz Sub-Stepping)
// ═══════════════════════════════════════════════════════════════
function createPlayerState(id, x, z, color) {
  return {
    id,
    x,
    z,
    vx: 0,
    vz: 0,
    spin: 0,
    angle: id === 1 ? 0 : Math.PI,
    speed: 0,
    color,
    score: 0,
    combo: 0,
    boosting: false,
    boostTimer: 0,
    lastBoost: 0,
    inputX: 0,
    inputZ: 0,
    lastStrikeType: null,
  };
}

function createPuckState(id, x, z) {
  return {
    id,
    x,
    z,
    vx: 0,
    vz: 0,
    spin: 0, // Radians/sec
    alive: true,
    flashTimer: 0,
    scored: false,
    curving: false,
    curveTrail: [],
  };
}

function initializePucks() {
  return [
    createPuckState(0, 0, 0),        // Center Alpha
    createPuckState(1, -5.5, -2.5),  // NW Puck
    createPuckState(2, 5.5, -2.5),   // NE Puck
    createPuckState(3, -5.5, 2.5),   // SW Puck
    createPuckState(4, 5.5, 2.5),    // SE Puck
    createPuckState(5, -8.5, 0),     // West Flank
    createPuckState(6, 8.5, 0),      // East Flank
  ];
}

function step120HzPhysics(players, pucks, audio, physicsConfig, onHitCallback) {
  const hw = ARENA.W / 2 - ARENA.WALL - CAR_R;
  const hh = ARENA.H / 2 - ARENA.WALL - CAR_R;
  const phw = ARENA.W / 2 - ARENA.WALL - PUCK_R;
  const phh = ARENA.H / 2 - ARENA.WALL - PUCK_R;

  const SUBSTEPS = 2;
  const dt = (1 / 120) / SUBSTEPS;

  for (let step = 0; step < SUBSTEPS; step++) {
    // 1. Players Update
    players.forEach(p => {
      const accel = p.boosting ? 2.4 : 1.35;
      p.vx += p.inputX * accel * dt * 75;
      p.vz += p.inputZ * accel * dt * 75;

      p.vx *= physicsConfig.friction;
      p.vz *= physicsConfig.friction;

      p.speed = Math.sqrt(p.vx * p.vx + p.vz * p.vz);
      if (p.speed > physicsConfig.topSpeed) {
        const factor = physicsConfig.topSpeed / p.speed;
        p.vx *= factor;
        p.vz *= factor;
        p.speed = physicsConfig.topSpeed;
      }

      p.x += p.vx * dt;
      p.z += p.vz * dt;

      if (p.speed > 0.2) {
        // Smooth target angle
        const targetAngle = Math.atan2(p.vx, p.vz);
        let diff = targetAngle - p.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.angle += diff * 0.25;
      }

      // Arena Wall Rebounds
      if (p.x < -hw) { p.x = -hw; p.vx *= -physicsConfig.bounce * 0.4; audio?.playWallBounce(); }
      if (p.x > hw) { p.x = hw; p.vx *= -physicsConfig.bounce * 0.4; audio?.playWallBounce(); }
      if (p.z < -hh) { p.z = -hh; p.vz *= -physicsConfig.bounce * 0.4; audio?.playWallBounce(); }
      if (p.z > hh) { p.z = hh; p.vz *= -physicsConfig.bounce * 0.4; audio?.playWallBounce(); }
    });

    // 2. Pucks Update (With Magnus Effect)
    pucks.forEach(pk => {
      if (!pk.alive) return;

      pk.vx *= physicsConfig.friction;
      pk.vz *= physicsConfig.friction;

      // MAGNUS FORCE CALCULATION:
      // F_magnus = spin * cross(v, up) * magnusMult
      const pSpd = Math.sqrt(pk.vx * pk.vx + pk.vz * pk.vz);
      if (Math.abs(pk.spin) > 0.5 && pSpd > 1.2) {
        const perpX = -pk.vz / pSpd;
        const perpZ = pk.vx / pSpd;
        const magnusMag = pk.spin * physicsConfig.magnusMult * 0.85;

        pk.vx += perpX * magnusMag * dt;
        pk.vz += perpZ * magnusMag * dt;
        pk.curving = true;
      } else {
        pk.curving = false;
      }

      pk.spin *= 0.992; // Spin friction
      pk.x += pk.vx * dt;
      pk.z += pk.vz * dt;

      if (pk.flashTimer > 0) pk.flashTimer -= dt;

      // Warp Ring Acceleration
      const distFromCenter = Math.hypot(pk.x, pk.z);
      if (distFromCenter < 3.2 && distFromCenter > 2.7) {
        // Boost speed slightly and bend trajectory inward
        pk.vx *= 1.015;
        pk.vz *= 1.015;
      }

      // Wall Rebounds & Goal Check
      const inGoalPocket = Math.abs(pk.x) < GOAL_W / 2;

      if (pk.x < -phw) { pk.x = -phw; pk.vx *= -physicsConfig.bounce; audio?.playWallBounce(); }
      if (pk.x > phw) { pk.x = phw; pk.vx *= -physicsConfig.bounce; audio?.playWallBounce(); }

      if (pk.z < -phh) {
        if (inGoalPocket) {
          pk.scored = true;
          pk.alive = false;
          return;
        }
        pk.z = -phh;
        pk.vz *= -physicsConfig.bounce;
        audio?.playWallBounce();
      }
      if (pk.z > phh) {
        if (inGoalPocket) {
          pk.scored = true;
          pk.alive = false;
          return;
        }
        pk.z = phh;
        pk.vz *= -physicsConfig.bounce;
        audio?.playWallBounce();
      }
    });

    // 3. Player ↔ Puck Collisions (Center-Mass vs Grazing Magnus Calculation)
    players.forEach(p => {
      pucks.forEach(pk => {
        if (!pk.alive) return;
        const dx = pk.x - p.x;
        const dz = pk.z - p.z;
        const dist = Math.hypot(dx, dz);
        const minDist = CAR_R + PUCK_R;

        if (dist < minDist && dist > 0.001) {
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = minDist - dist;

          pk.x += nx * overlap;
          pk.z += nz * overlap;

          const relVx = p.vx - pk.vx;
          const relVz = p.vz - pk.vz;
          const normalVel = relVx * nx + relVz * nz;

          if (normalVel > 0) {
            // Check angle of strike for Center-Mass vs Grazing
            const relSpeed = Math.hypot(relVx, relVz);
            const cosAlignment = normalVel / Math.max(relSpeed, 0.01);
            const isCenterMass = cosAlignment > 0.78; // < 38 degrees off direct normal

            let impulse = normalVel * physicsConfig.bounce;
            let strikeType = 'KINETIC';

            if (isCenterMass) {
              // Direct center-mass kinetic smash
              impulse *= 1.45;
              pk.vx += nx * impulse;
              pk.vz += nz * impulse;
              pk.spin = (Math.random() - 0.5) * 5; // Minimal spin
              audio?.playKineticStrike(relSpeed);
              p.lastStrikeType = 'KINETIC';
              p.combo++;
            } else {
              // Grazing strike: impart powerful Magnus spin & angled deflection
              strikeType = 'MAGNUS';
              const tangentX = -nz;
              const tangentZ = nx;
              const tangentialVel = relVx * tangentX + relVz * tangentZ;

              pk.vx += nx * impulse * 0.8 + tangentX * tangentialVel * 0.4;
              pk.vz += nz * impulse * 0.8 + tangentZ * tangentialVel * 0.4;

              // Heavy Magnus RPM spin imparted!
              pk.spin = tangentialVel * 16.5;
              audio?.playMagnusWhistle();
              p.lastStrikeType = 'MAGNUS';
              p.combo++;
            }

            pk.flashTimer = 0.35;
            if (onHitCallback) {
              onHitCallback(pk, strikeType, relSpeed, p.id);
            }
          }
        }
      });
    });

    // 4. Player ↔ Player Collision
    if (players.length >= 2) {
      const p1 = players[0];
      const p2 = players[1];
      const dx = p2.x - p1.x;
      const dz = p2.z - p1.z;
      const dist = Math.hypot(dx, dz);
      const minDist = CAR_R * 2.1;

      if (dist < minDist && dist > 0.001) {
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = minDist - dist;
        p1.x -= nx * overlap * 0.5;
        p1.z -= nz * overlap * 0.5;
        p2.x += nx * overlap * 0.5;
        p2.z += nz * overlap * 0.5;

        const relVn = (p1.vx - p2.vx) * nx + (p1.vz - p2.vz) * nz;
        if (relVn > 0) {
          p1.vx -= nx * relVn * 0.6;
          p1.vz -= nz * relVn * 0.6;
          p2.vx += nx * relVn * 0.6;
          p2.vz += nz * relVn * 0.6;
          audio?.playWallBounce();
        }
      }
    }
  }
}

// ═══════════════════════════════════════════════════════════════
// 5 SYNCHRONIZED CANVASES RENDERERS
// ═══════════════════════════════════════════════════════════════

// CANVAS 2: Anime Speedlines & 3D Lock-On HUD
function drawAnimeSpeedlinesAndHUD(ctx, w, h, player, nearestPuck, camera, hitsFeedback) {
  ctx.clearRect(0, 0, w, h);
  if (!player) return;

  const cx = w / 2;
  const cy = h / 2;

  // 1. Anime Speedlines on High Velocity
  if (player.speed > 25) {
    const intensity = Math.min((player.speed - 25) / 50, 1.0);
    const count = Math.floor(intensity * 40) + 8;
    ctx.strokeStyle = `rgba(255, 215, 0, ${intensity * 0.35})`;
    ctx.lineWidth = 1.6;

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const rInner = 140 + Math.random() * 90;
      const rOuter = rInner + 90 + Math.random() * 160;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * rInner, cy + Math.sin(angle) * rInner);
      ctx.lineTo(cx + Math.cos(angle) * rOuter, cy + Math.sin(angle) * rOuter);
      ctx.stroke();
    }

    // Outer Edge Blur Vignette
    const radial = ctx.createRadialGradient(cx, cy, h * 0.32, cx, cy, h * 0.72);
    radial.addColorStop(0, 'rgba(0,0,0,0)');
    radial.addColorStop(1, `rgba(255, 20, 147, ${intensity * 0.16})`);
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, w, h);
  }

  // 2. 3D-Projected Lock-On Reticle on Nearest Puck
  if (nearestPuck && camera) {
    const v3 = new THREE.Vector3(nearestPuck.x, 0.25, nearestPuck.z);
    v3.project(camera);

    // Screen coordinates
    const sx = (v3.x * 0.5 + 0.5) * w;
    const sy = (-v3.y * 0.5 + 0.5) * h;

    if (v3.z < 1.0 && sx > 0 && sx < w && sy > 0 && sy < h) {
      const dist = Math.hypot(nearestPuck.x - player.x, nearestPuck.z - player.z);
      const isClose = dist < 7.0;
      const reticleColor = isClose ? '#00ff88' : '#00bfff';

      ctx.save();
      ctx.translate(sx, sy);

      // Rotating cybernetic brackets
      const timeSec = performance.now() * 0.003;
      ctx.rotate(timeSec);
      ctx.strokeStyle = reticleColor;
      ctx.lineWidth = 2.0;

      const size = 26;
      // Top-Left Bracket
      ctx.beginPath();
      ctx.moveTo(-size, -size * 0.5);
      ctx.lineTo(-size, -size);
      ctx.lineTo(-size * 0.5, -size);
      ctx.stroke();

      // Top-Right Bracket
      ctx.beginPath();
      ctx.moveTo(size * 0.5, -size);
      ctx.lineTo(size, -size);
      ctx.lineTo(size, -size * 0.5);
      ctx.stroke();

      // Bottom-Right Bracket
      ctx.beginPath();
      ctx.moveTo(size, size * 0.5);
      ctx.lineTo(size, size);
      ctx.lineTo(size * 0.5, size);
      ctx.stroke();

      // Bottom-Left Bracket
      ctx.beginPath();
      ctx.moveTo(-size * 0.5, size);
      ctx.lineTo(-size, size);
      ctx.lineTo(-size, size * 0.5);
      ctx.stroke();

      ctx.restore();

      // Information tags below reticle
      ctx.font = 'bold 10px "Share Tech Mono", monospace';
      ctx.fillStyle = reticleColor;
      ctx.fillText(`TARGET // ${dist.toFixed(1)}m`, sx + size + 8, sy - 8);
      ctx.fillStyle = '#FFD700';
      ctx.fillText(isClose ? 'STRIKE READY' : 'LOCK-ON', sx + size + 8, sy + 6);
    }
  }

  // 3. Floating Score / Strike Feedback Popups
  hitsFeedback.forEach(f => {
    ctx.save();
    ctx.globalAlpha = Math.max(0, f.life);
    ctx.font = '900 16px "Orbitron", sans-serif';
    ctx.fillStyle = f.type === 'KINETIC' ? '#FF1493' : '#00BFFF';
    ctx.shadowColor = f.type === 'KINETIC' ? '#FF1493' : '#00BFFF';
    ctx.shadowBlur = 10;
    ctx.fillText(`${f.type === 'KINETIC' ? '💥 KINETIC' : '🌀 MAGNUS'} +${f.score}`, f.sx, f.sy - (1 - f.life) * 40);
    ctx.restore();
  });
}

function safeRoundRect(ctx, x, y, w, h, r = 6) {
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.rect(x, y, w, h);
  }
}

// CANVAS 3: 2D Tactical Radar Mini-Map
function drawTacticalRadar(ctx, w, h, players, pucks) {
  ctx.clearRect(0, 0, w, h);

  // Background Slate
  ctx.fillStyle = 'rgba(14, 14, 28, 0.9)';
  ctx.strokeStyle = 'rgba(255, 215, 0, 0.5)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  safeRoundRect(ctx, 4, 4, w - 8, h - 8, 8);
  ctx.fill();
  ctx.stroke();

  const centerX = w / 2;
  const centerY = h / 2;
  const scaleX = (w - 28) / ARENA.W;
  const scaleZ = (h - 28) / ARENA.H;

  // Grid Markings
  ctx.strokeStyle = 'rgba(255, 215, 0, 0.12)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(centerX, 8);
  ctx.lineTo(centerX, h - 8);
  ctx.moveTo(8, centerY);
  ctx.lineTo(w - 8, centerY);
  ctx.stroke();

  // Center Ring
  ctx.strokeStyle = 'rgba(0, 191, 255, 0.3)';
  ctx.beginPath();
  ctx.arc(centerX, centerY, 3.2 * scaleX, 0, Math.PI * 2);
  ctx.stroke();

  // Radar Sweeping Line (60 RPM)
  const sweepAngle = (performance.now() * 0.003) % (Math.PI * 2);
  ctx.strokeStyle = 'rgba(0, 255, 136, 0.35)';
  ctx.beginPath();
  ctx.moveTo(centerX, centerY);
  ctx.lineTo(centerX + Math.cos(sweepAngle) * (w / 2), centerY + Math.sin(sweepAngle) * (h / 2));
  ctx.stroke();

  // Goal Pockets
  ctx.fillStyle = 'rgba(0, 191, 255, 0.5)';
  ctx.fillRect(centerX - (GOAL_W / 2) * scaleX, 6, GOAL_W * scaleX, 4);
  ctx.fillStyle = 'rgba(255, 20, 147, 0.5)';
  ctx.fillRect(centerX - (GOAL_W / 2) * scaleX, h - 10, GOAL_W * scaleX, 4);

  // Target Pucks
  pucks.forEach(pk => {
    if (!pk.alive) return;
    const px = centerX + pk.x * scaleX;
    const pz = centerY + pk.z * scaleZ;
    ctx.fillStyle = pk.curving ? '#00bfff' : '#ff3355';
    ctx.beginPath();
    ctx.arc(px, pz, 3.2, 0, Math.PI * 2);
    ctx.fill();
  });

  // Players
  players.forEach((p, idx) => {
    const px = centerX + p.x * scaleX;
    const pz = centerY + p.z * scaleZ;

    ctx.fillStyle = idx === 0 ? COLORS.GOLD : COLORS.ELECTRIC_BLUE;
    ctx.beginPath();
    ctx.arc(px, pz, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Direction cone
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(px, pz);
    ctx.lineTo(px + Math.sin(p.angle) * 10, pz + Math.cos(p.angle) * 10);
    ctx.stroke();
  });

  // Header Title
  ctx.font = 'bold 9px "Orbitron", monospace';
  ctx.fillStyle = COLORS.GOLD;
  ctx.fillText('LIVE RADAR // 120Hz', 10, 16);
}

// CANVAS 4: Roof Co-Pilot ("Piko")
function drawPikoCoPilot(ctx, w, h, pikoState, timeSec) {
  ctx.clearRect(0, 0, w, h);

  // Card Panel
  ctx.fillStyle = 'rgba(12, 14, 26, 0.92)';
  ctx.strokeStyle = 'rgba(0, 191, 255, 0.4)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  safeRoundRect(ctx, 4, 4, w - 8, h - 8, 8);
  ctx.fill();
  ctx.stroke();

  const faceX = 36;
  const faceY = h / 2 + 2;

  // Antenna bobbing
  const bobY = Math.sin(timeSec * 5) * 3;
  ctx.strokeStyle = '#00BFFF';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(faceX, faceY - 18);
  ctx.lineTo(faceX + 6, faceY - 30 + bobY);
  ctx.stroke();

  // Antenna LED tip
  ctx.fillStyle = pikoState.mood === 'celebrate' ? '#FF1493' : '#FFD700';
  ctx.beginPath();
  ctx.arc(faceX + 6, faceY - 30 + bobY, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Robot Head Helmet
  ctx.fillStyle = '#0f2942';
  ctx.beginPath();
  ctx.arc(faceX, faceY, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#00BFFF';
  ctx.stroke();

  // Visor / Screen
  ctx.fillStyle = '#06101d';
  ctx.beginPath();
  safeRoundRect(ctx, faceX - 13, faceY - 8, 26, 16, 4);
  ctx.fill();

  // Eyes (Animated blinking & emotion)
  const isBlink = Math.sin(timeSec * 3) > 0.92;
  ctx.fillStyle = pikoState.mood === 'celebrate' ? '#FF1493' : '#00ffff';

  if (isBlink) {
    ctx.fillRect(faceX - 9, faceY, 6, 2);
    ctx.fillRect(faceX + 3, faceY, 6, 2);
  } else if (pikoState.mood === 'celebrate') {
    // Happy arch eyes
    ctx.beginPath();
    ctx.arc(faceX - 6, faceY - 1, 3.5, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(faceX + 6, faceY - 1, 3.5, Math.PI, 0);
    ctx.stroke();
  } else {
    // Normal glowing ocular nodes
    ctx.beginPath();
    ctx.arc(faceX - 6, faceY, 2.8, 0, Math.PI * 2);
    ctx.arc(faceX + 6, faceY, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Header Title
  ctx.font = 'bold 9px "Orbitron", monospace';
  ctx.fillStyle = '#00BFFF';
  ctx.fillText('PIKO // CO-PILOT', 10, 16);

  // Dynamic Speech Bubble
  ctx.fillStyle = '#e8f0fe';
  ctx.font = 'bold 10px "Share Tech Mono", monospace';
  const textX = 66;
  ctx.fillText(pikoState.message || 'SYSTEMS NOMINAL', textX, faceY - 4);

  ctx.fillStyle = '#88a0c0';
  ctx.font = '8px monospace';
  ctx.fillText(pikoState.subtext || 'VELOCE-24 ACTIVE', textX, faceY + 10);
}

// CANVAS 5: Telemetry Waveforms (Speed & Magnus Spin Graph)
function drawTelemetryWaveform(ctx, w, h, speedHistory, spinHistory, curSpeed, curSpin) {
  ctx.clearRect(0, 0, w, h);

  // Background
  ctx.fillStyle = 'rgba(12, 14, 26, 0.92)';
  ctx.strokeStyle = 'rgba(0, 255, 136, 0.4)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  safeRoundRect(ctx, 4, 4, w - 8, h - 8, 8);
  ctx.fill();
  ctx.stroke();

  // Title & Numerical Displays
  ctx.font = 'bold 9px "Orbitron", monospace';
  ctx.fillStyle = '#00ff88';
  ctx.fillText('TELEMETRY // STREAM', 10, 16);

  ctx.font = 'bold 9px "Share Tech Mono", monospace';
  ctx.fillStyle = COLORS.GOLD;
  ctx.fillText(`SPD: ${Math.round(curSpeed)} km/h`, w - 140, 16);

  ctx.fillStyle = COLORS.NEON_PINK;
  ctx.fillText(`SPIN: ${Math.round(curSpin * 10)} RPM`, w - 74, 16);

  // Graph Area
  const gx = 10;
  const gy = 24;
  const gw = w - 20;
  const gh = h - 32;

  // Grid Lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(gx, gy + gh / 2);
  ctx.lineTo(gx + gw, gy + gh / 2);
  ctx.stroke();

  // Trace 1: Speed Waveform (Gold)
  if (speedHistory.length > 1) {
    ctx.strokeStyle = COLORS.GOLD;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    speedHistory.forEach((spd, i) => {
      const px = gx + (i / (speedHistory.length - 1)) * gw;
      const py = gy + gh - (spd / 85) * (gh - 4);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }

  // Trace 2: Magnus Spin Waveform (Neon Pink)
  if (spinHistory.length > 1) {
    ctx.strokeStyle = COLORS.NEON_PINK;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    spinHistory.forEach((spn, i) => {
      const px = gx + (i / (spinHistory.length - 1)) * gw;
      const py = gy + gh / 2 - (spn / 40) * (gh / 2.5);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }
}

// ═══════════════════════════════════════════════════════════════
// CR80 PVC HOLOGRAPHIC BADGE
// ═══════════════════════════════════════════════════════════════
function CR80PlayerBadge({ player, stats, stageName, onClose }) {
  const cardRef = useRef(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const handleMouseMove = useCallback((e) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: y * -24, y: x * 24 });
  }, []);

  const handleMouseLeave = useCallback(() => setTilt({ x: 0, y: 0 }), []);

  const handleExportPNG = useCallback(() => {
    // Exact CR80 standard credit card resolution (85.60 × 53.98 mm @ 300 DPI = 1011 × 638 px)
    const cvs = document.createElement('canvas');
    cvs.width = 1011;
    cvs.height = 638;
    const c = cvs.getContext('2d');

    // Gradient Background
    const bg = c.createLinearGradient(0, 0, cvs.width, cvs.height);
    bg.addColorStop(0, '#101026');
    bg.addColorStop(0.5, '#1e1c3e');
    bg.addColorStop(1, '#0e2646');
    c.fillStyle = bg;
    c.fillRect(0, 0, cvs.width, cvs.height);

    // Gold Foil Outer Border
    c.strokeStyle = '#FFD700';
    c.lineWidth = 8;
    c.strokeRect(16, 16, cvs.width - 32, cvs.height - 32);

    // Rainbow Holographic Band
    const holo = c.createLinearGradient(0, 0, cvs.width, 0);
    holo.addColorStop(0, 'rgba(255, 215, 0, 0.25)');
    holo.addColorStop(0.25, 'rgba(255, 20, 147, 0.4)');
    holo.addColorStop(0.5, 'rgba(0, 191, 255, 0.4)');
    holo.addColorStop(0.75, 'rgba(0, 255, 136, 0.3)');
    holo.addColorStop(1, 'rgba(255, 215, 0, 0.25)');
    c.fillStyle = holo;
    c.fillRect(16, 120, cvs.width - 32, 70);

    // Typography
    c.fillStyle = '#FFD700';
    c.font = '900 44px "Orbitron", sans-serif';
    c.fillText('GRANITE STRIKERS // 120Hz', 48, 80);

    c.fillStyle = '#ffffff';
    c.font = 'bold 22px "Share Tech Mono", monospace';
    c.fillText('OFFICIAL COMPETITOR LICENSE // CR80 PVC', 48, 162);

    c.fillStyle = '#FFD700';
    c.font = '900 56px "Orbitron", sans-serif';
    c.fillText('HOT WHEELS DIMACHINNI VELOCE #24', 48, 260);

    c.fillStyle = '#FF1493';
    c.font = 'bold 28px "Orbitron", sans-serif';
    c.fillText(`PILOT: PLAYER ${player.id}  •  HW GRFX GOLD EDITION`, 48, 310);

    c.fillStyle = '#e0e0e0';
    c.font = 'bold 24px "Share Tech Mono", monospace';
    c.fillText(`FINAL SCORE: ${player.score}  |  MAX COMBO: ${player.combo}x`, 48, 380);
    c.fillText(`PEAK VELOCITY: ${stats.peakSpeed} km/h  |  MAX SPIN: ${stats.peakSpin} RPM`, 48, 420);
    c.fillText(`CIRCUIT: ${stageName.toUpperCase()}  |  SPEC: 120Hz DUAL SUB-STEP`, 48, 460);

    // Giant Watermark #24
    c.fillStyle = 'rgba(255, 20, 147, 0.22)';
    c.font = '900 220px "Orbitron", sans-serif';
    c.textAlign = 'right';
    c.fillText('#24', cvs.width - 48, 560);

    const a = document.createElement('a');
    a.download = `GraniteStrikers-Player${player.id}-CR80Badge.png`;
    a.href = cvs.toDataURL('image/png');
    a.click();
  }, [player, stats, stageName]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
      onClick={onClose}
    >
      <div className="relative max-w-md w-full" onClick={e => e.stopPropagation()}>
        {/* Tiltable CR80 Badge */}
        <div
          ref={cardRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          className="w-full aspect-[1.586/1] rounded-2xl p-6 relative cursor-pointer shadow-2xl transition-transform duration-100 ease-out"
          style={{
            transform: `perspective(1000px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
            background: 'linear-gradient(135deg, #101026 0%, #1c1c3c 50%, #0d284a 100%)',
            border: '2px solid #FFD700',
            boxShadow: '0 0 25px rgba(255, 215, 0, 0.3), inset 0 0 15px rgba(255, 20, 147, 0.2)',
          }}
        >
          {/* Holographic Refraction Ribbon */}
          <div
            className="absolute top-12 left-0 right-0 h-10 pointer-events-none opacity-40"
            style={{
              background: 'linear-gradient(90deg, #FFD700 0%, #FF1493 25%, #00BFFF 50%, #00ff88 75%, #FFD700 100%)',
            }}
          />

          <div className="relative z-10">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black tracking-widest text-glow-gold" style={{ color: COLORS.GOLD }}>
                GRANITE STRIKERS 120Hz
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-pink-500/20 text-pink-400 border border-pink-500/40">
                CR80 PVC
              </span>
            </div>

            <div className="mt-6">
              <div className="text-[10px] font-mono text-gray-400">OFFICIAL VEHICLE LICENSE</div>
              <div className="text-xl font-black text-glow-gold leading-tight" style={{ color: COLORS.GOLD }}>
                DIMACHINNI VELOCE #24
              </div>
              <div className="text-xs font-bold text-pink-400 mt-0.5">
                PLAYER {player.id} • HW GRFX
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 text-[11px] font-mono text-gray-300">
              <div>SCORE: <span className="font-bold text-yellow-300">{player.score}</span></div>
              <div>PEAK SPD: <span className="font-bold text-yellow-300">{stats.peakSpeed} km/h</span></div>
              <div>MAX COMBO: <span className="font-bold text-pink-400">{player.combo}x</span></div>
              <div>MAX SPIN: <span className="font-bold text-cyan-400">{stats.peakSpin} RPM</span></div>
            </div>

            <div className="mt-3 text-[9px] font-mono text-gray-500">
              STAGE: {stageName} • 120Hz SUB-STEP REAL-TIME
            </div>
          </div>

          {/* Large Watermark #24 */}
          <div
            className="absolute bottom-2 right-4 text-7xl font-black opacity-15 pointer-events-none select-none"
            style={{ color: COLORS.NEON_PINK }}
          >
            #24
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-4 flex gap-3">
          <button
            onClick={handleExportPNG}
            className="flex-1 py-3 px-4 rounded-xl font-black text-xs flex items-center justify-center gap-2 transition-all hover:scale-[1.02]"
            style={{ background: COLORS.GOLD, color: '#000' }}
          >
            <Download size={16} /> EXPORT CR80 PNG
          </button>
          <button
            onClick={onClose}
            className="py-3 px-6 rounded-xl font-bold text-xs border transition-all hover:bg-white/10"
            style={{ borderColor: COLORS.GOLD, color: COLORS.GOLD }}
          >
            CLOSE
          </button>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// 🎬 21s REAL-VIDEO SIMULATION CHOREOGRAPHER
// ═══════════════════════════════════════════════════════════════
// Reconstructs all 4 flicks from real 21-second action clip:
// Flick 1 @ 0:03, Flick 2 @ 0:08, Flick 3 @ 0:12, Flick 4 @ 0:17
const VIDEO_SIM_FLICKS = [
  {
    time: 3.0,
    label: 'FLICK 1 // 0:03',
    title: 'Center Kinetic Strike',
    desc: 'Veloce-24 surges from midfield, unleashing a 78 km/h direct center-mass strike into Puck Alpha.',
    carPos: { x: 0, z: 2.2 },
    carVel: { vx: 0, vz: -34 },
    puckIdx: 0,
    puckImpulse: { vx: 0, vz: -52, spin: 4 },
  },
  {
    time: 8.0,
    label: 'FLICK 2 // 0:08',
    title: 'East Granite Bank Ricochet',
    desc: 'High-speed angled bank shot off the eastern granite rail with heavy grazing Magnus spin.',
    carPos: { x: 4.8, z: -1.2 },
    carVel: { vx: 28, vz: 14 },
    puckIdx: 2,
    puckImpulse: { vx: -42, vz: 36, spin: -28 },
  },
  {
    time: 12.0,
    label: 'FLICK 3 // 0:12',
    title: 'Warp Ring Curve Shot',
    desc: 'Ultra-high RPM Magnus curve shot passing directly through the blue warp vortex.',
    carPos: { x: -3.6, z: 3.0 },
    carVel: { vx: 22, vz: -26 },
    puckIdx: 1,
    puckImpulse: { vx: 38, vz: -48, spin: 36 },
  },
  {
    time: 17.0,
    label: 'FLICK 4 // 0:17',
    title: '82 km/h Overdrive Goal',
    desc: 'Full kinetic boost overload! Strikes the final puck at terminal velocity into the northern pocket!',
    carPos: { x: 0.5, z: 1.5 },
    carVel: { vx: -2, vz: -42 },
    puckIdx: 0,
    puckImpulse: { vx: -1.5, vz: -68, spin: 6 },
  },
];

// ═══════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════
export default function App() {
  const containerRef = useRef(null);
  const hudCanvasRef = useRef(null);
  const radarCanvasRef = useRef(null);
  const pikoCanvasRef = useRef(null);
  const telemCanvasRef = useRef(null);

  const sceneDataRef = useRef(null);
  const audioRef = useRef(null);
  const keysRef = useRef({});
  const broadcastRef = useRef(null);
  const animFrameRef = useRef(null);

  // Core Game State Ref (Mutable for 120Hz Loop)
  const gameRef = useRef({
    players: [],
    pucks: [],
    puckMeshWrappers: [],
    mode: 'menu', // 'menu' | 'playing' | 'goal' | 'gameover' | 'video_sim'
    simTime: 0,
    simPlaying: true,
    lastFlickExecuted: -1,
    shakeTimer: 0,
    goalTimer: 0,
    speedHistory: [],
    spinHistory: [],
    hitsFeedback: [],
    peakSpeed: 0,
    peakSpin: 0,
    pikoMood: 'idle',
    pikoMsg: 'SYSTEMS READY',
    pikoSub: 'VELOCE-24 ARMED',
  });

  // UI Reactive States
  const [currentMode, setCurrentMode] = useState('menu');
  const [stageId, setStageId] = useState(1);
  const [playerCount, setPlayerCount] = useState(1);
  const [scores, setScores] = useState([0, 0]);
  const [speeds, setSpeeds] = useState([0, 0]);
  const [combos, setCombos] = useState([0, 0]);
  const [muted, setMuted] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showBadge, setShowBadge] = useState(null);
  const [simTimeline, setSimTimeline] = useState(0);
  const [simIsPlaying, setSimIsPlaying] = useState(true);
  const [roomCode, setRoomCode] = useState('');
  const [peerConnected, setPeerConnected] = useState(false);
  const [enableTouchControls, setEnableTouchControls] = useState(false);

  // Initialize Web Audio
  useEffect(() => {
    audioRef.current = new AudioEngine();
    return () => audioRef.current?.destroy();
  }, []);

  // Keyboard Event Listeners
  useEffect(() => {
    const handleKeyDown = (e) => {
      keysRef.current[e.code] = true;
      if (!audioRef.current?.ctx) {
        audioRef.current?.init();
      }
    };
    const handleKeyUp = (e) => {
      keysRef.current[e.code] = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Cross-Tab BroadcastChannel Handling
  useEffect(() => {
    if (!roomCode || typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(`granite-strikers-${roomCode}`);
    broadcastRef.current = channel;

    channel.onmessage = (event) => {
      const data = event.data;
      if (data.type === 'peer_join') {
        setPeerConnected(true);
        channel.postMessage({ type: 'host_ack' });
      } else if (data.type === 'host_ack') {
        setPeerConnected(true);
      } else if (data.type === 'guest_input') {
        const p2 = gameRef.current.players[1];
        if (p2) {
          p2.inputX = data.inputX;
          p2.inputZ = data.inputZ;
          if (data.boosting) {
            p2.boosting = true;
            p2.boostTimer = 0.35;
          }
        }
      }
    };

    channel.postMessage({ type: 'peer_join' });

    return () => {
      if (broadcastRef.current === channel) broadcastRef.current = null;
      channel.close();
    };
  }, [roomCode]);

  // Start Gameplay Action
  const handleStartGame = useCallback((numPlayers = 1) => {
    audioRef.current?.init();
    setPlayerCount(numPlayers);

    const g = gameRef.current;
    g.mode = 'playing';
    g.players = [createPlayerState(1, 0, 5.5, COLORS.GOLD)];
    if (numPlayers >= 2) {
      g.players.push(createPlayerState(2, 0, -5.5, COLORS.ELECTRIC_BLUE));
    }
    g.pucks = initializePucks();
    g.speedHistory = [];
    g.spinHistory = [];
    g.hitsFeedback = [];
    g.shakeTimer = 0;
    g.goalTimer = 0;
    g.peakSpeed = 0;
    g.peakSpin = 0;
    g.pikoMood = 'excited';
    g.pikoMsg = 'ENGINES ROARING!';
    g.pikoSub = 'VELOCE OVERDRIVE';

    setScores([0, 0]);
    setCombos([0, 0]);
    setCurrentMode('playing');

    // Spawn Puck 3D Meshes in Scene
    const sData = sceneDataRef.current;
    if (sData) {
      // Remove old meshes
      g.puckMeshWrappers.forEach(w => sData.puckGroup.remove(w.group));
      g.puckMeshWrappers = g.pucks.map(() => {
        const wrap = sData.createPuckMesh();
        sData.puckGroup.add(wrap.group);
        return wrap;
      });
    }
  }, []);

  // Launch 21s Real-Video Simulation Mode
  const handleStartVideoSim = useCallback(() => {
    audioRef.current?.init();
    const g = gameRef.current;
    g.mode = 'video_sim';
    g.simTime = 0;
    g.simPlaying = true;
    g.lastFlickExecuted = -1;
    g.players = [createPlayerState(1, 0, 5.0, COLORS.GOLD)];
    g.pucks = initializePucks();
    g.pikoMood = 'celebrate';
    g.pikoMsg = '🎬 21s SIM ACTIVE';
    g.pikoSub = 'RECONSTRUCTING 4 FLICKS';

    setSimTimeline(0);
    setSimIsPlaying(true);
    setCurrentMode('video_sim');

    const sData = sceneDataRef.current;
    if (sData) {
      g.puckMeshWrappers.forEach(w => sData.puckGroup.remove(w.group));
      g.puckMeshWrappers = g.pucks.map(() => {
        const wrap = sData.createPuckMesh();
        sData.puckGroup.add(wrap.group);
        return wrap;
      });
    }
  }, []);

  // Hit Feedback Callback
  const handleHitFeedback = useCallback((puck, type, force, playerId) => {
    const sData = sceneDataRef.current;
    if (sData) {
      const r = type === 'KINETIC' ? 1.0 : 0.0;
      const g = type === 'KINETIC' ? 0.08 : 0.75;
      const b = 1.0;
      sData.emitParticles(puck.x, puck.z, r, g, b, 24, 1.2);
    }

    const g = gameRef.current;
    g.shakeTimer = 0.22;

    if (Math.abs(puck.spin * 10) > g.peakSpin) {
      g.peakSpin = Math.round(Math.abs(puck.spin * 10));
    }

    // Add HUD floater
    if (sData && sData.camera) {
      const v3 = new THREE.Vector3(puck.x, 0.4, puck.z);
      v3.project(sData.camera);
      const w = window.innerWidth;
      const h = window.innerHeight;
      const sx = (v3.x * 0.5 + 0.5) * w;
      const sy = (-v3.y * 0.5 + 0.5) * h;

      g.hitsFeedback.push({
        sx,
        sy,
        type,
        score: type === 'KINETIC' ? 150 : 75,
        life: 1.0,
      });

      // Update Piko speech
      g.pikoMood = 'celebrate';
      g.pikoMsg = type === 'KINETIC' ? '💥 KINETIC SMASH!' : '🌀 MAGNUS CURVE!';
      g.pikoSub = `FORCE: ${Math.round(force)} N`;
    }
  }, []);

  // Setup Three.js Scene ONCE on mount
  useEffect(() => {
    if (!containerRef.current) return;

    const sData = buildScene(containerRef.current, stageId);
    const sceneData = sData;
    sceneDataRef.current = sData;

    // Initialize 3D preview meshes for menu background
    const initG = gameRef.current;
    if (initG.pucks.length === 0) {
      initG.players = [createPlayerState(1, 0, 5.5, COLORS.GOLD)];
      initG.pucks = initializePucks();
      initG.puckMeshWrappers = initG.pucks.map(() => {
        const wrap = sData.createPuckMesh();
        sData.puckGroup.add(wrap.group);
        return wrap;
      });
    }

    const hudCanvas = hudCanvasRef.current;
    const hudCtx = hudCanvas?.getContext('2d');

    const radarCanvas = radarCanvasRef.current;
    const radarCtx = radarCanvas?.getContext('2d');

    const pikoCanvas = pikoCanvasRef.current;
    const pikoCtx = pikoCanvas?.getContext('2d');

    const telemCanvas = telemCanvasRef.current;
    const telemCtx = telemCanvas?.getContext('2d');

    let lastTimestamp = performance.now();
    let frameCounter = 0;

    const camPos = new THREE.Vector3(0, 24, 20);
    const camTarget = new THREE.Vector3(0, 0, 0);

    // Main 120Hz Loop
    function runGameLoop(now) {
      animFrameRef.current = requestAnimationFrame(runGameLoop);
      const dt = Math.min((now - lastTimestamp) / 1000, 0.05);
      lastTimestamp = now;
      frameCounter++;

      const g = gameRef.current;
      const stage = STAGES[stageId] || STAGES[1];

      // ─── 1. VIDEO SIMULATION REPLAY MODE ───
      if (g.mode === 'video_sim') {
        if (g.simPlaying) {
          g.simTime += dt;
          if (g.simTime > 21.0) {
            g.simTime = 0;
            g.lastFlickExecuted = -1;
          }
          if (frameCounter % 6 === 0) {
            setSimTimeline(g.simTime);
          }
        }

        // Trigger choreographed flick keyframes
        VIDEO_SIM_FLICKS.forEach((flick, idx) => {
          if (g.simTime >= flick.time && g.lastFlickExecuted < idx) {
            g.lastFlickExecuted = idx;
            const p1 = g.players[0];
            if (p1) {
              p1.x = flick.carPos.x;
              p1.z = flick.carPos.z;
              p1.vx = flick.carVel.vx;
              p1.vz = flick.carVel.vz;
            }
            const targetPuck = g.pucks[flick.puckIdx];
            if (targetPuck) {
              targetPuck.vx = flick.puckImpulse.vx;
              targetPuck.vz = flick.puckImpulse.vz;
              targetPuck.spin = flick.puckImpulse.spin;
              targetPuck.flashTimer = 0.4;
            }
            audioRef.current?.playKineticStrike(75);
            sData.emitParticles(flick.carPos.x, flick.carPos.z, 1.0, 0.1, 0.6, 35, 1.4);
            g.shakeTimer = 0.28;
            g.pikoMsg = flick.title.toUpperCase();
            g.pikoSub = flick.label;
          }
        });

        // Run physics in sim
        step120HzPhysics(g.players, g.pucks, audioRef.current, stage, handleHitFeedback);
      }

      // ─── 2. ACTIVE GAMEPLAY MODE ───
      if (g.mode === 'playing') {
        // Read Player 1 Input (WASD or Touch)
        const keys = keysRef.current;
        const p1 = g.players[0];
        if (p1) {
          p1.inputX = (keys['KeyD'] ? 1 : 0) - (keys['KeyA'] ? 1 : 0);
          p1.inputZ = (keys['KeyS'] ? 1 : 0) - (keys['KeyW'] ? 1 : 0);

          if (keys['Space'] && now - p1.lastBoost > BOOST_CD) {
            p1.boosting = true;
            p1.boostTimer = 0.35;
            p1.lastBoost = now;
            audioRef.current?.playBoost();
            sData.emitParticles(p1.x, p1.z, 0.0, 0.8, 1.0, 20);
          }
        }

        // Read Player 2 Input (Arrows)
        const p2 = g.players[1];
        if (p2) {
          p2.inputX = (keys['ArrowRight'] ? 1 : 0) - (keys['ArrowLeft'] ? 1 : 0);
          p2.inputZ = (keys['ArrowDown'] ? 1 : 0) - (keys['ArrowUp'] ? 1 : 0);

          if (keys['Enter'] && now - p2.lastBoost > BOOST_CD) {
            p2.boosting = true;
            p2.boostTimer = 0.35;
            p2.lastBoost = now;
            audioRef.current?.playBoost();
          }
        }

        // Run 120Hz Sub-Stepped Physics
        step120HzPhysics(g.players, g.pucks, audioRef.current, stage, handleHitFeedback);

        // Update Boost Timers
        g.players.forEach(p => {
          if (p.boostTimer > 0) {
            p.boostTimer -= dt;
          } else {
            p.boosting = false;
          }
        });

        // Check Goals
        g.pucks.forEach(pk => {
          if (pk.scored && !pk.alive) {
            const scoredNorth = pk.z < 0;
            if (scoredNorth) {
              if (g.players[0]) g.players[0].score++;
            } else {
              if (g.players[1]) g.players[1].score++;
              else if (g.players[0]) g.players[0].score++;
            }

            audioRef.current?.playGoal();
            sData.emitParticles(pk.x, pk.z, 0.0, 1.0, 0.5, 50, 1.6);
            g.shakeTimer = 0.45;
            pk.scored = false;

            // Delayed respawn
            setTimeout(() => {
              pk.x = (Math.random() - 0.5) * 12;
              pk.z = (Math.random() - 0.5) * 8;
              pk.vx = 0;
              pk.vz = 0;
              pk.spin = 0;
              pk.alive = true;
            }, 1200);

            setScores(g.players.map(p => p.score));

            if (g.players.some(p => p.score >= MAX_SCORE)) {
              g.mode = 'gameover';
              setCurrentMode('gameover');
            } else {
              g.mode = 'goal';
              g.goalTimer = 1.8;
              setCurrentMode('goal');
            }
          }
        });

        // Peak speed tracker
        if (p1 && p1.speed > g.peakSpeed) {
          g.peakSpeed = Math.round(p1.speed);
        }

        // Telemetry Sampling (Every 2 frames = 60Hz logging)
        if (frameCounter % 2 === 0) {
          g.speedHistory.push(p1?.speed || 0);
          if (g.speedHistory.length > 70) g.speedHistory.shift();

          const activePuck = g.pucks[0];
          g.spinHistory.push(activePuck?.spin || 0);
          if (g.spinHistory.length > 70) g.spinHistory.shift();
        }

        // Update Audio Synthesizer
        audioRef.current?.updateEngine(p1?.speed || 0, p1?.boosting || false);

        // React State Sync (Every 6 frames to keep DOM fast)
        if (frameCounter % 6 === 0) {
          setSpeeds(g.players.map(p => Math.round(p.speed)));
          setCombos(g.players.map(p => p.combo));
        }

        // Broadcast State to Peer if in Room
        if (broadcastRef.current && p1 && frameCounter % 3 === 0) {
          broadcastRef.current.postMessage({
            type: 'guest_input',
            inputX: p1.inputX,
            inputZ: p1.inputZ,
            boosting: p1.boosting,
          });
        }
      }

      // Goal Celebration Transition
      if (g.mode === 'goal') {
        g.goalTimer -= dt;
        if (g.goalTimer <= 0) {
          g.mode = 'playing';
          setCurrentMode('playing');
        }
      }

      // Screen Shake Decay
      if (g.shakeTimer > 0) g.shakeTimer -= dt;

      // Update Floating Hit Feedback Life
      g.hitsFeedback.forEach(f => { f.life -= dt * 1.8; });
      g.hitsFeedback = g.hitsFeedback.filter(f => f.life > 0);

      // ─── 3. UPDATE 3D WORLD ───
      // Car 1 (Gold #24 Veloce)
      if (g.players[0]) {
        const p1 = g.players[0];
        sData.car1Data.group.position.set(p1.x, 0, p1.z);
        sData.car1Data.group.rotation.y = p1.angle;

        // Core Pulse
        sData.car1Data.coreGroup.rotation.y += dt * 8;
        sData.car1Data.coreGroup.rotation.x += dt * 4;
        const pulse = 1.0 + Math.sin(now * 0.012) * 0.4 + (p1.boosting ? 1.0 : 0);
        sData.car1Data.coreLight.intensity = pulse;

        // Underglow & Exhaust flames when boosting
        sData.car1Data.underglow.material.opacity = p1.boosting ? 0.9 : 0.45;
        if (p1.boosting && frameCounter % 2 === 0) {
          sData.emitParticles(p1.x, p1.z + 0.9, 0.0, 0.8, 1.0, 3, 0.8);
        }

        // Wheel Rotation
        sData.car1Data.wheelMeshes.forEach(w => {
          w.children[0].rotation.x += p1.speed * dt * 0.8;
        });
      }

      // Car 2 (Cyan Rival)
      if (g.players[1]) {
        const p2 = g.players[1];
        sData.car2Data.group.visible = true;
        sData.car2Data.group.position.set(p2.x, 0, p2.z);
        sData.car2Data.group.rotation.y = p2.angle;
      } else {
        sData.car2Data.group.visible = false;
      }

      // Puck 3D Meshes & Spin
      g.pucks.forEach((pk, i) => {
        const wrapper = g.puckMeshWrappers[i];
        if (wrapper) {
          wrapper.group.visible = pk.alive;
          if (pk.alive) {
            wrapper.group.position.set(pk.x, 0, pk.z);
            wrapper.group.rotation.y += pk.spin * dt;
            wrapper.mat.emissiveIntensity = pk.flashTimer > 0 ? 1.8 : 0.4;
          }
        }
      });

      // Warp Ring Oscillation
      sData.warpRing.rotation.z += dt * 0.6;
      sData.warpRing.material.opacity = 0.45 + Math.sin(now * 0.003) * 0.2;

      // Dynamic Camera
      if (g.players[0] && g.mode !== 'menu') {
        const p1 = g.players[0];
        camTarget.set(p1.x * 0.35, 0, p1.z * 0.35);
        camPos.lerp(new THREE.Vector3(camTarget.x, 22, camTarget.z + 17), 0.04);
        sData.camera.position.copy(camPos);
        sData.camera.lookAt(camTarget);

        if (g.shakeTimer > 0) {
          sData.camera.position.x += (Math.random() - 0.5) * g.shakeTimer * 3.5;
          sData.camera.position.y += (Math.random() - 0.5) * g.shakeTimer * 2.0;
        }
      } else if (g.mode === 'menu') {
        const t = now * 0.00035;
        camPos.set(Math.sin(t) * 16, 18 + Math.sin(t * 1.5) * 2, Math.cos(t) * 16 + 2);
        camTarget.set(0, 0, 0);
        sData.camera.position.copy(camPos);
        sData.camera.lookAt(camTarget);
      }

      // Update 3D Particles
      sData.updateParticles(dt);

      // Render Three.js Scene
      sData.renderer.render(sData.scene, sData.camera);

      // ─── 4. RENDER 2D CANVASES ───
      // Find nearest puck for lock-on reticle
      let nearestPuck = null;
      let minDist = Infinity;
      if (g.players[0]) {
        g.pucks.forEach(pk => {
          if (!pk.alive) return;
          const d = Math.hypot(pk.x - g.players[0].x, pk.z - g.players[0].z);
          if (d < minDist) {
            minDist = d;
            nearestPuck = pk;
          }
        });
      }

      // Canvas 2: Speedlines & Lock-on HUD
      if (hudCtx && hudCanvas) {
        drawAnimeSpeedlinesAndHUD(
          hudCtx,
          hudCanvas.width,
          hudCanvas.height,
          g.players[0],
          nearestPuck,
          sData.camera,
          g.hitsFeedback
        );
      }

      // Canvas 3: Tactical Radar
      const curRadar = radarCanvasRef.current;
      if (curRadar) {
        const rCtx = curRadar.getContext('2d');
        if (rCtx) drawTacticalRadar(rCtx, curRadar.width, curRadar.height, g.players, g.pucks);
      }

      // Canvas 4: Co-Pilot Piko
      const curPiko = pikoCanvasRef.current;
      if (curPiko) {
        const pCtx = curPiko.getContext('2d');
        if (pCtx) {
          drawPikoCoPilot(
            pCtx,
            curPiko.width,
            curPiko.height,
            { mood: g.pikoMood, message: g.pikoMsg, subtext: g.pikoSub },
            now * 0.001
          );
        }
      }

      // Canvas 5: Telemetry Waveforms
      const curTelem = telemCanvasRef.current;
      if (curTelem) {
        const tCtx = curTelem.getContext('2d');
        if (tCtx) {
          drawTelemetryWaveform(
            tCtx,
            curTelem.width,
            curTelem.height,
            g.speedHistory,
            g.spinHistory,
            g.players[0]?.speed || 0,
            nearestPuck?.spin || 0
          );
        }
      }
    }

    // Handle Window Resizing
    function handleResize() {
      const w = containerRef.current?.clientWidth || window.innerWidth;
      const h = containerRef.current?.clientHeight || window.innerHeight;

      sceneData.camera.aspect = w / h;
      sceneData.camera.updateProjectionMatrix();
      sceneData.renderer.setSize(w, h);

      if (hudCanvasRef.current) {
        hudCanvasRef.current.width = w;
        hudCanvasRef.current.height = h;
      }
    }

    window.addEventListener('resize', handleResize);
    handleResize();

    animFrameRef.current = requestAnimationFrame(runGameLoop);

    return () => {
      cancelAnimationFrame(animFrameRef.current);
      window.removeEventListener('resize', handleResize);
      sceneData.renderer.dispose();
      if (containerRef.current && sceneData.renderer.domElement) {
        containerRef.current.removeChild(sceneData.renderer.domElement);
      }
    };
  }, [stageId]); // Rebuild only when stage theme is changed

  // Sound toggle
  const handleToggleSound = useCallback(() => {
    setMuted(prev => {
      const next = !prev;
      audioRef.current?.setMuted(next);
      return next;
    });
  }, []);

  // Room Code Generator
  const handleCreateRoom = useCallback(() => {
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
    setRoomCode(code);
    handleStartGame(2);
  }, [handleStartGame]);

  // Jump to specific flick in Video Sim
  const handleJumpToFlick = useCallback((flickTime) => {
    const g = gameRef.current;
    g.simTime = flickTime;
    g.lastFlickExecuted = -1;
    setSimTimeline(flickTime);
  }, []);

  // Touch Virtual Joystick Handler
  const handleTouchStick = useCallback((e) => {
    const p1 = gameRef.current.players[0];
    if (!p1) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const touch = e.touches[0];
    if (!touch) return;
    const nx = (touch.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const nz = (touch.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    p1.inputX = Math.max(-1, Math.min(1, nx));
    p1.inputZ = Math.max(-1, Math.min(1, nz));
  }, []);

  const handleTouchEnd = useCallback(() => {
    const p1 = gameRef.current.players[0];
    if (p1) {
      p1.inputX = 0;
      p1.inputZ = 0;
    }
  }, []);

  const handleTouchBoost = useCallback(() => {
    const p1 = gameRef.current.players[0];
    if (p1 && performance.now() - p1.lastBoost > BOOST_CD) {
      p1.boosting = true;
      p1.boostTimer = 0.35;
      p1.lastBoost = performance.now();
      audioRef.current?.playBoost();
    }
  }, []);

  return (
    <div className="w-full h-full relative select-none overflow-hidden" style={{ background: COLORS.BG }}>
      {/* ─── CANVAS 1: 3D WebGL Arena ─── */}
      <div ref={containerRef} className="absolute inset-0 z-0" />

      {/* ─── CANVAS 2: Anime Speedlines & Lock-On HUD ─── */}
      <canvas ref={hudCanvasRef} className="absolute inset-0 z-10 pointer-events-none" />

      {/* ─── CANVAS 3: Dedicated 2D Tactical Radar ─── */}
      {(currentMode === 'playing' || currentMode === 'video_sim' || currentMode === 'goal') && (
        <div className="absolute top-16 right-4 z-20 pointer-events-none">
          <canvas ref={radarCanvasRef} width={180} height={120} className="rounded-xl shadow-lg" />
        </div>
      )}

      {/* ─── CANVAS 4: Dedicated 2D Roof Co-Pilot "Piko" ─── */}
      {(currentMode === 'playing' || currentMode === 'video_sim' || currentMode === 'goal') && (
        <div className="absolute top-16 left-4 z-20 pointer-events-none">
          <canvas ref={pikoCanvasRef} width={200} height={82} className="rounded-xl shadow-lg" />
        </div>
      )}

      {/* ─── CANVAS 5: Dedicated 2D Telemetry Waveforms ─── */}
      {(currentMode === 'playing' || currentMode === 'video_sim' || currentMode === 'goal') && (
        <div className="absolute bottom-4 left-4 z-20 pointer-events-none">
          <canvas ref={telemCanvasRef} width={220} height={86} className="rounded-xl shadow-lg" />
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════ */}
      {/* MAIN MENU OVERLAY */}
      {/* ═══════════════════════════════════════════════════════ */}
      {currentMode === 'menu' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm">
          <div className="max-w-lg w-full text-center relative z-10">
            {/* Header / Brand */}
            <div className="mb-2">
              <span className="text-[11px] font-black tracking-[0.35em] block mb-1 text-pink-500">
                🏎️ 120Hz THREE.JS VIRTUAL STUDIO
              </span>
              <h1 className="text-4xl sm:text-5xl font-black text-glow-gold tracking-tight leading-none" style={{ color: COLORS.GOLD }}>
                GRANITE STRIKERS
              </h1>
              <div className="text-sm font-bold tracking-[0.25em] mt-1 text-cyan-400">
                VELOCE-24 OVERDRIVE
              </div>
            </div>

            <p className="text-[11px] text-gray-400 max-w-sm mx-auto mb-6">
              Gold #24 Hot Wheels Dimachinni Veloce on Polished Granite.
              Center-mass kinetic strikes vs. grazing Magnus curve shots.
            </p>

            {/* Menu Buttons */}
            <div className="space-y-2.5 max-w-xs mx-auto">
              <button
                onClick={() => handleStartGame(1)}
                className="w-full py-3 px-6 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-3 transition-all hover:scale-105 shadow-lg"
                style={{ background: `linear-gradient(135deg, ${COLORS.GOLD}, #ff9900)`, color: '#000' }}
              >
                <Play size={18} /> SINGLE PLAYER (VS TARGETS)
              </button>

              <button
                onClick={() => handleStartGame(2)}
                className="w-full py-3 px-6 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-3 transition-all hover:scale-105 shadow-lg border border-cyan-400/40"
                style={{ background: 'linear-gradient(135deg, #00bfff, #0055aa)', color: '#fff' }}
              >
                <Users size={18} /> 2 PLAYERS (SAME SCREEN)
              </button>

              <button
                onClick={handleStartVideoSim}
                className="w-full py-3 px-6 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-3 transition-all hover:scale-105 shadow-lg border border-pink-500/50"
                style={{ background: 'linear-gradient(135deg, #FF1493, #880044)', color: '#fff' }}
              >
                <Film size={18} /> 🎬 21s REAL-VIDEO SIM
              </button>

              <button
                onClick={handleCreateRoom}
                className="w-full py-2.5 px-6 rounded-xl font-bold text-xs flex items-center justify-center gap-2 border transition-all hover:bg-white/5"
                style={{ borderColor: COLORS.GOLD, color: COLORS.GOLD }}
              >
                <Radio size={15} /> CROSS-TAB ROOM CODE
              </button>
            </div>

            {/* Controls Guide */}
            <div className="mt-6 flex justify-center gap-6 text-[10px] font-mono text-gray-400">
              <div><span className="text-yellow-400 font-bold">P1:</span> WASD + SPACE (Boost)</div>
              <div><span className="text-cyan-400 font-bold">P2:</span> ARROWS + ENTER</div>
            </div>

            {/* Stage Selector & Settings Toggle */}
            <div className="mt-4 flex items-center justify-center gap-3 text-xs">
              <button
                onClick={() => setShowSettings(s => !s)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-700 bg-gray-900/60 text-gray-300 hover:text-white"
              >
                <Settings size={14} /> CIRCUIT & SETTINGS
              </button>
              <button
                onClick={handleToggleSound}
                className="p-2 rounded-lg border border-gray-700 bg-gray-900/60 text-gray-300 hover:text-white"
              >
                {muted ? <VolumeX size={15} className="text-red-400" /> : <Volume2 size={15} className="text-green-400" />}
              </button>
            </div>

            {/* Settings Dropdown Drawer */}
            {showSettings && (
              <div className="mt-3 p-4 rounded-xl border border-yellow-500/30 bg-black/85 text-left text-xs max-w-sm mx-auto shadow-2xl">
                <div className="font-bold text-yellow-400 mb-2">GRANITE CIRCUIT SURFACE</div>
                <div className="grid grid-cols-3 gap-2 mb-3">
                  {Object.values(STAGES).map(stg => (
                    <button
                      key={stg.id}
                      onClick={() => setStageId(stg.id)}
                      className={`p-2 rounded-lg border text-center transition-all ${
                        stageId === stg.id ? 'border-yellow-400 bg-yellow-400/20 text-yellow-300' : 'border-gray-800 text-gray-400'
                      }`}
                    >
                      <div className="font-bold text-[10px]">{stg.name.split(' ')[0]}</div>
                      <div className="text-[8px] opacity-70">{stg.bounce}x BOUNCE</div>
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-gray-800">
                  <span className="text-gray-300">TOUCH CONTROLS</span>
                  <button
                    onClick={() => setEnableTouchControls(t => !t)}
                    className={`px-2.5 py-1 rounded text-[10px] font-bold ${
                      enableTouchControls ? 'bg-green-500/20 text-green-400' : 'bg-gray-800 text-gray-400'
                    }`}
                  >
                    {enableTouchControls ? 'ENABLED' : 'OFF'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════ */}
      {/* 🎬 21s REAL-VIDEO SIM CONTROLS BAR */}
      {/* ═══════════════════════════════════════════════════════ */}
      {currentMode === 'video_sim' && (
        <div className="absolute top-2 left-0 right-0 z-30 flex flex-col items-center px-4">
          <div className="glass-panel px-4 py-2.5 flex items-center gap-4 max-w-xl w-full border border-pink-500/40">
            <button
              onClick={() => {
                const g = gameRef.current;
                g.simPlaying = !g.simPlaying;
                setSimIsPlaying(g.simPlaying);
              }}
              className="p-2 rounded-lg bg-pink-500/20 text-pink-400 hover:bg-pink-500/30"
            >
              {simIsPlaying ? <Pause size={16} /> : <Play size={16} />}
            </button>

            {/* Timeline Bar */}
            <div className="flex-1 flex flex-col">
              <div className="flex justify-between text-[10px] font-mono mb-1">
                <span className="text-pink-400 font-bold">21s REAL-VIDEO SIMULATION</span>
                <span className="text-yellow-400 font-bold">{simTimeline.toFixed(1)}s / 21.0s</span>
              </div>
              <input
                type="range"
                min="0"
                max="21"
                step="0.1"
                value={simTimeline}
                onChange={e => handleJumpToFlick(parseFloat(e.target.value))}
                className="w-full accent-pink-500 cursor-pointer"
              />
            </div>

            {/* Flick Jump Buttons */}
            <div className="flex gap-1.5">
              {VIDEO_SIM_FLICKS.map((flk, i) => (
                <button
                  key={i}
                  onClick={() => handleJumpToFlick(flk.time)}
                  className="px-2 py-1 rounded text-[9px] font-mono font-bold bg-gray-800/80 hover:bg-pink-500/30 text-gray-300 hover:text-pink-400 border border-gray-700"
                >
                  {flk.time}s
                </button>
              ))}
            </div>

            <button
              onClick={() => setCurrentMode('menu')}
              className="p-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300"
            >
              <ArrowLeft size={16} />
            </button>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════ */}
      {/* IN-GAME HUD OVERLAYS */}
      {/* ═══════════════════════════════════════════════════════ */}
      {(currentMode === 'playing' || currentMode === 'goal') && (
        <>
          {/* Top Score Bar */}
          <div className="absolute top-3 left-0 right-0 z-20 flex items-center justify-between px-6 pointer-events-none">
            {/* P1 Score */}
            <div className="glass-panel px-4 py-2 flex items-center gap-3 border border-yellow-500/40 pointer-events-auto">
              <div className="w-3.5 h-3.5 rounded-full" style={{ background: COLORS.GOLD }} />
              <span className="text-2xl font-black" style={{ color: COLORS.GOLD }}>{scores[0]}</span>
              <span className="text-[10px] font-mono text-gray-400">P1 // VELOCE #24</span>
            </div>

            {/* Target Match Rule */}
            <div className="glass-panel px-4 py-1.5 text-center border border-yellow-500/20">
              <div className="text-[10px] font-bold text-yellow-400 tracking-wider">FIRST TO {MAX_SCORE} GOALS</div>
              <div className="text-[9px] font-mono text-gray-400">120Hz SUB-STEP REAL-TIME</div>
            </div>

            {/* P2 Score (If active) or Pilot Badge Button */}
            {playerCount >= 2 ? (
              <div className="glass-panel px-4 py-2 flex items-center gap-3 border border-cyan-500/40 pointer-events-auto">
                <span className="text-[10px] font-mono text-gray-400">P2 // RIVAL</span>
                <span className="text-2xl font-black" style={{ color: COLORS.ELECTRIC_BLUE }}>{scores[1]}</span>
                <div className="w-3.5 h-3.5 rounded-full" style={{ background: COLORS.ELECTRIC_BLUE }} />
              </div>
            ) : (
              <div className="flex gap-2 pointer-events-auto">
                <button
                  onClick={() => setShowBadge(gameRef.current.players[0])}
                  className="glass-panel px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 border border-yellow-500/40 hover:bg-yellow-400/10 text-yellow-300"
                >
                  <Gamepad2 size={14} /> CR80 BADGE
                </button>
                <button
                  onClick={handleToggleSound}
                  className="glass-panel p-2 border border-gray-700 text-gray-300 hover:text-white"
                >
                  {muted ? <VolumeX size={15} className="text-red-400" /> : <Volume2 size={15} className="text-green-400" />}
                </button>
              </div>
            )}
          </div>

          {/* Combo Multiplier Banner */}
          {combos[0] > 2 && (
            <div className="absolute top-20 left-1/2 -translate-x-1/2 z-20 text-center pointer-events-none animate-pulse">
              <div className="text-3xl font-black text-glow-pink" style={{ color: COLORS.NEON_PINK }}>
                {combos[0]}x KINETIC COMBO!
              </div>
            </div>
          )}

          {/* Speedometer Gauge Widget - Bottom Right */}
          <div className="absolute bottom-4 right-4 z-20 glass-panel px-5 py-3 w-48 border border-yellow-500/30 pointer-events-auto">
            <div className="flex items-center justify-between text-[9px] font-mono text-gray-400 mb-1">
              <span>VELOCITY</span>
              <span className="text-yellow-400">PEAK: {gameRef.current.peakSpeed}</span>
            </div>

            <div className="flex items-baseline gap-1">
              <span className="text-3xl font-black text-glow-gold" style={{ color: COLORS.GOLD }}>
                {speeds[0]}
              </span>
              <span className="text-xs font-mono text-gray-400">km/h</span>
            </div>

            {/* Gauge Progress Bar */}
            <div className="w-full h-2 rounded-full mt-1.5 bg-black/60 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-75"
                style={{
                  width: `${Math.min((speeds[0] / 82) * 100, 100)}%`,
                  background: `linear-gradient(90deg, ${COLORS.GOLD}, ${COLORS.NEON_PINK})`,
                }}
              />
            </div>
          </div>
        </>
      )}

      {/* ═══════════════════════════════════════════════════════ */}
      {/* VIRTUAL TOUCH CONTROLS (For Mobile / Tablets) */}
      {/* ═══════════════════════════════════════════════════════ */}
      {enableTouchControls && currentMode === 'playing' && (
        <>
          {/* Virtual Analog Stick */}
          <div
            className="absolute bottom-8 left-8 z-30 w-32 h-32 rounded-full border-2 border-yellow-400/40 bg-black/40 backdrop-blur-sm flex items-center justify-center touch-none"
            onTouchMove={handleTouchStick}
            onTouchEnd={handleTouchEnd}
          >
            <div className="w-12 h-12 rounded-full bg-yellow-400/70 shadow-lg pointer-events-none" />
          </div>

          {/* Turbo Boost Button */}
          <button
            onTouchStart={handleTouchBoost}
            className="absolute bottom-8 right-56 z-30 w-20 h-20 rounded-full border-2 border-pink-500/70 bg-pink-500/30 backdrop-blur-sm flex items-center justify-center font-black text-xs text-white active:scale-95 shadow-xl"
          >
            TURBO
          </button>
        </>
      )}

      {/* ═══════════════════════════════════════════════════════ */}
      {/* GOAL CELEBRATION OVERLAY */}
      {/* ═══════════════════════════════════════════════════════ */}
      {currentMode === 'goal' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none">
          <div className="text-center animate-bounce">
            <h2 className="text-6xl sm:text-7xl font-black text-glow-gold tracking-tighter" style={{ color: COLORS.GOLD }}>
              GOOOAL!
            </h2>
            <div className="text-2xl font-black text-pink-400 tracking-widest mt-1">
              ⚡ OVERDRIVE KINETIC STRIKE ⚡
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════ */}
      {/* GAME OVER SCREEN */}
      {/* ═══════════════════════════════════════════════════════ */}
      {currentMode === 'gameover' && (
        <div className="absolute inset-0 z-40 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="glass-panel p-8 max-w-md w-full text-center border border-yellow-500/50 shadow-2xl">
            <Trophy size={52} className="mx-auto mb-3" style={{ color: COLORS.GOLD }} />
            <h2 className="text-3xl font-black text-glow-gold" style={{ color: COLORS.GOLD }}>
              CIRCUIT COMPLETE
            </h2>
            <div className="text-lg font-bold text-pink-400 mt-1 mb-4">
              {scores[0] > scores[1] ? 'PLAYER 1 CLAIMS THE GOLD!' : scores[1] > scores[0] ? 'PLAYER 2 WINS!' : 'PERFECT DRAW!'}
            </div>

            <div className="flex justify-center items-center gap-8 py-3 mb-4 rounded-xl bg-black/40 border border-gray-800">
              <div>
                <div className="text-3xl font-black text-yellow-400">{scores[0]}</div>
                <div className="text-[10px] font-mono text-gray-400">PLAYER 1</div>
              </div>
              <div className="text-gray-600 font-bold text-xl">VS</div>
              <div>
                <div className="text-3xl font-black text-cyan-400">{scores[1]}</div>
                <div className="text-[10px] font-mono text-gray-400">PLAYER 2</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs font-mono text-gray-300 mb-6">
              <div>PEAK SPEED: <span className="text-yellow-400">{gameRef.current.peakSpeed} km/h</span></div>
              <div>PEAK SPIN: <span className="text-pink-400">{gameRef.current.peakSpin} RPM</span></div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => handleStartGame(playerCount)}
                className="flex-1 py-3 px-4 rounded-xl font-black text-xs flex items-center justify-center gap-2"
                style={{ background: COLORS.GOLD, color: '#000' }}
              >
                <RotateCcw size={16} /> REMATCH
              </button>
              <button
                onClick={() => setShowBadge(gameRef.current.players[0])}
                className="flex-1 py-3 px-4 rounded-xl font-bold text-xs border border-pink-500 text-pink-400 hover:bg-pink-500/10 flex items-center justify-center gap-1.5"
              >
                <Download size={15} /> CR80 BADGE
              </button>
            </div>

            <button
              onClick={() => setCurrentMode('menu')}
              className="mt-3 text-xs text-gray-400 hover:text-white"
            >
              RETURN TO MAIN MENU
            </button>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════ */}
      {/* CR80 PVC HOLOGRAPHIC BADGE MODAL */}
      {/* ═══════════════════════════════════════════════════════ */}
      {showBadge && (
        <CR80PlayerBadge
          player={showBadge}
          stats={{ peakSpeed: gameRef.current.peakSpeed, peakSpin: gameRef.current.peakSpin }}
          stageName={STAGES[stageId]?.name || 'Obsidian Granite'}
          onClose={() => setShowBadge(null)}
        />
      )}
    </div>
  );
}
