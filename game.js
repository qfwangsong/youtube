const canvas = document.querySelector("#gameCanvas");
const ctx = canvas.getContext("2d");
const mapLayer = document.createElement("canvas");
mapLayer.width = canvas.width;
mapLayer.height = canvas.height;
const mapCtx = mapLayer.getContext("2d");

const livesText = document.querySelector("#livesText");
const coinsText = document.querySelector("#coinsText");
const waveText = document.querySelector("#waveText");
const scoreText = document.querySelector("#scoreText");
const starsText = document.querySelector("#starsText");
const bestWaveText = document.querySelector("#bestWaveText");
const messageText = document.querySelector("#messageText");
const wavePreviewTitle = document.querySelector("#wavePreviewTitle");
const wavePreviewNumber = document.querySelector("#wavePreviewNumber");
const wavePreviewList = document.querySelector("#wavePreviewList");
const startWaveButton = document.querySelector("#startWaveButton");
const pauseButton = document.querySelector("#pauseButton");
const resetButton = document.querySelector("#resetButton");
const basicTowerButton = document.querySelector("#basicTowerButton");
const slowTowerButton = document.querySelector("#slowTowerButton");
const splashTowerButton = document.querySelector("#splashTowerButton");
const chainTowerButton = document.querySelector("#chainTowerButton");
const towerPanel = document.querySelector("#towerPanel");
const towerNameText = document.querySelector("#towerNameText");
const towerLevelText = document.querySelector("#towerLevelText");
const towerStatsText = document.querySelector("#towerStatsText");
const upgradeTowerButton = document.querySelector("#upgradeTowerButton");

const path = [
  { x: -30, y: 388 },
  { x: 118, y: 388 },
  { x: 118, y: 142 },
  { x: 275, y: 142 },
  { x: 275, y: 310 },
  { x: 432, y: 310 },
  { x: 432, y: 94 },
  { x: 610, y: 94 },
  { x: 610, y: 430 },
  { x: 775, y: 430 },
  { x: 775, y: 250 },
  { x: 990, y: 250 },
];

const pathSegmentLengths = path.slice(0, -1).map((point, index) => distance(point, path[index + 1]));
const pathDistanceOffsets = pathSegmentLengths.reduce(
  (offsets, length) => {
    offsets.push(offsets[offsets.length - 1] + length);
    return offsets;
  },
  [0],
);

const assetSources = {
  saturnSurface: "assets/background-saturn.png",
  pulseTower: "assets/tower-pulse.svg",
  frostTower: "assets/tower-frost.svg",
  riftTower: "assets/tower-rift.svg",
  chainTower: "assets/tower-chain.svg",
  scoutTank: "assets/tank-scout.svg",
  assaultTank: "assets/tank-assault.svg",
  heavyTank: "assets/tank-heavy.svg",
  base: "assets/star-base.svg",
};

const assets = Object.fromEntries(
  Object.entries(assetSources).map(([name, source]) => {
    const image = new Image();
    if (name === "saturnSurface" && image.addEventListener) {
      image.addEventListener("load", renderStaticMap);
    }
    image.src = source;
    return [name, image];
  }),
);

const towerTypes = {
  basic: {
    name: "脉冲塔",
    cost: 40,
    range: 118,
    damage: 17,
    cooldown: 520,
    color: "#ffd166",
    shotColor: "#fff1a8",
    sprite: "pulseTower",
    size: 58,
    upgradeBase: 42,
  },
  slow: {
    name: "冰霜塔",
    unlockCost: 80,
    cost: 60,
    range: 105,
    damage: 7,
    cooldown: 760,
    color: "#5aa9ff",
    shotColor: "#b9e3ff",
    sprite: "frostTower",
    size: 58,
    slow: 0.45,
    slowTime: 900,
    upgradeBase: 58,
  },
  splash: {
    name: "裂波塔",
    unlockCost: 140,
    cost: 75,
    range: 124,
    damage: 8,
    cooldown: 940,
    color: "#c875ff",
    shotColor: "#ff82ff",
    blastColor: "#58fff2",
    sprite: "riftTower",
    size: 58,
    splashRadius: 84,
    upgradeBase: 64,
  },
  chain: {
    name: "电磁塔",
    unlockCost: 220,
    cost: 90,
    range: 132,
    damage: 12,
    cooldown: 1080,
    color: "#58fff2",
    shotColor: "#d7fff9",
    sprite: "chainTower",
    size: 58,
    chainRange: 92,
    chainCount: 4,
    upgradeBase: 76,
  },
};

const maxTowerLevel = 4;
const gridSize = 40;
const gridOffset = 20;
const buildMargin = 28;
const saveKey = "starportTowerDefenseProfileV1";
const battleSaveKey = "starportTowerDefenseBattleV1";

const enemyTypes = {
  scout: {
    name: "侦察坦克",
    sprite: "scoutTank",
    healthFactor: 0.78,
    speedFactor: 1.28,
    bountyFactor: 0.9,
    starReward: 1,
    size: 40,
  },
  assault: {
    name: "突击坦克",
    sprite: "assaultTank",
    healthFactor: 1,
    speedFactor: 1,
    bountyFactor: 1,
    starReward: 2,
    size: 46,
  },
  heavy: {
    name: "重甲坦克",
    sprite: "heavyTank",
    healthFactor: 1.75,
    speedFactor: 0.68,
    bountyFactor: 1.7,
    starReward: 4,
    size: 56,
  },
};

