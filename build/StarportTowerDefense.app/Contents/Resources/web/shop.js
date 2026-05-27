const saveKey = "starportTowerDefenseProfileV1";

const towerCatalog = {
  basic: {
    name: "脉冲塔",
    unlockCost: 0,
  },
  slow: {
    name: "冰霜塔",
    unlockCost: 80,
  },
  splash: {
    name: "裂波塔",
    unlockCost: 140,
  },
  chain: {
    name: "电磁塔",
    unlockCost: 220,
  },
};

const shopStarsText = document.querySelector("#shopStarsText");
const shopBestWaveText = document.querySelector("#shopBestWaveText");
const shopUnlockedText = document.querySelector("#shopUnlockedText");
const shopMessageText = document.querySelector("#shopMessageText");
const shopCards = [...document.querySelectorAll("[data-shop-tower]")];

let profile = loadProfile();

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
    setMessage("浏览器没有开放本地存档，购买可能无法保存。");
  }
}

function setMessage(text) {
  shopMessageText.textContent = text;
}

function syncShop() {
  const unlockedCount = Object.values(profile.unlocked).filter(Boolean).length;
  shopStarsText.textContent = profile.stars;
  shopBestWaveText.textContent = profile.bestWave;
  shopUnlockedText.textContent = `${unlockedCount}/4`;

  shopCards.forEach((card) => {
    const type = card.dataset.shopTower;
    const tower = towerCatalog[type];
    const unlocked = Boolean(profile.unlocked[type]);
    card.classList.toggle("unlocked", unlocked);
    card.disabled = unlocked;
    const priceText = card.querySelector("b");
    if (priceText) priceText.textContent = unlocked ? "已解锁" : `${tower.unlockCost} 星币`;
  });
}

function buyTower(type) {
  const tower = towerCatalog[type];
  if (!tower || type === "basic") return;

  if (profile.unlocked[type]) {
    setMessage(`${tower.name}已经解锁了。`);
    return;
  }

  if (profile.stars < tower.unlockCost) {
    setMessage(`星币不足：解锁${tower.name}需要 ${tower.unlockCost} 星币。`);
    return;
  }

  profile.stars -= tower.unlockCost;
  profile.unlocked[type] = true;
  saveProfile();
  syncShop();
  setMessage(`已解锁${tower.name}，返回战斗即可建造。`);
}

shopCards.forEach((card) => {
  card.addEventListener("click", () => buyTower(card.dataset.shopTower));
});

syncShop();
