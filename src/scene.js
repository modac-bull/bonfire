import { CircleGeometry, Color, Fog, HemisphereLight, Mesh, MeshStandardMaterial } from 'three'

export function createScene(ctx) {
  const { scene } = ctx
  scene.background = new Color(0x05070d)
  scene.fog = new Fog(0x05070d, 6, 22)

  const ground = new Mesh(new CircleGeometry(30, 64), new MeshStandardMaterial({ color: 0x1b1410, roughness: 1 }))
  ground.rotation.x = -Math.PI / 2
  scene.add(ground)

  const sky = new HemisphereLight(0x27344f, 0x000000, 0.25)
  sky.name = 'sky'
  scene.add(sky)

  return { update(frame) {} }
}