let state;
let selectedTowerType = "basic";
let lastTime = 0;
let isPaused = false;
let pointer = null;
let hudCache = {};
let selectedTower = null;
let wavePreviewCache = "";
let profile = makeDefaultProfile();

function makeDefaultProfile() {
  return {
    stars: 0,
    bestWave: 0,
    unlocked: {
      basic: true,
      slow: false,
      splash: false,
      chain: false,
    },
  };
}

function loadProfile() {
  const fallback = makeDefaultProfile();
  try {
    const savedText = window.localStorage?.getItem(saveKey);
    if (!savedText) return fallback;
    const saved = JSON.parse(savedText);
    return {
      ...fallback,
      ...saved,
      unlocked: {
        ...fallback.unlocked,
        ...(saved.unlocked || {}),
        basic: true,
      },
    };
  } catch {
    return fallback;
  }
}

function saveProfile() {
  try {
    window.localStorage?.setItem(saveKey, JSON.stringify(profile));
  } catch {
    // The game still works if browser storage is unavailable.
  }
}

function saveBattleState() {
  if (!state || state.gameOver) return;

  try {
    window.localStorage?.setItem(
      battleSaveKey,
      JSON.stringify({
        savedAt: Date.now(),
        selectedTowerType,
        state: {
          lives: state.lives,
          coins: state.coins,
          wave: state.wave,
          score: state.score,
          enemies: state.enemies,
          towers: state.towers,
          spawnQueue: state.spawnQueue,
          spawnTimer: state.spawnTimer,
          waveActive: state.waveActive,
          won: state.won,
          gameOver: state.gameOver,
        },
      }),
    );
  } catch {
    // Current battle restore is a convenience; the game can continue without it.
  }
}

function loadBattleState() {
  try {
    const savedText = window.localStorage?.getItem(battleSaveKey);
    if (!savedText) return false;

    const saved = JSON.parse(savedText);
    if (!saved?.state || saved.state.gameOver) return false;

    state = {
      ...makeInitialState(),
      ...saved.state,
      shots: [],
      blasts: [],
      arcs: [],
      particles: [],
    };
    selectedTowerType = profile.unlocked[saved.selectedTowerType] ? saved.selectedTowerType : "basic";
    selectedTower = null;
    isPaused = false;
    hudCache = {};
    wavePreviewCache = "";
    pauseButton.textContent = "暂停";
    startWaveButton.disabled = false;
    setMessage("已恢复离开商城前的战斗进度。");
    syncHud();
    syncTowerPanel();
    syncWavePreview();
    syncShop();
    return true;
  } catch {
    return false;
  }
}

function clearBattleState() {
  try {
    window.localStorage?.removeItem(battleSaveKey);
  } catch {
    // Nothing to do.
  }
}

function addStars(amount) {
  if (amount <= 0) return;
  profile.stars += amount;
  saveProfile();
  syncHud();
  syncShop();
}

function makeInitialState() {
  return {
    lives: 20,
    coins: 140,
    wave: 0,
    score: 0,
    enemies: [],
    towers: [],
    shots: [],
    blasts: [],
    arcs: [],
    particles: [],
    spawnQueue: [],
    spawnTimer: 0,
    waveActive: false,
    gameOver: false,
    won: false,
  };
}

function resetGame(clearSavedBattle = true) {
  if (clearSavedBattle) clearBattleState();
  state = makeInitialState();
  isPaused = false;
  hudCache = {};
  wavePreviewCache = "";
  selectedTower = null;
  if (!profile.unlocked[selectedTowerType]) selectedTowerType = "basic";
  pauseButton.textContent = "暂停";
  startWaveButton.disabled = false;
  setMessage("移动鼠标选择格子，点击绿色格子建塔，然后开始第一波。");
  syncHud();
  syncTowerPanel();
  syncWavePreview();
  syncShop();
}

function syncHud() {
  if (hudCache.lives !== state.lives) {
    livesText.textContent = state.lives;
    hudCache.lives = state.lives;
  }
  if (hudCache.coins !== state.coins) {
    coinsText.textContent = state.coins;
    hudCache.coins = state.coins;
  }
  if (hudCache.wave !== state.wave) {
    waveText.textContent = state.wave;
    hudCache.wave = state.wave;
  }
  if (hudCache.score !== state.score) {
    scoreText.textContent = state.score;
    hudCache.score = state.score;
  }
  if (hudCache.stars !== profile.stars) {
    starsText.textContent = profile.stars;
    hudCache.stars = profile.stars;
  }
  if (hudCache.bestWave !== profile.bestWave) {
    bestWaveText.textContent = profile.bestWave;
    hudCache.bestWave = profile.bestWave;
  }
  syncTowerPanel();
  syncWavePreview();
}

function setMessage(text) {
  messageText.textContent = text;
}

