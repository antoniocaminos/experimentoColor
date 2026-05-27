// --- CONFIGURACIÓN BASE DE THREE.JS ---
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();

// Cámara ortográfica para simular plano 2D/3D controlado
const aspect = window.innerWidth / window.innerHeight;
const d = 5;
const camera = new THREE.OrthographicCamera(-d * aspect, d * aspect, d, -d, 1, 1000);
camera.position.set(0, 0, 10);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

// Fondo oscuro que recibe sombras
const floorGeo = new THREE.PlaneGeometry(50, 50);
const floorMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.8 });
const floor = new THREE.Mesh(floorGeo, floorMat);
floor.receiveShadow = true;
scene.add(floor);

// Luz de ambiente mínima
const ambientLight = new THREE.AmbientLight(0x050505);
scene.add(ambientLight);

// --- CREACIÓN DE LA PELOTA ---
const ballGeo = new THREE.SphereGeometry(1, 32, 32);
const ballMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.1 });
const ball = new THREE.Mesh(ballGeo, ballMat);
ball.position.set(0, 0, 1);
ball.castShadow = true;
ball.receiveShadow = true;
scene.add(ball);

// --- CREACIÓN DE LAS LINTERNAS ---
const lightsData = [
    { color: 0xff0000, x: -2, y: -4, id: 'red' },
    { color: 0x00ff00, x: 0, y: -4, id: 'green' },
    { color: 0x0000ff, x: 2, y: -4, id: 'blue' }
];

const flashlights = [];

lightsData.forEach(data => {
    const group = new THREE.Group();
    group.position.set(data.x, data.y, 1.5);

    const cylGeo = new THREE.CylinderGeometry(0.2, 0.25, 0.6, 16);
    const cylMat = new THREE.MeshBasicMaterial({ color: 0x444444 });
    const cylinder = new THREE.Mesh(cylGeo, cylMat);
    cylinder.rotation.x = Math.PI / 2;
    group.add(cylinder);

    const ringGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.1, 16);
    const ringMat = new THREE.MeshBasicMaterial({ color: data.color });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.2;
    group.add(ring);

    const spotLight = new THREE.SpotLight(data.color, 5, 15, Math.PI / 6, 0.5, 1);
    spotLight.position.set(0, 0.3, 0);
    spotLight.castShadow = true;
    
    spotLight.shadow.mapSize.width = 1024;
    spotLight.shadow.mapSize.height = 1024;
    spotLight.shadow.camera.near = 0.5;
    spotLight.shadow.camera.far = 15;
    spotLight.shadow.bias = -0.001;

    const target = new THREE.Object3D();
    target.position.set(0, 10, 0); 
    group.add(target);
    spotLight.target = target;

    group.add(spotLight);

    const coneWidth = 0.5; 
    const coneGeo = new THREE.ConeGeometry(coneWidth * 3, 12, 32, 1, true);
    coneGeo.translate(0, -6, 0);
    coneGeo.rotateX(Math.PI);
    
    const coneMat = new THREE.MeshBasicMaterial({
        color: data.color,
        transparent: true,
        opacity: 0.18,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false
    });
    const beamMesh = new THREE.Mesh(coneGeo, coneMat);
    beamMesh.position.set(0, 0.3, 0);
    group.add(beamMesh);

    scene.add(group);
    
    flashlights.push({
        mesh: group,
        light: spotLight,
        beam: beamMesh,
        id: data.id
    });
});

// --- INTERACCIÓN TOUCH / MOUSE ---
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
let selectedObject = null;
let offset = new THREE.Vector3();
const planeZ = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);

function getIntersectionPoint(e) {
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    mouse.x = (clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(clientY / window.innerHeight) * 2 + 1;
    
    raycaster.setFromCamera(mouse, camera);
    const intersection = new THREE.Vector3();
    raycaster.ray.intersectPlane(planeZ, intersection);
    return intersection;
}

function onStart(e) {
    if(e.target.closest('#control-panel') || e.target.closest('#controls-toggle')) return;

    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    mouse.x = (clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);
    
    const targets = [ball, ...flashlights.map(f => f.mesh.children[0])];
    const intersects = raycaster.intersectObjects(targets);

    if (intersects.length > 0) {
        let hitObj = intersects[0].object;
        if (hitObj !== ball) {
            selectedObject = hitObj.parent;
        } else {
            selectedObject = ball;
        }
        const coord = getIntersectionPoint(e);
        offset.copy(selectedObject.position).sub(coord);
    }
}

function onMove(e) {
    if (!selectedObject) return;
    const coord = getIntersectionPoint(e);
    
    if (selectedObject === ball) {
        selectedObject.position.set(coord.x + offset.x, coord.y + offset.y, 1);
    } else {
        selectedObject.position.set(coord.x + offset.x, coord.y + offset.y, 1.5);
    }
}

function onEnd() {
    selectedObject = null;
}

window.addEventListener('mousedown', onStart);
window.addEventListener('mousemove', onMove);
window.addEventListener('mouseup', onEnd);

window.addEventListener('touchstart', onStart, { passive: false });
window.addEventListener('touchmove', onMove, { passive: false });
window.addEventListener('touchend', onEnd);

// --- CONTROLES DE LA INTERFAZ ---
const panel = document.getElementById('control-panel');
document.getElementById('controls-toggle').addEventListener('click', () => {
    panel.classList.toggle('hidden');
});

document.getElementById('ball-color').addEventListener('input', (e) => {
    ballMat.color.set(e.target.value);
});

document.getElementById('ball-size').addEventListener('input', (e) => {
    const size = parseFloat(e.target.value);
    ball.scale.set(size, size, size);
});

const beamWidthInput = document.getElementById('beam-width');
function updateBeamWidth() {
    const width = parseFloat(beamWidthInput.value);
    flashlights.forEach(f => {
        f.beam.scale.set(width, 1, width);
        f.light.angle = (Math.PI / 6) * width;
    });
}
beamWidthInput.addEventListener('input', updateBeamWidth);

const rotInputs = {
    red: document.getElementById('rot-red'),
    green: document.getElementById('rot-green'),
    blue: document.getElementById('rot-blue')
};

function updateRotations() {
    flashlights.forEach(f => {
        const angle = parseFloat(rotInputs[f.id].value);
        f.mesh.rotation.z = angle;
    });
}
rotInputs.red.addEventListener('input', updateRotations);
rotInputs.green.addEventListener('input', updateRotations);
rotInputs.blue.addEventListener('input', updateRotations);

function animate() {
    requestAnimationFrame(animate);
    renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
    const aspect = window.innerWidth / window.innerHeight;
    camera.left = -d * aspect;
    camera.right = d * aspect;
    camera.top = d;
    camera.bottom = -d;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

updateBeamWidth();
animate();