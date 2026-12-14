'use strict';

const byId = id => document.getElementById(id);
const photos = window.campusReferencePhotos;
const gallery = byId('gallery');
const dialog = byId('photo-view');
const query = byId('query');
let photoGroup;
let photoIndex;

function updatePhoto() {
  const image = byId('main-photo');
  image.src = photoGroup.images[photoIndex].large;
  image.alt = photoGroup.name + '，校方照片 ' + (photoIndex + 1);
  byId('photo-title').textContent = photoGroup.name;
  byId('photo-count').textContent = (photoIndex + 1) + ' / ' + photoGroup.images.length;
  byId('photo-source').href = photoGroup.source;
  byId('previous-photo').disabled = photoIndex === 0;
  byId('next-photo').disabled = photoIndex === photoGroup.images.length - 1;
}

function selectPhoto(group) {
  photoGroup = group;
  photoIndex = 0;
  updatePhoto();
  dialog.showModal();
}

function renderGallery() {
  const term = query.value.trim();
  const matches = photos.filter(group => (group.name + group.id).includes(term));
  byId('count').textContent = matches.length + ' 组 · ' + matches.reduce((total, group) => total + group.images.length, 0) + ' 张';
  gallery.replaceChildren();
  for (const group of matches) {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'tile';
    const image = new Image();
    image.src = group.images[0].thumb;
    image.alt = '';
    image.loading = 'lazy';
    const description = document.createElement('span');
    const name = document.createElement('strong');
    name.textContent = group.name;
    const count = document.createElement('small');
    count.textContent = group.images.length + ' 张';
    description.append(name, count);
    tile.append(image, description);
    tile.onclick = () => selectPhoto(group);
    gallery.append(tile);
  }
  if (matches.length === 0) gallery.textContent = '暂无该地点的校方照片。';
}

query.addEventListener('input', renderGallery);
byId('close-photo').onclick = () => dialog.close();
byId('previous-photo').onclick = () => { photoIndex -= 1; updatePhoto(); };
byId('next-photo').onclick = () => { photoIndex += 1; updatePhoto(); };
dialog.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft') byId('previous-photo').click();
  if (event.key === 'ArrowRight') byId('next-photo').click();
});

function switchMode(panorama) {
  byId('show-photos').setAttribute('aria-pressed', String(!panorama));
  byId('show-panorama').setAttribute('aria-pressed', String(panorama));
  byId('photos').hidden = panorama;
  byId('panorama').hidden = !panorama;
}
byId('show-photos').onclick = () => switchMode(false);
byId('show-panorama').onclick = () => switchMode(true);
renderGallery();

const stage = byId('pano-stage');
const status = byId('pano-status');
let renderer, camera, scene, shell;
let yaw = 0;
let pitch = 0;
let activePointer;
let lastX, lastY;
let loadSequence = 0;

function drawPanorama() {
  if (!renderer || !stage.clientWidth || !stage.clientHeight) return;
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
}

function resizePanorama() {
  if (!renderer || !stage.clientWidth || !stage.clientHeight) return;
  renderer.setSize(stage.clientWidth, stage.clientHeight);
  camera.aspect = stage.clientWidth / stage.clientHeight;
  drawPanorama();
}

function resetView() {
  yaw = pitch = 0;
  camera.fov = 65;
  drawPanorama();
}