function makeWavePlan(waveNumber) {
  const count = 8 + waveNumber * 4;
  const health = 50 + waveNumber * 20;
  const speed = 78 + waveNumber * 5;

  return Array.from({ length: count }, (_, index) => {
    let enemyType = "assault";
    if (index % 5 === 0) enemyType = "scout";
    if (waveNumber >= 3 && index % 7 === 3) enemyType = "heavy";
    if (waveNumber >= 5 && index === count - 1) enemyType = "heavy";

    const type = enemyTypes[enemyType];
    const typedHealth = Math.round(health * type.healthFactor);
    return {
      type: enemyType,
      health: typedHealth,
      maxHealth: typedHealth,
      speed: Math.round(speed * type.speedFactor),
      bounty: Math.round((10 + Math.floor(waveNumber * 1.5)) * type.bountyFactor),
      starReward: type.starReward,
      delay: index === 0 ? 0 : enemyType === "heavy" ? 820 : 520,
    };
  });
}

function summarizeWave(plan) {
  return plan.reduce((summary, enemy) => {
    summary[enemy.type] = (summary[enemy.type] || 0) + 1;
    return summary;
  }, {});
}

function syncWavePreview() {
  const stateKey = `${state.gameOver}-${state.won}-${state.waveActive}-${state.wave}-${state.spawnQueue.length}-${state.enemies.length}`;
  if (stateKey === wavePreviewCache) return;
  wavePreviewCache = stateKey;

  if (state.gameOver && state.won) {
    wavePreviewTitle.textContent = "战役完成";
    wavePreviewNumber.textContent = "胜利";
    wavePreviewList.innerHTML = "";
    return;
  }

  const previewWave = state.waveActive ? state.wave : state.wave + 1;
  const plan = state.waveActive ? [...state.spawnQueue, ...state.enemies] : makeWavePlan(previewWave);
  const summary = summarizeWave(plan);
  wavePreviewTitle.textContent = state.waveActive ? "本波剩余" : "下一波";
  wavePreviewNumber.textContent = `第 ${previewWave} 波`;
  wavePreviewList.innerHTML = Object.entries(enemyTypes)
    .filter(([type]) => summary[type])
    .map(([type, config]) => {
      const count = summary[type];
      return `
        <div class="wave-preview-item">
          <img src="${assetSources[config.sprite]}" alt="" />
          <span>${config.name}</span>
          <b>x${count}</b>
        </div>
      `;
    })
    .join("");
}

function getTowerButton(type) {
  return {
    basic: basicTowerButton,
    slow: slowTowerButton,
    splash: splashTowerButton,
    chain: chainTowerButton,
  }[type];
}

function syncTowerButtons() {
  Object.entries(towerTypes).forEach(([type, config]) => {
    const button = getTowerButton(type);
    if (!button) return;

    const unlocked = Boolean(profile.unlocked[type]);
    button.classList.toggle("locked", !unlocked);
    button.setAttribute("aria-disabled", unlocked ? "false" : "true");
    const label = button.querySelector("small");
    if (!label) return;

    if (!unlocked) {
      label.textContent = `未解锁 · ${config.unlockCost} 星币`;
    } else if (type === "splash") {
      label.textContent = `${config.cost} 金币 · 范围`;
    } else if (type === "chain") {
      label.textContent = `${config.cost} 金币 · 连锁`;
    } else {
      label.textContent = `${config.cost} 金币`;
    }
  });
}

function syncShop() {
  syncTowerButtons();
}

function getTowerStats(tower) {
  const type = towerTypes[tower.type];
  const level = tower.level || 1;
  return {
    damage: Math.round(type.damage * (1 + (level - 1) * 0.42)),
    range: type.range + (level - 1) * 12,
    cooldown: Math.round(type.cooldown * 0.9 ** (level - 1)),
    slow: type.slow,
    slowTime: type.slowTime ? type.slowTime + (level - 1) * 120 : 0,
    splashRadius: type.splashRadius ? type.splashRadius + (level - 1) * 14 : 0,
    chainRange: type.chainRange ? type.chainRange + (level - 1) * 10 : 0,
    chainCount: type.chainCount ? type.chainCount + Math.floor((level - 1) / 2) : 0,
    color: type.color,
    shotColor: type.shotColor,
    blastColor: type.blastColor || type.shotColor,
    sprite: type.sprite,
    size: type.size + (level - 1) * 4,
  };
}

function getUpgradeCost(tower) {
  const type = towerTypes[tower.type];
  return Math.round(type.upgradeBase * 1.45 ** ((tower.level || 1) - 1));
}

function syncTowerPanel() {
  if (!selectedTower || !state.towers.includes(selectedTower)) {
    towerPanel.classList.add("hidden");
    return;
  }

  const type = towerTypes[selectedTower.type];
  const stats = getTowerStats(selectedTower);
  const level = selectedTower.level || 1;
  const upgradeCost = getUpgradeCost(selectedTower);
  towerPanel.classList.remove("hidden");
  towerNameText.textContent = type.name;
  towerLevelText.textContent = `Lv.${level}`;
  const specialText = stats.splashRadius
    ? ` · 溅射 ${stats.splashRadius}`
    : stats.chainRange
      ? ` · 连锁 ${stats.chainCount}`
      : "";
  towerStatsText.textContent = `伤害 ${stats.damage} · 射程 ${stats.range} · 攻速 ${(stats.cooldown / 1000).toFixed(2)}s${specialText}`;

  if (level >= maxTowerLevel) {
    upgradeTowerButton.textContent = "已满级";
    upgradeTowerButton.disabled = true;
  } else {
    upgradeTowerButton.textContent = `升级：${upgradeCost} 金币`;
    upgradeTowerButton.disabled = state.coins < upgradeCost;
  }
}

