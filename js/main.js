import * as THREE from 'three';

// Basic Three.js setup for a Doom-like game
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer();
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Simple floor
const geometry = new THREE.PlaneGeometry(100, 100);
const material = new THREE.MeshBasicMaterial({ color: 0x222222 });
const floor = new THREE.Mesh(geometry, material);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// Simple wall
const wallGeometry = new THREE.BoxGeometry(10, 5, 1);
const wallMaterial = new THREE.MeshBasicMaterial({ color: 0x888888 });
const wall = new THREE.Mesh(wallGeometry, wallMaterial);
wall.position.set(0, 2.5, -10);
scene.add(wall);

camera.position.set(0, 2, 5);

// Player state
let player = {
  health: 100,
  speed: 0.1,
  position: camera.position,
  direction: new THREE.Vector3(0, 0, -1)
};

// Health UI
const healthBar = document.createElement('div');
healthBar.style.position = 'fixed';
healthBar.style.top = '20px';
healthBar.style.left = '20px';
healthBar.style.width = '200px';
healthBar.style.height = '20px';
healthBar.style.background = '#333';
healthBar.style.border = '2px solid #fff';
healthBar.style.zIndex = '10';
healthBar.innerHTML = `<div id='health-inner' style='height:100%;width:100%;background:#e00'></div>`;
document.body.appendChild(healthBar);
function updateHealthBar() {
  document.getElementById('health-inner').style.width = player.health + '%';
}

// Controls
let keys = {};
document.addEventListener('keydown', e => keys[e.key.toLowerCase()] = true);
document.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);

// Mouse look
let mouseDown = false;
let lastX = null;
document.body.addEventListener('mousedown', () => mouseDown = true);
document.body.addEventListener('mouseup', () => mouseDown = false);
document.body.addEventListener('mousemove', e => {
  if (mouseDown) {
    if (lastX !== null) {
      const dx = e.movementX || e.screenX - lastX;
      camera.rotation.y -= dx * 0.002;
      player.direction.set(Math.sin(camera.rotation.y), 0, -Math.cos(camera.rotation.y));
    }
    lastX = e.screenX;
  } else {
    lastX = null;
  }
});

// Maze generation (no dead ends, all areas accessible)
const maze = [
  '############################',
  '#                          #',
  '#  ####  ####  ####  ####  #',
  '#  #  #  #  #  #  #  #  #  #',
  '#                          #',
  '#  #  #  #  #  #  #  #  #  #',
  '#  ####  ####  ####  ####  #',
  '#                          #',
  '############################'
];
const wallSize = 5;
const wallMeshes = [];
maze.forEach((row, z) => {
  [...row].forEach((cell, x) => {
    if (cell === '#') {
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(wallSize, wallSize, wallSize),
        new THREE.MeshPhongMaterial({ color: 0xffffff, shininess: 100 })
      );
      wall.position.set(
        (x - maze[0].length / 2) * wallSize,
        wallSize / 2,
        (z - maze.length / 2) * wallSize
      );
      wall.castShadow = true;
      wall.receiveShadow = true;
      scene.add(wall);
      wallMeshes.push(wall);
    }
  });
});

// Lighting for better visuals
const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
scene.add(ambientLight);
const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
dirLight.position.set(10, 20, 10);
dirLight.castShadow = true;
scene.add(dirLight);

// Weapon model (simple box in front of camera)
const weapon = new THREE.Mesh(
  new THREE.BoxGeometry(0.3, 0.3, 1),
  new THREE.MeshPhongMaterial({ color: 0x2222ff, shininess: 80 })
);
weapon.position.set(0.3, -0.3, -1.2); // relative to camera
camera.add(weapon);
scene.add(camera);