function initPanorama() {
  const T = window.THREE;
  renderer = new T.WebGLRenderer({antialias: true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.outputColorSpace = T.SRGBColorSpace;
  camera = new T.PerspectiveCamera(65, 1, .1, 80);
  scene = new T.Scene();
  const sphere = new T.SphereGeometry(45, 80, 48);
  sphere.scale(-1, 1, 1);
  shell = new T.Mesh(sphere, new T.MeshBasicMaterial());
  scene.add(shell);
  stage.append(renderer.domElement);
  byId('pano-empty').hidden = true;
  new ResizeObserver(resizePanorama).observe(stage);
}

function clampPitch() {
  pitch = Math.max(-Math.PI*.495, Math.min(Math.PI*.495, pitch));
}

function zoom(amount) {
  camera.fov = Math.max(28, Math.min(92, camera.fov + amount));
}

byId('panorama-file').addEventListener('change', async event => {
  const file = event.currentTarget.files[0];
  if (!file) return;
  const sequence = ++loadSequence;
  const address = URL.createObjectURL(file);
  const decoded = new Image();
  status.textContent = '正在读取全景图…';
  try {
    decoded.src = address;
    await decoded.decode();
    if (sequence !== loadSequence) return;
    const ratio = decoded.naturalWidth / decoded.naturalHeight;
    if (Math.abs(ratio - 2) > .025) {
      status.textContent = '这张图的宽高比为 ' + ratio.toFixed(2) + '，请选择宽度约为高度两倍的全景原图。';
      return;
    }
    if (!renderer) initPanorama();
    const maxWidth = Math.min(renderer.capabilities.maxTextureSize, 8192);
    const width = Math.min(decoded.naturalWidth, maxWidth);
    const bitmap = document.createElement('canvas');
    bitmap.width = width;
    bitmap.height = Math.round(width / ratio);
    bitmap.getContext('2d').drawImage(decoded, 0, 0, bitmap.width, bitmap.height);
    const texture = new THREE.CanvasTexture(bitmap);
    texture.colorSpace = THREE.SRGBColorSpace;
    shell.material.map?.dispose();
    shell.material.map = texture;
    shell.material.needsUpdate = true;
    byId('reset-view').disabled = false;
    byId('full-view').disabled = !stage.requestFullscreen;
    resetView();
    resizePanorama();
    status.textContent = file.name + ' · ' + decoded.naturalWidth + ' × ' + decoded.naturalHeight;
    stage.focus({preventScroll: true});
  } catch (error) {
    if (sequence === loadSequence) status.textContent = '无法打开全景图。请确认图片完整，并用支持 WebGL 的 Edge 或 Chrome 打开。';
  } finally {
    URL.revokeObjectURL(address);
    if (sequence === loadSequence) byId('panorama-file').value = '';
  }
});

byId('reset-view').onclick = resetView;
byId('full-view').onclick = async () => {
  try {
    await stage.requestFullscreen();
    stage.focus();
  } catch (error) {
    status.textContent = '当前浏览器无法切换全屏。';
  }
};
stage.addEventListener('pointerdown', event => {
  if (!renderer || !event.isPrimary || event.button !== 0) return;
  activePointer = event.pointerId;
  lastX = event.clientX;
  lastY = event.clientY;
  stage.setPointerCapture(activePointer);
});
stage.addEventListener('pointermove', event => {
  if (event.pointerId !== activePointer) return;
  const sensitivity = camera.fov * Math.PI / (180 * stage.clientHeight);
  yaw += (event.clientX - lastX) * sensitivity;
  pitch += (event.clientY - lastY) * sensitivity;
  lastX = event.clientX;
  lastY = event.clientY;
  clampPitch();
  drawPanorama();
});
stage.addEventListener('lostpointercapture', () => { activePointer = undefined; });
stage.addEventListener('wheel', event => {
  if (!renderer) return;
  event.preventDefault();
  zoom(Math.sign(event.deltaY) * 4);
  drawPanorama();
}, {passive: false});
stage.addEventListener('keydown', event => {
  if (!renderer) return;
  switch (event.key) {
    case 'ArrowLeft': yaw += .075; break;
    case 'ArrowRight': yaw -= .075; break;
    case 'ArrowUp': pitch += .075; break;
    case 'ArrowDown': pitch -= .075; break;
    case '+': case '=': zoom(-4); break;
    case '-': zoom(4); break;
    default: return;
  }
  event.preventDefault();
  clampPitch();
  drawPanorama();
});