function findTowerAt(point) {
  for (let index = state.towers.length - 1; index >= 0; index -= 1) {
    const tower = state.towers[index];
    const stats = getTowerStats(tower);
    if (distance(point, tower) <= stats.size * 0.5) return tower;
  }
  return null;
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function directionForSegment(segment) {
  const start = path[segment];
  const end = path[Math.min(segment + 1, path.length - 1)];
  return Math.atan2(end.y - start.y, end.x - start.x);
}

function travelForEnemy(enemy) {
  return pathDistanceOffsets[enemy.segment] + pathSegmentLengths[enemy.segment] * enemy.progress;
}

function pointToSegmentDistance(point, start, end) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) return distance(point, start);

  const t = Math.max(
    0,
    Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared),
  );
  return Math.hypot(point.x - (start.x + t * dx), point.y - (start.y + t * dy));
}

function isOnPath(point) {
  for (let index = 0; index < path.length - 1; index += 1) {
    if (pointToSegmentDistance(point, path[index], path[index + 1]) < 48) {
      return true;
    }
  }
  return false;
}

function canPlaceTower(point) {
  if (
    point.x < buildMargin ||
    point.x > canvas.width - buildMargin ||
    point.y < buildMargin ||
    point.y > canvas.height - buildMargin
  ) {
    return false;
  }
  if (isOnPath(point)) return false;
  return state.towers.every((tower) => distance(point, tower) > 56);
}

function snapToBuildGrid(point) {
  return {
    x: Math.max(
      gridOffset,
      Math.min(canvas.width - gridOffset, Math.round((point.x - gridOffset) / gridSize) * gridSize + gridOffset),
    ),
    y: Math.max(
      gridOffset,
      Math.min(canvas.height - gridOffset, Math.round((point.y - gridOffset) / gridSize) * gridSize + gridOffset),
    ),
  };
}

function canvasPointFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height,
  };
}

function handleCanvasClick(event) {
  if (state.gameOver) return;

  const point = canvasPointFromEvent(event);
  const clickedTower = findTowerAt(point);
  if (clickedTower) {
    selectedTower = clickedTower;
    selectedTower.rangePulse = 900;
    setMessage(`选中了${towerTypes[clickedTower.type].name}，可以在右侧升级。`);
    syncTowerPanel();
    return;
  }

  const buildPoint = snapToBuildGrid(point);
  const type = towerTypes[selectedTowerType];

  if (state.coins < type.cost) {
    setMessage(`${type.name}需要 ${type.cost} 金币。`);
    return;
  }

  if (!canPlaceTower(buildPoint)) {
    setMessage("这个格子不能建塔：太靠近路线、边界或已有塔。");
    return;
  }

  state.coins -= type.cost;
  state.towers.push({
    x: buildPoint.x,
    y: buildPoint.y,
    type: selectedTowerType,
    level: 1,
    cooldownLeft: 0,
    rangePulse: 850,
  });
  selectedTower = state.towers[state.towers.length - 1];
  setMessage(`建造了${type.name}。`);
  syncHud();
  saveBattleState();
}

function startNextWave() {
  if (state.waveActive || state.gameOver) return;

  state.wave += 1;
  state.spawnQueue = makeWavePlan(state.wave);
  state.spawnTimer = 0;
  state.waveActive = true;
  setMessage(`第 ${state.wave} 波来了，守住星港入口。`);
  syncHud();
  syncWavePreview();
  saveBattleState();
}

function makeEnemy(template) {
  return {
    x: path[0].x,
    y: path[0].y,
    type: template.type,
    segment: 0,
    progress: 0,
    travel: 0,
    angle: directionForSegment(0),
    health: template.health,
    maxHealth: template.maxHealth,
    speed: template.speed,
    bounty: template.bounty,
    starReward: template.starReward,
    slowUntil: 0,
    slowFactor: 1,
  };
}

function spawnEnemies(delta) {
  if (!state.spawnQueue.length) return;
  state.spawnTimer -= delta;

  while (state.spawnQueue.length && state.spawnTimer <= 0) {
    const template = state.spawnQueue.shift();
    state.enemies.push(makeEnemy(template));
    state.spawnTimer += template.delay || 520;
  }
}

function moveEnemies(delta, now) {
  for (let index = state.enemies.length - 1; index >= 0; index -= 1) {
    const enemy = state.enemies[index];
    const speedFactor = now < enemy.slowUntil ? enemy.slowFactor : 1;
    let remaining = (enemy.speed * speedFactor * delta) / 1000;

    while (remaining > 0 && enemy.segment < path.length - 1) {
      const start = path[enemy.segment];
      const end = path[enemy.segment + 1];
      const segmentLength = distance(start, end);
      const travelLeft = segmentLength * (1 - enemy.progress);
      const step = Math.min(remaining, travelLeft);
      enemy.progress += step / segmentLength;
      remaining -= step;

      if (enemy.progress >= 1) {
        enemy.segment += 1;
        enemy.progress = 0;
        enemy.angle = directionForSegment(Math.min(enemy.segment, path.length - 2));
      }
    }

    if (enemy.segment >= path.length - 1) {
      state.enemies.splice(index, 1);
      state.lives -= 1;
      if (state.lives <= 0) {
        state.lives = 0;
        state.gameOver = true;
        state.waveActive = false;
        setMessage("基地被攻破了。点“重开”再试一次。");
      }
      continue;
    }

    const start = path[enemy.segment];
    const end = path[enemy.segment + 1];
    enemy.x = start.x + (end.x - start.x) * enemy.progress;
    enemy.y = start.y + (end.y - start.y) * enemy.progress;
    enemy.travel = travelForEnemy(enemy);
    enemy.angle = directionForSegment(enemy.segment);
  }
}