// Shooting
let bullets = [];
document.body.addEventListener('click', () => {
  // Shoot a bullet from weapon's tip in camera's facing direction
  const shootDir = new THREE.Vector3();
  camera.getWorldDirection(shootDir);
  shootDir.normalize();
  // Calculate weapon tip position in world coordinates
  const weaponTip = new THREE.Vector3(0.3, -0.3, -1.7); // slightly in front of weapon
  weapon.localToWorld(weaponTip);
  const bulletGeo = new THREE.SphereGeometry(0.25, 16, 16);
  const bulletMat = new THREE.MeshPhongMaterial({ color: 0xffff00, emissive: 0xffaa00, shininess: 100 });
  const bullet = {
    mesh: new THREE.Mesh(bulletGeo, bulletMat),
    direction: shootDir.clone(),
    position: weaponTip.clone(),
    speed: 0.5
  };
  bullet.mesh.position.copy(weaponTip);
  scene.add(bullet.mesh);
  bullets.push(bullet);
});

// Enemy
const enemy = {
  mesh: new THREE.Mesh(
    new THREE.BoxGeometry(1, 2, 1),
    new THREE.MeshPhongMaterial({ color: 0xff0000 })
  ),
  health: 50,
  speed: 0.03, // slower movement
  shootCooldown: 0,
  hitCount: 0,
  colorIdx: 0
};
// Place enemy at a random open spot in the maze
function getRandomOpenPosition() {
  let x, z;
  do {
    z = Math.floor(Math.random() * maze.length);
    x = Math.floor(Math.random() * maze[0].length);
  } while (maze[z][x] === '#');
  return {
    x: (x - maze[0].length / 2) * wallSize,
    z: (z - maze.length / 2) * wallSize
  };
}
const enemyStart = getRandomOpenPosition();
enemy.mesh.position.set(enemyStart.x, 1, enemyStart.z);
scene.add(enemy.mesh);

function movePlayer() {
  // Get camera facing direction
  const forward = new THREE.Vector3();
  camera.getWorldDirection(forward);
  forward.y = 0;
  forward.normalize();
  // Get right direction
  const right = new THREE.Vector3();
  right.crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
  let move = new THREE.Vector3();
  if (keys['w']) move.add(forward);
  if (keys['s']) move.sub(forward);
  if (keys['a']) move.sub(right);
  if (keys['d']) move.add(right);
  move.normalize().multiplyScalar(player.speed);
  // Collision detection with maze walls
  const nextPos = camera.position.clone().add(move);
  let blocked = false;
  maze.forEach((row, z) => {
    [...row].forEach((cell, x) => {
      if (cell === '#') {
        const wallX = (x - maze[0].length / 2) * wallSize;
        const wallZ = (z - maze.length / 2) * wallSize;
        if (Math.abs(nextPos.x - wallX) < wallSize / 2.2 && Math.abs(nextPos.z - wallZ) < wallSize / 2.2) {
          blocked = true;
        }
      }
    });
  });
  if (!blocked) camera.position.add(move);
}

function updateBullets() {
  for (let i = bullets.length - 1; i >= 0; i--) {
    bullets[i].mesh.position.add(bullets[i].direction.clone().multiplyScalar(bullets[i].speed));
    bullets[i].mesh.visible = true;
    // Check collision with enemy
    if (bullets[i].mesh.position.distanceTo(enemy.mesh.position) < 1) {
      enemy.health -= 10;
      enemy.hitCount++;
      // Change to a random color every 5 hits
      if (enemy.hitCount % 5 === 0) {
        const randomColor = Math.floor(Math.random() * 0xffffff);
        enemy.mesh.material.color.setHex(randomColor);
      }
      scene.remove(bullets[i].mesh);
      bullets.splice(i, 1);
      continue;
    }
    // Remove if out of bounds
    if (bullets[i].mesh.position.length() > 1000) {
      scene.remove(bullets[i].mesh);
      bullets.splice(i, 1);
    }
  }
}

