import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, useGLTF } from '@react-three/drei'
import { Component, Suspense, useMemo, useRef, type ReactNode } from 'react'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import * as THREE from 'three'
import type { MintyMood } from './types'

const MODEL_URL = `${import.meta.env.BASE_URL}models/minty/MINTY_Character_v6.glb`
type Props = { mood: MintyMood; small?: boolean; animations?: boolean; testMode?: boolean }
type ErrorBoundaryProps = { children: ReactNode; fallback: ReactNode }
type ErrorBoundaryState = { hasError: boolean }

class ModelErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }
  static getDerivedStateFromError(): ErrorBoundaryState { return { hasError: true } }
  render() { return this.state.hasError ? this.props.fallback : this.props.children }
}

function prepareScene(source: THREE.Object3D) {
  const model = clone(source)
  model.traverse((object) => {
    const name = object.name.toLowerCase()
    if (object instanceof THREE.Light || object instanceof THREE.Camera) object.visible = false
    if (object instanceof THREE.Mesh) {
      object.castShadow = false
      object.receiveShadow = false
      if (/floor|ground|backdrop|studio|plane/.test(name)) object.visible = false
    }
  })
  return model
}

function LoadedMinty({ mood, animations, testMode }: { mood: MintyMood; animations: boolean; testMode: boolean }) {
  const { scene } = useGLTF(MODEL_URL)
  const root = useRef<THREE.Group>(null)
  const timing = useRef({ nextBlink: testMode ? 1.5 : 3 + Math.random() * 3, blinkStart: -1, doubleBlink: false, nextLook: testMode ? 3 : 8 + Math.random() * 7, lookStart: -1, lookDirection: 1 })
  const modelParts = useMemo(() => {
    const prepared = prepareScene(scene)
    const bounds = new THREE.Box3().setFromObject(prepared)
    const size = bounds.getSize(new THREE.Vector3())
    const center = bounds.getCenter(new THREE.Vector3())
    const scale = size.y > 0 ? 2.4 / size.y : 1
    prepared.scale.setScalar(scale)
    prepared.position.set(-center.x * scale, -center.y * scale + .08, -center.z * scale)
    const mesh = (name: string) => prepared.getObjectByName(name) as THREE.Mesh | null
    const leftEye = mesh('MINTY_|_left_eye')
    const rightEye = mesh('MINTY_|_right_eye')
    const leftLeaf = mesh('MINTY_|_left_crown_leaf')
    const rightLeaf = mesh('MINTY_|_right_crown_leaf')
    if (leftLeaf) leftLeaf.rotation.z = -.44
    if (rightLeaf) rightLeaf.rotation.z = .44
    const stemMaterial = new THREE.MeshStandardMaterial({ color: '#8bcf7a', roughness: .62, metalness: .01 })
    const stemGroup = new THREE.Group()
    stemGroup.name = 'MINTY_web_leaf_connector_stems'
    const makeStem = (name: string, x: number, rotation: number) => {
      const stem = new THREE.Mesh(new THREE.CapsuleGeometry(.065, .18, 8, 16), stemMaterial)
      stem.name = name
      stem.position.set(x, 2.71, .065)
      stem.rotation.z = rotation
      stem.castShadow = false
      stem.receiveShadow = false
      return stem
    }
    const leftStem = makeStem('MINTY_web_left_leaf_stem', -.388, -.13)
    const rightStem = makeStem('MINTY_web_right_leaf_stem', .38, .13)
    stemGroup.add(leftStem, rightStem)
    prepared.add(stemGroup)
    return { model: prepared, leftEye, rightEye, leftArm: mesh('MINTY_|_left_arm'), rightArm: mesh('MINTY_|_right_arm'), leftLeaf, rightLeaf, leftStem, rightStem, leftFoot: mesh('MINTY_|_left_foot'), rightFoot: mesh('MINTY_|_right_foot'), smile: mesh('MINTY_|_tiny_smile'), baseEyeScale: { left: leftEye?.scale.clone(), right: rightEye?.scale.clone() } }
  }, [scene])
  useFrame((state) => {
    if (!root.current) return
    const { leftEye, rightEye, leftArm, rightArm, leftLeaf, rightLeaf, leftStem, rightStem, leftFoot, rightFoot, smile, baseEyeScale } = modelParts
    if (!animations) {
      root.current.position.set(0, 0, 0); root.current.rotation.set(0, 0, 0); root.current.scale.set(1, 1, 1)
      if (leftEye && baseEyeScale.left) leftEye.scale.copy(baseEyeScale.left)
      if (rightEye && baseEyeScale.right) rightEye.scale.copy(baseEyeScale.right)
      return
    }
    const t = state.clock.elapsedTime
    const timer = timing.current
    if (timer.blinkStart < 0 && t >= timer.nextBlink) { timer.blinkStart = t; timer.doubleBlink = Math.random() < .2 }
    let blinkAmount = 1
    if (timer.blinkStart >= 0) {
      const elapsed = t - timer.blinkStart
      const first = elapsed >= 0 && elapsed < .2 ? Math.sin((elapsed / .2) * Math.PI) : 0
      const second = timer.doubleBlink && elapsed >= .24 && elapsed < .44 ? Math.sin(((elapsed - .24) / .2) * Math.PI) : 0
      blinkAmount = 1 - Math.max(first, second) * .94
      if (elapsed >= (timer.doubleBlink ? .48 : .2)) { timer.blinkStart = -1; timer.nextBlink = t + (testMode ? 1.8 + Math.random() * 1.5 : 3 + Math.random() * 3) }
    }
    let lookAmount = Math.sin(t * .22) * .018
    if (timer.lookStart < 0 && t >= timer.nextLook) { timer.lookStart = t; timer.lookDirection = Math.random() > .5 ? 1 : -1 }
    if (timer.lookStart >= 0) {
      const elapsed = t - timer.lookStart
      lookAmount = timer.lookDirection * Math.sin(Math.min(1, elapsed / 1.5) * Math.PI) * .1
      if (elapsed >= 1.5) { timer.lookStart = -1; timer.nextLook = t + (testMode ? 4 + Math.random() * 3 : 8 + Math.random() * 7) }
    }
    const sleepy = t % 24 > 21
    const eventMotion = mood === 'celebration' ? Math.abs(Math.sin(t * 5)) * .11 : mood === 'excited' ? Math.abs(Math.sin(t * 4.5)) * .085 : mood === 'happy' ? Math.abs(Math.sin(t * 2.8)) * .055 : mood === 'shocked' ? Math.abs(Math.sin(t * 2.2)) * .035 : 0
    const breathing = 1 + Math.sin(t * 1.25) * .012
    root.current.position.y = Math.sin(t * 1.15) * .035 + eventMotion - (sleepy ? .035 : 0)
    root.current.rotation.x = sleepy ? .05 : mood === 'shocked' ? -.055 : 0
    root.current.rotation.y = lookAmount
    root.current.rotation.z = mood === 'thinking' ? Math.sin(t * .9) * .07 : mood === 'worried' ? .055 : Math.sin(t * .45) * .012
    root.current.scale.set(breathing, (mood === 'worried' ? .97 : 1) * breathing, breathing)
    if (leftEye && baseEyeScale.left) leftEye.scale.y = baseEyeScale.left.y * blinkAmount
    if (rightEye && baseEyeScale.right) rightEye.scale.y = baseEyeScale.right.y * blinkAmount
    const leafSway = Math.sin(t * 1.6) * .07
    if (leftLeaf) leftLeaf.rotation.z = -.44 + leafSway
    if (rightLeaf) rightLeaf.rotation.z = .44 + Math.sin(t * 1.6 + 1.5) * .07
    if (leftStem) leftStem.rotation.z = -.13 + leafSway * .55
    if (rightStem) rightStem.rotation.z = .13 + Math.sin(t * 1.6 + 1.5) * .07 * .55
    const wave = mood === 'celebration' || mood === 'wave' ? Math.sin(t * 7) * .7 : mood === 'excited' ? Math.sin(t * 5) * .22 : 0
    if (leftArm) leftArm.rotation.z = -.25 - wave
    if (rightArm) rightArm.rotation.z = .25 + wave
    if (leftFoot) leftFoot.position.y = Math.sin(t * 4) * (eventMotion ? .025 : .006)
    if (rightFoot) rightFoot.position.y = Math.sin(t * 4 + Math.PI) * (eventMotion ? .025 : .006)
    if (smile) smile.scale.setScalar(mood === 'shocked' ? 1.25 : mood === 'happy' || mood === 'celebration' ? 1.12 : 1)
  })
  return <group ref={root}><primitive object={modelParts.model} /></group>
}

