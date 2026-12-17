// Visor 3D para elegir en qué superficie del modelo va el texto. Gira con el mouse; las superficies planas candidatas
// se muestran de color y se elige con un clic. Se carga solo al subir un modelo (three.js vendorizado).
const COLORS=[0xe08a1e,0x2f9e8f,0x7b5ea7,0xd2557a,0x4c8dd6,0x8aa832,0xc77d3a,0x5a6b7b];
export async function mountSurfacePicker(host,{tris,faces,onPick,height=360}){
  const THREE=await import('./vendor/three.module.min.js');
  const {OrbitControls}=await import('./vendor/OrbitControls.js');
  host.replaceChildren();
  const width=Math.max(280,host.clientWidth||520);
  const renderer=new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));renderer.setSize(width,height);
  renderer.domElement.style.cssText='display:block;width:100%;height:'+height+'px;border-radius:14px;background:#f4efe9;touch-action:none';
  host.append(renderer.domElement);
  const scene=new THREE.Scene();scene.background=new THREE.Color(0xf4efe9);
  scene.add(new THREE.AmbientLight(0xffffff,1.1));
  const sun=new THREE.DirectionalLight(0xffffff,1.6);sun.position.set(60,-80,120);scene.add(sun);
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(tris,3));geo.computeVertexNormals();geo.computeBoundingBox();
  scene.add(new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0xcfc8bd,roughness:.9,side:THREE.DoubleSide})));
  const overlays=[];
  faces.forEach((f,fi)=>{
    const group=new THREE.Group();group.userData.face=fi;
    for(const poly of f.polygon){
      const pts=r=>r.slice(0,-1).map(([x,y])=>new THREE.Vector2(x,y));
      const shape=new THREE.Shape(pts(poly[0]));
      for(const h of poly.slice(1))shape.holes.push(new THREE.Path(pts(h)));
      const m=new THREE.Mesh(new THREE.ShapeGeometry(shape),new THREE.MeshBasicMaterial({color:COLORS[fi%COLORS.length],transparent:true,opacity:.85,side:THREE.DoubleSide,depthTest:true,polygonOffset:true,polygonOffsetFactor:-2}));
      m.position.z=f.z+0.08;m.userData.face=fi;group.add(m);
    }
    scene.add(group);overlays.push(group);
  });
  const bb=geo.boundingBox,center=bb.getCenter(new THREE.Vector3()),size=bb.getSize(new THREE.Vector3()),span=Math.max(size.x,size.y,size.z);
  const camera=new THREE.PerspectiveCamera(40,width/height,0.5,span*20);
  camera.up.set(0,0,1);camera.position.set(center.x+span*0.9,center.y-span*1.5,center.z+span*1.1);
  const controls=new OrbitControls(camera,renderer.domElement);controls.target.copy(center);controls.enableDamping=false;controls.update();
  const render=()=>renderer.render(scene,camera);
  controls.addEventListener('change',render);render();
  let selected=-1;
  const paint=()=>overlays.forEach((g,i)=>g.children.forEach(m=>{m.material.opacity=selected<0||selected===i?.9:.35}));
  const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();let down=null;
  renderer.domElement.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY]});
  renderer.domElement.addEventListener('pointerup',e=>{
    if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>4)return;
    const r=renderer.domElement.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);
    ray.setFromCamera(ndc,camera);
    const hit=ray.intersectObjects(overlays.flatMap(g=>g.children))[0];
    if(hit){selected=hit.object.userData.face;paint();render();onPick(selected)}
  });
  return {select(i){selected=i;paint();render()},dispose(){controls.dispose();renderer.dispose();host.replaceChildren()}};
}