function enemyDistanceToExit(enemy) {
  return enemy.travel;
}

function getChainTargets(firstTarget, stats) {
  const targets = [firstTarget];
  let current = firstTarget;

  while (targets.length < stats.chainCount) {
    const rangeSquared = stats.chainRange * stats.chainRange;
    let nextTarget = null;
    let bestDistance = Infinity;

    for (const enemy of state.enemies) {
      if (targets.includes(enemy) || enemy.health <= 0) continue;
      const dx = current.x - enemy.x;
      const dy = current.y - enemy.y;
      const distanceSquared = dx * dx + dy * dy;
      if (distanceSquared <= rangeSquared && distanceSquared < bestDistance) {
        nextTarget = enemy;
        bestDistance = distanceSquared;
      }
    }

    if (!nextTarget) break;
    targets.push(nextTarget);
    current = nextTarget;
  }

  return targets;
}

function updateTowers(delta, now) {
  for (const tower of state.towers) {
    const stats = getTowerStats(tower);
    tower.rangePulse = Math.max(0, tower.rangePulse - delta);
    tower.cooldownLeft = Math.max(0, tower.cooldownLeft - delta);
    if (tower.cooldownLeft > 0) continue;

    const rangeSquared = stats.range * stats.range;
    let target = null;
    let targetTravel = -1;
    for (const enemy of state.enemies) {
      const dx = tower.x - enemy.x;
      const dy = tower.y - enemy.y;
      if (dx * dx + dy * dy > rangeSquared) continue;
      if (enemy.travel > targetTravel) {
        target = enemy;
        targetTravel = enemy.travel;
      }
    }
    if (!target) continue;

    if (stats.chainRange) {
      const chainTargets = getChainTargets(target, stats);
      chainTargets.forEach((enemy, index) => {
        enemy.health -= Math.max(3, Math.round(stats.damage * 0.82 ** index));
      });
      state.arcs.push({
        points: [{ x: tower.x, y: tower.y }, ...chainTargets.map((enemy) => ({ x: enemy.x, y: enemy.y }))],
        color: stats.shotColor,
        life: 210,
        maxLife: 210,
      });
    } else if (stats.splashRadius) {
      const splashSquared = stats.splashRadius * stats.splashRadius;
      for (const enemy of state.enemies) {
        const dx = target.x - enemy.x;
        const dy = target.y - enemy.y;
        if (dx * dx + dy * dy <= splashSquared) {
          enemy.health -= stats.damage;
        }
      }
      state.blasts.push({
        x: target.x,
        y: target.y,
        radius: stats.splashRadius,
        color: stats.shotColor,
        accentColor: stats.blastColor,
        life: 420,
        maxLife: 420,
      });
    } else {
      target.health -= stats.damage;
      if (stats.slow) {
        target.slowFactor = stats.slow;
        target.slowUntil = now + stats.slowTime;
      }
    }

    if (!stats.chainRange) {
      state.shots.push({
        x1: tower.x,
        y1: tower.y,
        x2: target.x,
        y2: target.y,
        color: stats.splashRadius ? stats.blastColor : stats.shotColor,
        width: stats.splashRadius ? 9 : 4,
        life: stats.splashRadius ? 180 : 110,
        maxLife: stats.splashRadius ? 180 : 110,
        glow: Boolean(stats.splashRadius),
      });
    }

    tower.cooldownLeft = stats.cooldown;
  }
}

function removeDefeatedEnemies() {
  for (let index = state.enemies.length - 1; index >= 0; index -= 1) {
    const enemy = state.enemies[index];
    if (enemy.health > 0) continue;

    state.enemies.splice(index, 1);
    state.coins += enemy.bounty;
    state.score += 10;
    addStars(enemy.starReward || 1);
    for (let i = 0; i < 8; i += 1) {
      state.particles.push({
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos((Math.PI * 2 * i) / 8) * 55,
        vy: Math.sin((Math.PI * 2 * i) / 8) * 55,
        life: 380,
      });
    }
  }
}

function updateEffects(delta) {
  for (let index = state.shots.length - 1; index >= 0; index -= 1) {
    state.shots[index].life -= delta;
    if (state.shots[index].life <= 0) state.shots.splice(index, 1);
  }

  for (let index = state.blasts.length - 1; index >= 0; index -= 1) {
    state.blasts[index].life -= delta;
    if (state.blasts[index].life <= 0) state.blasts.splice(index, 1);
  }

  for (let index = state.arcs.length - 1; index >= 0; index -= 1) {
    state.arcs[index].life -= delta;
    if (state.arcs[index].life <= 0) state.arcs.splice(index, 1);
  }

  for (let index = state.particles.length - 1; index >= 0; index -= 1) {
    const particle = state.particles[index];
    particle.life -= delta;
    particle.x += (particle.vx * delta) / 1000;
    particle.y += (particle.vy * delta) / 1000;
    if (particle.life <= 0) state.particles.splice(index, 1);
  }
}