function updateEnemy() {
  // Move enemy around the maze (random walk)
  if (!enemy.target || Math.random() < 0.01) {
    // Pick a new random open position as target
    enemy.target = getRandomOpenPosition();
  }
  const dir = new THREE.Vector3(enemy.target.x, 1, enemy.target.z).sub(enemy.mesh.position);
  dir.y = 0;
  if (dir.length() > 0.5) {
    dir.normalize();
    enemy.mesh.position.add(dir.multiplyScalar(enemy.speed));
  } else {
    enemy.target = null;
  }
  // Enemy shooting
  enemy.shootCooldown--;
  if (enemy.shootCooldown <= 0 && enemy.mesh.position.distanceTo(camera.position) < 15) {
    enemy.shootCooldown = 100;
    // Enemy fires a bullet
    const eBullet = {
      mesh: new THREE.Mesh(
        new THREE.SphereGeometry(0.1, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x00ffff })
      ),
      direction: camera.position.clone().sub(enemy.mesh.position).normalize(),
      position: enemy.mesh.position.clone(),
      speed: 0.3,
      enemyBullet: true
    };
    eBullet.mesh.position.copy(enemy.mesh.position);
    scene.add(eBullet.mesh);
    bullets.push(eBullet);
  }
}

function checkPlayerHit() {
  for (let i = bullets.length - 1; i >= 0; i--) {
    if (bullets[i].enemyBullet && bullets[i].mesh.position.distanceTo(camera.position) < 1) {
      player.health -= 10;
      updateHealthBar();
      scene.remove(bullets[i].mesh);
      bullets.splice(i, 1);
      if (player.health <= 0) {
        alert('Game Over!');
        window.location.reload();
      }
    }
  }
}

// Minimap setup
const minimapCanvas = document.createElement('canvas');
minimapCanvas.width = 200;
minimapCanvas.height = 200;
minimapCanvas.style.position = 'fixed';
minimapCanvas.style.top = '20px';
minimapCanvas.style.right = '20px';
minimapCanvas.style.zIndex = '20';
minimapCanvas.style.background = '#222';
document.body.appendChild(minimapCanvas);
const minimapCtx = minimapCanvas.getContext('2d');

function drawMinimap() {
  minimapCtx.clearRect(0, 0, minimapCanvas.width, minimapCanvas.height);
  const scale = minimapCanvas.width / (maze[0].length * wallSize);
  // Draw maze
  maze.forEach((row, z) => {
    [...row].forEach((cell, x) => {
      if (cell === '#') {
        minimapCtx.fillStyle = '#fff';
        minimapCtx.fillRect(
          x * wallSize * scale,
          z * wallSize * scale,
          wallSize * scale,
          wallSize * scale
        );
      }
    });
  });
  // Draw player
  minimapCtx.fillStyle = '#00f';
  const px = (camera.position.x + maze[0].length * wallSize / 2) * scale / wallSize;
  const pz = (camera.position.z + maze.length * wallSize / 2) * scale / wallSize;
  minimapCtx.beginPath();
  minimapCtx.arc(px * wallSize, pz * wallSize, 6, 0, Math.PI * 2);
  minimapCtx.fill();
  // Draw player direction
  minimapCtx.strokeStyle = '#00f';
  minimapCtx.beginPath();
  minimapCtx.moveTo(px * wallSize, pz * wallSize);
  minimapCtx.lineTo(
    px * wallSize + player.direction.x * 20,
    pz * wallSize + player.direction.z * 20
  );
  minimapCtx.stroke();
  // Draw enemy
  if (enemy.mesh) {
    const ex = (enemy.mesh.position.x + maze[0].length * wallSize / 2) * scale / wallSize;
    const ez = (enemy.mesh.position.z + maze.length * wallSize / 2) * scale / wallSize;
    minimapCtx.fillStyle = '#f00';
    minimapCtx.beginPath();
    minimapCtx.arc(ex * wallSize, ez * wallSize, 6, 0, Math.PI * 2);
    minimapCtx.fill();
  }
}

function animate() {
  requestAnimationFrame(animate);
  movePlayer();
  updateBullets();
  updateEnemy();
  checkPlayerHit();
  // Keep weapon in front of camera
  weapon.position.set(0.3, -0.3, -1.2);
  drawMinimap();
  renderer.render(scene, camera);
}

updateHealthBar();
animate();