function WebGLFallback({ small }: { small: boolean }) {
  return <div className={`minty-webgl-fallback ${small ? 'small' : ''}`} role="img" aria-label="MINTY 3D 角色載入失敗">M</div>
}

useGLTF.preload(MODEL_URL)

export default function Minty3D({ mood = 'neutral', small = false, animations = true, testMode = false }: Props) {
  const size = small ? 58 : 160
  const fallback = <WebGLFallback small={small} />
  return <div className="minty-3d-canvas" style={{ width: size, height: size }}>
    <ModelErrorBoundary fallback={fallback}>
      <Canvas dpr={[1, 1.35]} camera={{ position: [0, 0.05, 3.1], fov: 50 }} gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }} fallback={fallback}>
        <Suspense fallback={fallback}>
          <ambientLight intensity={1.35} />
          <directionalLight position={[2, 3, 4]} intensity={2.2} color="#fff7e6" />
          <directionalLight position={[-3, 1, 2]} intensity={0.75} color="#c5f0d0" />
          <LoadedMinty mood={mood} animations={animations} testMode={testMode} />
        </Suspense>
        <OrbitControls enablePan={false} enableZoom={false} minAzimuthAngle={-0.55} maxAzimuthAngle={0.55} minPolarAngle={Math.PI / 2 - 0.35} maxPolarAngle={Math.PI / 2 + 0.3} />
      </Canvas>
    </ModelErrorBoundary>
  </div>
}