function checkWaveEnd() {
  if (!state.waveActive) return;
  if (state.spawnQueue.length || state.enemies.length) return;

  state.waveActive = false;
  state.coins += 25;
  profile.bestWave = Math.max(profile.bestWave, state.wave);
  addStars(10 + state.wave * 3);
  if (state.wave >= 8) {
    state.gameOver = true;
    state.won = true;
    addStars(40);
    setMessage("胜利！你守住了 8 波敌人。可以改代码加第 9 波。");
  } else {
    setMessage("这一波守住了，奖励 25 金币。准备好就开始下一波。");
  }
  saveBattleState();
}

function update(delta, now) {
  if (isPaused || state.gameOver) return;

  spawnEnemies(delta);
  moveEnemies(delta, now);
  updateTowers(delta, now);
  removeDefeatedEnemies();
  updateEffects(delta);
  checkWaveEnd();
  syncHud();
}

function drawImageCentered(image, x, y, width, height, angle = 0, alpha = 1) {
  if (!image || !image.complete) return false;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(image, -width / 2, -height / 2, width, height);
  ctx.restore();
  return true;
}

function drawSpriteFallback(x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawImageCover(target, image, x, y, width, height) {
  if (!image || !image.complete || !image.naturalWidth || !image.naturalHeight) return false;

  const imageRatio = image.naturalWidth / image.naturalHeight;
  const targetRatio = width / height;
  let sourceWidth = image.naturalWidth;
  let sourceHeight = image.naturalHeight;
  let sourceX = 0;
  let sourceY = 0;

  if (imageRatio > targetRatio) {
    sourceWidth = image.naturalHeight * targetRatio;
    sourceX = (image.naturalWidth - sourceWidth) / 2;
  } else {
    sourceHeight = image.naturalWidth / targetRatio;
    sourceY = (image.naturalHeight - sourceHeight) / 2;
  }

  target.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, x, y, width, height);
  return true;
}

function drawGrid(target = ctx) {
  target.strokeStyle = "rgba(255, 255, 255, 0.065)";
  target.lineWidth = 1;
  for (let x = 0; x <= canvas.width; x += gridSize) {
    target.beginPath();
    target.moveTo(x, 0);
    target.lineTo(x, canvas.height);
    target.stroke();
  }
  for (let y = 0; y <= canvas.height; y += gridSize) {
    target.beginPath();
    target.moveTo(0, y);
    target.lineTo(canvas.width, y);
    target.stroke();
  }
}

function drawPath(target = ctx) {
  target.lineCap = "round";
  target.lineJoin = "round";
  target.lineWidth = 58;
  target.strokeStyle = "#344154";
  target.beginPath();
  path.forEach((point, index) => {
    if (index === 0) target.moveTo(point.x, point.y);
    else target.lineTo(point.x, point.y);
  });
  target.stroke();

  target.lineWidth = 38;
  target.strokeStyle = "#4c5a6f";
  target.stroke();

  target.setLineDash([18, 18]);
  target.lineWidth = 3;
  target.strokeStyle = "rgba(255, 255, 255, 0.24)";
  target.stroke();
  target.setLineDash([]);
}

function drawBase(target = ctx) {
  const image = assets.base;
  if (target === ctx && image.complete) {
    drawImageCentered(image, 908, 250, 78, 104);
    return;
  }

  target.fillStyle = "#39d98a";
  target.beginPath();
  target.roundRect(877, 204, 62, 92, 8);
  target.fill();
}

