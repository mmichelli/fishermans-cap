// The light of a studio: dark walls and three big soft lamps. Everything shiny or woolly mirrors it.
import { BackSide, BoxGeometry, Color, Mesh, MeshBasicMaterial, PMREMGenerator, Scene } from './vendor/three-0.188.0.min.js';

export function studio(renderer) {
  const room = new Scene(); room.add(new Mesh(new BoxGeometry(30, 20, 30), new MeshBasicMaterial({ color: '#4b5557', side: BackSide })));
  for (const [w, h, x, y, z, light] of [[14, 8, -8, 7, 12, 9], [8, 12, 13, 3, 4, 4], [18, 6, 0, 9.5, -8, 7]]) {
    const lamp = new Mesh(new BoxGeometry(w, h, .2), new MeshBasicMaterial({ color: new Color(light, light * .95, light * .86) }));
    lamp.position.set(x, y, z); lamp.lookAt(0, 0, 0); room.add(lamp);
  }
  return new PMREMGenerator(renderer).fromScene(room, .03).texture;
}

// Without a graphics card everything is drawn by the processor, and then the page has to ask for less.
export function unaided(renderer) {
  const card = renderer.getContext(), name = card.getExtension('WEBGL_debug_renderer_info');
  return /swiftshader|llvmpipe|software|basic render/i.test(name ? card.getParameter(name.UNMASKED_RENDERER_WEBGL) : '');
}
