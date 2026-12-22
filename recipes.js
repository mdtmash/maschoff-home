/* Maschoff Home — Recipe Vault & Default Data */
(function (global) {
  "use strict";

  const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const SHORT_DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
  const MEAL_TYPES = ["Breakfast", "Lunch", "Dinner", "Side / Snack", "CREAMi XL"];

  const AISLES = [
    { name: "Produce", label: "Produce & Veggies", icon: "🥬" },
    { name: "Meat & Poultry", label: "Meat & Poultry", icon: "🍗" },
    { name: "Seafood", label: "Seafood", icon: "🐟" },
    { name: "Dairy", label: "Dairy & Eggs", icon: "🥛" },
    { name: "Frozen", label: "Frozen", icon: "🧊" },
    { name: "Bakery & Bread", label: "Bakery & Bread", icon: "🍞" },
    { name: "Pantry", label: "Pantry & Drinks", icon: "🫙" },
    { name: "Snacks & Mix-Ins", label: "Snacks & Mix-Ins", icon: "🍪" },
    { name: "Household & Paper", label: "Household & Paper", icon: "🧻" },
    { name: "Pet & Other", label: "Pet & Other", icon: "🐾" }
  ];

  const AISLE_NAMES = AISLES.map(a => a.name);

  const DEFAULT_CATALOG = {
    "Produce": [
      "Bananas",
      "Strawberries",
      "Apples",
      "Salad Mix",
      "Fresh Broccoli Florets",
      "Fresh Green Beans",
      "Asparagus",
      "Bell Peppers",
      "Onions",
      "Garlic",
      "Baby Gold Potatoes",
      "Sweet Potatoes",
      "Zucchini",
      "Brussels Sprouts",
      "Cauliflower",
      "Lemons",
      "Avocados",
      "Tomatoes"
    ],
    "Meat & Poultry": [
      "Chicken Breasts",
      "Chicken Tenderloins",
      "Chicken Thighs",
      "93% Lean Ground Beef",
      "93% Lean Ground Turkey",
      "Pork Tenderloin",
      "Turkey Bacon",
      "Deli Turkey"
    ],
    "Seafood": [
      "Fresh Haddock Fillets",
      "Atlantic Cod Fillets",
      "Salmon Fillets",
      "Large Peeled Shrimp"
    ],
    "Dairy": [
      "Fairlife 2% Chocolate Milk",
      "Fairlife 2% White Milk",
      "Eggs",
      "Liquid Egg Whites",
      "Plain Greek Yogurt",
      "Cottage Cheese",
      "Butter",
      "Shredded Cheddar Cheese",
      "Grated Parmesan Cheese",
      "Cream Cheese",
      "Coffee Creamer"
    ],
    "Frozen": [
      "Shullsburg Jalapeño Cheese Curds",
      "Frozen Mixed Berries",
      "Frozen Broccoli",
      "Frozen Green Beans",
      "Frozen Waffles"
    ],
    "Bakery & Bread": [
      "Sandwich Bread",
      "Low-Carb Tortillas",
      "Hamburger Buns",
      "Bagels",
      "English Muffins"
    ],
    "Pantry": [
      "Panko Breadcrumbs",
      "Olive Oil Spray",
      "Light Mayonnaise",
      "Frank's RedHot Sauce",
      "SF Vanilla Pudding Mix",
      "SF Chocolate Fudge Pudding Mix",
      "SF Butterscotch Pudding Mix",
      "PB2 Powdered Peanut Butter",
      "Protein Powder",
      "Coffee",
      "Sparkling Water",
      "Salsa",
      "Low-Sodium Soy Sauce",
      "Dijon Mustard",
      "Oats",
      "Rice"
    ],
    "Snacks & Mix-Ins": [
      "Oreo Thins",
      "Reese's Thins",
      "Mini Chocolate Chips",
      "Pretzels",
      "Graham Crackers",
      "Protein Bars",
      "Pecans",
      "Popcorn",
      "Tortilla Chips"
    ],
    "Household & Paper": [
      "Paper Towels",
      "Toilet Paper",
      "Trash Bags",
      "Dish Soap",
      "Dishwasher Pods",
      "Laundry Detergent",
      "Ziploc Bags",
      "Aluminum Foil",
      "Parchment Paper",
      "Air Fryer Liners",
      "Hand Soap",
      "Toothpaste"
    ],
    "Pet & Other": [
      "Dog Food",
      "Dog Treats",
      "Vitamins",
      "Batteries"
    ]
  };

  // Common pantry staples users often already own (used by "Skip Pantry Staples" toggle in ingredient picker)
  const PANTRY_STAPLE_REGEX = /(olive oil|avocado oil|oil spray|garlic powder|onion powder|paprika|salt|pepper|italian herbs|italian seasoning|oregano|rosemary|cinnamon|vanilla extract|almond extract|peppermint extract|maple extract|orange extract|lemon pepper|soy sauce|dijon mustard|mayonnaise|light mayo|honey|sesame seeds|cocoa powder|fajita seasoning|cajun seasoning|blackened seasoning)/i;

  const QUICK_ADD_SUGGESTIONS = [
    "Fairlife 2% Chocolate Milk",
    "Fairlife 2% White Milk",
    "Fresh Haddock Fillets",
    "Chicken Breasts",
    "Shullsburg Cheese Curds",
    "Panko Breadcrumbs",
    "SF Pudding Mix",
    "Fresh Broccoli Florets",
    "Greek Yogurt",
    "PB2 Powdered Peanut Butter"
  ];

  const DEFAULT_RECIPES = [
    // ==================== AIR FRYER MAINS (15) ====================
    {
      id: "af-01-mayo-panko-haddock",
      category: "Air Fryer Mains",
      title: "Mayo-Panko Crispy Haddock",
      time: "10 min",
      calories: "310 kcal",
      protein: "36g Protein",
      ingredients: [
        { name: "Fresh Haddock Fillets (6 oz each)", qty: 2, unit: "lbs", aisle: "Seafood" },
        { name: "Mayonnaise (binder on both sides)", qty: 2, unit: "tbsp", aisle: "Pantry" },
        { name: "Panko Breadcrumbs (top side only)", qty: 0.5, unit: "cup", aisle: "Pantry" },
        { name: "Garlic powder & paprika", qty: 1, unit: "tsp", aisle: "Pantry" },
        { name: "Fresh lemon wedges", qty: 1, unit: "whole", aisle: "Produce" }
      ],
      steps: "Pat 6 oz skinless haddock fillets dry.\nBrush a thin coat of mayonnaise on BOTH sides to prevent sticking and drying.\nPress seasoned panko breadcrumbs onto the TOP side only.\nAir fry at 385°F for 9-10 mins until golden and flaky. No flip required."
    },
    {
      id: "af-02-lemon-herb-cod",
      category: "Air Fryer Mains",
      title: "Lemon Herb Atlantic Cod",
      time: "9 min",
      calories: "230 kcal",
      protein: "34g Protein",
      ingredients: [
        { name: "Atlantic cod fillets (6 oz each)", qty: 2, unit: "fillets", aisle: "Seafood" },
        { name: "Olive oil spray", qty: 1, unit: "can", aisle: "Pantry" },
        { name: "Lemon pepper seasoning", qty: 1.5, unit: "tsp", aisle: "Pantry" },
        { name: "Garlic powder", qty: 0.5, unit: "tsp", aisle: "Pantry" }
      ],
      steps: "Pat 6 oz cod fillets dry and mist lightly with olive oil spray.\nSeason evenly with lemon pepper and garlic powder.\nAir fry at 380°F for 9 mins until opaque and flaky."
    },
    {
      id: "af-03-parmesan-chicken-breast",
      category: "Air Fryer Mains",
      title: "Parmesan Crusted Chicken Breast",
      time: "13 min",
      calories: "365 kcal",
      protein: "46g Protein",
      ingredients: [
        { name: "Chicken breasts (6 oz each, pounded even)", qty: 2, unit: "breasts", aisle: "Meat & Poultry" },
        { name: "Light mayo or plain Greek yogurt", qty: 2, unit: "tbsp", aisle: "Dairy" },
        { name: "Grated Parmesan cheese", qty: 0.25, unit: "cup", aisle: "Dairy" },
        { name: "Panko breadcrumbs", qty: 0.33, unit: "cup", aisle: "Pantry" }
      ],
      steps: "Spread light mayo or Greek yogurt binder over the top of 6 oz chicken breasts.\nPress grated Parmesan and panko onto the top.\nAir fry at 380°F for 12-14 mins until 165°F internal."
    },
    {
      id: "af-04-blackened-cod-bites",
      category: "Air Fryer Mains",
      title: "Blackened Cod Bites",
      time: "7 min",
      calories: "215 kcal",
      protein: "33g Protein",
      ingredients: [
        { name: "Atlantic cod fillets (cubed)", qty: 1, unit: "lb", aisle: "Seafood" },
        { name: "Blackened seasoning", qty: 1.5, unit: "tbsp", aisle: "Pantry" },
        { name: "Avocado oil spray", qty: 1, unit: "can", aisle: "Pantry" }
      ],
      steps: "Cut cod into bite-sized cubes and mist with avocado oil spray.\nToss evenly with blackened seasoning.\nAir fry in a single layer at 390°F for 7 mins, shaking halfway."
    },
    {
      id: "af-05-garlic-herb-tenderloins",
      category: "Air Fryer Mains",
      title: "Garlic Herb Chicken Tenderloins",
      time: "10 min",
      calories: "260 kcal",
      protein: "42g Protein",
      ingredients: [
        { name: "Chicken breast tenderloins", qty: 1.5, unit: "lbs", aisle: "Meat & Poultry" },
        { name: "Italian herbs", qty: 1.5, unit: "tsp", aisle: "Pantry" },
        { name: "Garlic powder", qty: 1, unit: "tsp", aisle: "Pantry" },
        { name: "Olive oil spray", qty: 1, unit: "can", aisle: "Pantry" }
      ],
      steps: "Mist chicken tenders with olive oil spray.\nSeason with Italian herbs, garlic powder, salt, and pepper.\nAir fry at 380°F for 9-10 mins until 165°F internal."
    },
    {
      id: "af-06-buffalo-chicken-strips",
      category: "Air Fryer Mains",
      title: "Buffalo Chicken Breast Strips",
      time: "10 min",
      calories: "250 kcal",
      protein: "41g Protein",
      ingredients: [
        { name: "Boneless skinless chicken breast strips", qty: 1.5, unit: "lbs", aisle: "Meat & Poultry" },
        { name: "Frank's RedHot Buffalo sauce", qty: 0.25, unit: "cup", aisle: "Pantry" },
        { name: "Light butter or oil spray", qty: 1, unit: "tbsp", aisle: "Dairy" }
      ],
      steps: "Mist chicken breast strips with oil spray and season with salt and garlic powder.\nAir fry at 380°F for 10 mins.\nToss warm strips with Frank's RedHot and melted light butter."
    },
    {
      id: "af-07-teriyaki-salmon-fillets",
      category: "Air Fryer Mains",
      title: "Teriyaki Salmon Fillets",
      time: "9 min",
      calories: "370 kcal",
      protein: "38g Protein",
      ingredients: [
        { name: "Salmon fillets (6 oz each)", qty: 2, unit: "fillets", aisle: "Seafood" },
        { name: "Sugar-free teriyaki glaze", qty: 3, unit: "tbsp", aisle: "Pantry" },
        { name: "Sesame seeds", qty: 1, unit: "tsp", aisle: "Pantry" }
      ],
      steps: "Brush 6 oz salmon fillets with sugar-free teriyaki glaze and sprinkle with sesame seeds.\nAir fry skin-side down at 380°F for 8-10 mins until caramelized and flaky."
    },
    {
      id: "af-08-honey-mustard-panko-cutlets",
      category: "Air Fryer Mains",
      title: "Honey Mustard Panko Chicken Cutlets",
      time: "10 min",
      calories: "340 kcal",
      protein: "43g Protein",
      ingredients: [
        { name: "Thin-sliced chicken cutlets", qty: 1.5, unit: "lbs", aisle: "Meat & Poultry" },
        { name: "Dijon mustard", qty: 2, unit: "tbsp", aisle: "Pantry" },
        { name: "Honey", qty: 1, unit: "tbsp", aisle: "Pantry" },
        { name: "Panko breadcrumbs", qty: 0.5, unit: "cup", aisle: "Pantry" }
      ],
      steps: "Whisk Dijon mustard and honey, then brush onto the top of thin chicken cutlets as a binder.\nPress panko onto the top and mist with oil spray.\nAir fry at 380°F for 10 mins."
    },
    {
      id: "af-09-cajun-shrimp-skewers",
      category: "Air Fryer Mains",
      title: "Cajun Shrimp Skewers",
      time: "6 min",
      calories: "190 kcal",
      protein: "32g Protein",
      ingredients: [
        { name: "Large peeled & deveined shrimp", qty: 1, unit: "lb", aisle: "Seafood" },
        { name: "Cajun seasoning", qty: 1, unit: "tbsp", aisle: "Pantry" },
        { name: "Olive oil spray", qty: 1, unit: "can", aisle: "Pantry" }
      ],
      steps: "Thread large peeled shrimp onto skewers.\nMist with oil spray and coat with Cajun seasoning.\nAir fry at 390°F for 5-6 mins until pink and curled."
    },
    {
      id: "af-10-pork-tenderloin-medallions",
      category: "Air Fryer Mains",
      title: "Pork Tenderloin Medallions",
      time: "11 min",
      calories: "320 kcal",
      protein: "39g Protein",
      ingredients: [
        { name: "Pork tenderloin (cut into 1-inch medallions)", qty: 1.25, unit: "lbs", aisle: "Meat & Poultry" },
        { name: "Dijon mustard", qty: 1.5, unit: "tbsp", aisle: "Pantry" },
        { name: "Dried rosemary & minced garlic", qty: 1.5, unit: "tsp", aisle: "Pantry" }
      ],
      steps: "Brush 1-inch pork tenderloin medallions with Dijon mustard.\nSeason with rosemary, garlic, salt, and pepper.\nAir fry at 390°F for 10-12 mins until 145°F internal."
    },
    {
      id: "af-11-greek-lemon-chicken-zucchini",
      category: "Air Fryer Mains",
      title: "Greek Lemon Chicken & Zucchini",
      time: "12 min",
      calories: "295 kcal",
      protein: "40g Protein",
      ingredients: [
        { name: "Diced boneless skinless chicken breast", qty: 1.25, unit: "lbs", aisle: "Meat & Poultry" },
        { name: "Zucchini (cut into chunks)", qty: 2, unit: "whole", aisle: "Produce" },
        { name: "Dried oregano & fresh lemon juice", qty: 1.5, unit: "tbsp", aisle: "Produce" }
      ],
      steps: "Toss diced chicken breast and zucchini chunks with oil spray, oregano, lemon juice, garlic powder, and salt.\nAir fry at 380°F for 12 mins, shaking halfway."
    },
    {
      id: "af-12-balsamic-glazed-chicken-thighs",
      category: "Air Fryer Mains",
      title: "Balsamic Glazed Chicken Thighs",
      time: "14 min",
      calories: "340 kcal",
      protein: "36g Protein",
      ingredients: [
        { name: "Boneless skinless chicken thighs", qty: 1.5, unit: "lbs", aisle: "Meat & Poultry" },
        { name: "Balsamic glaze", qty: 2.5, unit: "tbsp", aisle: "Pantry" },
        { name: "Minced garlic", qty: 1, unit: "tsp", aisle: "Produce" }
      ],
      steps: "Season boneless skinless chicken thighs with garlic, salt, and pepper.\nAir fry at 380°F for 14 mins.\nBrush with balsamic glaze during the last 3 minutes."
    },
    {
      id: "af-13-crispy-coconut-shrimp",
      category: "Air Fryer Mains",
      title: "Crispy Coconut Shrimp",
      time: "7 min",
      calories: "285 kcal",
      protein: "30g Protein",
      ingredients: [
        { name: "Large peeled shrimp (tail-on)", qty: 1, unit: "lb", aisle: "Seafood" },
        { name: "Liquid egg whites", qty: 0.25, unit: "cup", aisle: "Dairy" },
        { name: "Unsweetened shredded coconut", qty: 0.33, unit: "cup", aisle: "Pantry" },
        { name: "Panko breadcrumbs", qty: 0.33, unit: "cup", aisle: "Pantry" }
      ],
      steps: "Dip large shrimp in egg whites, then press into a blend of unsweetened shredded coconut and panko.\nMist with oil spray.\nAir fry at 380°F for 7 mins until golden."
    },
    {
      id: "af-14-bang-bang-cod-fillets",
      category: "Air Fryer Mains",
      title: "Bang Bang Cod Fillets",
      time: "9 min",
      calories: "295 kcal",
      protein: "34g Protein",
      ingredients: [
        { name: "Atlantic cod fillets (6 oz each)", qty: 2, unit: "fillets", aisle: "Seafood" },
        { name: "Panko breadcrumbs", qty: 0.33, unit: "cup", aisle: "Pantry" },
        { name: "Light mayonnaise", qty: 2, unit: "tbsp", aisle: "Pantry" },
        { name: "Sweet chili sauce & sriracha", qty: 1.5, unit: "tbsp", aisle: "Pantry" }
      ],
      steps: "Press panko crust onto lightly oiled cod fillets and air fry at 385°F for 9 mins.\nWhisk light mayo with sweet chili sauce and sriracha.\nDrizzle bang bang sauce over hot fillets."
    },
    {
      id: "af-15-italian-lean-turkey-meatballs",
      category: "Air Fryer Mains",
      title: "Italian Lean Turkey Meatballs",
      time: "11 min",
      calories: "310 kcal",
      protein: "38g Protein",
      ingredients: [
        { name: "93% lean ground turkey", qty: 1.25, unit: "lbs", aisle: "Meat & Poultry" },
        { name: "Large egg", qty: 1, unit: "whole", aisle: "Dairy" },
        { name: "Panko breadcrumbs", qty: 0.33, unit: "cup", aisle: "Pantry" },
        { name: "Italian seasoning & grated Parmesan", qty: 2, unit: "tbsp", aisle: "Dairy" }
      ],
      steps: "Combine 93% lean ground turkey, egg, panko, Italian seasoning, Parmesan, and salt.\nRoll into even meatballs.\nAir fry at 380°F for 10-12 mins until 165°F internal."
    },

    // ==================== AIR FRYER SIDES & SNACKS (9) ====================
    {
      id: "af-16-frozen-breaded-cheese-curds",
      category: "Air Fryer Sides & Snacks",
      title: "Shullsburg / Breaded Cheese Curds",
      time: "6 min",
      calories: "320 kcal",
      protein: "16g Protein",
      ingredients: [
        { name: "Shullsburg Jalapeño Cheese Curds (Frozen)", qty: 1, unit: "bag", aisle: "Frozen" },
        { name: "Marinara or ranch dipping sauce", qty: 1, unit: "jar", aisle: "Pantry" }
      ],
      steps: "Place pre-breaded Wisconsin cheddar cheese curds straight from frozen into the basket in a single layer.\nAir fry at 370°F for 5-7 mins, shaking halfway.\nPull immediately when golden before cheese oozes."
    },
    {
      id: "af-17-garlic-parmesan-green-beans",
      category: "Air Fryer Sides & Snacks",
      title: "Garlic Parmesan Green Beans",
      time: "8 min",
      calories: "110 kcal",
      protein: "5g Protein",
      ingredients: [
        { name: "Fresh trimmed green beans", qty: 12, unit: "oz", aisle: "Produce" },
        { name: "Oil spray & garlic powder", qty: 1, unit: "tsp", aisle: "Pantry" },
        { name: "Grated Parmesan cheese", qty: 2, unit: "tbsp", aisle: "Dairy" }
      ],
      steps: "Mist fresh green beans with oil spray and season with garlic powder and salt.\nAir fry at 380°F for 7-8 mins, shaking halfway.\nToss with Parmesan cheese before serving."
    },
    {
      id: "af-18-crispy-brussels-sprouts-bacon",
      category: "Air Fryer Sides & Snacks",
      title: "Crispy Brussels Sprouts with Bacon Bits",
      time: "11 min",
      calories: "145 kcal",
      protein: "8g Protein",
      ingredients: [
        { name: "Halved fresh Brussels sprouts", qty: 1, unit: "lb", aisle: "Produce" },
        { name: "Turkey bacon bits", qty: 3, unit: "tbsp", aisle: "Meat & Poultry" },
        { name: "Balsamic drizzle & oil spray", qty: 1, unit: "tbsp", aisle: "Pantry" }
      ],
      steps: "Mist halved Brussels sprouts with oil spray and salt.\nAir fry at 380°F for 10-12 mins until crisp on outer leaves.\nToss with balsamic drizzle and turkey bacon bits."
    },
    {
      id: "af-19-seasoned-sweet-potato-cubes",
      category: "Air Fryer Sides & Snacks",
      title: "Seasoned Sweet Potato Cubes",
      time: "13 min",
      calories: "160 kcal",
      protein: "3g Protein",
      ingredients: [
        { name: "Sweet potatoes (diced into cubes)", qty: 2, unit: "whole", aisle: "Produce" },
        { name: "Smoked paprika & garlic powder", qty: 1.5, unit: "tsp", aisle: "Pantry" },
        { name: "Oil spray", qty: 1, unit: "can", aisle: "Pantry" }
      ],
      steps: "Mist diced sweet potato cubes with oil spray and toss with smoked paprika, garlic powder, and salt.\nAir fry at 390°F for 12-14 mins, shaking halfway."
    },
    {
      id: "af-20-roasted-broccoli-florets",
      category: "Air Fryer Sides & Snacks",
      title: "Roasted Broccoli Florets",
      time: "8 min",
      calories: "85 kcal",
      protein: "4g Protein",
      ingredients: [
        { name: "Fresh broccoli florets", qty: 12, unit: "oz", aisle: "Produce" },
        { name: "Fresh lemon zest & garlic powder", qty: 1, unit: "tsp", aisle: "Produce" },
        { name: "Oil spray", qty: 1, unit: "can", aisle: "Pantry" }
      ],
      steps: "Mist broccoli florets with oil spray and season with salt and garlic powder.\nAir fry at 380°F for 7-8 mins.\nFinish with fresh lemon zest."
    },
    {
      id: "af-21-cauliflower-buffalo-bites",
      category: "Air Fryer Sides & Snacks",
      title: "Cauliflower Buffalo Bites",
      time: "10 min",
      calories: "95 kcal",
      protein: "4g Protein",
      ingredients: [
        { name: "Fresh cauliflower florets", qty: 1, unit: "head", aisle: "Produce" },
        { name: "Frank's RedHot Buffalo sauce", qty: 3, unit: "tbsp", aisle: "Pantry" },
        { name: "Oil spray", qty: 1, unit: "can", aisle: "Pantry" }
      ],
      steps: "Mist cauliflower florets with oil spray.\nAir fry at 380°F for 10 mins until tender and browned on edges.\nToss warm florets in Frank's RedHot sauce."
    },
    {
      id: "af-22-parmesan-zucchini-fries",
      category: "Air Fryer Sides & Snacks",
      title: "Parmesan Zucchini Fries",
      time: "9 min",
      calories: "140 kcal",
      protein: "9g Protein",
      ingredients: [
        { name: "Zucchini (cut into fry spears)", qty: 2, unit: "whole", aisle: "Produce" },
        { name: "Liquid egg whites", qty: 0.25, unit: "cup", aisle: "Dairy" },
        { name: "Panko breadcrumbs & grated Parmesan", qty: 0.5, unit: "cup", aisle: "Pantry" }
      ],
      steps: "Dip zucchini spears in egg white, then press into panko + Parmesan mix.\nMist lightly with oil spray.\nAir fry at 390°F for 8-10 mins until golden and crisp."
    },
    {
      id: "af-23-lemon-pepper-asparagus-spears",
      category: "Air Fryer Sides & Snacks",
      title: "Lemon Pepper Asparagus Spears",
      time: "7 min",
      calories: "75 kcal",
      protein: "4g Protein",
      ingredients: [
        { name: "Trimmed fresh asparagus spears", qty: 1, unit: "bunch", aisle: "Produce" },
        { name: "Lemon pepper seasoning", qty: 1, unit: "tsp", aisle: "Pantry" },
        { name: "Oil spray", qty: 1, unit: "can", aisle: "Pantry" }
      ],
      steps: "Mist trimmed asparagus spears with oil spray and sprinkle with lemon pepper seasoning.\nAir fry at 380°F for 6-7 mins until tender-crisp."
    },
    {
      id: "af-24-crispy-rosemary-baby-potatoes",
      category: "Air Fryer Sides & Snacks",
      title: "Crispy Rosemary Baby Potatoes",
      time: "14 min",
      calories: "175 kcal",
      protein: "4g Protein",
      ingredients: [
        { name: "Halved baby gold potatoes", qty: 1.5, unit: "lbs", aisle: "Produce" },
        { name: "Dried rosemary & sea salt", qty: 1.5, unit: "tsp", aisle: "Pantry" },
        { name: "Olive oil spray", qty: 1, unit: "can", aisle: "Pantry" }
      ],
      steps: "Mist halved baby gold potatoes with olive oil spray and toss with rosemary and sea salt.\nAir fry at 390°F for 13-15 mins, shaking halfway."
    },

    // ==================== NINJA CREAMI XL 24 OZ (14) ====================
    {
      id: "creami-25-choc-pb-cup",
      category: "Ninja CREAMi XL 24 oz",
      title: "PB Chocolate Creami XL",
      time: "24 oz XL",
      calories: "585 kcal",
      protein: "72g Protein",
      ingredients: [
        { name: "Fairlife 2% Chocolate Milk (XL)", qty: 2, unit: "cups", aisle: "Dairy" },
        { name: "Chocolate or PB protein powder", qty: 1.5, unit: "scoops", aisle: "Pantry" },
        { name: "PB2 powdered peanut butter", qty: 3, unit: "tbsp", aisle: "Pantry" },
        { name: "SF chocolate fudge instant pudding mix", qty: 1.5, unit: "tbsp", aisle: "Pantry" },
        { name: "Reese's Thin or mini chocolate chips", qty: 1.5, unit: "tbsp", aisle: "Snacks & Mix-Ins" }
      ],
      steps: "Whisk 2 cups (16 oz) Fairlife 2% Chocolate Milk, 1.5 scoops protein, 3 tbsp PB2, 1.5 tbsp SF chocolate fudge pudding mix, and a pinch of salt.\nFreeze flat in a 24 oz XL tub for 24 hours (fills right under the MAX FILL line).\nTemper 5-10 mins, then run CreamiFit + Re-spin.\nAdd chopped Reese's Thin or mini chocolate chips on Mix-In."
    },
    {
      id: "creami-26-cookies-and-cream",
      category: "Ninja CREAMi XL 24 oz",
      title: "Cookies & Cream Creami XL",
      time: "24 oz XL",
      calories: "525 kcal",
      protein: "64g Protein",
      ingredients: [
        { name: "Fairlife 2% White Milk", qty: 2, unit: "cups", aisle: "Dairy" },
        { name: "Cookies & Cream or vanilla protein powder", qty: 1.5, unit: "scoops", aisle: "Pantry" },
        { name: "SF vanilla instant pudding mix", qty: 1.5, unit: "tbsp", aisle: "Pantry" },
        { name: "Vanilla extract", qty: 0.75, unit: "tsp", aisle: "Pantry" },
        { name: "Oreo Thins", qty: 3, unit: "cookies", aisle: "Snacks & Mix-Ins" }
      ],
      steps: "Whisk 2 cups (16 oz) Fairlife 2% White Milk, 1.5 scoops Cookies & Cream/vanilla protein, 1.5 tbsp SF vanilla pudding mix, and 3/4 tsp vanilla extract.\nFreeze flat in a 24 oz XL tub.\nRun CreamiFit + Re-spin.\nPulse 3 crushed Oreo Thins on Mix-In."
    },
    {
      id: "creami-27-caramel-cow-tracks",
      category: "Ninja CREAMi XL 24 oz",
      title: "Caramel Cow Tracks Creami XL",
      time: "24 oz XL",
      calories: "565 kcal",
      protein: "64g Protein",
      ingredients: [
        { name: "Fairlife 2% White Milk", qty: 2, unit: "cups", aisle: "Dairy" },
        { name: "Vanilla or salted caramel protein powder", qty: 1.5, unit: "scoops", aisle: "Pantry" },
        { name: "SF butterscotch instant pudding mix", qty: 1.5, unit: "tbsp", aisle: "Pantry" },
        { name: "SF caramel syrup & SF caramel sauce", qty: 2, unit: "tbsp", aisle: "Pantry" },
        { name: "Mini chocolate caramel cups", qty: 3, unit: "cups", aisle: "Snacks & Mix-Ins" }
      ],
      steps: "Whisk 2 cups (16 oz) Fairlife 2% White Milk, 1.5 scoops vanilla/salted caramel protein, 1.5 tbsp SF butterscotch pudding mix, and 2 tbsp SF caramel syrup.\nFreeze flat in a 24 oz XL tub.\nRun CreamiFit + Re-spin.\nPulse 3 mini chocolate caramel cups on Mix-In, then hand-swirl SF caramel sauce."
    },
    {
      id: "creami-28-strawberries-cream-cheesecake",
      category: "Ninja CREAMi XL 24 oz",
      title: "Strawberries & Cream Cheesecake",
      time: "24 oz XL",
      calories: "530 kcal",
      protein: "70g Protein",
      ingredients: [
        { name: "Fairlife 2% White Milk", qty: 2, unit: "cups", aisle: "Dairy" },
        { name: "Nonfat Greek yogurt", qty: 0.5, unit: "cup", aisle: "Dairy" },
        { name: "Vanilla protein powder", qty: 1.5, unit: "scoops", aisle: "Pantry" },
        { name: "SF cheesecake instant pudding mix", qty: 1.5, unit: "tbsp", aisle: "Pantry" },
        { name: "Diced fresh strawberries", qty: 0.75, unit: "cup", aisle: "Produce" }
      ],
      steps: "Whisk 2 cups (16 oz) Fairlife 2% White Milk, 1/2 cup nonfat Greek yogurt, 1.5 scoops vanilla protein, and 1.5 tbsp SF cheesecake pudding mix.\nFold in 3/4 cup diced strawberries and freeze flat in a 24 oz XL tub.\nRun Lite Ice Cream + Re-spin."
    },
    {
      id: "creami-29-mint-chocolate-chip",
      category: "Ninja CREAMi XL 24 oz",
      title: "Mint Chocolate Chip Creami XL",
      time: "24 oz XL",
      calories: "515 kcal",
      protein: "64g Protein",
      ingredients: [
        { name: "Fairlife 2% White Milk", qty: 2, unit: "cups", aisle: "Dairy" },
        { name: "Vanilla protein powder", qty: 1.5, unit: "scoops", aisle: "Pantry" },
        { name: "SF vanilla instant pudding mix", qty: 1.5, unit: "tbsp", aisle: "Pantry" },
        { name: "Peppermint extract", qty: 0.5, unit: "tsp", aisle: "Pantry" },
        { name: "Dark chocolate shavings", qty: 1.5, unit: "tbsp", aisle: "Snacks & Mix-Ins" }
      ],
      steps: "Whisk 2 cups (16 oz) Fairlife 2% White Milk, 1.5 scoops vanilla protein, 1.5 tbsp SF vanilla pudding mix, and 1/2 tsp peppermint extract.\nFreeze flat in a 24 oz XL tub.\nRun CreamiFit + Re-spin, then pulse dark chocolate shavings on Mix-In."
    },
    {
      id: "creami-30-peanut-butter-cookie-dough",
      category: "Ninja CREAMi XL 24 oz",
      title: "Peanut Butter Cookie Dough",
      time: "24 oz XL",
      calories: "575 kcal",
      protein: "71g Protein",
      ingredients: [
        { name: "Fairlife 2% White Milk", qty: 2, unit: "cups", aisle: "Dairy" },
        { name: "Vanilla protein powder", qty: 1.5, unit: "scoops", aisle: "Pantry" },
        { name: "PB2 powdered peanut butter", qty: 3, unit: "tbsp", aisle: "Pantry" },
        { name: "SF vanilla instant pudding mix", qty: 1.5, unit: "tbsp", aisle: "Pantry" },
        { name: "Oat/PB cookie dough bites", qty: 3, unit: "tbsp", aisle: "Snacks & Mix-Ins" }
      ],
      steps: "Whisk 2 cups (16 oz) Fairlife 2% White Milk, 1.5 scoops vanilla protein, 3 tbsp PB2, and 1.5 tbsp SF vanilla pudding mix.\nFreeze flat in a 24 oz XL tub.\nRun CreamiFit + Re-spin, then pulse oat/PB cookie dough bites on Mix-In."
    },
    {
      id: "creami-31-cake-batter-sprinkles",
      category: "Ninja CREAMi XL 24 oz",
      title: "Cake Batter Sprinkles",
      time: "24 oz XL",
      calories: "495 kcal",
      protein: "64g Protein",
      ingredients: [
        { name: "Fairlife 2% White Milk", qty: 2, unit: "cups", aisle: "Dairy" },
        { name: "Birthday cake or vanilla protein powder", qty: 1.5, unit: "scoops", aisle: "Pantry" },
        { name: "SF white chocolate instant pudding mix", qty: 1.5, unit: "tbsp", aisle: "Pantry" },
        { name: "Almond extract", qty: 0.75, unit: "tsp", aisle: "Pantry" },
        { name: "Rainbow sprinkles", qty: 1.5, unit: "tbsp", aisle: "Snacks & Mix-Ins" }
      ],
      steps: "Whisk 2 cups (16 oz) Fairlife 2% White Milk, 1.5 scoops birthday cake/vanilla protein, 1.5 tbsp SF white chocolate pudding mix, and 3/4 tsp almond extract.\nFreeze flat in a 24 oz XL tub.\nRun CreamiFit + Re-spin, then add rainbow sprinkles on Mix-In."
    },
    {
      id: "creami-32-salted-caramel-pretzel",
      category: "Ninja CREAMi XL 24 oz",
      title: "Salted Caramel Pretzel",
      time: "24 oz XL",
      calories: "530 kcal",
      protein: "64g Protein",
      ingredients: [
        { name: "Fairlife 2% White Milk", qty: 2, unit: "cups", aisle: "Dairy" },
        { name: "Salted caramel or vanilla protein powder", qty: 1.5, unit: "scoops", aisle: "Pantry" },
        { name: "SF butterscotch instant pudding mix", qty: 1.5, unit: "tbsp", aisle: "Pantry" },
        { name: "SF caramel syrup & sea salt", qty: 1.5, unit: "tbsp", aisle: "Pantry" },
        { name: "Crushed pretzels", qty: 3, unit: "tbsp", aisle: "Snacks & Mix-Ins" }
      ],
      steps: "Whisk 2 cups (16 oz) Fairlife 2% White Milk, 1.5 scoops salted caramel/vanilla protein, 1.5 tbsp SF butterscotch pudding mix, 1.5 tbsp SF caramel syrup, and pinch sea salt.\nFreeze flat in a 24 oz XL tub.\nRun CreamiFit + Re-spin, then add crushed pretzels on Mix-In."
    },
    {
      id: "creami-33-pineapple-dole-whip",
      category: "Ninja CREAMi XL 24 oz",
      title: "Pineapple Dole Whip Protein",
      time: "24 oz XL",
      calories: "460 kcal",
      protein: "46g Protein",
      ingredients: [
        { name: "Pineapple chunks in 100% juice", qty: 14, unit: "oz", aisle: "Pantry" },
        { name: "Light coconut milk or Fairlife milk", qty: 0.5, unit: "cup", aisle: "Dairy" },
        { name: "Vanilla protein powder", qty: 1.5, unit: "scoops", aisle: "Pantry" }
      ],
      steps: "Blend 14 oz pineapple chunks in juice, 1/2 cup light coconut milk or Fairlife milk, and 1.5 scoops vanilla protein until completely smooth.\nFreeze flat in a 24 oz XL tub.\nTemper 5-10 mins and run Lite Ice Cream + Re-spin."
    },
    {
      id: "creami-34-butter-pecan",
      category: "Ninja CREAMi XL 24 oz",
      title: "Butter Pecan Creami XL",
      time: "24 oz XL",
      calories: "550 kcal",
      protein: "64g Protein",
      ingredients: [
        { name: "Fairlife 2% White Milk", qty: 2, unit: "cups", aisle: "Dairy" },
        { name: "Vanilla or caramel protein powder", qty: 1.5, unit: "scoops", aisle: "Pantry" },
        { name: "SF butterscotch instant pudding mix", qty: 1.5, unit: "tbsp", aisle: "Pantry" },
        { name: "Maple extract", qty: 0.5, unit: "tsp", aisle: "Pantry" },
        { name: "Chopped toasted pecans", qty: 2, unit: "tbsp", aisle: "Snacks & Mix-Ins" }
      ],
      steps: "Whisk 2 cups (16 oz) Fairlife 2% White Milk, 1.5 scoops vanilla/caramel protein, 1.5 tbsp SF butterscotch pudding mix, and 1/2 tsp maple extract.\nFreeze flat in a 24 oz XL tub.\nRun CreamiFit + Re-spin, then pulse chopped toasted pecans on Mix-In."
    },
    {
      id: "creami-35-banana-cream-pie",
      category: "Ninja CREAMi XL 24 oz",
      title: "Banana Cream Pie",
      time: "24 oz XL",
      calories: "545 kcal",
      protein: "64g Protein",
      ingredients: [
        { name: "Fairlife 2% White Milk", qty: 2, unit: "cups", aisle: "Dairy" },
        { name: "Ripe banana (mashed)", qty: 0.75, unit: "whole", aisle: "Produce" },
        { name: "Vanilla protein powder", qty: 1.5, unit: "scoops", aisle: "Pantry" },
        { name: "SF banana cream instant pudding mix", qty: 1.5, unit: "tbsp", aisle: "Pantry" },
        { name: "Graham cracker sheets (crushed)", qty: 1.5, unit: "sheets", aisle: "Snacks & Mix-Ins" }
      ],
      steps: "Blend or whisk 2 cups (16 oz) Fairlife 2% White Milk, 3/4 ripe mashed banana, 1.5 scoops vanilla protein, and 1.5 tbsp SF banana cream pudding mix.\nFreeze flat in a 24 oz XL tub.\nRun CreamiFit + Re-spin, then pulse 1.5 crushed graham cracker sheets on Mix-In."
    },
    {
      id: "creami-36-orange-creamsicle",
      category: "Ninja CREAMi XL 24 oz",
      title: "Orange Creamsicle",
      time: "24 oz XL",
      calories: "475 kcal",
      protein: "58g Protein",
      ingredients: [
        { name: "Fairlife 2% White Milk", qty: 1.5, unit: "cups", aisle: "Dairy" },
        { name: "Diet orange soda or orange juice", qty: 0.5, unit: "cup", aisle: "Dairy" },
        { name: "Vanilla protein powder", qty: 1.5, unit: "scoops", aisle: "Pantry" },
        { name: "SF vanilla instant pudding mix", qty: 1.5, unit: "tbsp", aisle: "Pantry" },
        { name: "Orange extract", qty: 0.5, unit: "tsp", aisle: "Pantry" }
      ],
      steps: "Whisk 1.5 cups Fairlife 2% White Milk, 1/2 cup diet orange soda or orange juice, 1/2 tsp orange extract, 1.5 scoops vanilla protein, and 1.5 tbsp SF vanilla pudding mix.\nFreeze flat in a 24 oz XL tub.\nRun Lite Ice Cream + Re-spin."
    },
    {
      id: "creami-37-cinnamon-roll-swirl",
      category: "Ninja CREAMi XL 24 oz",
      title: "Cinnamon Roll Swirl",
      time: "24 oz XL",
      calories: "495 kcal",
      protein: "64g Protein",
      ingredients: [
        { name: "Fairlife 2% White Milk", qty: 2, unit: "cups", aisle: "Dairy" },
        { name: "Vanilla or snickerdoodle protein powder", qty: 1.5, unit: "scoops", aisle: "Pantry" },
        { name: "SF vanilla instant pudding mix", qty: 1.5, unit: "tbsp", aisle: "Pantry" },
        { name: "Ground cinnamon & SF maple syrup", qty: 0.75, unit: "tsp", aisle: "Pantry" }
      ],
      steps: "Whisk 2 cups (16 oz) Fairlife 2% White Milk, 1.5 scoops vanilla/snickerdoodle protein, 1.5 tbsp SF vanilla pudding mix, and 3/4 tsp cinnamon.\nFreeze flat in a 24 oz XL tub.\nRun CreamiFit + Re-spin, then swirl in SF maple/cinnamon glaze."
    },
    {
      id: "creami-38-chocolate-fudge-brownie",
      category: "Ninja CREAMi XL 24 oz",
      title: "Chocolate Fudge Brownie",
      time: "24 oz XL",
      calories: "565 kcal",
      protein: "67g Protein",
      ingredients: [
        { name: "Fairlife 2% Chocolate Milk", qty: 2, unit: "cups", aisle: "Dairy" },
        { name: "Chocolate protein powder", qty: 1.5, unit: "scoops", aisle: "Pantry" },
        { name: "Dark cocoa powder", qty: 1.5, unit: "tbsp", aisle: "Pantry" },
        { name: "SF chocolate fudge instant pudding mix", qty: 1.5, unit: "tbsp", aisle: "Pantry" },
        { name: "Fiber One chocolate brownie", qty: 1, unit: "brownie", aisle: "Snacks & Mix-Ins" }
      ],
      steps: "Whisk 2 cups (16 oz) Fairlife 2% Chocolate Milk, 1.5 scoops chocolate protein, 1.5 tbsp dark cocoa powder, and 1.5 tbsp SF chocolate fudge pudding mix.\nFreeze flat in a 24 oz XL tub.\nRun CreamiFit + Re-spin, then add Fiber One brownie bites on Mix-In."
    },

    // ==================== BOWLS & SKILLETS (2) ====================
    {
      id: "skillet-39-chicken-fajita",
      category: "Bowls & Skillets",
      title: "High-Protein Chicken Fajita Skillet",
      time: "15 min",
      calories: "350 kcal",
      protein: "44g Protein",
      ingredients: [
        { name: "Sliced boneless skinless chicken breast", qty: 1.5, unit: "lbs", aisle: "Meat & Poultry" },
        { name: "Bell peppers (sliced)", qty: 2, unit: "whole", aisle: "Produce" },
        { name: "Onion (sliced)", qty: 1, unit: "whole", aisle: "Produce" },
        { name: "Fajita seasoning", qty: 1.5, unit: "tbsp", aisle: "Pantry" },
        { name: "Salsa", qty: 0.5, unit: "cup", aisle: "Pantry" }
      ],
      steps: "Sauté sliced chicken breast in a hot lightly oiled skillet with fajita seasoning for 6 mins.\nAdd sliced bell peppers and onions and cook 5 mins until tender-crisp.\nStir in salsa and serve warm."
    },
    {
      id: "skillet-40-lean-beef-broccoli",
      category: "Bowls & Skillets",
      title: "Lean Beef & Broccoli Stir-Fry",
      time: "15 min",
      calories: "380 kcal",
      protein: "42g Protein",
      ingredients: [
        { name: "93% lean beef strips", qty: 1.25, unit: "lbs", aisle: "Meat & Poultry" },
        { name: "Fresh broccoli florets", qty: 12, unit: "oz", aisle: "Produce" },
        { name: "Low-sodium soy sauce", qty: 3, unit: "tbsp", aisle: "Pantry" },
        { name: "Minced garlic & ground ginger", qty: 1.5, unit: "tsp", aisle: "Pantry" }
      ],
      steps: "Sear 93% lean beef strips in a hot skillet for 3-4 mins.\nAdd broccoli florets with 2 tbsp water and cover 3 mins to steam.\nToss with low-sodium soy sauce, garlic, and ginger."
    }
  ];

  const DEFAULT_STARTER_GROCERIES = [
    { id: "init-1", name: "Fresh Haddock Fillets", qty: 2, unit: "lbs", aisle: "Seafood", checked: false },
    { id: "init-2", name: "Fairlife 2% Chocolate Milk (XL)", qty: 1, unit: "", aisle: "Dairy", checked: false },
    { id: "init-3", name: "Shullsburg Jalapeño Cheese Curds", qty: 1, unit: "bag", aisle: "Frozen", checked: false },
    { id: "init-4", name: "Panko Breadcrumbs", qty: 1, unit: "", aisle: "Pantry", checked: true }
  ];

  function createEmptyWeek() {
    const w = {};
    DAYS.forEach(d => {
      w[d] = { meals: [] };
    });
    return w;
  }

  const DEFAULT_WEEKS = [
    createEmptyWeek(),
    createEmptyWeek(),
    createEmptyWeek(),
    createEmptyWeek()
  ];

  global.MASCHOFF_DATA = {
    DAYS,
    SHORT_DAYS,
    MEAL_TYPES,
    AISLES,
    AISLE_NAMES,
    DEFAULT_CATALOG,
    PANTRY_STAPLE_REGEX,
    QUICK_ADD_SUGGESTIONS,
    DEFAULT_RECIPES,
    DEFAULT_STARTER_GROCERIES,
    DEFAULT_WEEKS,
    createEmptyWeek
  };
})(window);