function drawTowers() {
  for (const tower of state.towers) {
    const type = towerTypes[tower.type];
    const stats = getTowerStats(tower);
    const isSelected = tower === selectedTower;
    if (tower.rangePulse > 0) {
      ctx.save();
      ctx.globalAlpha = 0.12 * (tower.rangePulse / 900);
      ctx.fillStyle = type.color;
      ctx.beginPath();
      ctx.arc(tower.x, tower.y, stats.range, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.36 * (tower.rangePulse / 900);
      ctx.strokeStyle = type.color;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    if (isSelected) {
      ctx.save();
      ctx.strokeStyle = "#9cffc7";
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(tower.x, tower.y, stats.size * 0.48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    const drewSprite = drawImageCentered(assets[stats.sprite], tower.x, tower.y, stats.size, stats.size);
    if (!drewSprite) drawSpriteFallback(tower.x, tower.y, 18, type.color);

    if ((tower.level || 1) > 1) {
      ctx.fillStyle = "#10131a";
      ctx.beginPath();
      ctx.arc(tower.x + 20, tower.y - 21, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#9cffc7";
      ctx.font = "800 12px system-ui";
      ctx.textAlign = "center";
      ctx.fillText(tower.level, tower.x + 20, tower.y - 17);
      ctx.textAlign = "left";
    }
  }
}

function drawEnemies(now) {
  for (const enemy of state.enemies) {
    const type = enemyTypes[enemy.type];
    const slowed = now < enemy.slowUntil;
    const size = type.size;
    const alpha = slowed ? 0.86 : 1;

    if (slowed) {
      ctx.save();
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = "#8fd3ff";
      ctx.beginPath();
      ctx.arc(enemy.x, enemy.y, size * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const drewSprite = drawImageCentered(
      assets[type.sprite],
      enemy.x,
      enemy.y,
      size,
      size,
      enemy.angle,
      alpha,
    );
    if (!drewSprite) drawSpriteFallback(enemy.x, enemy.y, size * 0.28, slowed ? "#8fd3ff" : "#ff6b6b");

    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.fillRect(enemy.x - size * 0.4, enemy.y - size * 0.56, size * 0.8, 5);
    ctx.fillStyle = "#39d98a";
    ctx.fillRect(
      enemy.x - size * 0.4,
      enemy.y - size * 0.56,
      size * 0.8 * Math.max(0, enemy.health / enemy.maxHealth),
      5,
    );
  }
}

function drawBuildCell(point, valid) {
  ctx.save();
  ctx.globalAlpha = valid ? 0.34 : 0.3;
  ctx.fillStyle = valid ? "rgba(57, 217, 138, 0.28)" : "rgba(255, 107, 107, 0.3)";
  ctx.strokeStyle = valid ? "#39d98a" : "#ff6b6b";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(point.x - gridSize / 2 + 3, point.y - gridSize / 2 + 3, gridSize - 6, gridSize - 6, 7);
  ctx.fill();
  ctx.stroke();

  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = valid ? "rgba(156, 255, 199, 0.9)" : "rgba(255, 190, 190, 0.9)";
  ctx.beginPath();
  ctx.moveTo(point.x - 6, point.y);
  ctx.lineTo(point.x + 6, point.y);
  ctx.moveTo(point.x, point.y - 6);
  ctx.lineTo(point.x, point.y + 6);
  ctx.stroke();
  ctx.restore();
}

function drawBuildPreview() {
  if (!pointer || state.gameOver) return;

  const hoverTower = findTowerAt(pointer);
  if (hoverTower) {
    const stats = getTowerStats(hoverTower);
    ctx.save();
    ctx.globalAlpha = 0.1;
    ctx.fillStyle = stats.color;
    ctx.beginPath();
    ctx.arc(hoverTower.x, hoverTower.y, stats.range, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.36;
    ctx.strokeStyle = stats.color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    return;
  }

  const type = towerTypes[selectedTowerType];
  const buildPoint = snapToBuildGrid(pointer);
  const valid = canPlaceTower(buildPoint) && state.coins >= type.cost;
  drawBuildCell(buildPoint, valid);

  ctx.save();
  ctx.globalAlpha = valid ? 0.18 : 0.1;
  ctx.fillStyle = valid ? type.color : "#ff6b6b";
  ctx.beginPath();
  ctx.arc(buildPoint.x, buildPoint.y, type.range, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = valid ? 0.55 : 0.5;
  ctx.strokeStyle = valid ? type.color : "#ff6b6b";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  const drewSprite = drawImageCentered(assets[type.sprite], buildPoint.x, buildPoint.y, type.size, type.size, 0, 0.78);
  if (!drewSprite) drawSpriteFallback(buildPoint.x, buildPoint.y, 18, valid ? type.color : "#ff6b6b");
}

function drawShots() {
  ctx.lineCap = "round";
  for (const shot of state.shots) {
    const alpha = Math.max(0, shot.life / shot.maxLife);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = shot.color;
    ctx.lineWidth = shot.width || 4;
    ctx.beginPath();
    ctx.moveTo(shot.x1, shot.y1);
    ctx.lineTo(shot.x2, shot.y2);
    ctx.stroke();

    if (shot.glow) {
      ctx.globalAlpha = alpha * 0.28;
      ctx.lineWidth = 18;
      ctx.strokeStyle = "#ff82ff";
      ctx.beginPath();
      ctx.moveTo(shot.x1, shot.y1);
      ctx.lineTo(shot.x2, shot.y2);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function drawBlasts() {
  for (const blast of state.blasts) {
    const progress = 1 - blast.life / blast.maxLife;
    const easeOut = 1 - (1 - progress) ** 2;
    const radius = Math.max(8, blast.radius * easeOut);
    const alpha = Math.max(0, blast.life / blast.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha * 0.52;
    ctx.fillStyle = blast.accentColor;
    ctx.beginPath();
    ctx.arc(blast.x, blast.y, Math.max(16, radius * 0.72), 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = alpha * 0.95;
    ctx.strokeStyle = blast.color;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(blast.x, blast.y, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = blast.accentColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(blast.x, blast.y, Math.max(6, radius * 0.55), 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = alpha * 0.75;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    for (let index = 0; index < 10; index += 1) {
      const angle = (Math.PI * 2 * index) / 10 + progress * 0.7;
      const inner = radius * 0.2;
      const outer = radius * 0.72;
      ctx.beginPath();
      ctx.moveTo(blast.x + Math.cos(angle) * inner, blast.y + Math.sin(angle) * inner);
      ctx.lineTo(blast.x + Math.cos(angle) * outer, blast.y + Math.sin(angle) * outer);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawLightningPath(points, offset, alpha, width, color) {
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();

  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index];
    const end = points[index + 1];
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const length = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / length;
    const ny = dx / length;

    for (let step = 0; step <= 4; step += 1) {
      const t = step / 4;
      const jitter = step === 0 || step === 4 ? 0 : (step % 2 === 0 ? 1 : -1) * offset;
      const x = start.x + dx * t + nx * jitter;
      const y = start.y + dy * t + ny * jitter;
      if (index === 0 && step === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  }
  ctx.stroke();
}

function drawArcs() {
  for (const arc of state.arcs) {
    const alpha = Math.max(0, arc.life / arc.maxLife);
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    drawLightningPath(arc.points, 10, alpha * 0.22, 18, "#4ffaf2");
    drawLightningPath(arc.points, 7, alpha * 0.75, 7, arc.color);
    drawLightningPath(arc.points, 4, alpha, 2.5, "#ffffff");

    for (const point of arc.points.slice(1)) {
      ctx.globalAlpha = alpha * 0.82;
      ctx.fillStyle = "#d7fff9";
      ctx.beginPath();
      ctx.arc(point.x, point.y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha * 0.24;
      ctx.fillStyle = "#4ffaf2";
      ctx.beginPath();
      ctx.arc(point.x, point.y, 18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawParticles() {
  ctx.fillStyle = "#ffd166";
  for (const particle of state.particles) {
    ctx.globalAlpha = Math.max(0, particle.life / 380);
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawOverlay() {
  if (!isPaused && !state.gameOver) return;

  ctx.fillStyle = "rgba(10, 13, 18, 0.58)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#f5f7fb";
  ctx.textAlign = "center";
  ctx.font = "800 42px system-ui";
  const text = state.won ? "胜利" : state.gameOver ? "游戏结束" : "已暂停";
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  ctx.textAlign = "left";
}

function renderStaticMap() {
  mapCtx.clearRect(0, 0, mapLayer.width, mapLayer.height);
  const hasBackground = drawImageCover(mapCtx, assets.saturnSurface, 0, 0, mapLayer.width, mapLayer.height);
  if (!hasBackground) {
    mapCtx.fillStyle = "#2a2319";
    mapCtx.fillRect(0, 0, mapLayer.width, mapLayer.height);
  }
  mapCtx.fillStyle = "rgba(8, 11, 16, 0.36)";
  mapCtx.fillRect(0, 0, mapLayer.width, mapLayer.height);
  drawGrid(mapCtx);
  drawPath(mapCtx);
}

function draw(now) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(mapLayer, 0, 0);
  drawBase();
  drawTowers();
  drawBuildPreview();
  drawEnemies(now);
  drawShots();
  drawBlasts();
  drawArcs();
  drawParticles();
  drawOverlay();
}

function loop(now) {
  const delta = Math.min(40, now - lastTime || 16);
  lastTime = now;
  update(delta, now);
  draw(now);
  requestAnimationFrame(loop);
}

function selectTower(type) {
  if (!profile.unlocked[type]) {
    setMessage(`${towerTypes[type].name}还未解锁，可以在商城用星币购买。`);
    syncShop();
    return;
  }

  selectedTowerType = type;
  selectedTower = null;
  basicTowerButton.classList.toggle("selected", type === "basic");
  slowTowerButton.classList.toggle("selected", type === "slow");
  splashTowerButton.classList.toggle("selected", type === "splash");
  chainTowerButton.classList.toggle("selected", type === "chain");
  syncTowerPanel();
  setMessage(`已选择${towerTypes[type].name}。`);
}

function upgradeSelectedTower() {
  if (!selectedTower || !state.towers.includes(selectedTower)) return;

  const level = selectedTower.level || 1;
  if (level >= maxTowerLevel) return;

  const cost = getUpgradeCost(selectedTower);
  if (state.coins < cost) {
    setMessage(`升级需要 ${cost} 金币。`);
    syncTowerPanel();
    return;
  }

  state.coins -= cost;
  selectedTower.level = level + 1;
  selectedTower.rangePulse = 1200;
  selectedTower.cooldownLeft = 0;
  for (let i = 0; i < 12; i += 1) {
    state.particles.push({
      x: selectedTower.x,
      y: selectedTower.y,
      vx: Math.cos((Math.PI * 2 * i) / 12) * 75,
      vy: Math.sin((Math.PI * 2 * i) / 12) * 75,
      life: 420,
    });
  }
  setMessage(`${towerTypes[selectedTower.type].name}升级到 Lv.${selectedTower.level}。`);
  syncHud();
  saveBattleState();
}

canvas.addEventListener("click", handleCanvasClick);
canvas.addEventListener("mousemove", (event) => {
  pointer = canvasPointFromEvent(event);
});
canvas.addEventListener("mouseleave", () => {
  pointer = null;
});
startWaveButton.addEventListener("click", startNextWave);
resetButton.addEventListener("click", () => resetGame(true));
pauseButton.addEventListener("click", () => {
  isPaused = !isPaused;
  pauseButton.textContent = isPaused ? "继续" : "暂停";
  setMessage(isPaused ? "游戏暂停了。" : "继续防守。");
});
basicTowerButton.addEventListener("click", () => selectTower("basic"));
slowTowerButton.addEventListener("click", () => selectTower("slow"));
splashTowerButton.addEventListener("click", () => selectTower("splash"));
chainTowerButton.addEventListener("click", () => selectTower("chain"));
upgradeTowerButton.addEventListener("click", upgradeSelectedTower);

profile = loadProfile();
if (!loadBattleState()) resetGame(false);
renderStaticMap();
requestAnimationFrame(loop);
window.addEventListener("pagehide", saveBattleState);
