/* Maschoff Home — Core Application Logic */
(function () {
  "use strict";

  const DATA = window.MASCHOFF_DATA;
  const DAYS = DATA.DAYS;
  const SHORT_DAYS = DATA.SHORT_DAYS;
  const MEAL_TYPES = DATA.MEAL_TYPES || ["Breakfast", "Lunch", "Dinner", "Side / Snack", "CREAMi XL"];
  const AISLES = DATA.AISLES;
  const AISLE_NAMES = DATA.AISLE_NAMES;
  const DEFAULT_CATALOG = DATA.DEFAULT_CATALOG || {};
  const PANTRY_STAPLE_REGEX = DATA.PANTRY_STAPLE_REGEX;
  const QUICK_ADD_SUGGESTIONS = DATA.QUICK_ADD_SUGGESTIONS;
  const DEFAULT_RECIPES = DATA.DEFAULT_RECIPES;
  const DEFAULT_STARTER_GROCERIES = DATA.DEFAULT_STARTER_GROCERIES;
  const DEFAULT_WEEKS = DATA.DEFAULT_WEEKS;
  const createEmptyWeek = DATA.createEmptyWeek;

  // ==================== SAFE STORAGE & HTML ESCAPING ====================
  const memoryStorage = {};
  function safeGetStorage(key) {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        const val = window.localStorage.getItem(key);
        if (val !== null) return val;
      }
    } catch (e) {}
    return Object.prototype.hasOwnProperty.call(memoryStorage, key) ? memoryStorage[key] : null;
  }

  function safeSetStorage(key, value) {
    memoryStorage[key] = value;
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(key, value);
      }
    } catch (e) {}
  }

  function safeRemoveStorage(key) {
    delete memoryStorage[key];
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.removeItem(key);
      }
    } catch (e) {}
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function cloneDeep(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function parseNumberFromBadge(str) {
    const m = String(str || "").match(/(\d+(?:\.\d+)?)/);
    return m ? Math.round(parseFloat(m[1])) : 0;
  }

  function formatQty(qty) {
    const n = Math.round((Number(qty) || 0) * 100) / 100;
    if (n === 0) return "";
    if (Math.abs(n - 0.25) < 0.02) return "¼";
    if (Math.abs(n - 0.33) < 0.02) return "⅓";
    if (Math.abs(n - 0.5) < 0.02) return "½";
    if (Math.abs(n - 0.67) < 0.02) return "⅔";
    if (Math.abs(n - 0.75) < 0.02) return "¾";
    if (Math.abs(n - 1.5) < 0.02) return "1½";
    if (Math.abs(n - 1.25) < 0.02) return "1¼";
    return String(n);
  }

  function getAisleIcon(aisleName) {
    const found = AISLES.find(a => a.name === aisleName);
    return found ? found.icon : "🛒";
  }

  function getAisleLabel(aisleName) {
    const found = AISLES.find(a => a.name === aisleName);
    return found ? (found.label || found.name) : aisleName;
  }

  function getRecipeEmoji(category) {
    if (category === "Ninja CREAMi XL 24 oz") return "🍨";
    if (category === "Air Fryer Sides & Snacks") return "🧀";
    if (category === "Bowls & Skillets") return "🥘";
    return "🍽️";
  }

  // ==================== STATE ====================
  const CLIENT_ID = "c-" + Math.random().toString(36).slice(2, 10);
  const DEFAULT_CLOUD_SYNC_URL = "https://maschoff-home-default-rtdb.firebaseio.com";
  let householdCode = (safeGetStorage("maschoff_household_code") || "MASCHOFF-HOME").toUpperCase();
  let kitchenName = safeGetStorage("maschoff_kitchen_name") || "Maschoff Home";
  const cloudSyncDisabled = safeGetStorage("maschoff_cloud_sync_disabled") === "true";
  const storedCloudUrl = (safeGetStorage("maschoff_cloud_sync_url") || "").trim().replace(/\/+$/, "");
  let cloudSyncUrl = cloudSyncDisabled ? "" : (storedCloudUrl || DEFAULT_CLOUD_SYNC_URL);
  let currentTheme = safeGetStorage("maschoff_theme") || "light";
  let forceWelcomeSetup = false;

  let appState = {
    groceries: cloneDeep(DEFAULT_STARTER_GROCERIES),
    customRecipes: [],
    deletedRecipeIds: [],
    customCatalog: {},
    hiddenCatalogItems: [],
    weeks: cloneDeep(DEFAULT_WEEKS),
    favorites: ["af-01-mayo-panko-haddock", "creami-25-choc-pb-cup", "creami-27-caramel-cow-tracks"],
    updatedAt: 0
  };

  function getTodayDayIndex() {
    const jsDay = new Date().getDay();
    return jsDay === 0 ? 6 : jsDay - 1;
  }

  let activeWeekIndex = 0;
  let selectedDayIndex = getTodayDayIndex();
  let activeAisleFilter = "All";
  let activeVaultFilter = "All";
  let activeCatalogCategory = "All";
  let catalogEditMode = false;
  let ocrLayoutMode = "two-col";
  let homeMenuCollapsed = safeGetStorage("maschoff_home_menu_collapsed") === "true";
  let checkedGroupExpanded = false;

  // Modal working state
  let currentDetailRecipeId = null;
  let detailScale = 1;
  let detailCheckedIndices = new Set();
  let detailDoneSteps = new Set();

  let pickerItems = [];
  let mealPickerTarget = null; // { weekIdx, day, uid, mealType }
  let mealPickerMode = "all";
  let recipePendingSchedule = null;
  let editingGroceryId = null;
  let editingCustomRecipeId = null;

  // Undo state
  let undoAction = null;
  let toastTimer = null;

  // Cloud Sync runtime state
  let syncEventSource = null;
  let syncPushTimer = null;
  let syncReconnectTimer = null;
  let syncFallbackPollTimer = null;
  let syncReconnectAttempts = 0;
  let cloudSyncStatus = cloudSyncUrl ? "connecting" : "local";

  // ==================== DATE & RECIPE HELPERS ====================
  function getAllRecipes() {
    const custom = Array.isArray(appState.customRecipes) ? appState.customRecipes : [];
    const deleted = new Set(Array.isArray(appState.deletedRecipeIds) ? appState.deletedRecipeIds : []);
    return [...custom, ...DEFAULT_RECIPES].filter(r => !deleted.has(r.id));
  }

  function normalizeDayObject(dayObj) {
    if (!dayObj || typeof dayObj !== "object") return { meals: [] };
    if (Array.isArray(dayObj.meals)) {
      return {
        meals: dayObj.meals
          .filter(m => m && m.recipeId)
          .map((m, idx) => ({
            uid: m.uid || `m-${idx}-${m.recipeId}`,
            recipeId: m.recipeId,
            mealType: m.mealType || "Dinner"
          }))
      };
    }
    // Migrate legacy { mainId, sideId, creamiId } seamlessly
    const migrated = [];
    if (dayObj.mainId) migrated.push({ uid: `m-main-${dayObj.mainId}`, recipeId: dayObj.mainId, mealType: "Dinner" });
    if (dayObj.sideId) migrated.push({ uid: `m-side-${dayObj.sideId}`, recipeId: dayObj.sideId, mealType: "Side / Snack" });
    if (dayObj.creamiId) migrated.push({ uid: `m-creami-${dayObj.creamiId}`, recipeId: dayObj.creamiId, mealType: "CREAMi XL" });
    return { meals: migrated };
  }

  function ensureDayMealsArray(weekIdx, fullDay) {
    if (!appState.weeks[weekIdx]) appState.weeks[weekIdx] = createEmptyWeek();
    const normalized = normalizeDayObject(appState.weeks[weekIdx][fullDay]);
    appState.weeks[weekIdx][fullDay] = normalized;
    return normalized.meals;
  }

  function removeRecipeFromWeeks(recipeId) {
    if (!Array.isArray(appState.weeks)) return;
    appState.weeks.forEach((weekObj, wIdx) => {
      if (!weekObj) return;
      DAYS.forEach(day => {
        const meals = ensureDayMealsArray(wIdx, day);
        appState.weeks[wIdx][day].meals = meals.filter(m => m.recipeId !== recipeId);
      });
    });
  }

  function updateRestoreDeletedButton() {
    const btn = document.getElementById("restoreDeletedRecipesBtn");
    if (!btn) return;
    const count = Array.isArray(appState.deletedRecipeIds) ? appState.deletedRecipeIds.length : 0;
    btn.classList.toggle("hidden", count === 0);
    btn.textContent = `Restore ${count} Deleted Built-In Recipe${count === 1 ? "" : "s"}`;
  }

  function findRecipeById(id) {
    return getAllRecipes().find(r => r.id === id) || null;
  }

  function isFavorite(recipeId) {
    return Array.isArray(appState.favorites) && appState.favorites.includes(recipeId);
  }

  function toggleFavorite(recipeId) {
    if (!Array.isArray(appState.favorites)) appState.favorites = [];
    if (appState.favorites.includes(recipeId)) {
      appState.favorites = appState.favorites.filter(id => id !== recipeId);
      showToast("Removed from Favorites");
    } else {
      appState.favorites.unshift(recipeId);
      showToast("Saved to Favorites ♥");
    }
    saveState();
    renderRecipeVault();
    if (currentDetailRecipeId === recipeId) updateDetailFavoriteButton();
  }

  function getMondayOfCurrentWeek() {
    const now = new Date();
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1);
    return new Date(now.getFullYear(), now.getMonth(), diff);
  }

  function getWeekDateRange(weekIdx) {
    const baseMonday = getMondayOfCurrentWeek();
    const start = new Date(baseMonday);
    start.setDate(baseMonday.getDate() + weekIdx * 7);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    const fmt = (d) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    return { start, end, label: `${fmt(start)} – ${fmt(end)}` };
  }

  function getDayInfo(weekIdx, dayIdx) {
    const { start } = getWeekDateRange(weekIdx);
    const d = new Date(start);
    d.setDate(start.getDate() + dayIdx);
    const now = new Date();
    const isToday =
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();

    return {
      dateObj: d,
      dayNumber: d.getDate(),
      shortDay: SHORT_DAYS[dayIdx],
      fullDay: DAYS[dayIdx],
      monthDay: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      isToday
    };
  }

  function getDayMeals(weekIdx, fullDay) {
    const weekObj = appState.weeks[weekIdx] || {};
    const normalized = normalizeDayObject(weekObj[fullDay]);
    return normalized.meals
      .map(entry => ({
        uid: entry.uid,
        label: entry.mealType || "Dinner",
        mealType: entry.mealType || "Dinner",
        recipe: findRecipeById(entry.recipeId)
      }))
      .filter(m => Boolean(m.recipe));
  }

  function addMealToDay(weekIdx, fullDay, recipeId, mealType) {
    const meals = ensureDayMealsArray(weekIdx, fullDay);
    const uid = "meal-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6);
    meals.push({ uid, recipeId, mealType: mealType || "Dinner" });
    return uid;
  }

  function swapMealOnDay(weekIdx, fullDay, uid, recipeId, mealType) {
    const meals = ensureDayMealsArray(weekIdx, fullDay);
    const found = meals.find(m => m.uid === uid);
    if (found) {
      found.recipeId = recipeId;
      if (mealType) found.mealType = mealType;
    } else {
      addMealToDay(weekIdx, fullDay, recipeId, mealType);
    }
  }

  function removeMealFromDay(weekIdx, fullDay, uid) {
    const snapshot = cloneDeep(appState.weeks);
    const meals = ensureDayMealsArray(weekIdx, fullDay);
    const target = meals.find(m => m.uid === uid);
    const recipe = target ? findRecipeById(target.recipeId) : null;
    appState.weeks[weekIdx][fullDay].meals = meals.filter(m => m.uid !== uid);
    saveState();
    renderHomeScreen();
    renderMultiWeekPlanner();
    showToast(`Removed ${recipe ? `"${recipe.title}"` : "meal"} from ${fullDay}`, {
      onUndo: () => {
        appState.weeks = snapshot;
        saveState();
        renderHomeScreen();
        renderMultiWeekPlanner();
      }
    });
  }

  function computeDayMacros(weekIdx, fullDay) {
    const meals = getDayMeals(weekIdx, fullDay);
    let protein = 0;
    let calories = 0;
    let count = 0;
    meals.forEach(m => {
      if (m.recipe) {
        count++;
        protein += parseNumberFromBadge(m.recipe.protein);
        calories += parseNumberFromBadge(m.recipe.calories);
      }
    });
    return { protein, calories, count };
  }

  // ==================== TOAST WITH OPTIONAL UNDO ====================
  function showToast(msg, opts) {
    const options = typeof opts === "boolean" ? { isWarning: opts } : (opts || {});
    const el = document.getElementById("toastBanner");
    const msgEl = document.getElementById("toastMessage");
    const undoBtn = document.getElementById("toastUndoBtn");
    if (!el || !msgEl) return;

    msgEl.textContent = msg;
    el.style.backgroundColor = options.isWarning ? "var(--terracotta)" : "#1B1917";

    if (typeof options.onUndo === "function") {
      undoAction = options.onUndo;
      undoBtn.classList.remove("hidden");
    } else {
      undoAction = null;
      undoBtn.classList.add("hidden");
    }

    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.add("hidden");
      undoAction = null;
    }, options.onUndo ? 4800 : 3000);
  }

  // ==================== THEME MANAGEMENT ====================
  function applyTheme(theme) {
    currentTheme = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", currentTheme);
    safeSetStorage("maschoff_theme", currentTheme);
    const sun = document.getElementById("themeIconSun");
    const moon = document.getElementById("themeIconMoon");
    if (sun && moon) {
      sun.classList.toggle("hidden", currentTheme !== "dark");
      moon.classList.toggle("hidden", currentTheme === "dark");
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", currentTheme === "dark" ? "#151412" : "#1A4731");
    }
  }

  // ==================== AISLE DETECTION & ITEM PARSING ====================
  function detectAisle(itemName) {
    const n = String(itemName || "").toLowerCase();
    if (/(paper towel|toilet paper|trash bag|dish soap|dishwasher|laundry|detergent|ziploc|foil|parchment|liner|hand soap|toothpaste|shampoo|tissue|napkin|sponge|bleach|cleaner|wipe)/.test(n)) return "Household & Paper";
    if (/(dog food|cat food|dog treat|cat litter|pet|vitamin|battery|batteries)/.test(n)) return "Pet & Other";
    if (/(bread|tortilla|wrap|bun|bagel|muffin|roll|pita|croissant)/.test(n)) return "Bakery & Bread";
    if (/(haddock|cod|salmon|shrimp|fish|fillet|seafood|tuna|tilapia)/.test(n)) return "Seafood";
    if (/(chicken|beef|steak|pork|turkey|bacon|ham|sausage|cutlet|tenderloin|meatball|deli|roast)/.test(n)) return "Meat & Poultry";
    if (/(milk|fairlife|yogurt|cheese|butter|egg|cream|parmesan|cheddar|cottage|buttermilk|sour cream|creamer|half and half)/.test(n)) return "Dairy";
    if (/(frozen|curd|ice cream|fries|tater|waffle)/.test(n)) return "Frozen";
    if (/(lemon|lime|apple|banana|strawberr|blueberr|berr|grape|orange|salad|broccoli|asparagus|lettuce|romaine|spinach|onion|garlic|pepper|tomato|potato|avocado|zucchini|brussels|cauliflower|green bean|carrot|celery|cucumber)/.test(n)) return "Produce";
    if (/(oreo|chip|pretzel|cracker|cookie|reese|thin mint|candy|snack|bar|pecan|almond|nut|brownie|sprinkle|popcorn)/.test(n)) return "Snacks & Mix-Ins";
    return "Pantry";
  }

  function rememberItemInCatalog(name, aisle) {
    const clean = String(name || "").trim();
    if (!clean || clean.length < 2) return;
    const cat = AISLE_NAMES.includes(aisle) ? aisle : detectAisle(clean);
    const lower = clean.toLowerCase();

    if (!appState.customCatalog || typeof appState.customCatalog !== "object") appState.customCatalog = {};
    if (!Array.isArray(appState.hiddenCatalogItems)) appState.hiddenCatalogItems = [];

    // Unhide if previously hidden
    appState.hiddenCatalogItems = appState.hiddenCatalogItems.filter(h => h.toLowerCase() !== lower);

    // Check if already exists in default or custom catalog under any aisle
    const inDefault = Object.values(DEFAULT_CATALOG).some(list =>
      Array.isArray(list) && list.some(item => item.toLowerCase() === lower)
    );
    const inCustom = Object.values(appState.customCatalog).some(list =>
      Array.isArray(list) && list.some(item => item.toLowerCase() === lower)
    );
    if (inDefault || inCustom) return;

    if (!Array.isArray(appState.customCatalog[cat])) appState.customCatalog[cat] = [];
    appState.customCatalog[cat].unshift(clean);
  }

  function getCatalogItemsForAisle(aisleName) {
    const hiddenSet = new Set((appState.hiddenCatalogItems || []).map(x => x.toLowerCase()));
    const defaults = Array.isArray(DEFAULT_CATALOG[aisleName]) ? DEFAULT_CATALOG[aisleName] : [];
    const custom = (appState.customCatalog && Array.isArray(appState.customCatalog[aisleName])) ? appState.customCatalog[aisleName] : [];

    const seen = new Set();
    const combined = [];
    [...custom, ...defaults].forEach(item => {
      const clean = String(item || "").trim();
      const lower = clean.toLowerCase();
      if (!clean || seen.has(lower) || hiddenSet.has(lower)) return;
      seen.add(lower);
      combined.push(clean);
    });
    return combined;
  }

  function isPantryStaple(itemName) {
    return PANTRY_STAPLE_REGEX.test(String(itemName || ""));
  }

  function isAlreadyOnActiveList(itemName) {
    const target = String(itemName || "").trim().toLowerCase();
    if (!target) return false;
    return appState.groceries.some(g => !g.checked && g.name.trim().toLowerCase() === target);
  }

  function parseSpokenOrTypedItems(rawInput) {
    const wordNumbers = {
      "a dozen": "12",
      "half a": "0.5",
      "half": "0.5",
      "one": "1",
      "two": "2",
      "three": "3",
      "four": "4",
      "five": "5",
      "six": "6",
      "seven": "7",
      "eight": "8",
      "nine": "9",
      "ten": "10",
      "twelve": "12"
    };

    const cleanedInput = String(rawInput || "")
      .replace(/^(please\s+)?(add|buy|get|grab|put|we need|i need|need)\s+/i, "")
      .replace(/\s+(to\s+(the\s+|my\s+)?(shopping\s+|grocery\s+)?list)$/i, "")
      .trim();

    const parts = cleanedInput
      .split(/,|\n|;|\band\b|\bplus\b/i)
      .map(s => s.trim())
      .filter(Boolean);

    return parts.map(rawPart => {
      let part = rawPart.replace(/^(add|buy|get|some|a|an)\s+/i, "").trim();
      for (const [word, num] of Object.entries(wordNumbers)) {
        const re = new RegExp(`^${word}\\b`, "i");
        if (re.test(part)) {
          part = part.replace(re, num);
          break;
        }
      }

      const match = part.match(/^(\d+(?:\.\d+)?|\d+\/\d+)\s*(lbs?|pounds?|oz|ounces?|cups?|tbsp|tsp|bags?|packs?|cans?|boxes?|bottles?|cartons?|tubs?|gallons?|fillets?|whole|sheets?|bunches?|heads?)?\s*(?:of\s+)?(.+)$/i);
      let qty = 1;
      let unit = "";
      let name = part;

      if (match) {
        if (match[1].includes("/")) {
          const bits = match[1].split("/").map(Number);
          qty = bits[1] ? Math.round((bits[0] / bits[1]) * 100) / 100 : 1;
        } else {
          qty = parseFloat(match[1]);
        }
        unit = match[2] ? match[2].toLowerCase() : "";
        name = match[3].trim();
      }

      name = name.replace(/[.!?]+$/, "").trim();
      if (!name) return null;
      name = name.charAt(0).toUpperCase() + name.slice(1);
      return {
        id: "item-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
        name,
        qty: qty || 1,
        unit,
        aisle: detectAisle(name),
        checked: false
      };
    }).filter(Boolean);
  }

  function addItemsToGroceryList(itemsToAdd, silent, opts) {
    if (!Array.isArray(itemsToAdd) || itemsToAdd.length === 0) return;
    const options = opts || {};

    let addedCount = 0;
    for (const incoming of itemsToAdd) {
      const cleanName = String(incoming.name || "").trim();
      if (!cleanName) continue;
      const resolvedAisle = incoming.aisle || detectAisle(cleanName);

      if (options.rememberInCatalog) {
        rememberItemInCatalog(cleanName, resolvedAisle);
      }

      const existing = appState.groceries.find(
        g => !g.checked && g.name.toLowerCase() === cleanName.toLowerCase() && (g.unit || "") === (incoming.unit || "")
      );

      if (existing) {
        existing.qty = Math.round(((Number(existing.qty) || 1) + (Number(incoming.qty) || 1)) * 100) / 100;
      } else {
        appState.groceries.push({
          id: incoming.id || "item-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
          name: cleanName,
          qty: Number(incoming.qty) || 1,
          unit: incoming.unit || "",
          aisle: resolvedAisle,
          checked: false
        });
      }
      addedCount++;
    }

    if (addedCount > 0) {
      saveState();
      renderHomeScreen();
      if (!silent) {
        showToast(`Added ${addedCount} item${addedCount === 1 ? "" : "s"} to Shopping List`);
      }
    }
  }

  // ==================== PERSISTENCE & LIVE CLOUD SYNC ====================
  function getStorageKey() {
    return `maschoff_home_v6_${householdCode}`;
  }

  function loadStateFromStorage() {
    try {
      const raw = safeGetStorage(getStorageKey());
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.groceries)) appState.groceries = parsed.groceries;
      if (parsed && Array.isArray(parsed.customRecipes)) appState.customRecipes = parsed.customRecipes;
      if (parsed && Array.isArray(parsed.deletedRecipeIds)) appState.deletedRecipeIds = parsed.deletedRecipeIds;
      if (parsed && parsed.customCatalog && typeof parsed.customCatalog === "object") appState.customCatalog = parsed.customCatalog;
      if (parsed && Array.isArray(parsed.hiddenCatalogItems)) appState.hiddenCatalogItems = parsed.hiddenCatalogItems;
      if (parsed && Array.isArray(parsed.weeks) && parsed.weeks.length > 0) appState.weeks = parsed.weeks;
      if (parsed && Array.isArray(parsed.favorites)) appState.favorites = parsed.favorites;
      if (parsed && typeof parsed.updatedAt === "number") appState.updatedAt = parsed.updatedAt;
    } catch (e) {}
  }

  function saveState(skipCloudPush, preserveTimestamp) {
    if (!preserveTimestamp) {
      appState.updatedAt = Date.now();
    }
    try {
      safeSetStorage(getStorageKey(), JSON.stringify({
        groceries: appState.groceries,
        customRecipes: appState.customRecipes || [],
        deletedRecipeIds: appState.deletedRecipeIds || [],
        customCatalog: appState.customCatalog || {},
        hiddenCatalogItems: appState.hiddenCatalogItems || [],
        weeks: appState.weeks,
        favorites: appState.favorites || [],
        updatedAt: appState.updatedAt
      }));
    } catch (e) {}

    if (!skipCloudPush && cloudSyncUrl) {
      scheduleCloudPush();
    }
  }

  function getCloudRoomEndpoint() {
    if (!cloudSyncUrl) return "";
    const safeRoom = householdCode.replace(/[^A-Z0-9_-]/gi, "_");
    return `${cloudSyncUrl}/maschoff_households/${encodeURIComponent(safeRoom)}.json`;
  }

  function updateCloudSyncUI() {
    const dot = document.getElementById("headerSyncDot");
    const label = document.getElementById("headerSyncLabel");
    const badge = document.getElementById("cloudSyncBadge");
    const syncNowBtn = document.getElementById("syncNowBtn");
    const disconnectBtn = document.getElementById("disconnectCloudSyncBtn");

    if (!dot || !label) return;

    if (!cloudSyncUrl) {
      dot.className = "w-2 h-2 rounded-full bg-[#968F84] shrink-0";
      label.textContent = "Private on this phone";
      if (badge) {
        badge.textContent = "Private (Local)";
        badge.className = "px-2.5 py-1 rounded-full text-[11px] font-bold surface-subtle text-muted shrink-0";
      }
      if (syncNowBtn) syncNowBtn.classList.add("hidden");
      if (disconnectBtn) disconnectBtn.classList.add("hidden");
      return;
    }

    if (syncNowBtn) syncNowBtn.classList.remove("hidden");
    if (disconnectBtn) disconnectBtn.classList.remove("hidden");

    if (cloudSyncStatus === "connected") {
      dot.className = "w-2 h-2 rounded-full bg-[#16A34A] sync-dot-live shrink-0";
      label.textContent = householdCode === "MASCHOFF-HOME"
        ? "Live Sync • Connected with Dee"
        : `Live Sync • ${householdCode}`;
      if (badge) {
        badge.textContent = "Live Connected";
        badge.className = "px-2.5 py-1 rounded-full text-[11px] font-bold bg-forest text-white shrink-0";
      }
    } else if (cloudSyncStatus === "syncing" || cloudSyncStatus === "connecting") {
      dot.className = "w-2 h-2 rounded-full bg-[#D97706] sync-dot-live";
      label.textContent = "Syncing...";
      if (badge) {
        badge.textContent = "Syncing...";
        badge.className = "px-2.5 py-1 rounded-full text-[11px] font-bold bg-terracotta-soft text-terracotta shrink-0";
      }
    } else {
      dot.className = "w-2 h-2 rounded-full bg-[#DC2626]";
      label.textContent = "Sync Offline (Local Saved)";
      if (badge) {
        badge.textContent = "Connection Error";
        badge.className = "px-2.5 py-1 rounded-full text-[11px] font-bold bg-terracotta text-white shrink-0";
      }
    }
  }

  function applyRemoteState(remoteData) {
    if (!remoteData || typeof remoteData !== "object") return;
    if (remoteData.lastClientId === CLIENT_ID) return;
    if (typeof remoteData.updatedAt === "number" && remoteData.updatedAt <= (appState.updatedAt || 0)) {
      return;
    }

    if (Array.isArray(remoteData.groceries)) appState.groceries = remoteData.groceries;
    if (Array.isArray(remoteData.customRecipes)) appState.customRecipes = remoteData.customRecipes;
    if (Array.isArray(remoteData.deletedRecipeIds)) appState.deletedRecipeIds = remoteData.deletedRecipeIds;
    if (remoteData.customCatalog && typeof remoteData.customCatalog === "object") appState.customCatalog = remoteData.customCatalog;
    if (Array.isArray(remoteData.hiddenCatalogItems)) appState.hiddenCatalogItems = remoteData.hiddenCatalogItems;
    if (Array.isArray(remoteData.weeks) && remoteData.weeks.length > 0) appState.weeks = remoteData.weeks;
    if (Array.isArray(remoteData.favorites)) appState.favorites = remoteData.favorites;
    appState.updatedAt = remoteData.updatedAt || Date.now();

    saveState(true, true);
    renderAllViews();
  }

  async function pushStateToCloud() {
    const endpoint = getCloudRoomEndpoint();
    if (!endpoint) return;
    cloudSyncStatus = "syncing";
    updateCloudSyncUI();
    try {
      const payload = {
        groceries: appState.groceries,
        customRecipes: appState.customRecipes || [],
        deletedRecipeIds: appState.deletedRecipeIds || [],
        customCatalog: appState.customCatalog || {},
        hiddenCatalogItems: appState.hiddenCatalogItems || [],
        weeks: appState.weeks,
        favorites: appState.favorites || [],
        updatedAt: appState.updatedAt || Date.now(),
        lastClientId: CLIENT_ID
      };
      const res = await fetch(endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      cloudSyncStatus = "connected";
    } catch (e) {
      cloudSyncStatus = "error";
    }
    updateCloudSyncUI();
  }

  function scheduleCloudPush() {
    clearTimeout(syncPushTimer);
    syncPushTimer = setTimeout(() => {
      pushStateToCloud();
    }, 350);
  }

  function stopCloudSyncStreams() {
    clearTimeout(syncReconnectTimer);
    clearInterval(syncFallbackPollTimer);
    syncFallbackPollTimer = null;
    if (syncEventSource) {
      try { syncEventSource.close(); } catch (e) {}
      syncEventSource = null;
    }
  }

  async function pullLatestFromCloud(seedIfEmpty) {
    const endpoint = getCloudRoomEndpoint();
    if (!endpoint) return false;
    try {
      const res = await fetch(endpoint, { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const remoteData = await res.json();
      if (remoteData && typeof remoteData === "object" && remoteData.updatedAt) {
        if (remoteData.updatedAt > (appState.updatedAt || 0)) {
          applyRemoteState(remoteData);
        } else if ((appState.updatedAt || 0) > remoteData.updatedAt) {
          await pushStateToCloud();
        }
      } else if (seedIfEmpty) {
        await pushStateToCloud();
      }
      cloudSyncStatus = "connected";
      updateCloudSyncUI();
      return true;
    } catch (e) {
      cloudSyncStatus = "error";
      updateCloudSyncUI();
      return false;
    }
  }

  async function pullAndSubscribeCloudSync(forcePushIfEmpty) {
    stopCloudSyncStreams();

    const endpoint = getCloudRoomEndpoint();
    if (!endpoint) {
      cloudSyncStatus = "local";
      updateCloudSyncUI();
      return;
    }

    cloudSyncStatus = "connecting";
    updateCloudSyncUI();

    const ok = await pullLatestFromCloud(true || forcePushIfEmpty);
    if (!ok) {
      scheduleCloudReconnect();
      return;
    }

    syncReconnectAttempts = 0;

    // Open Server-Sent Events stream for instant real-time updates from Firebase RTDB
    if (typeof window.EventSource !== "undefined") {
      syncEventSource = new EventSource(endpoint);
      syncEventSource.addEventListener("put", (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          if (msg && msg.path === "/" && msg.data) {
            applyRemoteState(msg.data);
          }
          cloudSyncStatus = "connected";
          syncReconnectAttempts = 0;
          updateCloudSyncUI();
        } catch (e) {}
      });
      syncEventSource.addEventListener("patch", () => {
        pullLatestFromCloud(false);
      });
      syncEventSource.onerror = () => {
        cloudSyncStatus = "error";
        updateCloudSyncUI();
        scheduleCloudReconnect();
      };
    }

    // Gentle safety-net poll every 12s while visible (protects iPhone PWAs if Safari suspends SSE)
    syncFallbackPollTimer = setInterval(() => {
      if (document.visibilityState === "visible" && cloudSyncUrl && navigator.onLine !== false) {
        pullLatestFromCloud(false);
      }
    }, 12000);
  }

  function scheduleCloudReconnect() {
    if (!cloudSyncUrl) return;
    clearTimeout(syncReconnectTimer);
    const delayMs = Math.min(15000, 3000 * Math.pow(1.6, syncReconnectAttempts));
    syncReconnectAttempts = Math.min(syncReconnectAttempts + 1, 5);
    syncReconnectTimer = setTimeout(() => {
      if (cloudSyncUrl && document.visibilityState === "visible") {
        pullAndSubscribeCloudSync(false);
      }
    }, delayMs);
  }

  // ==================== VIEW 1: HOME / SHOPPING LIST ====================
  function renderHomeScreen() {
    const selectedInfo = getDayInfo(activeWeekIndex, selectedDayIndex);
    const macros = computeDayMacros(activeWeekIndex, selectedInfo.fullDay);

    // Header macro chip (today's actual day)
    const todayInfo = getDayInfo(0, getTodayDayIndex());
    const todayMacros = computeDayMacros(0, todayInfo.fullDay);
    const macroChipEl = document.getElementById("topRightMacroChip");
    if (macroChipEl) {
      macroChipEl.textContent = todayMacros.count > 0
        ? `Today: ${todayMacros.protein}g protein • ${todayMacros.calories} kcal`
        : "No meals planned today";
    }

    // Collapsible menu state
    const collapsibleEl = document.getElementById("homeMenuCollapsible");
    const toggleBtn = document.getElementById("toggleHomeMenuBtn");
    if (collapsibleEl && toggleBtn) {
      collapsibleEl.classList.toggle("hidden", homeMenuCollapsed);
      toggleBtn.textContent = homeMenuCollapsed ? "Show Menu" : "Hide";
    }

    // Headline + summary
    const headlineEl = document.getElementById("menuHeadline");
    const summaryEl = document.getElementById("selectedDayMacroSummary");
    if (headlineEl) {
      headlineEl.textContent = selectedInfo.isToday
        ? "What's on the menu today?"
        : `${selectedInfo.fullDay}, ${selectedInfo.monthDay}`;
    }
    if (summaryEl) {
      summaryEl.textContent = macros.count > 0
        ? `${macros.count} meal${macros.count === 1 ? "" : "s"} • ${macros.protein}g protein • ${macros.calories} kcal — tap any meal to cook`
        : "No meals scheduled — tap + Change Meals to assign";
    }

    // 1. Multi-Week Pills
    const weekPillsEl = document.getElementById("homeWeekPills");
    if (weekPillsEl) {
      weekPillsEl.innerHTML = appState.weeks.map((_, idx) => {
        const range = getWeekDateRange(idx);
        const active = idx === activeWeekIndex;
        return `
          <button
            type="button"
            data-home-week="${idx}"
            class="px-3 py-1 rounded-full text-[11px] font-bold shrink-0 border transition ${
              active
                ? "bg-forest border-transparent"
                : "surface-subtle text-muted hover:text-ink"
            }"
          >
            Wk ${idx + 1} · ${escapeHtml(range.label)}
          </button>
        `;
      }).join("");

      weekPillsEl.querySelectorAll("[data-home-week]").forEach(btn => {
        btn.addEventListener("click", () => {
          activeWeekIndex = Number(btn.getAttribute("data-home-week")) || 0;
          renderHomeScreen();
          renderMultiWeekPlanner();
        });
      });
    }

    // 2. Horizontal 7-Day Date Strip
    const dateStripEl = document.getElementById("horizontalDateStrip");
    if (dateStripEl) {
      dateStripEl.innerHTML = DAYS.map((_, dIdx) => {
        const info = getDayInfo(activeWeekIndex, dIdx);
        const isSelected = dIdx === selectedDayIndex;
        const dayMacros = computeDayMacros(activeWeekIndex, info.fullDay);
        return `
          <button
            type="button"
            data-select-day="${dIdx}"
            class="min-w-[56px] px-2 py-2 rounded-2xl flex flex-col items-center justify-center shrink-0 transition ${
              isSelected
                ? "date-pill-selected"
                : "border border-transparent hover:bg-[var(--surface-subtle)]"
            }"
          >
            <span class="text-[10px] font-bold tracking-wider ${isSelected ? "text-terracotta" : "text-muted-soft"}">${info.shortDay}</span>
            <span class="text-base font-extrabold mt-0.5 ${isSelected ? "text-terracotta" : "text-ink"}">${info.dayNumber}</span>
            <span class="mt-0.5 h-2.5 flex items-center justify-center">
              ${info.isToday
                ? `<span class="text-[9px] font-extrabold text-terracotta leading-none">Today</span>`
                : (dayMacros.count > 0 ? `<span class="w-1.5 h-1.5 rounded-full bg-forest"></span>` : "")}
            </span>
          </button>
        `;
      }).join("");

      dateStripEl.querySelectorAll("[data-select-day]").forEach(btn => {
        btn.addEventListener("click", () => {
          selectedDayIndex = Number(btn.getAttribute("data-select-day")) || 0;
          renderHomeScreen();
        });
      });
    }

    // 3. Selected Day's Compact Meal Cards (Unlimited Meals Per Day!)
    const mealsContainer = document.getElementById("selectedDayMealsContainer");
    if (mealsContainer) {
      const meals = getDayMeals(activeWeekIndex, selectedInfo.fullDay);
      if (meals.length === 0) {
        mealsContainer.innerHTML = `
          <div class="surface-subtle rounded-xl px-3.5 py-3 flex items-center justify-between gap-2">
            <span class="text-xs text-muted">Nothing planned for ${escapeHtml(selectedInfo.fullDay)} yet.</span>
            <button type="button" id="emptyDayPickBtn" class="px-3 py-1.5 rounded-lg bg-forest text-xs font-bold shrink-0">
              + Add Meal
            </button>
          </div>
        `;
        const btn = document.getElementById("emptyDayPickBtn");
        if (btn) {
          btn.addEventListener("click", () => openMealPicker(activeWeekIndex, selectedInfo.fullDay, null, "Dinner"));
        }
      } else {
        mealsContainer.innerHTML = meals.map(({ uid, label, recipe }) => `
          <div class="surface-subtle rounded-xl px-3 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 interactive-card">
            <button type="button" data-open-recipe="${escapeHtml(recipe.id)}" class="flex items-center gap-2.5 min-w-0 flex-1 text-left">
              <div class="w-9 h-9 rounded-xl surface-card flex items-center justify-center text-base shrink-0">
                ${getRecipeEmoji(recipe.category)}
              </div>
              <div class="min-w-0 flex-1">
                <div class="text-sm font-bold text-ink leading-snug">${escapeHtml(recipe.title)}</div>
                <div class="text-[11px] text-muted mt-0.5">${escapeHtml(label)} · ${escapeHtml(recipe.time)} · ${escapeHtml(recipe.calories)}</div>
              </div>
            </button>
            <div class="flex items-center justify-between sm:justify-end gap-1.5 shrink-0 pl-11 sm:pl-0">
              <span class="px-2.5 py-0.5 rounded-full bg-forest text-[10px] font-bold">${escapeHtml(recipe.protein)}</span>
              <div class="flex items-center gap-1.5">
                <button type="button" data-pick-single="${escapeHtml(recipe.id)}" class="px-2.5 h-7 rounded-lg btn-soft inline-flex items-center gap-1 text-[11px] font-bold text-forest" title="Pick ingredients for list">
                  <span>+ Pick Items</span>
                </button>
                <button type="button" data-swap-uid="${escapeHtml(uid)}" data-swap-type="${escapeHtml(label)}" class="px-2.5 h-7 rounded-lg btn-soft text-[11px] font-bold text-muted" title="Swap meal">
                  Swap
                </button>
                <button type="button" data-remove-uid="${escapeHtml(uid)}" class="w-7 h-7 rounded-lg btn-soft flex items-center justify-center text-[11px] font-bold text-terracotta" title="Remove meal">
                  ✕
                </button>
              </div>
            </div>
          </div>
        `).join("");

        mealsContainer.querySelectorAll("[data-open-recipe]").forEach(btn => {
          btn.addEventListener("click", () => openRecipeDetail(btn.getAttribute("data-open-recipe")));
        });
        mealsContainer.querySelectorAll("[data-pick-single]").forEach(btn => {
          btn.addEventListener("click", () => {
            const recipe = findRecipeById(btn.getAttribute("data-pick-single"));
            if (recipe) openIngredientPickerForRecipes([recipe], recipe.title);
          });
        });
        mealsContainer.querySelectorAll("[data-swap-uid]").forEach(btn => {
          btn.addEventListener("click", () => {
            openMealPicker(
              activeWeekIndex,
              selectedInfo.fullDay,
              btn.getAttribute("data-swap-uid"),
              btn.getAttribute("data-swap-type")
            );
          });
        });
        mealsContainer.querySelectorAll("[data-remove-uid]").forEach(btn => {
          btn.addEventListener("click", () => {
            removeMealFromDay(activeWeekIndex, selectedInfo.fullDay, btn.getAttribute("data-remove-uid"));
          });
        });
      }
    }

    // 4. Quick-Add Staple Chips
    const stapleStrip = document.getElementById("quickStapleChips");
    if (stapleStrip) {
      stapleStrip.innerHTML = QUICK_ADD_SUGGESTIONS.map(name => `
        <button
          type="button"
          data-quick-staple="${escapeHtml(name)}"
          class="px-2.5 py-1 rounded-full surface-subtle text-[11px] font-semibold text-muted hover:text-ink shrink-0 transition active:scale-95"
        >
          + ${escapeHtml(name)}
        </button>
      `).join("");

      stapleStrip.querySelectorAll("[data-quick-staple]").forEach(btn => {
        btn.addEventListener("click", () => {
          const name = btn.getAttribute("data-quick-staple");
          addItemsToGroceryList(parseSpokenOrTypedItems(name), false);
        });
      });
    }

    // 5. Shopping List Rows
    renderShoppingListRows();
  }

  function renderGroceryRowHtml(item) {
    const qtyDisplay = item.qty ? formatQty(item.qty) : "1";
    const unitLabel = item.unit ? ` ${item.unit}` : "";
    return `
      <div class="surface-card rounded-2xl px-3 py-2.5 flex items-center justify-between gap-2.5">
        <button
          type="button"
          data-toggle-id="${escapeHtml(item.id)}"
          class="p-1 -m-1 shrink-0"
          aria-label="${item.checked ? "Uncheck" : "Check"} ${escapeHtml(item.name)}"
        >
          <span class="check-box ${item.checked ? "checked" : ""}">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" />
            </svg>
          </span>
        </button>

        <button
          type="button"
          data-edit-id="${escapeHtml(item.id)}"
          class="flex-1 min-w-0 text-left py-0.5"
        >
          <div class="text-sm font-bold text-ink truncate ${item.checked ? "line-through opacity-50" : ""}">
            ${escapeHtml(item.name)}
          </div>
          <div class="text-[11px] text-muted truncate">
            ${escapeHtml(qtyDisplay + unitLabel)} · ${escapeHtml(item.aisle)}
          </div>
        </button>

        <div class="flex items-center gap-1.5 shrink-0">
          ${!item.checked ? `
            <div class="qty-stepper">
              <button type="button" data-qty-delta="-1" data-qty-id="${escapeHtml(item.id)}" aria-label="Decrease quantity">−</button>
              <span>${escapeHtml(qtyDisplay)}</span>
              <button type="button" data-qty-delta="1" data-qty-id="${escapeHtml(item.id)}" aria-label="Increase quantity">+</button>
            </div>
          ` : ""}
          <button
            type="button"
            data-edit-id="${escapeHtml(item.id)}"
            class="w-8 h-8 rounded-xl btn-soft flex items-center justify-center text-xs text-muted hover:text-ink"
            title="Edit item or search Walmart / Hy-Vee"
          >
            🔍
          </button>
        </div>
      </div>
    `;
  }

  function renderShoppingListRows() {
    const countLabel = document.getElementById("shoppingItemCountLabel");
    const filterStrip = document.getElementById("aisleFilterStrip");
    const rowsContainer = document.getElementById("shoppingListRowsContainer");
    const checkedSection = document.getElementById("checkedItemsSection");
    const checkedTitle = document.getElementById("checkedGroupTitle");
    const checkedChevron = document.getElementById("checkedGroupChevron");
    const checkedRows = document.getElementById("checkedItemsRows");
    if (!rowsContainer) return;

    const activeAll = appState.groceries.filter(g => !g.checked);
    const checkedAll = appState.groceries.filter(g => g.checked);

    if (countLabel) {
      countLabel.textContent = `${activeAll.length} to buy${checkedAll.length > 0 ? ` · ${checkedAll.length} in cart` : ""}`;
    }

    // Aisle filter pills with counts
    if (filterStrip) {
      const options = ["All", ...AISLE_NAMES];
      filterStrip.innerHTML = options.map(aisle => {
        const count = aisle === "All"
          ? activeAll.length
          : activeAll.filter(g => g.aisle === aisle).length;
        const active = activeAisleFilter === aisle;
        if (aisle !== "All" && count === 0 && !active) return "";
        return `
          <button
            type="button"
            data-aisle-pill="${escapeHtml(aisle)}"
            class="px-2.5 py-1 rounded-xl text-[11px] font-bold shrink-0 border transition ${
              active
                ? "bg-forest border-transparent"
                : "surface-card text-muted hover:text-ink"
            }"
          >
            ${aisle === "All" ? "All" : `${getAisleIcon(aisle)} ${escapeHtml(getAisleLabel(aisle))}`} (${count})
          </button>
        `;
      }).join("");

      filterStrip.querySelectorAll("[data-aisle-pill]").forEach(btn => {
        btn.addEventListener("click", () => {
          activeAisleFilter = btn.getAttribute("data-aisle-pill") || "All";
          renderShoppingListRows();
        });
      });
    }

    const visibleActive = activeAll.filter(g => activeAisleFilter === "All" || g.aisle === activeAisleFilter);

    if (visibleActive.length === 0) {
      rowsContainer.innerHTML = `
        <div class="surface-card rounded-2xl p-6 text-center space-y-1.5">
          <div class="text-2xl">🧺</div>
          <p class="text-sm font-bold text-ink">${activeAll.length === 0 ? "Your shopping list is all caught up!" : "No items in this aisle"}</p>
          <p class="text-xs text-muted">Type above, tap the center <strong>Voice</strong> mic, or pick specific ingredients from any recipe.</p>
        </div>
      `;
    } else if (activeAisleFilter === "All") {
      // Group cleanly by Aisle!
      const groupsHtml = [];
      AISLES.forEach(({ name, label, icon }) => {
        const itemsInAisle = visibleActive.filter(g => g.aisle === name);
        if (itemsInAisle.length === 0) return;
        groupsHtml.push(`
          <div class="space-y-1.5">
            <div class="flex items-center justify-between px-1">
              <span class="text-[11px] font-extrabold uppercase tracking-wider text-muted">${icon} ${escapeHtml(label || name)}</span>
              <span class="text-[11px] font-semibold text-muted-soft">${itemsInAisle.length}</span>
            </div>
            <div class="space-y-1.5">
              ${itemsInAisle.map(renderGroceryRowHtml).join("")}
            </div>
          </div>
        `);
      });

      // Fallback for any custom aisle names
      const otherItems = visibleActive.filter(g => !AISLE_NAMES.includes(g.aisle));
      if (otherItems.length > 0) {
        groupsHtml.push(`
          <div class="space-y-1.5">
            <div class="px-1 text-[11px] font-extrabold uppercase tracking-wider text-muted">🛒 Other</div>
            <div class="space-y-1.5">${otherItems.map(renderGroceryRowHtml).join("")}</div>
          </div>
        `);
      }

      rowsContainer.innerHTML = groupsHtml.join("");
    } else {
      rowsContainer.innerHTML = `<div class="space-y-1.5">${visibleActive.map(renderGroceryRowHtml).join("")}</div>`;
    }

    // Checked / In Cart Section
    const visibleChecked = checkedAll.filter(g => activeAisleFilter === "All" || g.aisle === activeAisleFilter);
    if (checkedSection && checkedTitle && checkedRows && checkedChevron) {
      if (visibleChecked.length === 0) {
        checkedSection.classList.add("hidden");
      } else {
        checkedSection.classList.remove("hidden");
        checkedTitle.textContent = `In Cart (${visibleChecked.length})`;
        checkedChevron.textContent = checkedGroupExpanded ? "▾" : "▸";
        checkedRows.classList.toggle("hidden", !checkedGroupExpanded);
        checkedRows.innerHTML = visibleChecked.map(renderGroceryRowHtml).join("");
      }
    }

    // Bind row events across both active and checked containers
    [rowsContainer, checkedRows].forEach(container => {
      if (!container) return;
      container.querySelectorAll("[data-toggle-id]").forEach(btn => {
        btn.addEventListener("click", () => {
          const id = btn.getAttribute("data-toggle-id");
          const target = appState.groceries.find(g => g.id === id);
          if (target) {
            target.checked = !target.checked;
            saveState();
            renderShoppingListRows();
          }
        });
      });

      container.querySelectorAll("[data-qty-id]").forEach(btn => {
        btn.addEventListener("click", () => {
          const id = btn.getAttribute("data-qty-id");
          const delta = Number(btn.getAttribute("data-qty-delta")) || 0;
          const target = appState.groceries.find(g => g.id === id);
          if (!target) return;
          const current = Number(target.qty) || 1;
          const step = current < 1 ? 0.25 : 1;
          const next = Math.round((current + delta * step) * 100) / 100;
          if (next <= 0) {
            const snapshot = cloneDeep(appState.groceries);
            appState.groceries = appState.groceries.filter(g => g.id !== id);
            saveState();
            renderShoppingListRows();
            showToast(`Removed "${target.name}"`, {
              onUndo: () => {
                appState.groceries = snapshot;
                saveState();
                renderShoppingListRows();
              }
            });
          } else {
            target.qty = next;
            saveState();
            renderShoppingListRows();
          }
        });
      });

      container.querySelectorAll("[data-edit-id]").forEach(btn => {
        btn.addEventListener("click", () => {
          openEditGroceryModal(btn.getAttribute("data-edit-id"));
        });
      });
    });
  }

  // ==================== EDIT GROCERY & STORE SEARCH SHEET ====================
  function openEditGroceryModal(itemId) {
    const item = appState.groceries.find(g => g.id === itemId);
    if (!item) return;
    editingGroceryId = itemId;

    document.getElementById("editGroceryName").value = item.name;
    document.getElementById("editGroceryQty").value = item.qty || 1;
    document.getElementById("editGroceryUnit").value = item.unit || "";

    const aisleSel = document.getElementById("editGroceryAisle");
    aisleSel.innerHTML = AISLES.map(a =>
      `<option value="${escapeHtml(a.name)}" ${a.name === item.aisle ? "selected" : ""}>${a.icon} ${escapeHtml(a.label || a.name)}</option>`
    ).join("");

    document.getElementById("editWalmartLink").href = `https://www.walmart.com/search?q=${encodeURIComponent(item.name)}`;
    document.getElementById("editHyveeLink").href = `https://www.hy-vee.com/aisles-online/search?search=${encodeURIComponent(item.name)}`;
    document.getElementById("editGroceryModal").classList.remove("hidden");
  }

  // ==================== SELECTIVE INGREDIENT PICKER (CORE NEW FEATURE!) ====================
  function openIngredientPickerForRecipes(recipesList, title, subtitle) {
    const map = new Map();

    recipesList.forEach(recipe => {
      if (!recipe || !Array.isArray(recipe.ingredients)) return;
      recipe.ingredients.forEach(ing => {
        const cleanName = String(ing.name || "").trim();
        if (!cleanName) return;
        const unit = String(ing.unit || "").trim().toLowerCase();
        const key = `${cleanName.toLowerCase()}||${unit}`;
        if (map.has(key)) {
          const entry = map.get(key);
          entry.qty = Math.round(((Number(entry.qty) || 1) + (Number(ing.qty) || 1)) * 100) / 100;
          if (!entry.sources.includes(recipe.title)) entry.sources.push(recipe.title);
        } else {
          const staple = isPantryStaple(cleanName);
          const alreadyOn = isAlreadyOnActiveList(cleanName);
          map.set(key, {
            name: cleanName,
            qty: Number(ing.qty) || 1,
            unit: ing.unit || "",
            aisle: ing.aisle || detectAisle(cleanName),
            staple,
            alreadyOn,
            selected: !alreadyOn, // pre-check items not already on list
            sources: [recipe.title]
          });
        }
      });
    });

    pickerItems = Array.from(map.values()).sort((a, b) => {
      const idxA = AISLE_NAMES.indexOf(a.aisle);
      const idxB = AISLE_NAMES.indexOf(b.aisle);
      return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
    });

    if (pickerItems.length === 0) {
      showToast("No ingredients found for that selection.", true);
      return;
    }

    document.getElementById("pickerModalTitle").textContent = title || "Pick Ingredients";
    document.getElementById("pickerModalSubtitle").textContent =
      subtitle || `Select the exact ingredients you need (${pickerItems.length} total).`;

    renderIngredientPickerList();
    document.getElementById("ingredientPickerModal").classList.remove("hidden");
  }

  function renderIngredientPickerList() {
    const container = document.getElementById("pickerItemsContainer");
    const confirmBtn = document.getElementById("pickerConfirmAddBtn");
    if (!container || !confirmBtn) return;

    const selectedCount = pickerItems.filter(i => i.selected).length;
    confirmBtn.disabled = selectedCount === 0;
    confirmBtn.style.opacity = selectedCount === 0 ? "0.45" : "1";
    confirmBtn.textContent = selectedCount === 0
      ? "Select at least 1 ingredient"
      : `Add ${selectedCount} Selected Item${selectedCount === 1 ? "" : "s"} to Shopping List`;

    container.innerHTML = pickerItems.map((item, idx) => {
      const qtyStr = item.qty && (item.qty !== 1 || item.unit)
        ? `${formatQty(item.qty)}${item.unit ? " " + item.unit : ""} `
        : "";
      return `
        <div class="surface-subtle rounded-xl px-3 py-2.5 flex items-center justify-between gap-2.5">
          <button type="button" data-picker-toggle="${idx}" class="flex items-center gap-3 flex-1 min-w-0 text-left">
            <span class="check-box ${item.selected ? "checked" : ""}">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" />
              </svg>
            </span>
            <div class="min-w-0">
              <div class="text-xs sm:text-sm font-bold text-ink leading-snug ${!item.selected ? "opacity-55" : ""}">
                ${escapeHtml(qtyStr)}${escapeHtml(item.name)}
              </div>
              <div class="flex flex-wrap items-center gap-1.5 mt-0.5 text-[10px]">
                <span class="text-muted font-semibold">${getAisleIcon(item.aisle)} ${escapeHtml(item.aisle)}</span>
                ${item.staple ? `<span class="px-1.5 py-0.5 rounded bg-terracotta-soft text-terracotta font-bold">Staple</span>` : ""}
                ${item.alreadyOn ? `<span class="px-1.5 py-0.5 rounded bg-forest-soft text-forest font-bold">Already on list</span>` : ""}
                ${item.sources.length > 1 ? `<span class="text-muted-soft">(${item.sources.length} recipes)</span>` : ""}
              </div>
            </div>
          </button>
          <div class="qty-stepper shrink-0">
            <button type="button" data-picker-qty="-1" data-picker-idx="${idx}">−</button>
            <span>${escapeHtml(formatQty(item.qty || 1))}</span>
            <button type="button" data-picker-qty="1" data-picker-idx="${idx}">+</button>
          </div>
        </div>
      `;
    }).join("");

    container.querySelectorAll("[data-picker-toggle]").forEach(btn => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-picker-toggle"));
        if (pickerItems[idx]) {
          pickerItems[idx].selected = !pickerItems[idx].selected;
          renderIngredientPickerList();
        }
      });
    });

    container.querySelectorAll("[data-picker-idx]").forEach(btn => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-picker-idx"));
        const delta = Number(btn.getAttribute("data-picker-qty")) || 0;
        const item = pickerItems[idx];
        if (!item) return;
        const step = item.qty < 1 ? 0.25 : 1;
        item.qty = Math.max(0.25, Math.round((item.qty + delta * step) * 100) / 100);
        item.selected = true;
        renderIngredientPickerList();
      });
    });
  }

  // ==================== RECIPE DETAIL & COOK MODE SHEET ====================
  function openRecipeDetail(recipeId) {
    const recipe = findRecipeById(recipeId);
    if (!recipe) return;

    currentDetailRecipeId = recipeId;
    detailScale = 1;
    detailCheckedIndices = new Set();
    detailDoneSteps = new Set();

    // Pre-check ingredients that aren't already on the list (or all if all are on list)
    const ings = recipe.ingredients || [];
    ings.forEach((ing, i) => {
      if (!isAlreadyOnActiveList(ing.name)) detailCheckedIndices.add(i);
    });
    if (detailCheckedIndices.size === 0) {
      ings.forEach((_, i) => detailCheckedIndices.add(i));
    }

    document.getElementById("detailCategoryBadge").textContent = recipe.isCustom ? `Imported · ${recipe.category}` : recipe.category;
    document.getElementById("detailProteinBadge").textContent = recipe.protein || "35g Protein";
    document.getElementById("detailTimeBadge").textContent = `⏱ ${recipe.time || "10 min"}`;
    document.getElementById("detailCalBadge").textContent = `🔥 ${recipe.calories || "300 kcal"}`;
    document.getElementById("detailRecipeTitle").textContent = recipe.title;

    document.getElementById("detailEditBtn").classList.toggle("hidden", !recipe.isCustom);
    document.getElementById("detailDeleteWrap").classList.remove("hidden");

    updateDetailFavoriteButton();
    updateDetailScalePills();
    renderDetailIngredients();
    renderDetailSteps();

    document.getElementById("recipeDetailModal").classList.remove("hidden");
  }

  function updateDetailFavoriteButton() {
    const btn = document.getElementById("detailFavoriteBtn");
    if (!btn || !currentDetailRecipeId) return;
    const fav = isFavorite(currentDetailRecipeId);
    btn.textContent = fav ? "♥" : "♡";
    btn.style.color = fav ? "var(--terracotta)" : "var(--muted)";
  }

  function updateDetailScalePills() {
    document.querySelectorAll("#detailScalePills .scale-pill").forEach(btn => {
      const s = Number(btn.getAttribute("data-scale"));
      const active = s === detailScale;
      btn.className = active
        ? "scale-pill px-2.5 py-1 rounded-lg bg-forest text-white"
        : "scale-pill px-2 py-1 rounded-lg text-muted hover:text-ink";
    });

    const recipe = findRecipeById(currentDetailRecipeId);
    if (!recipe) return;
    const baseProtein = parseNumberFromBadge(recipe.protein);
    const baseCals = parseNumberFromBadge(recipe.calories);
    const scaledProtein = baseProtein ? `${Math.round(baseProtein * detailScale)}g Protein` : (recipe.protein || "35g Protein");
    const scaledCals = baseCals ? `🔥 ${Math.round(baseCals * detailScale)} kcal` : `🔥 ${recipe.calories || "300 kcal"}`;

    document.getElementById("detailProteinBadge").textContent = scaledProtein;
    document.getElementById("detailCalBadge").textContent = scaledCals;

    if (recipe.category === "Ninja CREAMi XL 24 oz") {
      const tubLabel = detailScale === 0.5
        ? "12 oz (½ XL tub)"
        : detailScale === 1
          ? "24 oz (1 XL tub)"
          : `${Math.round(24 * detailScale)} oz (${detailScale} XL tubs)`;
      document.getElementById("detailTimeBadge").textContent = `🍨 ${tubLabel}`;
    } else {
      document.getElementById("detailTimeBadge").textContent = `⏱ ${recipe.time || "10 min"}`;
    }
  }

  function renderDetailIngredients() {
    const recipe = findRecipeById(currentDetailRecipeId);
    const listEl = document.getElementById("detailIngredientsList");
    const addBtn = document.getElementById("detailAddSelectedBtn");
    if (!recipe || !listEl || !addBtn) return;

    const ings = recipe.ingredients || [];
    const count = detailCheckedIndices.size;
    addBtn.disabled = count === 0;
    addBtn.style.opacity = count === 0 ? "0.45" : "1";
    addBtn.textContent = count === 0
      ? "Check Ingredients Above"
      : `Add ${count} Selected to List`;

    listEl.innerHTML = ings.map((ing, idx) => {
      const checked = detailCheckedIndices.has(idx);
      const scaledQty = Math.round((Number(ing.qty) || 1) * detailScale * 100) / 100;
      const qtyLabel = ing.qty && (scaledQty !== 1 || ing.unit)
        ? `${formatQty(scaledQty)}${ing.unit ? " " + ing.unit : ""} `
        : "";
      const staple = isPantryStaple(ing.name);
      const onList = isAlreadyOnActiveList(ing.name);

      return `
        <div class="surface-subtle rounded-xl px-3 py-2 flex items-center justify-between gap-2">
          <button type="button" data-detail-ing="${idx}" class="flex items-center gap-2.5 flex-1 min-w-0 text-left">
            <span class="check-box ${checked ? "checked" : ""}">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" />
              </svg>
            </span>
            <div class="min-w-0">
              <div class="text-xs sm:text-sm font-semibold text-ink leading-snug ${!checked ? "opacity-55" : ""}">
                <strong>${escapeHtml(qtyLabel)}</strong>${escapeHtml(ing.name)}
              </div>
              <div class="flex items-center gap-1.5 text-[10px] mt-0.5">
                <span class="text-muted">${getAisleIcon(ing.aisle)} ${escapeHtml(ing.aisle)}</span>
                ${staple ? `<span class="px-1.5 py-0.5 rounded bg-terracotta-soft text-terracotta font-bold">Staple</span>` : ""}
                ${onList ? `<span class="px-1.5 py-0.5 rounded bg-forest-soft text-forest font-bold">On list</span>` : ""}
              </div>
            </div>
          </button>
          <button
            type="button"
            data-quick-add-ing="${idx}"
            class="px-2.5 py-1.5 rounded-lg btn-soft text-[11px] font-bold text-forest shrink-0"
            title="Add just this ingredient"
          >
            +1
          </button>
        </div>
      `;
    }).join("");

    listEl.querySelectorAll("[data-detail-ing]").forEach(btn => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-detail-ing"));
        if (detailCheckedIndices.has(idx)) detailCheckedIndices.delete(idx);
        else detailCheckedIndices.add(idx);
        renderDetailIngredients();
      });
    });

    listEl.querySelectorAll("[data-quick-add-ing]").forEach(btn => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-quick-add-ing"));
        const ing = ings[idx];
        if (!ing) return;
        const scaledQty = Math.round((Number(ing.qty) || 1) * detailScale * 100) / 100;
        addItemsToGroceryList([{ ...ing, qty: scaledQty }], false);
        detailCheckedIndices.delete(idx);
        renderDetailIngredients();
      });
    });
  }

  function splitSteps(stepsText) {
    const raw = String(stepsText || "").trim();
    if (!raw) return ["Follow saved preparation steps."];
    const lines = raw.split(/\n+/).map(s => s.replace(/^Step\s*\d+[:.\s-]*/i, "").trim()).filter(Boolean);
    if (lines.length > 1) return lines;
    // Split multi-sentence paragraph cleanly into steps
    const sentences = raw.split(/(?<=\.)\s+(?=[A-Z])/).map(s => s.trim()).filter(Boolean);
    return sentences.length > 1 ? sentences : [raw];
  }

  function renderDetailSteps() {
    const recipe = findRecipeById(currentDetailRecipeId);
    const listEl = document.getElementById("detailStepsList");
    if (!recipe || !listEl) return;

    const steps = splitSteps(recipe.steps);
    listEl.innerHTML = steps.map((step, idx) => {
      const done = detailDoneSteps.has(idx);
      return `
        <li>
          <button
            type="button"
            data-cook-step="${idx}"
            class="cook-step ${done ? "step-done" : ""} w-full text-left surface-subtle rounded-xl p-3 flex items-start gap-3"
          >
            <span class="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-extrabold shrink-0 mt-0.5 ${
              done ? "bg-forest text-white" : "surface-card text-terracotta"
            }">
              ${done ? "✓" : idx + 1}
            </span>
            <span class="step-text text-xs sm:text-sm text-ink leading-relaxed">${escapeHtml(step)}</span>
          </button>
        </li>
      `;
    }).join("");

    listEl.querySelectorAll("[data-cook-step]").forEach(btn => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-cook-step"));
        if (detailDoneSteps.has(idx)) detailDoneSteps.delete(idx);
        else detailDoneSteps.add(idx);
        renderDetailSteps();
      });
    });
  }

  // ==================== VIEW 2: MULTI-WEEK PLANNER ====================
  function renderMultiWeekPlanner() {
    const tabsStrip = document.getElementById("plannerWeekTabs");
    const summaryLabel = document.getElementById("plannerWeekSummary");
    const pushWeekBtn = document.getElementById("plannerAddWeekBtn");
    const grid = document.getElementById("plannerDaysGrid");
    if (!tabsStrip || !grid) return;

    if (!Array.isArray(appState.weeks) || appState.weeks.length === 0) {
      appState.weeks = cloneDeep(DEFAULT_WEEKS);
    }
    if (activeWeekIndex >= appState.weeks.length) activeWeekIndex = 0;

    tabsStrip.innerHTML = appState.weeks.map((_, idx) => {
      const range = getWeekDateRange(idx);
      const isSelected = idx === activeWeekIndex;
      return `
        <button
          type="button"
          data-planner-week="${idx}"
          class="px-3.5 py-2 rounded-xl text-left shrink-0 border transition ${
            isSelected
              ? "bg-forest border-transparent"
              : "surface-subtle text-ink hover:opacity-90"
          }"
        >
          <div class="text-xs font-bold">Week ${idx + 1}</div>
          <div class="text-[10px] ${isSelected ? "opacity-80" : "text-muted"}">${escapeHtml(range.label)}</div>
        </button>
      `;
    }).join("");

    tabsStrip.querySelectorAll("[data-planner-week]").forEach(btn => {
      btn.addEventListener("click", () => {
        activeWeekIndex = Number(btn.getAttribute("data-planner-week")) || 0;
        renderMultiWeekPlanner();
        renderHomeScreen();
      });
    });

    const currentRange = getWeekDateRange(activeWeekIndex);
    let weekMealCount = 0;
    DAYS.forEach(d => { weekMealCount += computeDayMacros(activeWeekIndex, d).count; });

    if (summaryLabel) {
      summaryLabel.textContent = `Week ${activeWeekIndex + 1} (${currentRange.label}) · ${weekMealCount} meals planned`;
    }
    if (pushWeekBtn) {
      pushWeekBtn.textContent = `Pick Week ${activeWeekIndex + 1} Ingredients`;
    }

    grid.innerHTML = DAYS.map((day, dayIdx) => {
      const info = getDayInfo(activeWeekIndex, dayIdx);
      const meals = getDayMeals(activeWeekIndex, day);
      const macros = computeDayMacros(activeWeekIndex, day);

      const mealsHtml = meals.map(({ uid, label, recipe }) => `
        <div class="surface-subtle rounded-xl px-3 py-2.5 space-y-1.5">
          <div class="flex items-center justify-between gap-2">
            <span class="text-[10px] font-bold uppercase tracking-wider ${label === "CREAMi XL" ? "text-terracotta" : "text-muted"}">${escapeHtml(label)}</span>
            <div class="flex items-center gap-1.5 shrink-0">
              <span class="px-2 py-0.5 rounded-full bg-forest text-[10px] font-bold">${escapeHtml(recipe.protein)}</span>
              <button type="button" data-swap-meal="${day}|${escapeHtml(uid)}|${escapeHtml(label)}" class="px-2 py-0.5 rounded-lg btn-soft text-[10px] font-bold text-muted">
                Swap
              </button>
              <button type="button" data-remove-meal="${day}|${escapeHtml(uid)}" class="w-6 h-6 rounded-lg btn-soft flex items-center justify-center text-[10px] font-bold text-terracotta" title="Remove meal">
                ✕
              </button>
            </div>
          </div>
          <button type="button" data-planner-view="${escapeHtml(recipe.id)}" class="w-full flex items-center gap-2 text-left">
            <span class="text-base shrink-0">${getRecipeEmoji(recipe.category)}</span>
            <span class="text-xs sm:text-sm font-bold text-ink leading-snug">${escapeHtml(recipe.title)}</span>
          </button>
        </div>
      `).join("");

      return `
        <div class="surface-card rounded-2xl p-4 space-y-3">
          <div class="flex items-center justify-between gap-2 border-b border-sand pb-2.5">
            <div>
              <div class="flex items-center gap-2">
                <h3 class="font-editorial font-bold text-ink text-base">${day}</h3>
                <span class="px-2 py-0.5 rounded-md surface-subtle text-[10px] font-bold text-muted">${escapeHtml(info.monthDay)}</span>
                ${info.isToday ? `<span class="px-2 py-0.5 rounded-full bg-terracotta text-[10px] font-bold">Today</span>` : ""}
              </div>
              <p class="text-[11px] font-semibold text-muted mt-0.5">
                ${macros.count > 0 ? `${macros.count} meal${macros.count === 1 ? "" : "s"} · ${macros.protein}g protein · ${macros.calories} kcal` : "No meals assigned"}
              </p>
            </div>
            ${macros.count > 0 ? `
              <button
                type="button"
                data-pick-day="${day}"
                class="px-2.5 py-1.5 rounded-xl bg-forest-soft text-xs font-bold shrink-0 hover:opacity-85 transition"
              >
                + Pick Items
              </button>
            ` : ""}
          </div>
          <div class="space-y-2">
            ${mealsHtml}
            <button
              type="button"
              data-add-meal-day="${day}"
              class="w-full px-3 py-2.5 rounded-xl border border-dashed border-sand-strong hover:border-[#1A4731] text-center text-xs font-bold text-forest transition"
            >
              + Add Meal to ${day}
            </button>
          </div>
        </div>
      `;
    }).join("");

    grid.querySelectorAll("[data-add-meal-day]").forEach(btn => {
      btn.addEventListener("click", () => {
        const day = btn.getAttribute("data-add-meal-day");
        const existingMeals = getDayMeals(activeWeekIndex, day);
        const existingTypes = new Set(existingMeals.map(m => m.mealType));
        const defaultType = !existingTypes.has("Dinner")
          ? "Dinner"
          : !existingTypes.has("Lunch")
            ? "Lunch"
            : !existingTypes.has("Side / Snack")
              ? "Side / Snack"
              : !existingTypes.has("CREAMi XL")
                ? "CREAMi XL"
                : "Breakfast";
        openMealPicker(activeWeekIndex, day, null, defaultType);
      });
    });

    grid.querySelectorAll("[data-swap-meal]").forEach(btn => {
      btn.addEventListener("click", () => {
        const [day, uid, mealType] = btn.getAttribute("data-swap-meal").split("|");
        openMealPicker(activeWeekIndex, day, uid, mealType);
      });
    });

    grid.querySelectorAll("[data-remove-meal]").forEach(btn => {
      btn.addEventListener("click", () => {
        const [day, uid] = btn.getAttribute("data-remove-meal").split("|");
        removeMealFromDay(activeWeekIndex, day, uid);
      });
    });

    grid.querySelectorAll("[data-planner-view]").forEach(btn => {
      btn.addEventListener("click", () => openRecipeDetail(btn.getAttribute("data-planner-view")));
    });

    grid.querySelectorAll("[data-pick-day]").forEach(btn => {
      btn.addEventListener("click", () => {
        const day = btn.getAttribute("data-pick-day");
        const recipes = getDayMeals(activeWeekIndex, day).map(m => m.recipe).filter(Boolean);
        openIngredientPickerForRecipes(recipes, `${day} Ingredients`, `Choose which ingredients from ${day} to add to your Shopping List.`);
      });
    });
  }

  // ==================== SEARCHABLE MEAL PICKER (ADD UNLIMITED OR SWAP) ====================
  function openMealPicker(weekIdx, day, uid, mealType) {
    const selectedType = mealType || "Dinner";
    mealPickerTarget = { weekIdx, day, uid: uid || null, mealType: selectedType };
    mealPickerMode = selectedType === "CREAMi XL" ? "creami" : (selectedType === "Side / Snack" ? "sides" : "all");

    const modeWord = uid ? "Swap Meal" : "Add Meal";
    document.getElementById("mealPickerSlotTag").textContent = `Week ${weekIdx + 1} · ${day} · ${modeWord}`;
    document.getElementById("mealPickerSearchInput").value = "";
    const removeBtn = document.getElementById("mealPickerClearSlotBtn");
    if (removeBtn) removeBtn.classList.toggle("hidden", !uid);

    renderMealPickerTypePills();
    updateMealPickerModeButtons();
    renderMealPickerList();
    document.getElementById("mealPickerModal").classList.remove("hidden");
  }

  function renderMealPickerTypePills() {
    const strip = document.getElementById("mealPickerTypePills");
    if (!strip || !mealPickerTarget) return;
    strip.innerHTML = MEAL_TYPES.map(t => {
      const active = mealPickerTarget.mealType === t;
      return `
        <button
          type="button"
          data-mp-type="${escapeHtml(t)}"
          class="px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 border transition ${
            active ? "bg-terracotta border-transparent" : "surface-subtle text-muted hover:text-ink"
          }"
        >
          ${escapeHtml(t)}
        </button>
      `;
    }).join("");

    strip.querySelectorAll("[data-mp-type]").forEach(btn => {
      btn.addEventListener("click", () => {
        if (!mealPickerTarget) return;
        mealPickerTarget.mealType = btn.getAttribute("data-mp-type") || "Dinner";
        renderMealPickerTypePills();
      });
    });
  }

  function updateMealPickerModeButtons() {
    document.querySelectorAll(".mp-mode-btn").forEach(btn => {
      const active = btn.getAttribute("data-mp-mode") === mealPickerMode;
      btn.className = active
        ? "mp-mode-btn px-2.5 py-1 rounded-lg text-[11px] font-bold bg-forest shrink-0"
        : "mp-mode-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold surface-subtle text-muted shrink-0";
    });
  }

  function renderMealPickerList() {
    const listEl = document.getElementById("mealPickerList");
    if (!listEl || !mealPickerTarget) return;

    const query = (document.getElementById("mealPickerSearchInput").value || "").trim().toLowerCase();
    const { weekIdx, day, uid } = mealPickerTarget;
    const dayMeals = getDayMeals(weekIdx, day);
    const currentEntry = uid ? dayMeals.find(m => m.uid === uid) : null;
    const currentId = currentEntry && currentEntry.recipe ? currentEntry.recipe.id : "";

    let recipes = getAllRecipes();
    if (mealPickerMode === "favorites") {
      recipes = recipes.filter(r => isFavorite(r.id));
    } else if (mealPickerMode === "mains") {
      recipes = recipes.filter(r => r.category === "Air Fryer Mains" || r.category === "Bowls & Skillets" || r.isCustom);
    } else if (mealPickerMode === "sides") {
      recipes = recipes.filter(r => r.category === "Air Fryer Sides & Snacks" || r.isCustom);
    } else if (mealPickerMode === "creami") {
      recipes = recipes.filter(r => r.category === "Ninja CREAMi XL 24 oz" || r.isCustom);
    }

    if (query) {
      recipes = recipes.filter(r =>
        r.title.toLowerCase().includes(query) ||
        r.category.toLowerCase().includes(query) ||
        (r.ingredients || []).some(i => i.name.toLowerCase().includes(query))
      );
    }

    if (recipes.length === 0) {
      listEl.innerHTML = `<div class="p-6 text-center text-xs text-muted">No matching recipes. Try switching to <strong>All</strong>.</div>`;
      return;
    }

    listEl.innerHTML = recipes.map(r => {
      const isSelected = Boolean(currentId) && r.id === currentId;
      return `
        <button
          type="button"
          data-assign-recipe="${escapeHtml(r.id)}"
          class="w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between gap-2.5 transition ${
            isSelected ? "bg-forest-soft border border-[#1A4731]" : "surface-subtle hover:opacity-90"
          }"
        >
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="text-lg shrink-0">${getRecipeEmoji(r.category)}</span>
            <div class="min-w-0">
              <div class="text-xs sm:text-sm font-bold text-ink truncate">
                ${isFavorite(r.id) ? "♥ " : ""}${escapeHtml(r.title)}
              </div>
              <div class="text-[11px] text-muted truncate">${escapeHtml(r.time)} · ${escapeHtml(r.calories)} · ${(r.ingredients || []).length} ingredients</div>
            </div>
          </div>
          <span class="px-2 py-0.5 rounded-full bg-forest text-[10px] font-bold shrink-0">${escapeHtml(r.protein)}</span>
        </button>
      `;
    }).join("");

    listEl.querySelectorAll("[data-assign-recipe]").forEach(btn => {
      btn.addEventListener("click", () => {
        const recipeId = btn.getAttribute("data-assign-recipe");
        const chosenType = mealPickerTarget.mealType || "Dinner";
        if (uid) {
          swapMealOnDay(weekIdx, day, uid, recipeId, chosenType);
        } else {
          addMealToDay(weekIdx, day, recipeId, chosenType);
        }
        saveState();
        renderHomeScreen();
        renderMultiWeekPlanner();
        document.getElementById("mealPickerModal").classList.add("hidden");
        const assigned = findRecipeById(recipeId);
        if (assigned) {
          showToast(uid ? `Updated ${day} to "${assigned.title}"` : `Added "${assigned.title}" (${chosenType}) to ${day}`);
        }
      });
    });
  }

  // ==================== VIEW 3: COMPACT SCANNABLE RECIPE VAULT ====================
  function renderRecipeVault() {
    const grid = document.getElementById("recipeVaultGrid");
    if (!grid) return;

    const allRecipes = getAllRecipes();
    const customCount = (appState.customRecipes || []).length;
    const favCount = (appState.favorites || []).filter(id => allRecipes.some(r => r.id === id)).length;

    const filterAllBtn = document.getElementById("filterAllBtn");
    if (filterAllBtn) filterAllBtn.textContent = `All (${allRecipes.length})`;
    const filterFavBtn = document.getElementById("filterFavBtn");
    if (filterFavBtn) filterFavBtn.textContent = `♥ Favorites (${favCount})`;
    const filterCustomBtn = document.getElementById("filterCustomBtn");
    if (filterCustomBtn) filterCustomBtn.textContent = `Imported (${customCount})`;

    const searchEl = document.getElementById("recipeSearchInput");
    const query = searchEl ? searchEl.value.trim().toLowerCase() : "";

    const filtered = allRecipes.filter(r => {
      const matchesCat =
        activeVaultFilter === "All" ||
        (activeVaultFilter === "Favorites" && isFavorite(r.id)) ||
        (activeVaultFilter === "Custom / Imported" && r.isCustom) ||
        r.category === activeVaultFilter;

      const matchesQuery =
        !query ||
        r.title.toLowerCase().includes(query) ||
        r.category.toLowerCase().includes(query) ||
        (r.protein || "").toLowerCase().includes(query) ||
        (r.ingredients || []).some(i => i.name.toLowerCase().includes(query));

      return matchesCat && matchesQuery;
    });

    if (filtered.length === 0) {
      grid.innerHTML = `
        <div class="col-span-full surface-card rounded-2xl p-8 text-center text-xs sm:text-sm text-muted">
          No matching recipes found. Clear your search or tap <strong>Import / Scan Recipe</strong>.
        </div>
      `;
      return;
    }

    grid.innerHTML = filtered.map(r => {
      const fav = isFavorite(r.id);
      const ingCount = (r.ingredients || []).length;
      const previewIngs = (r.ingredients || []).slice(0, 3).map(i => i.name).join(" · ");
      return `
        <article class="surface-card interactive-card rounded-2xl p-4 flex flex-col justify-between gap-3">
          <div class="space-y-2">
            <div class="flex items-start justify-between gap-2">
              <button type="button" data-vault-open="${escapeHtml(r.id)}" class="flex items-center gap-2.5 min-w-0 flex-1 text-left">
                <div class="w-10 h-10 rounded-xl surface-subtle flex items-center justify-center text-lg shrink-0">
                  ${getRecipeEmoji(r.category)}
                </div>
                <div class="min-w-0">
                  <span class="text-[10px] font-bold uppercase tracking-wider text-muted block truncate">
                    ${r.isCustom ? `Imported · ${escapeHtml(r.category)}` : escapeHtml(r.category)}
                  </span>
                  <h3 class="font-editorial font-bold text-ink text-base leading-snug truncate">${escapeHtml(r.title)}</h3>
                </div>
              </button>
              <button
                type="button"
                data-vault-fav="${escapeHtml(r.id)}"
                class="w-8 h-8 rounded-lg surface-subtle flex items-center justify-center text-sm shrink-0 transition active:scale-90"
                style="color: ${fav ? "var(--terracotta)" : "var(--muted-soft)"}"
                title="Toggle favorite"
              >
                ${fav ? "♥" : "♡"}
              </button>
            </div>

            <button type="button" data-vault-open="${escapeHtml(r.id)}" class="w-full text-left space-y-1.5">
              <div class="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-muted">
                <span class="px-2 py-0.5 rounded-full bg-forest text-[10px] font-bold">${escapeHtml(r.protein || "35g Protein")}</span>
                <span>⏱ ${escapeHtml(r.time || "10 min")}</span>
                <span>·</span>
                <span>🔥 ${escapeHtml(r.calories || "300 kcal")}</span>
                <span>·</span>
                <span>${ingCount} items</span>
              </div>
              <p class="text-[11px] text-muted-soft truncate">${escapeHtml(previewIngs)}</p>
            </button>
          </div>

          <div class="flex items-center gap-2 pt-2 border-t border-sand">
            <button type="button" data-vault-pick="${escapeHtml(r.id)}" class="flex-1 py-2 px-3 rounded-xl bg-forest text-xs font-bold transition active:scale-95">
              Pick Ingredients
            </button>
            <button type="button" data-vault-plan="${escapeHtml(r.id)}" class="py-2 px-3 rounded-xl btn-soft text-xs font-bold">
              + Plan
            </button>
          </div>
        </article>
      `;
    }).join("");

    grid.querySelectorAll("[data-vault-open]").forEach(btn => {
      btn.addEventListener("click", () => openRecipeDetail(btn.getAttribute("data-vault-open")));
    });

    grid.querySelectorAll("[data-vault-fav]").forEach(btn => {
      btn.addEventListener("click", () => toggleFavorite(btn.getAttribute("data-vault-fav")));
    });

    grid.querySelectorAll("[data-vault-pick]").forEach(btn => {
      btn.addEventListener("click", () => {
        const recipe = findRecipeById(btn.getAttribute("data-vault-pick"));
        if (recipe) openIngredientPickerForRecipes([recipe], recipe.title, "Check only the ingredients you need for this recipe.");
      });
    });

    grid.querySelectorAll("[data-vault-plan]").forEach(btn => {
      btn.addEventListener("click", () => {
        const recipe = findRecipeById(btn.getAttribute("data-vault-plan"));
        if (recipe) openScheduleModal(recipe);
      });
    });
  }

  function openScheduleModal(recipe) {
    recipePendingSchedule = recipe;
    document.getElementById("scheduleModalTitle").textContent = recipe.title;

    const weekSelect = document.getElementById("scheduleWeekSelect");
    weekSelect.innerHTML = appState.weeks.map((_, idx) => {
      const r = getWeekDateRange(idx);
      return `<option value="${idx}" ${idx === activeWeekIndex ? "selected" : ""}>Week ${idx + 1} (${escapeHtml(r.label)})</option>`;
    }).join("");

    document.getElementById("scheduleDaySelect").value = DAYS[selectedDayIndex] || "Monday";
    const slotSelect = document.getElementById("scheduleSlotSelect");
    if (recipe.category === "Ninja CREAMi XL 24 oz") slotSelect.value = "CREAMi XL";
    else if (recipe.category === "Air Fryer Sides & Snacks") slotSelect.value = "Side / Snack";
    else slotSelect.value = "Dinner";

    document.getElementById("scheduleModal").classList.remove("hidden");
  }

  // ==================== IMPORT / SCAN / EDIT RECIPE ====================
  function openImportModalForEdit(recipe) {
    editingCustomRecipeId = recipe ? recipe.id : null;
    document.getElementById("importModalHeading").textContent = recipe ? "Edit Custom Recipe" : "Import or Scan Recipe";
    document.getElementById("importSourceTabsWrap").classList.toggle("hidden", Boolean(recipe));

    if (recipe) {
      document.getElementById("reviewRecipeTitle").value = recipe.title || "";
      document.getElementById("reviewRecipeCategory").value = recipe.category || "Air Fryer Mains";
      document.getElementById("reviewRecipeTime").value = recipe.time || "";
      document.getElementById("reviewRecipeCalories").value = recipe.calories || "";
      document.getElementById("reviewRecipeProtein").value = recipe.protein || "";
      document.getElementById("reviewRecipeIngredients").value = (recipe.ingredients || [])
        .map(i => `${i.qty && (i.qty !== 1 || i.unit) ? i.qty + (i.unit ? " " + i.unit : "") + " " : ""}${i.name}`)
        .join("\n");
      document.getElementById("reviewRecipeSteps").value = recipe.steps || "";
    } else {
      clearImportForm();
      switchImportTab("photo");
    }

    document.getElementById("importRecipeModal").classList.remove("hidden");
  }

  function clearImportForm() {
    document.getElementById("reviewRecipeTitle").value = "";
    document.getElementById("reviewRecipeTime").value = "";
    document.getElementById("reviewRecipeCalories").value = "";
    document.getElementById("reviewRecipeProtein").value = "";
    document.getElementById("reviewRecipeIngredients").value = "";
    document.getElementById("reviewRecipeSteps").value = "";
    document.getElementById("importUrlInput").value = "";
    document.getElementById("pasteRecipeTextarea").value = "";
    document.getElementById("urlStatusBanner").classList.add("hidden");
  }

  function switchImportTab(tabName) {
    document.querySelectorAll(".import-tab-btn").forEach(btn => {
      const active = btn.getAttribute("data-import-tab") === tabName;
      btn.className = active
        ? "import-tab-btn py-2 px-2 rounded-lg text-xs font-bold surface-card text-ink transition"
        : "import-tab-btn py-2 px-2 rounded-lg text-xs font-semibold text-muted hover:text-ink transition";
    });
    document.getElementById("import-pane-photo").classList.toggle("hidden", tabName !== "photo");
    document.getElementById("import-pane-url").classList.toggle("hidden", tabName !== "url");
    document.getElementById("import-pane-paste").classList.toggle("hidden", tabName !== "paste");
  }

  function guessRecipeCategory(title, ingredientsText) {
    const text = `${title} ${ingredientsText}`.toLowerCase();
    if (/(creami|fairlife|pudding mix|protein powder|ice cream|sorbet|gelato)/.test(text)) return "Ninja CREAMi XL 24 oz";
    if (/(skillet|stir-fry|fajita|bowl)/.test(text)) return "Bowls & Skillets";
    if (/(curds|green beans|brussels|sweet potato|broccoli|cauliflower|zucchini fries|asparagus|baby potatoes)/.test(text)) return "Air Fryer Sides & Snacks";
    return "Air Fryer Mains";
  }

  function populateReviewForm({ title = "", time = "", calories = "", protein = "", ingredients = [], steps = "" }) {
    const cleanTitle = String(title || "").trim();
    const ingLines = (ingredients || []).map(s => String(s).trim()).filter(Boolean);
    const cleanSteps = String(steps || "").trim();

    if (cleanTitle) document.getElementById("reviewRecipeTitle").value = cleanTitle;
    if (time) document.getElementById("reviewRecipeTime").value = time;
    if (calories) document.getElementById("reviewRecipeCalories").value = calories;
    if (protein) document.getElementById("reviewRecipeProtein").value = protein;
    if (ingLines.length > 0) document.getElementById("reviewRecipeIngredients").value = ingLines.join("\n");
    if (cleanSteps) document.getElementById("reviewRecipeSteps").value = cleanSteps;

    document.getElementById("reviewRecipeCategory").value = guessRecipeCategory(cleanTitle, ingLines.join(" "));
  }

  function cleanOcrTextLine(line) {
    return String(line || "")
      .replace(/^[\s|•\-*▪_~`]+/, "")
      .replace(/^(\(\[\]\)|\[\s*\]|\(\s*\)|\(J|\[J|\{\}|\[\]|o\s+|O\s+|0\s+(?=[a-zA-Z]))+/g, "")
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  function loadPreprocessedCanvas(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 2200;
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w > maxDim || h > maxDim) {
            const ratio = Math.min(maxDim / w, maxDim / h);
            w = Math.round(w * ratio);
            h = Math.round(h * ratio);
          }
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          try {
            const imgData = ctx.getImageData(0, 0, w, h);
            const d = imgData.data;
            const contrast = 1.28;
            const intercept = 128 * (1 - contrast);
            for (let i = 0; i < d.length; i += 4) {
              const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
              const boosted = Math.max(0, Math.min(255, lum * contrast + intercept));
              d[i] = d[i + 1] = d[i + 2] = boosted;
            }
            ctx.putImageData(imgData, 0, 0);
          } catch (e) {}
          resolve(canvas);
        };
        img.onerror = reject;
        img.src = ev.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function cropCanvasRegion(sourceCanvas, xPct, yPct, wPct, hPct) {
    const sx = Math.round(sourceCanvas.width * xPct);
    const sy = Math.round(sourceCanvas.height * yPct);
    const sw = Math.max(10, Math.round(sourceCanvas.width * wPct));
    const sh = Math.max(10, Math.round(sourceCanvas.height * hPct));
    const out = document.createElement("canvas");
    out.width = sw;
    out.height = sh;
    const ctx = out.getContext("2d");
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, sw, sh);
    ctx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
    return out;
  }

  function cleanLeftColumnIngredients(rawLeftText) {
    const lines = String(rawLeftText || "").split(/\r?\n/).map(cleanOcrTextLine).filter(Boolean);
    const cleaned = [];
    for (const line of lines) {
      const lower = line.toLowerCase();
      if (/^(ingredients|yields|prep time|total time|cal\/serv|serving|by\s+|updated:)/i.test(lower)) continue;
      if (/^\d+\/\d+\/\d+/.test(line) || /^https?:\/\//i.test(line)) continue;
      if (line.length < 2) continue;
      if (cleaned.length > 0 && (/^\(/.test(line) || /^(sauce|dressing|pepper|cheese)\.?$/i.test(line))) {
        cleaned[cleaned.length - 1] = `${cleaned[cleaned.length - 1]} ${line}`;
      } else {
        cleaned.push(line);
      }
    }
    return cleaned;
  }

  function cleanRightColumnDirections(rawRightText) {
    const lines = String(rawRightText || "").split(/\r?\n/).map(cleanOcrTextLine).filter(Boolean);
    const filtered = lines.filter(line => {
      const lower = line.toLowerCase();
      return !/^(directions|instructions|method|yields|prep time|total time|cal\/serv)/i.test(lower) &&
             !/^https?:\/\//i.test(line);
    });
    return filtered.join(" ").replace(/\s*(Step\s*\d+)\s*/gi, "\n$1: ").replace(/^\n+/, "").trim();
  }

  async function handleRecipePhotoUpload(file) {
    if (!file) return;
    if (typeof Tesseract === "undefined") {
      showToast("OCR scanner unavailable offline — use Paste Text or iPhone Live Text.", true);
      return;
    }

    const progressWrap = document.getElementById("ocrProgressWrap");
    const stageLabel = document.getElementById("ocrStageLabel");
    const percentLabel = document.getElementById("ocrPercentLabel");
    const progressBar = document.getElementById("ocrProgressBar");

    progressWrap.classList.remove("hidden");
    percentLabel.textContent = "10%";
    progressBar.style.width = "10%";

    try {
      const fullCanvas = await loadPreprocessedCanvas(file);
      if (ocrLayoutMode === "two-col") {
        stageLabel.textContent = "1/3 Reading recipe title & nutrition...";
        percentLabel.textContent = "25%";
        progressBar.style.width = "25%";
        const topRes = await Tesseract.recognize(cropCanvasRegion(fullCanvas, 0.0, 0.0, 1.0, 0.30), "eng");
        const topText = (topRes && topRes.data && topRes.data.text) ? topRes.data.text : "";

        stageLabel.textContent = "2/3 Reading Left Column (Ingredients)...";
        percentLabel.textContent = "55%";
        progressBar.style.width = "55%";
        const leftRes = await Tesseract.recognize(cropCanvasRegion(fullCanvas, 0.0, 0.25, 0.41, 0.72), "eng");
        const leftText = (leftRes && leftRes.data && leftRes.data.text) ? leftRes.data.text : "";

        stageLabel.textContent = "3/3 Reading Right Column (Directions)...";
        percentLabel.textContent = "85%";
        progressBar.style.width = "85%";
        const rightRes = await Tesseract.recognize(cropCanvasRegion(fullCanvas, 0.37, 0.25, 0.63, 0.72), "eng");
        const rightText = (rightRes && rightRes.data && rightRes.data.text) ? rightRes.data.text : "";

        const topLines = topText
          .split(/\r?\n/)
          .map(cleanOcrTextLine)
          .filter(l => l.length > 3 && !/^\d+\/\d+\/\d+/.test(l) && !/>/.test(l) && !/^(by|updated|yields|prep|total|cal)/i.test(l));

        const title = topLines[0] || "Scanned Two-Column Recipe";
        const timeMatch = topText.match(/(\d+\s*MINS?)/i);
        const calMatch = topText.match(/CAL\/SERV[:\s]*(\d+)/i);

        progressWrap.classList.add("hidden");
        populateReviewForm({
          title,
          time: timeMatch ? timeMatch[1].toLowerCase() : "",
          calories: calMatch ? `${calMatch[1]} kcal` : "",
          ingredients: cleanLeftColumnIngredients(leftText),
          steps: cleanRightColumnDirections(rightText)
        });
        showToast("Two-column scan complete!");
      } else {
        stageLabel.textContent = "Reading single-column recipe...";
        const result = await Tesseract.recognize(fullCanvas, "eng", {
          logger: (m) => {
            if (m.status === "recognizing text" && typeof m.progress === "number") {
              const pct = Math.max(15, Math.round(m.progress * 100));
              percentLabel.textContent = `${pct}%`;
              progressBar.style.width = `${pct}%`;
            }
          }
        });
        const extractedText = (result && result.data && result.data.text) ? result.data.text.trim() : "";
        progressWrap.classList.add("hidden");
        if (!extractedText) {
          showToast("Could not read text clearly — try a closer, well-lit photo.", true);
          return;
        }
        const parsed = parseRawRecipeText(extractedText);
        if (parsed) {
          populateReviewForm(parsed);
          showToast("Photo scanned! Review and save below.");
        }
      }
    } catch (err) {
      progressWrap.classList.add("hidden");
      showToast("Photo scan failed — try cropping tighter or pasting text.", true);
    }
  }

  function extractSchemaRecipeFromHtml(htmlString) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlString, "text/html");
    const scripts = Array.from(doc.querySelectorAll('script[type="application/ld+json"]'));

    const findRecipeNode = (node) => {
      if (!node || typeof node !== "object") return null;
      if (Array.isArray(node)) {
        for (const item of node) {
          const found = findRecipeNode(item);
          if (found) return found;
        }
        return null;
      }
      const typeField = node["@type"];
      const isRecipe = Array.isArray(typeField) ? typeField.includes("Recipe") : typeField === "Recipe";
      if (isRecipe) return node;
      if (node["@graph"]) return findRecipeNode(node["@graph"]);
      return null;
    };

    for (const script of scripts) {
      try {
        const json = JSON.parse(script.textContent);
        const recipeObj = findRecipeNode(json);
        if (recipeObj) {
          const title = (recipeObj.name || doc.title || "Imported Recipe").replace(/&amp;/g, "&");
          const ingredients = Array.isArray(recipeObj.recipeIngredient)
            ? recipeObj.recipeIngredient.map(i => String(i).replace(/\s+/g, " ").trim())
            : [];

          let stepsList = [];
          const rawInstr = recipeObj.recipeInstructions;
          if (typeof rawInstr === "string") stepsList = [rawInstr];
          else if (Array.isArray(rawInstr)) {
            for (const step of rawInstr) {
              if (typeof step === "string") stepsList.push(step);
              else if (step && step.text) stepsList.push(step.text);
              else if (step && Array.isArray(step.itemListElement)) {
                step.itemListElement.forEach(sub => { if (sub && sub.text) stepsList.push(sub.text); });
              }
            }
          }

          const steps = stepsList
            .map(s => s.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim())
            .filter(Boolean)
            .join("\n");

          let calories = "";
          let protein = "";
          if (recipeObj.nutrition) {
            if (recipeObj.nutrition.calories) calories = String(recipeObj.nutrition.calories);
            if (recipeObj.nutrition.proteinContent) protein = `${recipeObj.nutrition.proteinContent} Protein`;
          }
          const timeRaw = recipeObj.totalTime || recipeObj.cookTime || "";
          const time = timeRaw ? String(timeRaw).replace(/^PT/i, "").toLowerCase() : "";

          return { title, time, calories, protein, ingredients, steps };
        }
      } catch (e) {}
    }
    return null;
  }

  async function fetchRecipeFromUrl() {
    const urlInput = document.getElementById("importUrlInput");
    const banner = document.getElementById("urlStatusBanner");
    const fetchBtn = document.getElementById("fetchUrlRecipeBtn");
    let url = urlInput.value.trim();

    if (!url) {
      showToast("Paste a recipe URL first!", true);
      return;
    }
    if (!/^https?:\/\//i.test(url)) {
      url = "https://" + url;
      urlInput.value = url;
    }

    fetchBtn.disabled = true;
    fetchBtn.textContent = "Fetching...";
    banner.className = "rounded-xl p-3 text-xs surface-subtle text-ink";
    banner.innerHTML = "Connecting to recipe page...";
    banner.classList.remove("hidden");

    const proxies = [
      (u) => `https://api.allorigins.win/get?url=${encodeURIComponent(u)}`,
      (u) => `https://corsproxy.io/?${encodeURIComponent(u)}`
    ];

    let extracted = null;
    for (const makeProxy of proxies) {
      try {
        const res = await fetch(makeProxy(url));
        if (!res.ok) continue;
        const contentType = res.headers.get("content-type") || "";
        const html = contentType.includes("application/json")
          ? ((await res.json()).contents || "")
          : await res.text();
        if (html) {
          extracted = extractSchemaRecipeFromHtml(html);
          if (extracted && extracted.ingredients.length > 0) break;
        }
      } catch (err) {}
    }

    fetchBtn.disabled = false;
    fetchBtn.textContent = "Fetch";

    if (extracted && extracted.ingredients.length > 0) {
      populateReviewForm(extracted);
      banner.className = "rounded-xl p-3 text-xs bg-forest-soft text-forest";
      banner.innerHTML = `<strong>Loaded ${escapeHtml(extracted.title)}</strong> (${extracted.ingredients.length} ingredients). Review and save below.`;
      showToast("Recipe imported! Review below.");
    } else {
      banner.className = "rounded-xl p-3 text-xs bg-terracotta-soft text-ink space-y-2";
      banner.innerHTML = `
        <p><strong>Site blocked automatic fetch.</strong> Open the page, copy the text, and paste it in Tab 3.</p>
        <div class="flex flex-wrap gap-2">
          <a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg bg-terracotta font-bold">Open Page ↗</a>
          <button type="button" id="switchToPasteFallbackBtn" class="px-3 py-1.5 rounded-lg btn-soft font-bold">Switch to Paste →</button>
        </div>
      `;
      const fallbackBtn = document.getElementById("switchToPasteFallbackBtn");
      if (fallbackBtn) fallbackBtn.addEventListener("click", () => switchImportTab("paste"));
    }
  }

  function parseRawRecipeText(rawText) {
    const lines = String(rawText || "").split(/\r?\n/).map(cleanOcrTextLine).filter(Boolean);
    if (lines.length === 0) return null;

    const title = lines[0].replace(/^#+\s*/, "");
    const ingredients = [];
    const instructionLines = [];
    let mode = "auto";

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      const lower = line.toLowerCase();
      if (/^(ingredients|what you need|for the)\b/i.test(lower) && line.length < 35) {
        mode = "ingredients";
        continue;
      }
      if (/^(instructions|directions|method|preparation|steps)\b/i.test(lower) && line.length < 35) {
        mode = "instructions";
        continue;
      }
      const looksLikeIngredient = /^(\d+|½|¼|¾|⅓|⅔)\s*/.test(line);
      if (mode === "ingredients") ingredients.push(line);
      else if (mode === "instructions") instructionLines.push(line);
      else if (looksLikeIngredient && line.length < 95) ingredients.push(line);
      else instructionLines.push(line);
    }

    return {
      title,
      ingredients: ingredients.length > 0 ? ingredients : lines.slice(1, Math.min(lines.length, 8)),
      steps: instructionLines.join("\n")
    };
  }

  function parseIngredientLineForVault(line) {
    const cleaned = cleanOcrTextLine(line);
    const match = cleaned.match(/^(\d+(?:\.\d+)?|\d+\/\d+)\s*(lbs?|pounds?|oz|ounces?|cups?|tbsp\.?|tsp\.?|bags?|packs?|cans?|boxes?|bottles?|cloves?|slices?|fillets?|breasts?|heads?|whole)?\s+(.+)$/i);
    let qty = 1;
    let unit = "";
    let name = cleaned;

    if (match) {
      if (match[1].includes("/")) {
        const bits = match[1].split("/").map(Number);
        qty = bits[1] ? Math.round((bits[0] / bits[1]) * 100) / 100 : 1;
      } else {
        qty = parseFloat(match[1]);
      }
      unit = match[2] ? match[2].replace(/\.$/, "").toLowerCase() : "";
      name = match[3].trim();
    }

    name = name.charAt(0).toUpperCase() + name.slice(1);
    return { name, qty: qty || 1, unit, aisle: detectAisle(name) };
  }

  function saveReviewedImportedRecipe(openPickerAfter) {
    const title = document.getElementById("reviewRecipeTitle").value.trim();
    const category = document.getElementById("reviewRecipeCategory").value;
    const time = document.getElementById("reviewRecipeTime").value.trim() || "15 min";
    const calories = document.getElementById("reviewRecipeCalories").value.trim() || "320 kcal";
    const protein = document.getElementById("reviewRecipeProtein").value.trim() || "30g Protein";
    const rawIngText = document.getElementById("reviewRecipeIngredients").value.trim();
    const steps = document.getElementById("reviewRecipeSteps").value.trim() || "Follow saved recipe preparation steps.";

    if (!title) {
      showToast("Please enter a Recipe Title.", true);
      return;
    }
    if (!rawIngText) {
      showToast("Please include at least one ingredient.", true);
      return;
    }

    const ingredients = rawIngText
      .split(/\r?\n/)
      .map(l => l.trim())
      .filter(Boolean)
      .map(parseIngredientLineForVault);

    if (!Array.isArray(appState.customRecipes)) appState.customRecipes = [];

    let savedRecipe;
    if (editingCustomRecipeId) {
      const idx = appState.customRecipes.findIndex(r => r.id === editingCustomRecipeId);
      savedRecipe = {
        id: editingCustomRecipeId,
        category,
        title,
        time,
        calories,
        protein,
        ingredients,
        steps,
        isCustom: true
      };
      if (idx >= 0) appState.customRecipes[idx] = savedRecipe;
      else appState.customRecipes.unshift(savedRecipe);
    } else {
      savedRecipe = {
        id: "custom-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
        category,
        title,
        time,
        calories,
        protein,
        ingredients,
        steps,
        isCustom: true
      };
      appState.customRecipes.unshift(savedRecipe);
    }

    editingCustomRecipeId = null;
    saveState();
    renderAllViews();
    clearImportForm();
    document.getElementById("importRecipeModal").classList.add("hidden");

    if (openPickerAfter) {
      openIngredientPickerForRecipes([savedRecipe], savedRecipe.title, "Choose which ingredients to add to your Shopping List.");
    } else {
      showToast(`Saved "${title}" to Recipe Vault`);
    }
  }

  // ==================== VOICE DICTATION (iOS + ANDROID + DESKTOP RELIABLE) ====================
  let recognition = null;
  let isListening = false;

  function setupCenterBottomVoiceDictation() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const centerBtn = document.getElementById("bottomCenterVoiceBtn");
    const voiceLabel = document.getElementById("bottomVoiceLabel");
    const sheet = document.getElementById("voiceSheetOverlay");
    const statusDot = document.getElementById("voiceStatusDot");
    const statusLabel = document.getElementById("voiceStatusLabel");
    const helperHint = document.getElementById("voiceHelperHint");
    const transcriptInput = document.getElementById("voiceTranscriptInput");
    const toggleMicBtn = document.getElementById("voiceToggleMicBtn");
    const clearBtn = document.getElementById("voiceClearBtn");
    const addBtn = document.getElementById("voiceAddItemsBtn");
    const closeBtn = document.getElementById("closeVoiceSheetBtn");

    let finalTranscript = "";
    let lastInterim = "";
    let basePrefix = "";

    function setVoiceUiState(state, message) {
      if (state === "listening") {
        isListening = true;
        centerBtn.classList.add("voice-listening");
        voiceLabel.textContent = "Listening...";
        voiceLabel.className = "text-[10px] font-bold text-terracotta mt-0.5";
        statusDot.className = "w-2.5 h-2.5 rounded-full bg-terracotta animate-ping shrink-0";
        statusLabel.textContent = message || "Listening for Groceries...";
        toggleMicBtn.textContent = "⏹ Stop Mic";
      } else {
        isListening = false;
        centerBtn.classList.remove("voice-listening");
        voiceLabel.textContent = "Voice";
        voiceLabel.className = "text-[10px] font-semibold text-muted mt-0.5";
        statusDot.className = "w-2.5 h-2.5 rounded-full bg-forest shrink-0";
        statusLabel.textContent = message || "Voice & Dictation Ready";
        toggleMicBtn.textContent = "🎙️ Start Mic";
      }
    }

    function stopRecognitionQuietly() {
      if (recognition) {
        try { recognition.stop(); } catch (e) {}
      }
      setVoiceUiState("idle", "Ready to add");
    }

    function commitVoiceInputAndClose() {
      stopRecognitionQuietly();
      const raw = (transcriptInput.value || "").trim();
      if (!raw) {
        showToast("Speak or type at least one grocery item first.", true);
        transcriptInput.focus();
        return;
      }
      const parsedItems = parseSpokenOrTypedItems(raw);
      if (parsedItems.length === 0) {
        showToast("Could not read items — try separating with commas.", true);
        return;
      }
      addItemsToGroceryList(parsedItems, false, { rememberInCatalog: true });
      transcriptInput.value = "";
      sheet.classList.add("hidden");
    }

    function startLiveMic() {
      if (!SpeechRecognition) {
        setVoiceUiState("idle", "Use iPhone Keyboard 🎙️ Mic");
        helperHint.innerHTML = "Tap the text box below, press your <strong>iPhone keyboard 🎙️ microphone</strong>, speak your groceries, then tap <strong>+ Add to Shopping List</strong>.";
        transcriptInput.focus();
        return;
      }

      if (recognition) {
        try { recognition.abort(); } catch (e) {}
        recognition = null;
      }

      basePrefix = (transcriptInput.value || "").trim();
      finalTranscript = "";
      lastInterim = "";

      try {
        // Fresh instance every tap (prevents iOS WebKit stale-recognition bug)
        recognition = new SpeechRecognition();
        recognition.lang = "en-US";
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;

        recognition.onstart = () => {
          setVoiceUiState("listening", "Listening... Speak now");
          helperHint.innerHTML = 'Say items like <em>"2 lbs haddock, Fairlife chocolate milk, eggs"</em> then tap <strong>+ Add to Shopping List</strong>.';
        };

        recognition.onresult = (event) => {
          let interim = "";
          let fin = "";
          for (let i = 0; i < event.results.length; i++) {
            const txt = (event.results[i][0] && event.results[i][0].transcript) || "";
            if (event.results[i].isFinal) fin += " " + txt;
            else interim += " " + txt;
          }
          finalTranscript = fin.trim();
          lastInterim = interim.trim();
          const spoken = [finalTranscript, lastInterim].filter(Boolean).join(" ").trim();
          const combined = [basePrefix, spoken].filter(Boolean).join(", ");
          if (combined) transcriptInput.value = combined;
        };

        recognition.onend = () => {
          // Crucial iOS fix: capture lastInterim even if iOS never fired isFinal=true!
          const spoken = [finalTranscript, lastInterim].filter(Boolean).join(" ").trim();
          if (spoken) {
            const combined = [basePrefix, spoken].filter(Boolean).join(", ");
            transcriptInput.value = combined;
            setVoiceUiState("idle", "Got it! Tap + Add below");
          } else {
            setVoiceUiState("idle", "Tap 🎙️ or type below");
          }
        };

        recognition.onerror = (e) => {
          const code = e && e.error ? e.error : "";
          setVoiceUiState("idle", "Use iPhone Keyboard 🎙️ Mic");
          if (code === "not-allowed" || code === "service-not-allowed") {
            helperHint.innerHTML = "<strong>iPhone Home Screen tip:</strong> Safari restricts live web mic in some Home Screen apps—tap the box below and use your <strong>iPhone keyboard 🎙️ mic</strong> instead (works every time!).";
            transcriptInput.focus();
          } else if (code === "no-speech") {
            helperHint.textContent = "Didn't catch anything — tap 🎙️ Start Mic to try again, or tap the box and use your keyboard mic.";
          } else if (code !== "aborted") {
            helperHint.innerHTML = "Live mic wasn't available here — tap the box below and use your <strong>iPhone keyboard 🎙️ mic</strong>, then tap <strong>+ Add to Shopping List</strong>.";
            transcriptInput.focus();
          }
        };

        setVoiceUiState("listening", "Starting microphone...");
        recognition.start();
      } catch (err) {
        setVoiceUiState("idle", "Use iPhone Keyboard 🎙️ Mic");
        helperHint.innerHTML = "Tap the box below and use your <strong>iPhone keyboard 🎙️ mic</strong>, then tap <strong>+ Add to Shopping List</strong>.";
        transcriptInput.focus();
      }
    }

    centerBtn.addEventListener("click", () => {
      const isOpen = !sheet.classList.contains("hidden");
      if (isOpen && isListening) {
        stopRecognitionQuietly();
      } else {
        sheet.classList.remove("hidden");
        startLiveMic();
      }
    });

    toggleMicBtn.addEventListener("click", () => {
      if (isListening) stopRecognitionQuietly();
      else startLiveMic();
    });

    clearBtn.addEventListener("click", () => {
      transcriptInput.value = "";
      finalTranscript = "";
      lastInterim = "";
      transcriptInput.focus();
    });

    addBtn.addEventListener("click", commitVoiceInputAndClose);

    transcriptInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        commitVoiceInputAndClose();
      }
    });

    closeBtn.addEventListener("click", () => {
      stopRecognitionQuietly();
      sheet.classList.add("hidden");
    });
  }

  // ==================== CLIPBOARD & EXPORT ====================
  async function copyTextToClipboard(text, successMsg) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        showToast(successMsg);
        return;
      }
    } catch (e) {}

    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand("copy");
      showToast(successMsg);
    } catch (err) {
      showToast("Could not copy automatically — please copy manually.", true);
    }
    document.body.removeChild(textarea);
  }

  function copyCleanListForStores() {
    const unchecked = appState.groceries.filter(g => !g.checked);
    const listToCopy = unchecked.length > 0 ? unchecked : appState.groceries;
    if (listToCopy.length === 0) {
      showToast("Your Shopping List is empty!", true);
      return;
    }

    const lines = listToCopy.map(item => {
      const qtyPart = item.qty && (item.qty !== 1 || item.unit)
        ? `${formatQty(item.qty)}${item.unit ? " " + item.unit : ""} `
        : "";
      return `${qtyPart}${item.name}`;
    });

    copyTextToClipboard(
      lines.join("\n"),
      `Copied ${listToCopy.length} items for Walmart / Hy-Vee!`
    );
  }

  // ==================== URL PARAMETERS (SIRI + LIVE SYNC INVITE) ====================
  function processUrlParameters() {
    try {
      const params = new URLSearchParams(window.location.search);
      const setupParam = params.get("setup");
      if (setupParam === "new") {
        forceWelcomeSetup = true;
      }

      const codeParam = params.get("code");
      if (codeParam && codeParam.trim()) {
        householdCode = codeParam.trim().toUpperCase();
        safeSetStorage("maschoff_household_code", householdCode);
        safeSetStorage("maschoff_setup_done", "true");
        if (householdCode === "MASCHOFF-HOME") {
          kitchenName = "Maschoff Home";
          safeSetStorage("maschoff_kitchen_name", kitchenName);
        }
      }

      const rtdbParam = params.get("rtdb");
      if (rtdbParam && rtdbParam.trim()) {
        cloudSyncUrl = rtdbParam.trim().replace(/\/+$/, "");
        safeRemoveStorage("maschoff_cloud_sync_disabled");
        safeSetStorage("maschoff_cloud_sync_url", cloudSyncUrl);
        safeSetStorage("maschoff_setup_done", "true");
        showToast(`Connected Live Sync for ${householdCode}!`);
      }

      const syncPayload = params.get("sync");
      if (syncPayload) {
        try {
          const decoded = JSON.parse(decodeURIComponent(atob(syncPayload)));
          if (decoded && Array.isArray(decoded.groceries)) appState.groceries = decoded.groceries;
          if (decoded && Array.isArray(decoded.customRecipes)) appState.customRecipes = decoded.customRecipes;
          if (decoded && Array.isArray(decoded.weeks) && decoded.weeks.length > 0) appState.weeks = decoded.weeks;
          if (decoded && Array.isArray(decoded.favorites)) appState.favorites = decoded.favorites;
          saveState();
          showToast("Imported shared household plan & list!");
        } catch (e) {}
      }

      const addParam = params.get("add");
      if (addParam && addParam.trim()) {
        const items = parseSpokenOrTypedItems(decodeURIComponent(addParam));
        if (items.length > 0) addItemsToGroceryList(items, false);
      }

      if (setupParam || codeParam || rtdbParam || syncPayload || addParam) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    } catch (e) {}
  }

  // ==================== NAVIGATION & MODAL BACKDROP DISMISS ====================
  function switchMainView(viewName) {
    document.querySelectorAll(".bottom-nav-btn").forEach(btn => {
      const active = btn.getAttribute("data-nav") === viewName;
      const existingBar = btn.querySelector(".nav-active-bar");
      if (existingBar) existingBar.remove();

      if (active) {
        btn.className = "bottom-nav-btn relative py-1 px-1 flex flex-col items-center justify-center gap-0.5 text-terracotta font-bold transition";
        const bar = document.createElement("span");
        bar.className = "nav-active-bar absolute -top-1.5 w-8 h-0.5 rounded-full bg-terracotta";
        btn.prepend(bar);
      } else {
        btn.className = "bottom-nav-btn py-1 px-1 flex flex-col items-center justify-center gap-0.5 text-muted hover:text-ink font-semibold transition";
      }
    });

    document.getElementById("view-list").classList.toggle("hidden", viewName !== "list");
    document.getElementById("view-planner").classList.toggle("hidden", viewName !== "planner");
    document.getElementById("view-vault").classList.toggle("hidden", viewName !== "vault");
    document.getElementById("view-household").classList.toggle("hidden", viewName !== "household");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderAllViews() {
    renderHomeScreen();
    renderMultiWeekPlanner();
    renderRecipeVault();
    updateRestoreDeletedButton();
    if (!document.getElementById("catalogModal").classList.contains("hidden")) {
      renderCatalogModal();
    }
  }

  // ==================== CATEGORIZED QUICK-PICK CATALOG ====================
  function openCatalogModal() {
    catalogEditMode = false;
    document.getElementById("catalogSearchInput").value = "";
    const aisleSel = document.getElementById("catalogNewItemAisle");
    if (aisleSel) {
      aisleSel.innerHTML = AISLES.map(a =>
        `<option value="${escapeHtml(a.name)}" ${activeCatalogCategory === a.name ? "selected" : ""}>${a.icon} ${escapeHtml(a.label || a.name)}</option>`
      ).join("");
    }
    renderCatalogModal();
    document.getElementById("catalogModal").classList.remove("hidden");
  }

  function renderCatalogModal() {
    const editBtn = document.getElementById("catalogEditModeBtn");
    if (editBtn) {
      editBtn.textContent = catalogEditMode ? "Done Editing" : "Edit List";
      editBtn.className = catalogEditMode
        ? "px-2.5 h-9 rounded-xl bg-terracotta text-[11px] font-bold"
        : "px-2.5 h-9 rounded-xl btn-soft text-[11px] font-bold text-muted";
    }

    const strip = document.getElementById("catalogCategoryStrip");
    const container = document.getElementById("catalogItemsContainer");
    const query = (document.getElementById("catalogSearchInput").value || "").trim().toLowerCase();
    if (!strip || !container) return;

    // Category filter pills
    const pills = [{ name: "All", label: "All Categories", icon: "🧺" }, ...AISLES];
    strip.innerHTML = pills.map(p => {
      const active = activeCatalogCategory === p.name;
      return `
        <button
          type="button"
          data-cat-pill="${escapeHtml(p.name)}"
          class="px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 border transition ${
            active ? "bg-forest border-transparent" : "surface-subtle text-muted hover:text-ink"
          }"
        >
          ${p.icon} ${escapeHtml(p.label || p.name)}
        </button>
      `;
    }).join("");

    strip.querySelectorAll("[data-cat-pill]").forEach(btn => {
      btn.addEventListener("click", () => {
        activeCatalogCategory = btn.getAttribute("data-cat-pill") || "All";
        const aisleSel = document.getElementById("catalogNewItemAisle");
        if (aisleSel && activeCatalogCategory !== "All") {
          aisleSel.value = activeCatalogCategory;
        }
        renderCatalogModal();
      });
    });

    const categoriesToShow = activeCatalogCategory === "All"
      ? AISLES
      : AISLES.filter(a => a.name === activeCatalogCategory);

    const sectionsHtml = [];
    categoriesToShow.forEach(aisle => {
      const items = getCatalogItemsForAisle(aisle.name).filter(name =>
        !query || name.toLowerCase().includes(query)
      );
      if (items.length === 0) return;

      const chipsHtml = items.map(name => {
        const onList = isAlreadyOnActiveList(name);
        if (catalogEditMode) {
          return `
            <button
              type="button"
              data-cat-remove="${escapeHtml(name)}|${escapeHtml(aisle.name)}"
              class="px-3 py-2 rounded-xl bg-terracotta-soft text-terracotta text-xs font-bold inline-flex items-center gap-1.5 transition active:scale-95"
              title="Remove from Quick Pick catalog"
            >
              <span>${escapeHtml(name)}</span>
              <span class="font-extrabold">✕</span>
            </button>
          `;
        }
        return `
          <button
            type="button"
            data-cat-toggle="${escapeHtml(name)}|${escapeHtml(aisle.name)}"
            class="px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition active:scale-95 ${
              onList
                ? "bg-forest border-transparent shadow-sm"
                : "surface-subtle text-ink hover:border-[var(--forest)]"
            }"
          >
            <span>${onList ? "✓" : "+"}</span>
            <span>${escapeHtml(name)}</span>
          </button>
        `;
      }).join("");

      sectionsHtml.push(`
        <div class="space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-xs font-extrabold uppercase tracking-wider text-muted">${aisle.icon} ${escapeHtml(aisle.label || aisle.name)}</span>
            <span class="text-[11px] font-semibold text-muted-soft">${items.length}</span>
          </div>
          <div class="flex flex-wrap gap-2">${chipsHtml}</div>
        </div>
      `);
    });

    if (sectionsHtml.length === 0) {
      container.innerHTML = `
        <div class="surface-subtle rounded-2xl p-6 text-center space-y-1.5">
          <p class="text-sm font-bold text-ink">No matching items in catalog</p>
          <p class="text-xs text-muted">Type it in the box below and tap <strong>+ Save &amp; Add</strong> to add it to your Shopping List and remember it for next time!</p>
        </div>
      `;
    } else {
      container.innerHTML = sectionsHtml.join("");
    }

    container.querySelectorAll("[data-cat-toggle]").forEach(btn => {
      btn.addEventListener("click", () => {
        const [itemName, aisleName] = btn.getAttribute("data-cat-toggle").split("|");
        if (isAlreadyOnActiveList(itemName)) {
          appState.groceries = appState.groceries.filter(
            g => g.checked || g.name.trim().toLowerCase() !== itemName.trim().toLowerCase()
          );
          saveState();
          renderHomeScreen();
          renderCatalogModal();
        } else {
          addItemsToGroceryList([{ name: itemName, qty: 1, unit: "", aisle: aisleName }], true);
          renderCatalogModal();
        }
      });
    });

    container.querySelectorAll("[data-cat-remove]").forEach(btn => {
      btn.addEventListener("click", () => {
        const [itemName, aisleName] = btn.getAttribute("data-cat-remove").split("|");
        const lower = itemName.toLowerCase();
        if (!Array.isArray(appState.hiddenCatalogItems)) appState.hiddenCatalogItems = [];
        if (!appState.hiddenCatalogItems.some(h => h.toLowerCase() === lower)) {
          appState.hiddenCatalogItems.push(itemName);
        }
        if (appState.customCatalog && Array.isArray(appState.customCatalog[aisleName])) {
          appState.customCatalog[aisleName] = appState.customCatalog[aisleName].filter(i => i.toLowerCase() !== lower);
        }
        saveState();
        renderCatalogModal();
        showToast(`Removed "${itemName}" from Quick Pick`);
      });
    });
  }

  function setupModalBackdrops() {
    const modalIds = [
      "recipeDetailModal",
      "ingredientPickerModal",
      "mealPickerModal",
      "scheduleModal",
      "editGroceryModal",
      "importRecipeModal",
      "catalogModal"
    ];
    modalIds.forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("click", (e) => {
        if (e.target === el) el.classList.add("hidden");
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        modalIds.forEach(id => {
          const el = document.getElementById(id);
          if (el) el.classList.add("hidden");
        });
      }
    });

    setupSwipeToDismissSheets(modalIds);
  }

  function setupSwipeToDismissSheets(modalIds) {
    modalIds.forEach(id => {
      const backdrop = document.getElementById(id);
      if (!backdrop) return;
      const panel = backdrop.querySelector(".sheet-panel");
      if (!panel) return;

      let startY = 0;
      let startX = 0;
      let startTime = 0;
      let currentY = 0;
      let dragging = false;
      let canDrag = false;

      function getScrollableAncestor(target) {
        let el = target;
        while (el && el !== panel) {
          const style = window.getComputedStyle(el);
          const overflowY = style.overflowY;
          if ((overflowY === "auto" || overflowY === "scroll") && el.scrollHeight > el.clientHeight + 2) {
            return el;
          }
          el = el.parentElement;
        }
        return panel.scrollHeight > panel.clientHeight + 2 ? panel : null;
      }

      function isInteractiveInput(target) {
        if (!target || !target.tagName) return false;
        return /^(INPUT|TEXTAREA|SELECT|OPTION)$/i.test(target.tagName);
      }

      function onStart(clientX, clientY, target) {
        if (isInteractiveInput(target)) {
          canDrag = false;
          return;
        }
        const rect = panel.getBoundingClientRect();
        const inTopZone = (clientY - rect.top) <= 76;
        const scroller = getScrollableAncestor(target);
        const atTop = !scroller || scroller.scrollTop <= 1;

        canDrag = inTopZone || atTop;
        dragging = false;
        startX = clientX;
        startY = clientY;
        currentY = 0;
        startTime = Date.now();
      }

      function onMove(clientX, clientY, preventDefaultFn) {
        if (!canDrag) return;
        const dy = clientY - startY;
        const dx = clientX - startX;

        if (!dragging) {
          if (dy > 8 && Math.abs(dy) > Math.abs(dx) * 1.15) {
            dragging = true;
            panel.classList.add("is-dragging");
          } else if (dy < -8 || Math.abs(dx) > 14) {
            canDrag = false;
            return;
          } else {
            return;
          }
        }

        if (dragging) {
          currentY = Math.max(0, dy);
          if (preventDefaultFn) preventDefaultFn();
          panel.style.transform = `translateY(${currentY}px)`;
          const fade = Math.max(0.15, 1 - currentY / 420);
          backdrop.style.opacity = String(fade);
        }
      }

      function onEnd() {
        if (!dragging) {
          canDrag = false;
          return;
        }
        dragging = false;
        canDrag = false;
        panel.classList.remove("is-dragging");

        const elapsed = Math.max(1, Date.now() - startTime);
        const velocity = currentY / elapsed; // px per ms
        const shouldClose = currentY > 90 || (velocity > 0.5 && currentY > 36);

        if (shouldClose) {
          panel.style.transition = "transform 0.2s ease-out";
          backdrop.style.transition = "opacity 0.2s ease-out";
          panel.style.transform = "translateY(105%)";
          backdrop.style.opacity = "0";
          setTimeout(() => {
            backdrop.classList.add("hidden");
            panel.style.transform = "";
            panel.style.transition = "";
            backdrop.style.opacity = "";
            backdrop.style.transition = "";
            if (id === "importRecipeModal") editingCustomRecipeId = null;
          }, 195);
        } else {
          panel.style.transition = "transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)";
          backdrop.style.transition = "opacity 0.2s ease";
          panel.style.transform = "translateY(0)";
          backdrop.style.opacity = "1";
          setTimeout(() => {
            panel.style.transform = "";
            panel.style.transition = "";
            backdrop.style.opacity = "";
            backdrop.style.transition = "";
          }, 230);
        }
      }

      // Touch events (iPhone / Android)
      panel.addEventListener("touchstart", (e) => {
        if (e.touches.length !== 1) return;
        onStart(e.touches[0].clientX, e.touches[0].clientY, e.target);
      }, { passive: true });

      panel.addEventListener("touchmove", (e) => {
        if (!canDrag || e.touches.length !== 1) return;
        onMove(e.touches[0].clientX, e.touches[0].clientY, () => {
          if (e.cancelable) e.preventDefault();
        });
      }, { passive: false });

      panel.addEventListener("touchend", onEnd, { passive: true });
      panel.addEventListener("touchcancel", onEnd, { passive: true });

      // Mouse drag from top handle/header (for desktop/trackpad)
      panel.addEventListener("mousedown", (e) => {
        const rect = panel.getBoundingClientRect();
        if ((e.clientY - rect.top) > 64 || e.target.closest("button, a, input, select, textarea")) return;
        onStart(e.clientX, e.clientY, e.target);
        const handleMouseMove = (me) => onMove(me.clientX, me.clientY);
        const handleMouseUp = () => {
          window.removeEventListener("mousemove", handleMouseMove);
          window.removeEventListener("mouseup", handleMouseUp);
          onEnd();
        };
        window.addEventListener("mousemove", handleMouseMove);
        window.addEventListener("mouseup", handleMouseUp);
      });
    });

    // Also allow swiping down the Voice Dictation sheet to close it
    const voiceSheet = document.getElementById("voiceSheetOverlay");
    if (voiceSheet) {
      let vStartY = 0;
      voiceSheet.addEventListener("touchstart", (e) => {
        if (e.touches.length === 1) vStartY = e.touches[0].clientY;
      }, { passive: true });
      voiceSheet.addEventListener("touchend", (e) => {
        if (!e.changedTouches || !e.changedTouches.length) return;
        if (e.changedTouches[0].clientY - vStartY > 55) {
          if (isListening && recognition) recognition.stop();
          voiceSheet.classList.add("hidden");
        }
      }, { passive: true });
    }
  }

  function resetAppStateToDefaults() {
    appState = {
      groceries: cloneDeep(DEFAULT_STARTER_GROCERIES),
      customRecipes: [],
      deletedRecipeIds: [],
      customCatalog: {},
      hiddenCatalogItems: [],
      weeks: cloneDeep(DEFAULT_WEEKS),
      favorites: ["af-01-mayo-panko-haddock", "creami-25-choc-pb-cup", "creami-27-caramel-cow-tracks"],
      updatedAt: 0
    };
  }

  function updateHeaderIdentity() {
    const titleEl = document.getElementById("headerKitchenName");
    if (titleEl) titleEl.textContent = kitchenName || "Maschoff Home";
    const codeTag = document.getElementById("topRightCodeTag");
    if (codeTag) codeTag.textContent = householdCode;
    const codeInput = document.getElementById("householdCodeInput");
    if (codeInput) codeInput.value = householdCode;
    const urlInput = document.getElementById("cloudSyncUrlInput");
    if (urlInput) urlInput.value = cloudSyncUrl;
  }

  // ==================== INITIALIZE ====================
  function initApp() {
    applyTheme(currentTheme);
    processUrlParameters();

    const hasExistingSetup = Boolean(
      safeGetStorage("maschoff_setup_done") ||
      safeGetStorage("maschoff_household_code") ||
      safeGetStorage("maschoff_home_v6_MASCHOFF-HOME")
    );
    const needsWelcomeSetup = forceWelcomeSetup || !hasExistingSetup;

    if (!needsWelcomeSetup) {
      safeSetStorage("maschoff_setup_done", "true");
      loadStateFromStorage();
    } else {
      // Hold off connecting to any cloud room until the new user chooses their own kitchen
      stopCloudSyncStreams();
      cloudSyncStatus = "local";
    }

    const fullDateStr = new Date().toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
    document.getElementById("topRightDateLabel").textContent = fullDateStr;
    updateHeaderIdentity();

    updateCloudSyncUI();
    renderAllViews();
    setupCenterBottomVoiceDictation();
    setupModalBackdrops();

    if (needsWelcomeSetup) {
      document.getElementById("welcomeSetupModal").classList.remove("hidden");
    } else if (cloudSyncUrl) {
      pullAndSubscribeCloudSync(true);
    }

    // Auto-reconnect & pull whenever iPhone unlocks or returns to the app
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && cloudSyncUrl && document.getElementById("welcomeSetupModal").classList.contains("hidden")) {
        pullAndSubscribeCloudSync(false);
      }
    });
    window.addEventListener("focus", () => {
      if (cloudSyncUrl && document.getElementById("welcomeSetupModal").classList.contains("hidden")) {
        pullLatestFromCloud(false);
      }
    });
    window.addEventListener("online", () => {
      if (cloudSyncUrl && document.getElementById("welcomeSetupModal").classList.contains("hidden")) {
        pullAndSubscribeCloudSync(false);
      }
    });

    // Header Controls
    document.getElementById("themeToggleBtn").addEventListener("click", () => {
      applyTheme(currentTheme === "dark" ? "light" : "dark");
    });
    document.getElementById("headerSyncPill").addEventListener("click", () => switchMainView("household"));

    // Bottom Navigation
    document.querySelectorAll(".bottom-nav-btn").forEach(btn => {
      btn.addEventListener("click", () => switchMainView(btn.getAttribute("data-nav")));
    });

    // Toast Undo
    document.getElementById("toastUndoBtn").addEventListener("click", () => {
      if (typeof undoAction === "function") {
        const fn = undoAction;
        undoAction = null;
        document.getElementById("toastBanner").classList.add("hidden");
        fn();
      }
    });

    // Home Controls
    document.getElementById("toggleHomeMenuBtn").addEventListener("click", () => {
      homeMenuCollapsed = !homeMenuCollapsed;
      safeSetStorage("maschoff_home_menu_collapsed", String(homeMenuCollapsed));
      renderHomeScreen();
    });

    document.getElementById("homeAddWeekBtn").addEventListener("click", () => {
      appState.weeks.push(createEmptyWeek());
      activeWeekIndex = appState.weeks.length - 1;
      saveState();
      renderAllViews();
      showToast(`Added Week ${appState.weeks.length}`);
    });

    document.getElementById("pickDayIngredientsBtn").addEventListener("click", () => {
      const info = getDayInfo(activeWeekIndex, selectedDayIndex);
      const recipes = getDayMeals(activeWeekIndex, info.fullDay).map(m => m.recipe).filter(Boolean);
      if (recipes.length === 0) {
        showToast(`No meals scheduled for ${info.fullDay} yet.`, true);
        return;
      }
      openIngredientPickerForRecipes(recipes, `${info.fullDay}'s Ingredients`, "Uncheck anything you already have at home.");
    });

    document.getElementById("quickScheduleForDateBtn").addEventListener("click", () => {
      const info = getDayInfo(activeWeekIndex, selectedDayIndex);
      const existingMeals = getDayMeals(activeWeekIndex, info.fullDay);
      const existingTypes = new Set(existingMeals.map(m => m.mealType));
      const nextType = !existingTypes.has("Dinner")
        ? "Dinner"
        : !existingTypes.has("Lunch")
          ? "Lunch"
          : !existingTypes.has("Side / Snack")
            ? "Side / Snack"
            : !existingTypes.has("CREAMi XL")
              ? "CREAMi XL"
              : "Breakfast";
      openMealPicker(activeWeekIndex, info.fullDay, null, nextType);
    });

    document.getElementById("openCatalogBtn").addEventListener("click", openCatalogModal);
    document.getElementById("closeCatalogModalBtn").addEventListener("click", () => {
      document.getElementById("catalogModal").classList.add("hidden");
    });
    document.getElementById("catalogEditModeBtn").addEventListener("click", () => {
      catalogEditMode = !catalogEditMode;
      renderCatalogModal();
    });
    document.getElementById("catalogSearchInput").addEventListener("input", renderCatalogModal);
    document.getElementById("catalogAddForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = document.getElementById("catalogNewItemInput");
      const aisleSel = document.getElementById("catalogNewItemAisle");
      const raw = (input.value || "").trim();
      if (!raw) return;
      const chosenAisle = aisleSel ? aisleSel.value : detectAisle(raw);
      const parsed = parseSpokenOrTypedItems(raw).map(item => ({ ...item, aisle: chosenAisle }));
      addItemsToGroceryList(parsed, false, { rememberInCatalog: true });
      input.value = "";
      renderCatalogModal();
    });

    document.getElementById("copyForStoresBtn").addEventListener("click", copyCleanListForStores);

    document.getElementById("quickAddForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = document.getElementById("quickAddInput");
      const val = input.value.trim();
      if (!val) return;
      addItemsToGroceryList(parseSpokenOrTypedItems(val), false, { rememberInCatalog: true });
      input.value = "";
    });

    document.getElementById("toggleCheckedGroupBtn").addEventListener("click", () => {
      checkedGroupExpanded = !checkedGroupExpanded;
      renderShoppingListRows();
    });

    document.getElementById("clearCheckedBtn").addEventListener("click", () => {
      const checkedCount = appState.groceries.filter(g => g.checked).length;
      if (checkedCount === 0) return;
      const snapshot = cloneDeep(appState.groceries);
      appState.groceries = appState.groceries.filter(g => !g.checked);
      saveState();
      renderShoppingListRows();
      showToast(`Cleared ${checkedCount} checked item${checkedCount === 1 ? "" : "s"}`, {
        onUndo: () => {
          appState.groceries = snapshot;
          saveState();
          renderShoppingListRows();
        }
      });
    });

    // Recipe Detail / Cook Mode Sheet Controls
    document.getElementById("closeRecipeDetailBtn").addEventListener("click", () => {
      document.getElementById("recipeDetailModal").classList.add("hidden");
    });
    document.getElementById("detailFavoriteBtn").addEventListener("click", () => {
      if (currentDetailRecipeId) toggleFavorite(currentDetailRecipeId);
    });
    document.getElementById("detailEditBtn").addEventListener("click", () => {
      const recipe = findRecipeById(currentDetailRecipeId);
      if (recipe && recipe.isCustom) {
        document.getElementById("recipeDetailModal").classList.add("hidden");
        openImportModalForEdit(recipe);
      }
    });
    document.getElementById("detailDeleteRecipeBtn").addEventListener("click", () => {
      const recipe = findRecipeById(currentDetailRecipeId);
      if (!recipe) return;

      const snapshotCustom = cloneDeep(appState.customRecipes || []);
      const snapshotDeleted = cloneDeep(appState.deletedRecipeIds || []);
      const snapshotWeeks = cloneDeep(appState.weeks || []);
      const snapshotFavs = cloneDeep(appState.favorites || []);

      if (recipe.isCustom) {
        appState.customRecipes = (appState.customRecipes || []).filter(r => r.id !== recipe.id);
      } else {
        if (!Array.isArray(appState.deletedRecipeIds)) appState.deletedRecipeIds = [];
        if (!appState.deletedRecipeIds.includes(recipe.id)) {
          appState.deletedRecipeIds.push(recipe.id);
        }
      }
      appState.favorites = (appState.favorites || []).filter(id => id !== recipe.id);
      removeRecipeFromWeeks(recipe.id);

      saveState();
      renderAllViews();
      document.getElementById("recipeDetailModal").classList.add("hidden");
      showToast(`Deleted "${recipe.title}"`, {
        onUndo: () => {
          appState.customRecipes = snapshotCustom;
          appState.deletedRecipeIds = snapshotDeleted;
          appState.weeks = snapshotWeeks;
          appState.favorites = snapshotFavs;
          saveState();
          renderAllViews();
        }
      });
    });

    document.getElementById("restoreDeletedRecipesBtn").addEventListener("click", () => {
      appState.deletedRecipeIds = [];
      saveState();
      renderAllViews();
      showToast("Restored all built-in recipes!");
    });

    document.querySelectorAll("#detailScalePills .scale-pill").forEach(btn => {
      btn.addEventListener("click", () => {
        detailScale = Number(btn.getAttribute("data-scale")) || 1;
        updateDetailScalePills();
        renderDetailIngredients();
      });
    });

    document.getElementById("detailSelectAllBtn").addEventListener("click", () => {
      const recipe = findRecipeById(currentDetailRecipeId);
      if (!recipe) return;
      detailCheckedIndices = new Set((recipe.ingredients || []).map((_, i) => i));
      renderDetailIngredients();
    });
    document.getElementById("detailSelectNoneBtn").addEventListener("click", () => {
      detailCheckedIndices = new Set();
      renderDetailIngredients();
    });
    document.getElementById("detailSkipStaplesBtn").addEventListener("click", () => {
      const recipe = findRecipeById(currentDetailRecipeId);
      if (!recipe) return;
      detailCheckedIndices = new Set();
      (recipe.ingredients || []).forEach((ing, i) => {
        if (!isPantryStaple(ing.name)) detailCheckedIndices.add(i);
      });
      renderDetailIngredients();
    });

    document.getElementById("detailResetStepsBtn").addEventListener("click", () => {
      detailDoneSteps = new Set();
      renderDetailSteps();
    });

    document.getElementById("detailScheduleBtn").addEventListener("click", () => {
      const recipe = findRecipeById(currentDetailRecipeId);
      if (recipe) {
        document.getElementById("recipeDetailModal").classList.add("hidden");
        openScheduleModal(recipe);
      }
    });

    document.getElementById("detailAddSelectedBtn").addEventListener("click", () => {
      const recipe = findRecipeById(currentDetailRecipeId);
      if (!recipe) return;
      const selected = (recipe.ingredients || [])
        .filter((_, idx) => detailCheckedIndices.has(idx))
        .map(ing => ({
          ...ing,
          qty: Math.round((Number(ing.qty) || 1) * detailScale * 100) / 100
        }));
      if (selected.length === 0) return;
      addItemsToGroceryList(selected, false);
      document.getElementById("recipeDetailModal").classList.add("hidden");
    });

    // Selective Ingredient Picker Sheet Controls
    document.getElementById("closePickerModalBtn").addEventListener("click", () => {
      document.getElementById("ingredientPickerModal").classList.add("hidden");
    });
    document.getElementById("pickerSelectAllBtn").addEventListener("click", () => {
      pickerItems.forEach(i => { i.selected = true; });
      renderIngredientPickerList();
    });
    document.getElementById("pickerSelectNoneBtn").addEventListener("click", () => {
      pickerItems.forEach(i => { i.selected = false; });
      renderIngredientPickerList();
    });
    document.getElementById("pickerSkipStaplesBtn").addEventListener("click", () => {
      pickerItems.forEach(i => { if (i.staple) i.selected = false; });
      renderIngredientPickerList();
    });
    document.getElementById("pickerSkipExistingBtn").addEventListener("click", () => {
      pickerItems.forEach(i => { if (i.alreadyOn) i.selected = false; });
      renderIngredientPickerList();
    });
    document.getElementById("pickerConfirmAddBtn").addEventListener("click", () => {
      const chosen = pickerItems.filter(i => i.selected);
      if (chosen.length === 0) return;
      addItemsToGroceryList(chosen, false);
      document.getElementById("ingredientPickerModal").classList.add("hidden");
    });

    // Meal Picker Sheet Controls
    document.getElementById("closeMealPickerBtn").addEventListener("click", () => {
      document.getElementById("mealPickerModal").classList.add("hidden");
    });
    document.getElementById("mealPickerSearchInput").addEventListener("input", renderMealPickerList);
    document.querySelectorAll(".mp-mode-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        mealPickerMode = btn.getAttribute("data-mp-mode") || "recommended";
        updateMealPickerModeButtons();
        renderMealPickerList();
      });
    });
    document.getElementById("mealPickerClearSlotBtn").addEventListener("click", () => {
      if (!mealPickerTarget || !mealPickerTarget.uid) return;
      const { weekIdx, day, uid } = mealPickerTarget;
      document.getElementById("mealPickerModal").classList.add("hidden");
      removeMealFromDay(weekIdx, day, uid);
    });

    // Edit Grocery Sheet Controls
    document.getElementById("closeEditGroceryBtn").addEventListener("click", () => {
      document.getElementById("editGroceryModal").classList.add("hidden");
    });
    document.getElementById("saveGroceryItemBtn").addEventListener("click", () => {
      const item = appState.groceries.find(g => g.id === editingGroceryId);
      if (!item) return;
      const name = document.getElementById("editGroceryName").value.trim();
      if (!name) {
        showToast("Item name cannot be empty.", true);
        return;
      }
      item.name = name;
      item.qty = Math.max(0.25, parseFloat(document.getElementById("editGroceryQty").value) || 1);
      item.unit = document.getElementById("editGroceryUnit").value.trim();
      item.aisle = document.getElementById("editGroceryAisle").value || detectAisle(name);
      rememberItemInCatalog(item.name, item.aisle);
      saveState();
      renderShoppingListRows();
      document.getElementById("editGroceryModal").classList.add("hidden");
      showToast("Item updated");
    });
    document.getElementById("deleteGroceryItemBtn").addEventListener("click", () => {
      const item = appState.groceries.find(g => g.id === editingGroceryId);
      if (!item) return;
      const snapshot = cloneDeep(appState.groceries);
      appState.groceries = appState.groceries.filter(g => g.id !== editingGroceryId);
      saveState();
      renderShoppingListRows();
      document.getElementById("editGroceryModal").classList.add("hidden");
      showToast(`Removed "${item.name}"`, {
        onUndo: () => {
          appState.groceries = snapshot;
          saveState();
          renderShoppingListRows();
        }
      });
    });

    // Multi-Week Planner Controls
    document.getElementById("plannerCreateExtraWeekBtn").addEventListener("click", () => {
      appState.weeks.push(createEmptyWeek());
      activeWeekIndex = appState.weeks.length - 1;
      saveState();
      renderAllViews();
      showToast(`Added Week ${appState.weeks.length}`);
    });

    document.getElementById("plannerCopyNextWeekBtn").addEventListener("click", () => {
      const nextIdx = activeWeekIndex + 1;
      if (!appState.weeks[nextIdx]) appState.weeks.push(createEmptyWeek());
      appState.weeks[nextIdx] = cloneDeep(appState.weeks[activeWeekIndex]);
      activeWeekIndex = nextIdx;
      saveState();
      renderAllViews();
      showToast(`Copied meals into Week ${nextIdx + 1}`);
    });

    document.getElementById("plannerClearWeekBtn").addEventListener("click", () => {
      const snapshot = cloneDeep(appState.weeks);
      const clearedIdx = activeWeekIndex;
      appState.weeks[clearedIdx] = createEmptyWeek();
      saveState();
      renderAllViews();
      showToast(`Cleared Week ${clearedIdx + 1}`, {
        onUndo: () => {
          appState.weeks = snapshot;
          saveState();
          renderAllViews();
        }
      });
    });

    document.getElementById("plannerClearAllWeeksBtn").addEventListener("click", () => {
      const snapshot = cloneDeep(appState.weeks);
      appState.weeks = appState.weeks.map(() => createEmptyWeek());
      saveState();
      renderAllViews();
      showToast("Cleared all weeks", {
        onUndo: () => {
          appState.weeks = snapshot;
          saveState();
          renderAllViews();
        }
      });
    });

    document.getElementById("plannerAddWeekBtn").addEventListener("click", () => {
      const recipes = [];
      DAYS.forEach(day => {
        getDayMeals(activeWeekIndex, day).forEach(m => { if (m.recipe) recipes.push(m.recipe); });
      });
      openIngredientPickerForRecipes(recipes, `Week ${activeWeekIndex + 1} Ingredients`, "Combined across all days — uncheck what you already have.");
    });

    document.getElementById("plannerAddAllWeeksBtn").addEventListener("click", () => {
      const recipes = [];
      appState.weeks.forEach((_, wIdx) => {
        DAYS.forEach(day => {
          getDayMeals(wIdx, day).forEach(m => { if (m.recipe) recipes.push(m.recipe); });
        });
      });
      openIngredientPickerForRecipes(recipes, "All Planned Weeks", "Combined ingredients across every scheduled week.");
    });

    // Recipe Vault Search & Filters
    document.getElementById("recipeSearchInput").addEventListener("input", renderRecipeVault);
    document.querySelectorAll(".vault-filter-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        activeVaultFilter = btn.getAttribute("data-filter");
        document.querySelectorAll(".vault-filter-btn").forEach(b => {
          const active = b.getAttribute("data-filter") === activeVaultFilter;
          b.className = active
            ? "vault-filter-btn px-3 py-1.5 rounded-xl text-xs font-bold bg-forest shrink-0"
            : "vault-filter-btn px-3 py-1.5 rounded-xl text-xs font-semibold surface-subtle text-muted shrink-0";
        });
        renderRecipeVault();
      });
    });

    // Schedule Modal Controls
    document.getElementById("closeScheduleModalBtn").addEventListener("click", () => {
      document.getElementById("scheduleModal").classList.add("hidden");
    });
    document.getElementById("confirmScheduleBtn").addEventListener("click", () => {
      if (!recipePendingSchedule) return;
      const wIdx = Number(document.getElementById("scheduleWeekSelect").value) || 0;
      const day = document.getElementById("scheduleDaySelect").value;
      const mealType = document.getElementById("scheduleSlotSelect").value || "Dinner";

      addMealToDay(wIdx, day, recipePendingSchedule.id, mealType);

      activeWeekIndex = wIdx;
      selectedDayIndex = DAYS.indexOf(day) >= 0 ? DAYS.indexOf(day) : selectedDayIndex;
      saveState();
      renderAllViews();
      document.getElementById("scheduleModal").classList.add("hidden");
      showToast(`Added "${recipePendingSchedule.title}" (${mealType}) to Week ${wIdx + 1} (${day})`);
    });

    // Import / Scan / Edit Modal Controls
    document.getElementById("openImportModalBtn").addEventListener("click", () => openImportModalForEdit(null));
    document.getElementById("closeImportModalBtn").addEventListener("click", () => {
      editingCustomRecipeId = null;
      document.getElementById("importRecipeModal").classList.add("hidden");
    });
    document.querySelectorAll(".import-tab-btn").forEach(btn => {
      btn.addEventListener("click", () => switchImportTab(btn.getAttribute("data-import-tab")));
    });
    document.querySelectorAll(".ocr-layout-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        ocrLayoutMode = btn.getAttribute("data-ocr-layout") || "two-col";
        document.querySelectorAll(".ocr-layout-btn").forEach(b => {
          const isSel = b.getAttribute("data-ocr-layout") === ocrLayoutMode;
          b.className = isSel
            ? "ocr-layout-btn py-2 px-2.5 rounded-lg text-left border border-transparent bg-forest text-white transition"
            : "ocr-layout-btn py-2 px-2.5 rounded-lg text-left surface-card text-ink transition";
          const sub = b.querySelector("div:last-child");
          if (sub) sub.className = isSel ? "text-[10px] opacity-80" : "text-[10px] text-muted";
        });
      });
    });

    document.getElementById("fetchUrlRecipeBtn").addEventListener("click", fetchRecipeFromUrl);
    document.getElementById("parsePastedTextBtn").addEventListener("click", () => {
      const raw = document.getElementById("pasteRecipeTextarea").value.trim();
      if (!raw) {
        showToast("Paste recipe text first!", true);
        return;
      }
      const parsed = parseRawRecipeText(raw);
      if (parsed) {
        populateReviewForm(parsed);
        showToast("Parsed pasted text into review form!");
      }
    });
    document.getElementById("recipePhotoInput").addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handleRecipePhotoUpload(file);
      e.target.value = "";
    });
    document.getElementById("clearImportFormBtn").addEventListener("click", clearImportForm);
    document.getElementById("saveImportedRecipeBtn").addEventListener("click", () => saveReviewedImportedRecipe(false));
    document.getElementById("saveAndPickGroceryBtn").addEventListener("click", () => saveReviewedImportedRecipe(true));

    // First-Time Welcome / Kitchen Setup Controls
    document.getElementById("welcomeStartPrivateBtn").addEventListener("click", async () => {
      const rawName = (document.getElementById("welcomePrivateNameInput").value || "").trim();
      const enableOwnSync = document.getElementById("welcomePrivateSyncCheck").checked;
      const cleanName = rawName || "My Kitchen";
      const slug = cleanName.toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 14) || "MY-KITCHEN";
      const uniqueSuffix = Math.floor(1000 + Math.random() * 9000);
      const newCode = `${slug}-${uniqueSuffix}`;

      kitchenName = cleanName;
      householdCode = newCode;
      safeSetStorage("maschoff_kitchen_name", kitchenName);
      safeSetStorage("maschoff_household_code", householdCode);
      safeSetStorage("maschoff_setup_done", "true");

      resetAppStateToDefaults();
      loadStateFromStorage();

      if (enableOwnSync) {
        cloudSyncUrl = DEFAULT_CLOUD_SYNC_URL;
        safeRemoveStorage("maschoff_cloud_sync_disabled");
        safeSetStorage("maschoff_cloud_sync_url", cloudSyncUrl);
      } else {
        cloudSyncUrl = "";
        safeSetStorage("maschoff_cloud_sync_disabled", "true");
        safeRemoveStorage("maschoff_cloud_sync_url");
        stopCloudSyncStreams();
        cloudSyncStatus = "local";
      }

      saveState(true);
      updateHeaderIdentity();
      updateCloudSyncUI();
      renderAllViews();
      document.getElementById("welcomeSetupModal").classList.add("hidden");

      if (enableOwnSync) {
        await pullAndSubscribeCloudSync(true);
        showToast(`Created your private room: ${householdCode}`);
      } else {
        showToast(`Welcome to ${kitchenName}! Saved privately on this phone.`);
      }
    });

    document.getElementById("welcomeJoinBtn").addEventListener("click", async () => {
      const joinCode = (document.getElementById("welcomeJoinCodeInput").value || "").trim().toUpperCase();
      if (!joinCode) {
        showToast("Enter a Household Code (e.g., MASCHOFF-HOME)", true);
        return;
      }
      householdCode = joinCode;
      kitchenName = joinCode === "MASCHOFF-HOME" ? "Maschoff Home" : joinCode;
      cloudSyncUrl = DEFAULT_CLOUD_SYNC_URL;

      safeSetStorage("maschoff_household_code", householdCode);
      safeSetStorage("maschoff_kitchen_name", kitchenName);
      safeSetStorage("maschoff_setup_done", "true");
      safeRemoveStorage("maschoff_cloud_sync_disabled");
      safeSetStorage("maschoff_cloud_sync_url", cloudSyncUrl);

      resetAppStateToDefaults();
      loadStateFromStorage();
      updateHeaderIdentity();
      updateCloudSyncUI();
      renderAllViews();
      document.getElementById("welcomeSetupModal").classList.add("hidden");

      await pullAndSubscribeCloudSync(false);
      showToast(`Joined & synced with ${householdCode}!`);
    });

    // Household & Real-Time Cloud Sync Controls
    document.getElementById("saveCloudSyncBtn").addEventListener("click", async () => {
      const prevCode = householdCode;
      const codeVal = document.getElementById("householdCodeInput").value.trim().toUpperCase();
      const urlVal = document.getElementById("cloudSyncUrlInput").value.trim().replace(/\/+$/, "");
      if (!codeVal) {
        showToast("Please enter a Household Room Code.", true);
        return;
      }
      householdCode = codeVal;
      safeSetStorage("maschoff_household_code", householdCode);
      safeSetStorage("maschoff_setup_done", "true");
      if (codeVal === "MASCHOFF-HOME") {
        kitchenName = "Maschoff Home";
        safeSetStorage("maschoff_kitchen_name", kitchenName);
      }

      if (codeVal !== prevCode) {
        resetAppStateToDefaults();
        loadStateFromStorage();
      }
      updateHeaderIdentity();

      if (urlVal) {
        if (!/^https:\/\/.+firebaseio\.com$/i.test(urlVal) && !/^https:\/\/.+firebasedatabase\.app$/i.test(urlVal)) {
          showToast("Tip: Firebase RTDB URLs usually end in .firebaseio.com or .firebasedatabase.app", true);
        }
        cloudSyncUrl = urlVal;
        safeRemoveStorage("maschoff_cloud_sync_disabled");
        safeSetStorage("maschoff_cloud_sync_url", cloudSyncUrl);
        renderAllViews();
        await pullAndSubscribeCloudSync(true);
        showToast("Live Cloud Sync saved & connected!");
      } else {
        cloudSyncUrl = "";
        safeSetStorage("maschoff_cloud_sync_disabled", "true");
        safeRemoveStorage("maschoff_cloud_sync_url");
        stopCloudSyncStreams();
        renderAllViews();
        cloudSyncStatus = "local";
        updateCloudSyncUI();
        showToast(`Saved private room: ${householdCode}`);
      }
    });

    document.getElementById("copyFamilyFreshLinkBtn").addEventListener("click", () => {
      const baseUrl = window.location.href.split("?")[0];
      const freshUrl = `${baseUrl}?setup=new`;
      copyTextToClipboard(freshUrl, "Copied Family Link! Anyone who opens it starts their own separate kitchen.");
    });

    document.getElementById("syncNowBtn").addEventListener("click", async () => {
      await pullLatestFromCloud(true);
      await pushStateToCloud();
      showToast("Synced with cloud!");
    });

    document.getElementById("disconnectCloudSyncBtn").addEventListener("click", () => {
      cloudSyncUrl = "";
      safeSetStorage("maschoff_cloud_sync_disabled", "true");
      safeRemoveStorage("maschoff_cloud_sync_url");
      document.getElementById("cloudSyncUrlInput").value = "";
      stopCloudSyncStreams();
      cloudSyncStatus = "local";
      updateCloudSyncUI();
      showToast("Disconnected Live Cloud Sync (local data preserved).");
    });

    document.getElementById("copySyncLinkBtn").addEventListener("click", () => {
      try {
        const baseUrl = window.location.href.split("?")[0];
        if (cloudSyncUrl) {
          const inviteUrl = `${baseUrl}?code=${encodeURIComponent(householdCode)}&rtdb=${encodeURIComponent(cloudSyncUrl)}`;
          copyTextToClipboard(inviteUrl, "Copied Live Sync Invite Link! Text it to Dee once to connect both phones.");
        } else {
          const payload = btoa(encodeURIComponent(JSON.stringify(appState)));
          const shareUrl = `${baseUrl}?code=${encodeURIComponent(householdCode)}&sync=${payload}`;
          copyTextToClipboard(shareUrl, "Copied Shareable Sync Link! Text it to Dee to mirror your plan & list.");
        }
      } catch (e) {
        showToast("Could not generate sync link.", true);
      }
    });

    document.getElementById("exportBackupBtn").addEventListener("click", () => {
      try {
        const blob = new Blob([JSON.stringify({ householdCode, ...appState }, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `maschoff-home-backup-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast("Downloaded JSON backup!");
      } catch (e) {
        showToast("Could not export backup.", true);
      }
    });
  }

  if ("serviceWorker" in navigator && (window.location.protocol === "https:" || window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initApp);
  } else {
    initApp();
  }
})();
