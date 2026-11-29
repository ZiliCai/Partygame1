// Auto-generated 100% base-game Ark Nova dataset (128 Animals, 64 Sponsors, 32 Conservation Projects, 11 Endgame Cards).
import type {
  ArkAnimalCardDef,
  ArkEndgameCardDef,
  ArkProjectCardDef,
  ArkSponsorCardDef,
} from './types.js';

export const ARK_ANIMALS: ArkAnimalCardDef[] = [
  {
    "id": "401",
    "type": "animal",
    "name": "猎豹",
    "latinName": "Acinonyx jubatus",
    "cost": 17,
    "size": 5,
    "standardSize": 5,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "predator",
      "predator",
      "africa"
    ],
    "continents": [
      "africa"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "SPRINT",
        "name": "冲刺",
        "value": 3,
        "text": "从牌库抓取 3 张牌。"
      }
    ],
    "appeal": 6,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "402",
    "type": "animal",
    "name": "狮子",
    "latinName": "Panthera leo",
    "cost": 16,
    "size": 4,
    "standardSize": 4,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "predator",
      "africa"
    ],
    "continents": [
      "africa"
    ],
    "requirements": [
      "predator",
      "predator",
      "predator"
    ],
    "abilities": [
      {
        "keyword": "PACK",
        "name": "群居",
        "value": null,
        "text": "自家园区每有 1 个食肉图标，获得 1 点魅力。"
      }
    ],
    "appeal": 9,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "403",
    "type": "animal",
    "name": "花豹",
    "latinName": "Panthera pardus",
    "cost": 20,
    "size": 3,
    "standardSize": 3,
    "rock": 1,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "predator",
      "africa"
    ],
    "continents": [
      "africa"
    ],
    "requirements": [
      "Partner Zoo"
    ],
    "abilities": [
      {
        "keyword": "HUNTER",
        "name": "狩猎",
        "value": 4,
        "text": "展示牌库顶 4 张牌，可选拿 1 张动物牌加入手牌，其余弃除。"
      }
    ],
    "appeal": 7,
    "conservation": 1,
    "reputation": 0
  },
  {
    "id": "404",
    "type": "animal",
    "name": "狞猫",
    "latinName": "Caracal caracal",
    "cost": 9,
    "size": 2,
    "standardSize": 2,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "predator",
      "africa"
    ],
    "continents": [
      "africa"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "HUNTER",
        "name": "狩猎",
        "value": 2,
        "text": "展示牌库顶 2 张牌，可选拿 1 张动物牌加入手牌，其余弃除。"
      }
    ],
    "appeal": 4,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "405",
    "type": "animal",
    "name": "耳廓狐",
    "latinName": "Vulpes zerda",
    "cost": 8,
    "size": 1,
    "standardSize": 1,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "predator",
      "africa"
    ],
    "continents": [
      "africa"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "CLEVER",
        "name": "机灵",
        "value": null,
        "text": "当前行动结束后，可将任意 1 张行动牌移至 1 号位。"
      }
    ],
    "appeal": 3,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "406",
    "type": "animal",
    "name": "西伯利亚虎",
    "latinName": "Panthera tigris altaica",
    "cost": 30,
    "size": 5,
    "standardSize": 5,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "predator",
      "asia"
    ],
    "continents": [
      "asia"
    ],
    "requirements": [
      "asia",
      "asia",
      "asia"
    ],
    "abilities": [],
    "appeal": 10,
    "conservation": 2,
    "reputation": 1
  },
  {
    "id": "407",
    "type": "animal",
    "name": "苏门答腊虎",
    "latinName": "Panthera tigris sumatrae",
    "cost": 26,
    "size": 4,
    "standardSize": 4,
    "rock": 0,
    "water": 2,
    "specialEnclosures": [],
    "tags": [
      "predator",
      "asia"
    ],
    "continents": [
      "asia"
    ],
    "requirements": [
      "science",
      "science"
    ],
    "abilities": [],
    "appeal": 8,
    "conservation": 2,
    "reputation": 1
  },
  {
    "id": "408",
    "type": "animal",
    "name": "懒熊",
    "latinName": "Melursus ursinus",
    "cost": 14,
    "size": 3,
    "standardSize": 3,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "predator",
      "bear",
      "asia"
    ],
    "continents": [
      "asia"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "BOOST_ASSOCIATION",
        "name": "推进·协会",
        "value": null,
        "text": "行动结束后，可将「协会」放到 1 号位或 5 号位。"
      }
    ],
    "appeal": 6,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "409",
    "type": "animal",
    "name": "马来熊",
    "latinName": "Helarctos malayanus",
    "cost": 16,
    "size": 2,
    "standardSize": 2,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "predator",
      "bear",
      "asia"
    ],
    "continents": [
      "asia"
    ],
    "requirements": [
      "Partner Zoo"
    ],
    "abilities": [
      {
        "keyword": "ACTION_ASSOCIATION",
        "name": "行动·协会",
        "value": null,
        "text": "行动结束后，立即执行 1 次「协会」行动。"
      }
    ],
    "appeal": 5,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "410",
    "type": "animal",
    "name": "黄喉貂",
    "latinName": "Martes flavigula",
    "cost": 7,
    "size": 1,
    "standardSize": 1,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "predator",
      "asia"
    ],
    "continents": [
      "asia"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "HUNTER",
        "name": "狩猎",
        "value": 1,
        "text": "展示牌库顶 1 张牌，可选拿 1 张动物牌加入手牌，其余弃除。"
      }
    ],
    "appeal": 3,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "411",
    "type": "animal",
    "name": "灰棕熊",
    "latinName": "Ursus arctos horribilis",
    "cost": 22,
    "size": 5,
    "standardSize": 5,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "predator",
      "bear",
      "americas"
    ],
    "continents": [
      "americas"
    ],
    "requirements": [
      "predator",
      "predator",
      "animalsII"
    ],
    "abilities": [
      {
        "keyword": "INVENTIVE_BEAR",
        "name": "创意·熊类",
        "value": null,
        "text": "所有动物园每有 1 个熊类图标获得 1 枚 X 标记（最多 3 枚）。"
      },
      {
        "keyword": "FULL_THROATED",
        "name": "响亮鸣叫",
        "value": null,
        "text": "雇佣 1 位协会事务员。"
      }
    ],
    "appeal": 9,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "412",
    "type": "animal",
    "name": "美洲豹",
    "latinName": "Panthera onca",
    "cost": 16,
    "size": 4,
    "standardSize": 4,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "predator",
      "americas"
    ],
    "continents": [
      "americas"
    ],
    "requirements": [
      "americas"
    ],
    "abilities": [
      {
        "keyword": "HUNTER",
        "name": "狩猎",
        "value": 4,
        "text": "展示牌库顶 4 张牌，可选拿 1 张动物牌加入手牌，其余弃除。"
      }
    ],
    "appeal": 8,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "413",
    "type": "animal",
    "name": "美洲狮",
    "latinName": "Puma concolor",
    "cost": 10,
    "size": 3,
    "standardSize": 3,
    "rock": 1,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "predator",
      "americas"
    ],
    "continents": [
      "americas"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "JUMPING",
        "name": "跳跃",
        "value": 3,
        "text": "推进休息标记 3 格，并获得 3 金。"
      }
    ],
    "appeal": 5,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "414",
    "type": "animal",
    "name": "南浣熊",
    "latinName": "Nasua nasua",
    "cost": 11,
    "size": 2,
    "standardSize": 2,
    "rock": 1,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "predator",
      "bear",
      "americas"
    ],
    "continents": [
      "americas"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "INVENTIVE",
        "name": "创意",
        "value": null,
        "text": "获得 1 枚 X 标记。"
      }
    ],
    "appeal": 4,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "415",
    "type": "animal",
    "name": "北美浣熊",
    "latinName": "Procyon lotor",
    "cost": 11,
    "size": 1,
    "standardSize": 1,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "predator",
      "bear",
      "americas"
    ],
    "continents": [
      "americas"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "BOOST_ASSOCIATION",
        "name": "推进·协会",
        "value": null,
        "text": "行动结束后，可将「协会」放到 1 号位或 5 号位。"
      }
    ],
    "appeal": 4,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "416",
    "type": "animal",
    "name": "普通棕熊",
    "latinName": "Ursus arctos arctos",
    "cost": 20,
    "size": 5,
    "standardSize": 5,
    "rock": 0,
    "water": 1,
    "specialEnclosures": [],
    "tags": [
      "predator",
      "bear",
      "europe"
    ],
    "continents": [
      "europe"
    ],
    "requirements": [
      "bear",
      "animalsII"
    ],
    "abilities": [
      {
        "keyword": "MULTIPLIER_ASSOCIATION",
        "name": "倍增·协会",
        "value": null,
        "text": "在「协会」行动牌上放置 1 枚倍增标记。"
      },
      {
        "keyword": "FULL_THROATED",
        "name": "响亮鸣叫",
        "value": null,
        "text": "雇佣 1 位协会事务员。"
      }
    ],
    "appeal": 8,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "417",
    "type": "animal",
    "name": "狼",
    "latinName": "Canis lupus",
    "cost": 12,
    "size": 4,
    "standardSize": 4,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "predator",
      "europe"
    ],
    "continents": [
      "europe"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "PACK",
        "name": "群居",
        "value": null,
        "text": "自家园区每有 1 个食肉图标，获得 1 点魅力。"
      }
    ],
    "appeal": 4,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "418",
    "type": "animal",
    "name": "猞猁",
    "latinName": "Lynx lynx",
    "cost": 11,
    "size": 3,
    "standardSize": 3,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "predator",
      "europe"
    ],
    "continents": [
      "europe"
    ],
    "requirements": [
      "europe",
      "europe"
    ],
    "abilities": [
      {
        "keyword": "ICONIC_ANIMAL",
        "name": "标志性动物",
        "value": "Europe",
        "text": "所有动物园每有 1 个 欧洲 图标，获得 1 点魅力（最多 8 点）。"
      }
    ],
    "appeal": 2,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "419",
    "type": "animal",
    "name": "欧洲獾",
    "latinName": "Meles meles",
    "cost": 5,
    "size": 2,
    "standardSize": 2,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "predator",
      "europe"
    ],
    "continents": [
      "europe"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "BOOST_ANIMAL",
        "name": "推进·动物",
        "value": null,
        "text": "行动结束后，可将「动物」放到 1 号位或 5 号位。"
      }
    ],
    "appeal": 3,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "420",
    "type": "animal",
    "name": "白鼬",
    "latinName": "Mustela erminea",
    "cost": 4,
    "size": 1,
    "standardSize": 1,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "predator",
      "europe"
    ],
    "continents": [
      "europe"
    ],
    "requirements": [
      "europe"
    ],
    "abilities": [
      {
        "keyword": "HUNTER",
        "name": "狩猎",
        "value": 1,
        "text": "展示牌库顶 1 张牌，可选拿 1 张动物牌加入手牌，其余弃除。"
      }
    ],
    "appeal": 3,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "421",
    "type": "animal",
    "name": "新澳海狗",
    "latinName": "Arctocephalus forsteri",
    "cost": 17,
    "size": 5,
    "standardSize": 5,
    "rock": 1,
    "water": 1,
    "specialEnclosures": [],
    "tags": [
      "predator",
      "australia"
    ],
    "continents": [
      "australia"
    ],
    "requirements": [
      "animalsII"
    ],
    "abilities": [
      {
        "keyword": "FULL_THROATED",
        "name": "响亮鸣叫",
        "value": null,
        "text": "雇佣 1 位协会事务员。"
      }
    ],
    "appeal": 8,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "422",
    "type": "animal",
    "name": "澳海狮",
    "latinName": "Neophoca cinerea",
    "cost": 18,
    "size": 4,
    "standardSize": 4,
    "rock": 0,
    "water": 1,
    "specialEnclosures": [],
    "tags": [
      "predator",
      "australia"
    ],
    "continents": [
      "australia"
    ],
    "requirements": [
      "Partner Zoo"
    ],
    "abilities": [
      {
        "keyword": "SUN_BATHING",
        "name": "日光浴",
        "value": 3,
        "text": "可从手牌卖出最多 3 张牌，每张换取 4 金。"
      }
    ],
    "appeal": 7,
    "conservation": 1,
    "reputation": 0
  },
  {
    "id": "423",
    "type": "animal",
    "name": "新西兰海狮",
    "latinName": "Phocarctos hookeri",
    "cost": 17,
    "size": 3,
    "standardSize": 3,
    "rock": 0,
    "water": 1,
    "specialEnclosures": [],
    "tags": [
      "predator",
      "australia"
    ],
    "continents": [
      "australia"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "PACK",
        "name": "群居",
        "value": null,
        "text": "自家园区每有 1 个食肉图标，获得 1 点魅力。"
      }
    ],
    "appeal": 6,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "424",
    "type": "animal",
    "name": "澳洲野犬",
    "latinName": "Canis lupus dingo",
    "cost": 13,
    "size": 2,
    "standardSize": 2,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "predator",
      "australia"
    ],
    "continents": [
      "australia"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "PACK",
        "name": "群居",
        "value": null,
        "text": "自家园区每有 1 个食肉图标，获得 1 点魅力。"
      }
    ],
    "appeal": 3,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "425",
    "type": "animal",
    "name": "袋獾",
    "latinName": "Sarcophilus harrisii",
    "cost": 11,
    "size": 1,
    "standardSize": 1,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "predator",
      "australia"
    ],
    "continents": [
      "australia"
    ],
    "requirements": [
      "science"
    ],
    "abilities": [
      {
        "keyword": "POUCH",
        "name": "育儿袋",
        "value": 1,
        "text": "可将最多 1 张手牌压到本牌下方，每张获得 2 点魅力。"
      }
    ],
    "appeal": 4,
    "conservation": 0,
    "reputation": 1
  },
  {
    "id": "426",
    "type": "animal",
    "name": "非洲草原象",
    "latinName": "Loxodonta africana",
    "cost": 36,
    "size": 5,
    "standardSize": 5,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "herbivore",
      "africa",
      "africa"
    ],
    "continents": [
      "africa",
      "africa"
    ],
    "requirements": [
      "animalsII"
    ],
    "abilities": [
      {
        "keyword": "RESISTANCE",
        "name": "坚韧",
        "value": null,
        "text": "抽取 2 张终局计分牌，留 1 张加入手牌，另一张放回牌堆底（达 10 保护点时仍只弃 1 张）。"
      }
    ],
    "appeal": 10,
    "conservation": 0,
    "reputation": 1
  },
  {
    "id": "427",
    "type": "animal",
    "name": "白犀牛",
    "latinName": "Ceratotherium simum",
    "cost": 24,
    "size": 4,
    "standardSize": 4,
    "rock": 1,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "herbivore",
      "africa"
    ],
    "continents": [
      "africa"
    ],
    "requirements": [
      "science"
    ],
    "abilities": [
      {
        "keyword": "ASSERTION",
        "name": "主张",
        "value": null,
        "text": "从牌盒外额外抽取 1 个未上场的基础保护项目加入手牌。"
      }
    ],
    "appeal": 9,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "428",
    "type": "animal",
    "name": "长颈鹿",
    "latinName": "Giraffa",
    "cost": 16,
    "size": 3,
    "standardSize": 3,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "herbivore",
      "africa"
    ],
    "continents": [
      "africa"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "BOOST_SPONSORS",
        "name": "推进·赞助",
        "value": null,
        "text": "行动结束后，可将「赞助」放到 1 号位或 5 号位。"
      }
    ],
    "appeal": 7,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "429",
    "type": "animal",
    "name": "细纹斑马",
    "latinName": "Equus grevyi",
    "cost": 12,
    "size": 2,
    "standardSize": 2,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "herbivore",
      "africa"
    ],
    "continents": [
      "africa"
    ],
    "requirements": [
      "africa",
      "africa",
      "africa"
    ],
    "abilities": [
      {
        "keyword": "BOOST_SPONSORS",
        "name": "推进·赞助",
        "value": null,
        "text": "行动结束后，可将「赞助」放到 1 号位或 5 号位。"
      },
      {
        "keyword": "FLOCK_ANIMAL",
        "name": "群栖草食",
        "value": 2,
        "text": "可与已入驻食草动物共享 2 格或更大围栏（满足地形要求）。"
      }
    ],
    "appeal": 6,
    "conservation": 0,
    "reputation": 1
  },
  {
    "id": "430",
    "type": "animal",
    "name": "倭河马",
    "latinName": "Choeropsis liberiensis",
    "cost": 15,
    "size": 2,
    "standardSize": 2,
    "rock": 0,
    "water": 1,
    "specialEnclosures": [],
    "tags": [
      "herbivore",
      "africa"
    ],
    "continents": [
      "africa"
    ],
    "requirements": [
      "Partner Zoo"
    ],
    "abilities": [
      {
        "keyword": "ACTION_SPONSORS",
        "name": "行动·赞助",
        "value": null,
        "text": "行动结束后，立即执行 1 次「赞助」行动。"
      }
    ],
    "appeal": 6,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "431",
    "type": "animal",
    "name": "亚洲象",
    "latinName": "Elephas maximus",
    "cost": 33,
    "size": 5,
    "standardSize": 5,
    "rock": 0,
    "water": 1,
    "specialEnclosures": [],
    "tags": [
      "herbivore",
      "asia",
      "asia"
    ],
    "continents": [
      "asia",
      "asia"
    ],
    "requirements": [
      "animalsII"
    ],
    "abilities": [
      {
        "keyword": "RESISTANCE",
        "name": "坚韧",
        "value": null,
        "text": "抽取 2 张终局计分牌，留 1 张加入手牌，另一张放回牌堆底（达 10 保护点时仍只弃 1 张）。"
      }
    ],
    "appeal": 8,
    "conservation": 1,
    "reputation": 0
  },
  {
    "id": "432",
    "type": "animal",
    "name": "印度犀",
    "latinName": "Rhinoceros unicornis",
    "cost": 25,
    "size": 4,
    "standardSize": 4,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "herbivore",
      "asia"
    ],
    "continents": [
      "asia"
    ],
    "requirements": [
      "animalsII"
    ],
    "abilities": [
      {
        "keyword": "ASSERTION",
        "name": "主张",
        "value": null,
        "text": "从牌盒外额外抽取 1 个未上场的基础保护项目加入手牌。"
      }
    ],
    "appeal": 9,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "433",
    "type": "animal",
    "name": "大熊猫",
    "latinName": "Ailuropoda melanoleuca",
    "cost": 27,
    "size": 3,
    "standardSize": 3,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "herbivore",
      "bear",
      "asia"
    ],
    "continents": [
      "asia"
    ],
    "requirements": [
      "herbivore",
      "bear",
      "Partner Zoo"
    ],
    "abilities": [],
    "appeal": 10,
    "conservation": 2,
    "reputation": 1
  },
  {
    "id": "434",
    "type": "animal",
    "name": "小熊猫",
    "latinName": "Ailurus fulgens",
    "cost": 16,
    "size": 2,
    "standardSize": 2,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "herbivore",
      "bear",
      "asia"
    ],
    "continents": [
      "asia"
    ],
    "requirements": [
      "science",
      "science"
    ],
    "abilities": [
      {
        "keyword": "MULTIPLIER_SPONSORS",
        "name": "倍增·赞助",
        "value": null,
        "text": "在「赞助」行动牌上放置 1 枚倍增标记。"
      }
    ],
    "appeal": 6,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "435",
    "type": "animal",
    "name": "亚洲貘",
    "latinName": "Tapirus indicus",
    "cost": 17,
    "size": 2,
    "standardSize": 2,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "herbivore",
      "asia"
    ],
    "continents": [
      "asia"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "DIGGING",
        "name": "挖掘",
        "value": 3,
        "text": "执行最多 3 次：弃掉展示区 1 张牌并补牌，或弃 1 张手牌抽 1 张牌。"
      }
    ],
    "appeal": 5,
    "conservation": 0,
    "reputation": 1
  },
  {
    "id": "436",
    "type": "animal",
    "name": "美洲野牛",
    "latinName": "Bos bison",
    "cost": 18,
    "size": 5,
    "standardSize": 5,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "herbivore",
      "americas",
      "americas"
    ],
    "continents": [
      "americas",
      "americas"
    ],
    "requirements": [
      "americas",
      "americas",
      "americas"
    ],
    "abilities": [
      {
        "keyword": "ICONIC_ANIMAL",
        "name": "标志性动物",
        "value": "Americas",
        "text": "所有动物园每有 1 个 美洲 图标，获得 1 点魅力（最多 8 点）。"
      }
    ],
    "appeal": 4,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "437",
    "type": "animal",
    "name": "麝牛",
    "latinName": "Ovibos moschatus",
    "cost": 13,
    "size": 4,
    "standardSize": 4,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "herbivore",
      "americas"
    ],
    "continents": [
      "americas"
    ],
    "requirements": [
      "americas"
    ],
    "abilities": [
      {
        "keyword": "SPONSOR_MAGNET",
        "name": "赞助磁石",
        "value": null,
        "text": "从展示区拿取所有赞助商牌加入手牌。"
      }
    ],
    "appeal": 5,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "438",
    "type": "animal",
    "name": "驯鹿",
    "latinName": "Rangifer tarandus",
    "cost": 12,
    "size": 3,
    "standardSize": 3,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "herbivore",
      "americas"
    ],
    "continents": [
      "americas"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "FLOCK_ANIMAL",
        "name": "群栖草食",
        "value": 3,
        "text": "可与已入驻食草动物共享 3 格或更大围栏（满足地形要求）。"
      }
    ],
    "appeal": 5,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "439",
    "type": "animal",
    "name": "大羊驼",
    "latinName": "Lama glama",
    "cost": 10,
    "size": 2,
    "standardSize": 2,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "herbivore",
      "americas"
    ],
    "continents": [
      "americas"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "FLOCK_ANIMAL",
        "name": "群栖草食",
        "value": 2,
        "text": "可与已入驻食草动物共享 2 格或更大围栏（满足地形要求）。"
      }
    ],
    "appeal": 4,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "440",
    "type": "animal",
    "name": "山貘",
    "latinName": "Tapirus pinchaque",
    "cost": 15,
    "size": 2,
    "standardSize": 2,
    "rock": 1,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "herbivore",
      "americas"
    ],
    "continents": [
      "americas"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "DIGGING",
        "name": "挖掘",
        "value": 2,
        "text": "执行最多 2 次：弃掉展示区 1 张牌并补牌，或弃 1 张手牌抽 1 张牌。"
      }
    ],
    "appeal": 4,
    "conservation": 1,
    "reputation": 0
  },
  {
    "id": "441",
    "type": "animal",
    "name": "欧洲野牛",
    "latinName": "Bos bonasus",
    "cost": 19,
    "size": 5,
    "standardSize": 5,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "herbivore",
      "europe",
      "europe"
    ],
    "continents": [
      "europe",
      "europe"
    ],
    "requirements": [
      "Partner Zoo"
    ],
    "abilities": [
      {
        "keyword": "SPONSOR_MAGNET",
        "name": "赞助磁石",
        "value": null,
        "text": "从展示区拿取所有赞助商牌加入手牌。"
      }
    ],
    "appeal": 6,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "442",
    "type": "animal",
    "name": "驼鹿",
    "latinName": "Alces alces",
    "cost": 19,
    "size": 4,
    "standardSize": 4,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "herbivore",
      "europe"
    ],
    "continents": [
      "europe"
    ],
    "requirements": [
      "herbivore",
      "herbivore"
    ],
    "abilities": [
      {
        "keyword": "MULTIPLIER_SPONSORS",
        "name": "倍增·赞助",
        "value": null,
        "text": "在「赞助」行动牌上放置 1 枚倍增标记。"
      },
      {
        "keyword": "FLOCK_ANIMAL",
        "name": "群栖草食",
        "value": 4,
        "text": "可与已入驻食草动物共享 4 格或更大围栏（满足地形要求）。"
      }
    ],
    "appeal": 7,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "443",
    "type": "animal",
    "name": "马鹿",
    "latinName": "Cervus elaphus",
    "cost": 12,
    "size": 3,
    "standardSize": 3,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "herbivore",
      "europe"
    ],
    "continents": [
      "europe"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "FLOCK_ANIMAL",
        "name": "群栖草食",
        "value": 3,
        "text": "可与已入驻食草动物共享 3 格或更大围栏（满足地形要求）。"
      }
    ],
    "appeal": 5,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "444",
    "type": "animal",
    "name": "羱羊",
    "latinName": "Capra ibex",
    "cost": 10,
    "size": 2,
    "standardSize": 2,
    "rock": 2,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "herbivore",
      "europe"
    ],
    "continents": [
      "europe"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "JUMPING",
        "name": "跳跃",
        "value": 2,
        "text": "推进休息标记 2 格，并获得 2 金。"
      }
    ],
    "appeal": 5,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "445",
    "type": "animal",
    "name": "非洲冕豪猪",
    "latinName": "Hystrix cristata",
    "cost": 8,
    "size": 1,
    "standardSize": 1,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "herbivore",
      "europe"
    ],
    "continents": [
      "europe"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "DIGGING",
        "name": "挖掘",
        "value": 2,
        "text": "执行最多 2 次：弃掉展示区 1 张牌并补牌，或弃 1 张手牌抽 1 张牌。"
      }
    ],
    "appeal": 3,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "446",
    "type": "animal",
    "name": "儒艮",
    "latinName": "Dugong dugon",
    "cost": 25,
    "size": 5,
    "standardSize": 5,
    "rock": 0,
    "water": 2,
    "specialEnclosures": [],
    "tags": [
      "herbivore",
      "australia",
      "australia"
    ],
    "continents": [
      "australia",
      "australia"
    ],
    "requirements": [
      "animalsII"
    ],
    "abilities": [
      {
        "keyword": "DIGGING",
        "name": "挖掘",
        "value": 4,
        "text": "执行最多 4 次：弃掉展示区 1 张牌并补牌，或弃 1 张手牌抽 1 张牌。"
      }
    ],
    "appeal": 9,
    "conservation": 1,
    "reputation": 0
  },
  {
    "id": "447",
    "type": "animal",
    "name": "红袋鼠",
    "latinName": "Macropus rufus",
    "cost": 23,
    "size": 4,
    "standardSize": 4,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "herbivore",
      "australia"
    ],
    "continents": [
      "australia"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "POUCH",
        "name": "育儿袋",
        "value": 2,
        "text": "可将最多 2 张手牌压到本牌下方，每张获得 2 点魅力。"
      },
      {
        "keyword": "FLOCK_ANIMAL",
        "name": "群栖草食",
        "value": 4,
        "text": "可与已入驻食草动物共享 4 格或更大围栏（满足地形要求）。"
      }
    ],
    "appeal": 7,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "448",
    "type": "animal",
    "name": "树袋熊",
    "latinName": "Phascolarctos cinereus",
    "cost": 21,
    "size": 3,
    "standardSize": 3,
    "rock": 1,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "herbivore",
      "bear",
      "australia"
    ],
    "continents": [
      "australia"
    ],
    "requirements": [
      "australia"
    ],
    "abilities": [
      {
        "keyword": "POUCH",
        "name": "育儿袋",
        "value": 2,
        "text": "可将最多 2 张手牌压到本牌下方，每张获得 2 点魅力。"
      }
    ],
    "appeal": 8,
    "conservation": 0,
    "reputation": 1
  },
  {
    "id": "449",
    "type": "animal",
    "name": "鸭嘴兽",
    "latinName": "Ornithorhynchus anatinus",
    "cost": 10,
    "size": 2,
    "standardSize": 2,
    "rock": 0,
    "water": 1,
    "specialEnclosures": [],
    "tags": [
      "herbivore",
      "australia"
    ],
    "continents": [
      "australia"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "VENOM",
        "name": "毒液",
        "value": 1,
        "text": "魅力高于你的对手，前 1 张行动牌各放 1 枚毒液（使用未带毒液行动牌须付 2 金，用后清除）。"
      }
    ],
    "appeal": 4,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "450",
    "type": "animal",
    "name": "塔斯马尼亚袋熊",
    "latinName": "Vombatus ursinus",
    "cost": 9,
    "size": 2,
    "standardSize": 2,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "herbivore",
      "australia"
    ],
    "continents": [
      "australia"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "POUCH",
        "name": "育儿袋",
        "value": 1,
        "text": "可将最多 1 张手牌压到本牌下方，每张获得 2 点魅力。"
      }
    ],
    "appeal": 4,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "451",
    "type": "animal",
    "name": "长鼻猴",
    "latinName": "Nasalis larvatus",
    "cost": 32,
    "size": 5,
    "standardSize": 5,
    "rock": 1,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "primate",
      "asia"
    ],
    "continents": [
      "asia"
    ],
    "requirements": [
      "primate",
      "primate",
      "animalsII"
    ],
    "abilities": [
      {
        "keyword": "DOMINANCE",
        "name": "支配",
        "value": null,
        "text": "若灵长类基础保护项目尚在牌盒外，将其加入手牌。"
      }
    ],
    "appeal": 10,
    "conservation": 2,
    "reputation": 0
  },
  {
    "id": "452",
    "type": "animal",
    "name": "塞内加尔婴猴",
    "latinName": "Galago senegalensis",
    "cost": 10,
    "size": 1,
    "standardSize": 1,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "primate",
      "africa"
    ],
    "continents": [
      "africa"
    ],
    "requirements": [
      "africa",
      "africa"
    ],
    "abilities": [
      {
        "keyword": "ICONIC_ANIMAL",
        "name": "标志性动物",
        "value": "africa",
        "text": "所有动物园每有 1 个 非洲 图标，获得 1 点魅力（最多 8 点）。"
      }
    ],
    "appeal": 1,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "453",
    "type": "animal",
    "name": "白颈白眉猴",
    "latinName": "Cercocebus torquatus",
    "cost": 20,
    "size": 4,
    "standardSize": 4,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "primate",
      "africa"
    ],
    "continents": [
      "africa"
    ],
    "requirements": [
      "africa"
    ],
    "abilities": [
      {
        "keyword": "ACTION_CARDS",
        "name": "行动·抽牌",
        "value": null,
        "text": "行动结束后，立即执行 1 次「抽牌」行动。"
      }
    ],
    "appeal": 8,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "454",
    "type": "animal",
    "name": "环尾狐猴",
    "latinName": "Lemur catta",
    "cost": 12,
    "size": 3,
    "standardSize": 3,
    "rock": 1,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "primate",
      "africa"
    ],
    "continents": [
      "africa"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "SUN_BATHING",
        "name": "日光浴",
        "value": 3,
        "text": "可从手牌卖出最多 3 张牌，每张换取 4 金。"
      }
    ],
    "appeal": 6,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "455",
    "type": "animal",
    "name": "东非黑白疣猴",
    "latinName": "Colobus guereza",
    "cost": 13,
    "size": 3,
    "standardSize": 3,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "primate",
      "africa"
    ],
    "continents": [
      "africa"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "CLEVER",
        "name": "机灵",
        "value": null,
        "text": "当前行动结束后，可将任意 1 张行动牌移至 1 号位。"
      }
    ],
    "appeal": 6,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "456",
    "type": "animal",
    "name": "地中海猕猴",
    "latinName": "Macaca sylvanus",
    "cost": 13,
    "size": 2,
    "standardSize": 2,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "primate",
      "africa"
    ],
    "continents": [
      "africa"
    ],
    "requirements": [
      "Partner Zoo"
    ],
    "abilities": [
      {
        "keyword": "PILFERING_1",
        "name": "顺手牵羊 1",
        "value": null,
        "text": "魅力最高的对手（≥5）须交出 1 张随机手牌或支付 5 金。"
      }
    ],
    "appeal": 6,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "457",
    "type": "animal",
    "name": "山魈",
    "latinName": "Mandrillus sphinx",
    "cost": 28,
    "size": 5,
    "standardSize": 5,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "primate",
      "primate",
      "africa"
    ],
    "continents": [
      "africa"
    ],
    "requirements": [
      "primate",
      "primate",
      "primate"
    ],
    "abilities": [
      {
        "keyword": "MULTIPLIER_CARD",
        "name": "倍增·抽牌",
        "value": null,
        "text": "在「抽牌」行动牌上放置 1 枚倍增标记。"
      }
    ],
    "appeal": 9,
    "conservation": 2,
    "reputation": 0
  },
  {
    "id": "458",
    "type": "animal",
    "name": "日本猕猴",
    "latinName": "Macaca fuscata",
    "cost": 18,
    "size": 3,
    "standardSize": 3,
    "rock": 0,
    "water": 1,
    "specialEnclosures": [],
    "tags": [
      "primate",
      "asia"
    ],
    "continents": [
      "asia"
    ],
    "requirements": [
      "asia"
    ],
    "abilities": [
      {
        "keyword": "PILFERING_2",
        "name": "顺手牵羊 2",
        "value": null,
        "text": "魅力最高（≥5）与保护最高（≥1 且魅力≥5）的对手各须交出 1 张随机手牌或 5 金。"
      }
    ],
    "appeal": 7,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "459",
    "type": "animal",
    "name": "红腿白臀叶猴",
    "latinName": "Pygathrix nemaeus",
    "cost": 17,
    "size": 4,
    "standardSize": 4,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "primate",
      "asia"
    ],
    "continents": [
      "asia"
    ],
    "requirements": [
      "science"
    ],
    "abilities": [
      {
        "keyword": "INVENTIVE_PRIMARY",
        "name": "创意·灵长",
        "value": null,
        "text": "自家园区有 1/3/5 个灵长图标时获得 1/2/3 枚 X 标记。"
      }
    ],
    "appeal": 7,
    "conservation": 0,
    "reputation": 1
  },
  {
    "id": "460",
    "type": "animal",
    "name": "郁乌叶猴",
    "latinName": "Trachypithecus obscurus",
    "cost": 12,
    "size": 2,
    "standardSize": 2,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "primate",
      "asia"
    ],
    "continents": [
      "asia"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "CLEVER",
        "name": "机灵",
        "value": null,
        "text": "当前行动结束后，可将任意 1 张行动牌移至 1 号位。"
      }
    ],
    "appeal": 5,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "461",
    "type": "animal",
    "name": "邦加跗猴",
    "latinName": "Cephalopachus bancanus",
    "cost": 14,
    "size": 1,
    "standardSize": 1,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "primate",
      "asia"
    ],
    "continents": [
      "asia"
    ],
    "requirements": [
      "Partner Zoo"
    ],
    "abilities": [
      {
        "keyword": "JUMPING",
        "name": "跳跃",
        "value": 4,
        "text": "推进休息标记 4 格，并获得 4 金。"
      }
    ],
    "appeal": 3,
    "conservation": 0,
    "reputation": 2
  },
  {
    "id": "462",
    "type": "animal",
    "name": "印度灰叶猴",
    "latinName": "Semnopithecus entellus",
    "cost": 13,
    "size": 3,
    "standardSize": 3,
    "rock": 1,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "primate",
      "asia"
    ],
    "continents": [
      "asia"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "JUMPING",
        "name": "跳跃",
        "value": 3,
        "text": "推进休息标记 3 格，并获得 3 金。"
      }
    ],
    "appeal": 6,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "463",
    "type": "animal",
    "name": "巴拿马白面卷尾猴",
    "latinName": "Cebus imitator",
    "cost": 11,
    "size": 2,
    "standardSize": 2,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "primate",
      "americas"
    ],
    "continents": [
      "americas"
    ],
    "requirements": [
      "Partner Zoo"
    ],
    "abilities": [
      {
        "keyword": "PILFERING_1",
        "name": "顺手牵羊 1",
        "value": null,
        "text": "魅力最高的对手（≥5）须交出 1 张随机手牌或支付 5 金。"
      }
    ],
    "appeal": 5,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "464",
    "type": "animal",
    "name": "棕蜘蛛猴",
    "latinName": "Ateles hybridus",
    "cost": 17,
    "size": 4,
    "standardSize": 4,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "primate",
      "americas"
    ],
    "continents": [
      "americas"
    ],
    "requirements": [
      "primate"
    ],
    "abilities": [
      {
        "keyword": "INVENTIVE_PRIMARY",
        "name": "创意·灵长",
        "value": null,
        "text": "自家园区有 1/3/5 个灵长图标时获得 1/2/3 枚 X 标记。"
      }
    ],
    "appeal": 6,
    "conservation": 1,
    "reputation": 0
  },
  {
    "id": "465",
    "type": "animal",
    "name": "金狮面狨",
    "latinName": "Leontopithecus rosalia",
    "cost": 10,
    "size": 1,
    "standardSize": 1,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "primate",
      "americas"
    ],
    "continents": [
      "americas"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "CLEVER",
        "name": "机灵",
        "value": null,
        "text": "当前行动结束后，可将任意 1 张行动牌移至 1 号位。"
      }
    ],
    "appeal": 4,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "466",
    "type": "animal",
    "name": "玻利维亚红吼猴",
    "latinName": "Alouatta sara",
    "cost": 12,
    "size": 3,
    "standardSize": 3,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "primate",
      "americas"
    ],
    "continents": [
      "americas"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "BOOST_CARD",
        "name": "推进·抽牌",
        "value": null,
        "text": "行动结束后，可将「抽牌」放到 1 号位或 5 号位。"
      }
    ],
    "appeal": 6,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "467",
    "type": "animal",
    "name": "厄瓜多尔松鼠猴",
    "latinName": "Saimiri macrodon",
    "cost": 12,
    "size": 2,
    "standardSize": 2,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "primate",
      "americas"
    ],
    "continents": [
      "americas"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "CLEVER",
        "name": "机灵",
        "value": null,
        "text": "当前行动结束后，可将任意 1 张行动牌移至 1 号位。"
      }
    ],
    "appeal": 5,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "468",
    "type": "animal",
    "name": "绒顶柽柳猴",
    "latinName": "Saguinus oedipus",
    "cost": 15,
    "size": 1,
    "standardSize": 1,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "primate",
      "americas"
    ],
    "continents": [
      "americas"
    ],
    "requirements": [
      "science",
      "science"
    ],
    "abilities": [],
    "appeal": 4,
    "conservation": 1,
    "reputation": 1
  },
  {
    "id": "469",
    "type": "animal",
    "name": "尼罗鳄",
    "latinName": "Crocodylus niloticus",
    "cost": 13,
    "size": 5,
    "standardSize": 5,
    "rock": 0,
    "water": 1,
    "specialEnclosures": [
      {
        "type": "reptile_house",
        "size": 3
      }
    ],
    "tags": [
      "reptile",
      "africa"
    ],
    "continents": [
      "africa"
    ],
    "requirements": [
      "reptile",
      "reptile",
      "reptile"
    ],
    "abilities": [
      {
        "keyword": "SNAPPING_2",
        "name": "快拍 2",
        "value": null,
        "text": "从展示区拿取任意 2 张牌（中间可补充展示区 1 次）。"
      }
    ],
    "appeal": 9,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "470",
    "type": "animal",
    "name": "西部绿曼巴蛇",
    "latinName": "Dendroaspis viridis",
    "cost": 13,
    "size": 2,
    "standardSize": 2,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "reptile_house",
        "size": 1
      }
    ],
    "tags": [
      "reptile",
      "africa"
    ],
    "continents": [
      "africa"
    ],
    "requirements": [
      "africa",
      "reptile"
    ],
    "abilities": [
      {
        "keyword": "VENOM",
        "name": "毒液",
        "value": 2,
        "text": "魅力高于你的对手，前 2 张行动牌各放 1 枚毒液（使用未带毒液行动牌须付 2 金，用后清除）。"
      }
    ],
    "appeal": 6,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "471",
    "type": "animal",
    "name": "苏卡达陆龟",
    "latinName": "Centrochelys sulcata",
    "cost": 22,
    "size": 3,
    "standardSize": 3,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "reptile_house",
        "size": 2
      }
    ],
    "tags": [
      "reptile",
      "africa"
    ],
    "continents": [
      "africa"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "SUN_BATHING",
        "name": "日光浴",
        "value": 3,
        "text": "可从手牌卖出最多 3 张牌，每张换取 4 金。"
      }
    ],
    "appeal": 6,
    "conservation": 1,
    "reputation": 0
  },
  {
    "id": "472",
    "type": "animal",
    "name": "岩巨蜥",
    "latinName": "Varanus albigularis",
    "cost": 12,
    "size": 2,
    "standardSize": 2,
    "rock": 1,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "reptile_house",
        "size": 1
      }
    ],
    "tags": [
      "reptile",
      "africa"
    ],
    "continents": [
      "africa"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "SUN_BATHING",
        "name": "日光浴",
        "value": 3,
        "text": "可从手牌卖出最多 3 张牌，每张换取 4 金。"
      }
    ],
    "appeal": 5,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "473",
    "type": "animal",
    "name": "彩虹飞蜥",
    "latinName": "Agama agama",
    "cost": 9,
    "size": 1,
    "standardSize": 1,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "reptile_house",
        "size": 0
      }
    ],
    "tags": [
      "reptile",
      "africa"
    ],
    "continents": [
      "africa"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "SUN_BATHING",
        "name": "日光浴",
        "value": 2,
        "text": "可从手牌卖出最多 2 张牌，每张换取 4 金。"
      }
    ],
    "appeal": 3,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "474",
    "type": "animal",
    "name": "印度蟒",
    "latinName": "Python molurus",
    "cost": 14,
    "size": 2,
    "standardSize": 2,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "reptile_house",
        "size": 1
      }
    ],
    "tags": [
      "reptile",
      "asia"
    ],
    "continents": [
      "asia"
    ],
    "requirements": [
      "reptile",
      "reptile"
    ],
    "abilities": [
      {
        "keyword": "CONSTRICTION",
        "name": "缠绕",
        "value": null,
        "text": "魅力或保护点每有一项严格高于你的对手，从 5 号位起放缠绕（强度 -2）。"
      }
    ],
    "appeal": 7,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "475",
    "type": "animal",
    "name": "印度眼镜蛇",
    "latinName": "Naja naja",
    "cost": 13,
    "size": 2,
    "standardSize": 2,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "reptile_house",
        "size": 1
      }
    ],
    "tags": [
      "reptile",
      "asia"
    ],
    "continents": [
      "asia"
    ],
    "requirements": [
      "science",
      "science",
      "animalsII"
    ],
    "abilities": [
      {
        "keyword": "HYPNOSIS",
        "name": "催眠",
        "value": 3,
        "text": "选魅力最高的对手（≥5），当前行动后借用对方前 3 个槽位中 1 张行动牌。"
      }
    ],
    "appeal": 6,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "476",
    "type": "animal",
    "name": "科莫多巨蜥",
    "latinName": "Varanus komodoensis",
    "cost": 14,
    "size": 3,
    "standardSize": 3,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "reptile_house",
        "size": 2
      }
    ],
    "tags": [
      "reptile",
      "asia"
    ],
    "continents": [
      "asia"
    ],
    "requirements": [
      "asia",
      "asia"
    ],
    "abilities": [
      {
        "keyword": "ICONIC_ANIMAL",
        "name": "标志性动物",
        "value": "asia",
        "text": "所有动物园每有 1 个 亚洲 图标，获得 1 点魅力（最多 8 点）。"
      }
    ],
    "appeal": 2,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "477",
    "type": "animal",
    "name": "高冠变色龙",
    "latinName": "Chamaeleo calyptratus",
    "cost": 14,
    "size": 1,
    "standardSize": 1,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "reptile_house",
        "size": 0
      }
    ],
    "tags": [
      "reptile",
      "asia"
    ],
    "continents": [
      "asia"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "SNAPPING_1",
        "name": "快拍 1",
        "value": null,
        "text": "从展示区拿取任意 1 张牌。"
      }
    ],
    "appeal": 4,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "478",
    "type": "animal",
    "name": "长鬣蜥",
    "latinName": "Physignathus cocincinus",
    "cost": 8,
    "size": 1,
    "standardSize": 1,
    "rock": 0,
    "water": 1,
    "specialEnclosures": [
      {
        "type": "reptile_house",
        "size": 0
      }
    ],
    "tags": [
      "reptile",
      "asia"
    ],
    "continents": [
      "asia"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "SUN_BATHING",
        "name": "日光浴",
        "value": 2,
        "text": "可从手牌卖出最多 2 张牌，每张换取 4 金。"
      }
    ],
    "appeal": 3,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "479",
    "type": "animal",
    "name": "美洲短吻鳄",
    "latinName": "Alligator mississippiensis",
    "cost": 18,
    "size": 4,
    "standardSize": 4,
    "rock": 0,
    "water": 1,
    "specialEnclosures": [
      {
        "type": "reptile_house",
        "size": 2
      }
    ],
    "tags": [
      "reptile",
      "americas"
    ],
    "continents": [
      "americas"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "SNAPPING_1",
        "name": "快拍 1",
        "value": null,
        "text": "从展示区拿取任意 1 张牌。"
      }
    ],
    "appeal": 7,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "480",
    "type": "animal",
    "name": "宽吻凯门鳄",
    "latinName": "Caiman latirostris",
    "cost": 16,
    "size": 4,
    "standardSize": 4,
    "rock": 0,
    "water": 1,
    "specialEnclosures": [
      {
        "type": "reptile_house",
        "size": 2
      }
    ],
    "tags": [
      "reptile",
      "americas"
    ],
    "continents": [
      "americas"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "SNAPPING_1",
        "name": "快拍 1",
        "value": null,
        "text": "从展示区拿取任意 1 张牌。"
      }
    ],
    "appeal": 6,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "481",
    "type": "animal",
    "name": "圣克鲁斯岛加拉帕戈斯象龟",
    "latinName": "Chelonoidis nigra",
    "cost": 30,
    "size": 3,
    "standardSize": 3,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "reptile_house",
        "size": 2
      }
    ],
    "tags": [
      "reptile",
      "americas"
    ],
    "continents": [
      "americas"
    ],
    "requirements": [
      "americas",
      "americas",
      "animalsII"
    ],
    "abilities": [
      {
        "keyword": "SUN_BATHING",
        "name": "日光浴",
        "value": 4,
        "text": "可从手牌卖出最多 4 张牌，每张换取 4 金。"
      }
    ],
    "appeal": 8,
    "conservation": 2,
    "reputation": 1
  },
  {
    "id": "482",
    "type": "animal",
    "name": "亚马逊森蚺",
    "latinName": "Eunectes murinus",
    "cost": 13,
    "size": 2,
    "standardSize": 2,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "reptile_house",
        "size": 1
      }
    ],
    "tags": [
      "reptile",
      "americas"
    ],
    "continents": [
      "americas"
    ],
    "requirements": [
      "Partner Zoo"
    ],
    "abilities": [
      {
        "keyword": "CONSTRICTION",
        "name": "缠绕",
        "value": null,
        "text": "魅力或保护点每有一项严格高于你的对手，从 5 号位起放缠绕（强度 -2）。"
      }
    ],
    "appeal": 6,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "483",
    "type": "animal",
    "name": "红尾蚺",
    "latinName": "Boa constrictor",
    "cost": 16,
    "size": 2,
    "standardSize": 2,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "reptile_house",
        "size": 1
      }
    ],
    "tags": [
      "reptile",
      "americas"
    ],
    "continents": [
      "americas"
    ],
    "requirements": [
      "science",
      "science"
    ],
    "abilities": [
      {
        "keyword": "CONSTRICTION",
        "name": "缠绕",
        "value": null,
        "text": "魅力或保护点每有一项严格高于你的对手，从 5 号位起放缠绕（强度 -2）。"
      }
    ],
    "appeal": 7,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "484",
    "type": "animal",
    "name": "欧洲泽龟",
    "latinName": "Emys orbicularis",
    "cost": 9,
    "size": 1,
    "standardSize": 1,
    "rock": 0,
    "water": 1,
    "specialEnclosures": [
      {
        "type": "reptile_house",
        "size": 1
      }
    ],
    "tags": [
      "reptile",
      "europe"
    ],
    "continents": [
      "europe"
    ],
    "requirements": [],
    "abilities": [],
    "appeal": 4,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "485",
    "type": "animal",
    "name": "极北蝰",
    "latinName": "Vipera berus",
    "cost": 10,
    "size": 1,
    "standardSize": 1,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "reptile_house",
        "size": 0
      }
    ],
    "tags": [
      "reptile",
      "europe"
    ],
    "continents": [
      "europe"
    ],
    "requirements": [
      "Partner Zoo"
    ],
    "abilities": [
      {
        "keyword": "HYPNOSIS",
        "name": "催眠",
        "value": 3,
        "text": "选魅力最高的对手（≥5），当前行动后借用对方前 3 个槽位中 1 张行动牌。"
      }
    ],
    "appeal": 2,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "486",
    "type": "animal",
    "name": "普通壁蜥",
    "latinName": "Podarcis muralis",
    "cost": 4,
    "size": 1,
    "standardSize": 1,
    "rock": 1,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "reptile_house",
        "size": 0
      }
    ],
    "tags": [
      "reptile",
      "europe"
    ],
    "continents": [
      "europe"
    ],
    "requirements": [],
    "abilities": [],
    "appeal": 2,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "487",
    "type": "animal",
    "name": "领纹蛇",
    "latinName": "Natrix natrix",
    "cost": 8,
    "size": 1,
    "standardSize": 1,
    "rock": 0,
    "water": 1,
    "specialEnclosures": [
      {
        "type": "reptile_house",
        "size": 0
      }
    ],
    "tags": [
      "reptile",
      "europe"
    ],
    "continents": [
      "europe"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "CLEVER",
        "name": "机灵",
        "value": null,
        "text": "当前行动结束后，可将任意 1 张行动牌移至 1 号位。"
      }
    ],
    "appeal": 3,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "488",
    "type": "animal",
    "name": "蛇蜥",
    "latinName": "Anguis fragilis",
    "cost": 4,
    "size": 1,
    "standardSize": 1,
    "rock": 0,
    "water": 1,
    "specialEnclosures": [
      {
        "type": "reptile_house",
        "size": 0
      }
    ],
    "tags": [
      "reptile",
      "europe"
    ],
    "continents": [
      "europe"
    ],
    "requirements": [],
    "abilities": [],
    "appeal": 2,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "489",
    "type": "animal",
    "name": "湾鳄",
    "latinName": "Crocodylus porosus",
    "cost": 23,
    "size": 5,
    "standardSize": 5,
    "rock": 0,
    "water": 1,
    "specialEnclosures": [
      {
        "type": "reptile_house",
        "size": 3
      }
    ],
    "tags": [
      "reptile",
      "reptile",
      "australia"
    ],
    "continents": [
      "australia"
    ],
    "requirements": [
      "Partner Zoo"
    ],
    "abilities": [
      {
        "keyword": "SNAPPING_2",
        "name": "快拍 2",
        "value": null,
        "text": "从展示区拿取任意 2 张牌（中间可补充展示区 1 次）。"
      }
    ],
    "appeal": 9,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "490",
    "type": "animal",
    "name": "砂巨蜥",
    "latinName": "Varanus gouldii",
    "cost": 15,
    "size": 3,
    "standardSize": 3,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "reptile_house",
        "size": 2
      }
    ],
    "tags": [
      "reptile",
      "australia"
    ],
    "continents": [
      "australia"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "SCAVENGING",
        "name": "食腐",
        "value": 2,
        "text": "从弃牌堆洗混随机抽 2 张，选 1 张加入手牌。"
      }
    ],
    "appeal": 6,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "491",
    "type": "animal",
    "name": "伞蜥",
    "latinName": "Chlamydosaurus kingii",
    "cost": 12,
    "size": 2,
    "standardSize": 2,
    "rock": 1,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "reptile_house",
        "size": 1
      }
    ],
    "tags": [
      "reptile",
      "australia"
    ],
    "continents": [
      "australia"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "SPRINT",
        "name": "冲刺",
        "value": 1,
        "text": "从牌库抓取 1 张牌。"
      }
    ],
    "appeal": 5,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "492",
    "type": "animal",
    "name": "细鳞太攀蛇",
    "latinName": "Oxyuranus microlepidotus",
    "cost": 10,
    "size": 2,
    "standardSize": 2,
    "rock": 1,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "reptile_house",
        "size": 1
      }
    ],
    "tags": [
      "reptile",
      "australia"
    ],
    "continents": [
      "australia"
    ],
    "requirements": [
      "australia",
      "science"
    ],
    "abilities": [
      {
        "keyword": "VENOM",
        "name": "毒液",
        "value": 2,
        "text": "魅力高于你的对手，前 2 张行动牌各放 1 枚毒液（使用未带毒液行动牌须付 2 金，用后清除）。"
      }
    ],
    "appeal": 5,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "493",
    "type": "animal",
    "name": "棘蜥",
    "latinName": "Moloch horridus",
    "cost": 6,
    "size": 1,
    "standardSize": 1,
    "rock": 1,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "reptile_house",
        "size": 0
      }
    ],
    "tags": [
      "reptile",
      "australia"
    ],
    "continents": [
      "australia"
    ],
    "requirements": [],
    "abilities": [],
    "appeal": 3,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "494",
    "type": "animal",
    "name": "非洲鸵鸟",
    "latinName": "Struthio camelus",
    "cost": 20,
    "size": 5,
    "standardSize": 5,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "aviary",
        "size": 4
      }
    ],
    "tags": [
      "bird",
      "africa"
    ],
    "continents": [
      "africa"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "SPRINT",
        "name": "冲刺",
        "value": 2,
        "text": "从牌库抓取 2 张牌。"
      }
    ],
    "appeal": 8,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "495",
    "type": "animal",
    "name": "蛇鹫",
    "latinName": "Sagittarius serpentarius",
    "cost": 14,
    "size": 4,
    "standardSize": 4,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "aviary",
        "size": 1
      }
    ],
    "tags": [
      "bird",
      "africa"
    ],
    "continents": [
      "africa"
    ],
    "requirements": [],
    "abilities": [],
    "appeal": 4,
    "conservation": 1,
    "reputation": 0
  },
  {
    "id": "496",
    "type": "animal",
    "name": "秃鹳",
    "latinName": "Leptoptilos crumenifer",
    "cost": 10,
    "size": 3,
    "standardSize": 3,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "aviary",
        "size": 1
      }
    ],
    "tags": [
      "bird",
      "africa"
    ],
    "continents": [
      "africa"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "SCAVENGING",
        "name": "食腐",
        "value": 2,
        "text": "从弃牌堆洗混随机抽 2 张，选 1 张加入手牌。"
      }
    ],
    "appeal": 4,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "497",
    "type": "animal",
    "name": "小红鹳",
    "latinName": "Phoeniconaias minor",
    "cost": 15,
    "size": 2,
    "standardSize": 2,
    "rock": 0,
    "water": 1,
    "specialEnclosures": [],
    "tags": [
      "bird",
      "africa"
    ],
    "continents": [
      "africa"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "POSTURING",
        "name": "炫耀",
        "value": 1,
        "text": "免费建造 1 座售货亭或休憩亭。"
      }
    ],
    "appeal": 6,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "498",
    "type": "animal",
    "name": "鲸头鹳",
    "latinName": "Balaeniceps rex",
    "cost": 9,
    "size": 1,
    "standardSize": 1,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "aviary",
        "size": 1
      }
    ],
    "tags": [
      "bird",
      "africa"
    ],
    "continents": [
      "africa"
    ],
    "requirements": [
      "science",
      "science"
    ],
    "abilities": [],
    "appeal": 3,
    "conservation": 1,
    "reputation": 0
  },
  {
    "id": "499",
    "type": "animal",
    "name": "秃鹫",
    "latinName": "Aegypius monachus",
    "cost": 16,
    "size": 5,
    "standardSize": 5,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "aviary",
        "size": 1
      }
    ],
    "tags": [
      "bird",
      "asia"
    ],
    "continents": [
      "asia"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "SCAVENGING",
        "name": "食腐",
        "value": 3,
        "text": "从弃牌堆洗混随机抽 3 张，选 1 张加入手牌。"
      }
    ],
    "appeal": 6,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "500",
    "type": "animal",
    "name": "长喙兀鹫",
    "latinName": "Gyps indicus",
    "cost": 20,
    "size": 4,
    "standardSize": 4,
    "rock": 1,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "aviary",
        "size": 1
      }
    ],
    "tags": [
      "bird",
      "asia"
    ],
    "continents": [
      "asia"
    ],
    "requirements": [
      "science"
    ],
    "abilities": [
      {
        "keyword": "SCAVENGING",
        "name": "食腐",
        "value": 3,
        "text": "从弃牌堆洗混随机抽 3 张，选 1 张加入手牌。"
      }
    ],
    "appeal": 5,
    "conservation": 1,
    "reputation": 1
  },
  {
    "id": "501",
    "type": "animal",
    "name": "蓝孔雀",
    "latinName": "Pavo cristatus",
    "cost": 18,
    "size": 3,
    "standardSize": 3,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "bird",
      "asia"
    ],
    "continents": [
      "asia"
    ],
    "requirements": [
      "asia"
    ],
    "abilities": [
      {
        "keyword": "POSTURING",
        "name": "炫耀",
        "value": 2,
        "text": "免费建造 1 座售货亭或休憩亭。"
      }
    ],
    "appeal": 7,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "502",
    "type": "animal",
    "name": "双角犀鸟",
    "latinName": "Buceros bicornis",
    "cost": 13,
    "size": 2,
    "standardSize": 2,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "bird",
      "asia"
    ],
    "continents": [
      "asia"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "BOOST_BUILDING",
        "name": "推进·建造",
        "value": null,
        "text": "行动结束后，可将「建造」放到 1 号位或 5 号位。"
      }
    ],
    "appeal": 6,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "503",
    "type": "animal",
    "name": "雪鸮",
    "latinName": "Bubo scandiacus",
    "cost": 11,
    "size": 1,
    "standardSize": 1,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "bird",
      "asia"
    ],
    "continents": [
      "asia"
    ],
    "requirements": [
      "bird",
      "bird"
    ],
    "abilities": [
      {
        "keyword": "PERCEPTION_4",
        "name": "洞察力 4",
        "value": null,
        "text": "从牌库抽 4 张牌，选留 2 张加入手牌，弃掉其余 2 张。"
      }
    ],
    "appeal": 4,
    "conservation": 0,
    "reputation": 1
  },
  {
    "id": "504",
    "type": "animal",
    "name": "安第斯神鹫",
    "latinName": "Vultur gryphus",
    "cost": 17,
    "size": 5,
    "standardSize": 5,
    "rock": 1,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "aviary",
        "size": 1
      }
    ],
    "tags": [
      "bird",
      "americas"
    ],
    "continents": [
      "americas"
    ],
    "requirements": [
      "bird"
    ],
    "abilities": [
      {
        "keyword": "SCAVENGING",
        "name": "食腐",
        "value": 4,
        "text": "从弃牌堆洗混随机抽 4 张，选 1 张加入手牌。"
      }
    ],
    "appeal": 7,
    "conservation": 0,
    "reputation": 1
  },
  {
    "id": "505",
    "type": "animal",
    "name": "白头海雕",
    "latinName": "Haliaeetus leucocephalus",
    "cost": 23,
    "size": 4,
    "standardSize": 4,
    "rock": 0,
    "water": 1,
    "specialEnclosures": [
      {
        "type": "aviary",
        "size": 1
      }
    ],
    "tags": [
      "bird",
      "americas"
    ],
    "continents": [
      "americas"
    ],
    "requirements": [
      "animalsII"
    ],
    "abilities": [
      {
        "keyword": "DETERMINATION",
        "name": "决心",
        "value": null,
        "text": "当前行动结束后，立即再执行 1 次任意主行动。"
      }
    ],
    "appeal": 8,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "506",
    "type": "animal",
    "name": "王鹫",
    "latinName": "Sarcoramphus papa",
    "cost": 12,
    "size": 3,
    "standardSize": 3,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "aviary",
        "size": 1
      }
    ],
    "tags": [
      "bird",
      "americas"
    ],
    "continents": [
      "americas"
    ],
    "requirements": [
      "bird",
      "bird",
      "bird"
    ],
    "abilities": [
      {
        "keyword": "SCAVENGING",
        "name": "食腐",
        "value": 5,
        "text": "从弃牌堆洗混随机抽 5 张，选 1 张加入手牌。"
      }
    ],
    "appeal": 9,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "507",
    "type": "animal",
    "name": "大美洲鸵",
    "latinName": "Rhea americana",
    "cost": 12,
    "size": 2,
    "standardSize": 2,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "bird",
      "americas"
    ],
    "continents": [
      "americas"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "SPRINT",
        "name": "冲刺",
        "value": 1,
        "text": "从牌库抓取 1 张牌。"
      }
    ],
    "appeal": 5,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "508",
    "type": "animal",
    "name": "五彩金刚鹦鹉",
    "latinName": "Ara macao",
    "cost": 16,
    "size": 1,
    "standardSize": 1,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "bird",
      "americas"
    ],
    "continents": [
      "americas"
    ],
    "requirements": [
      "Partner Zoo"
    ],
    "abilities": [
      {
        "keyword": "POSTURING",
        "name": "炫耀",
        "value": 3,
        "text": "免费建造 1 座售货亭或休憩亭。"
      }
    ],
    "appeal": 4,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "509",
    "type": "animal",
    "name": "金雕",
    "latinName": "Aquila chrysaetos",
    "cost": 20,
    "size": 5,
    "standardSize": 5,
    "rock": 1,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "aviary",
        "size": 1
      }
    ],
    "tags": [
      "bird",
      "europe"
    ],
    "continents": [
      "europe"
    ],
    "requirements": [
      "animalsII"
    ],
    "abilities": [
      {
        "keyword": "DETERMINATION",
        "name": "决心",
        "value": null,
        "text": "当前行动结束后，立即再执行 1 次任意主行动。"
      }
    ],
    "appeal": 7,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "510",
    "type": "animal",
    "name": "白鹳",
    "latinName": "Ciconia ciconia",
    "cost": 9,
    "size": 4,
    "standardSize": 4,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "aviary",
        "size": 1
      }
    ],
    "tags": [
      "bird",
      "europe"
    ],
    "continents": [
      "europe"
    ],
    "requirements": [
      "europe"
    ],
    "abilities": [
      {
        "keyword": "MULTIPLIER_BUILDING",
        "name": "倍增·建造",
        "value": null,
        "text": "在「建造」行动牌上放置 1 枚倍增标记。"
      }
    ],
    "appeal": 4,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "511",
    "type": "animal",
    "name": "大红鹳",
    "latinName": "Phoenicopterus roseus",
    "cost": 16,
    "size": 3,
    "standardSize": 3,
    "rock": 0,
    "water": 1,
    "specialEnclosures": [],
    "tags": [
      "bird",
      "europe"
    ],
    "continents": [
      "europe"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "POSTURING",
        "name": "炫耀",
        "value": 1,
        "text": "免费建造 1 座售货亭或休憩亭。"
      }
    ],
    "appeal": 7,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "512",
    "type": "animal",
    "name": "雕鸮",
    "latinName": "Bubo bubo",
    "cost": 10,
    "size": 2,
    "standardSize": 2,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "bird",
      "europe"
    ],
    "continents": [
      "europe"
    ],
    "requirements": [
      "Partner Zoo"
    ],
    "abilities": [
      {
        "keyword": "PERCEPTION_4",
        "name": "洞察力 4",
        "value": null,
        "text": "从牌库抽 4 张牌，选留 2 张加入手牌，弃掉其余 2 张。"
      }
    ],
    "appeal": 4,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "513",
    "type": "animal",
    "name": "仓鸮",
    "latinName": "Tyto alba",
    "cost": 12,
    "size": 1,
    "standardSize": 1,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "bird",
      "europe"
    ],
    "continents": [
      "europe"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "PERCEPTION_4",
        "name": "洞察力 4",
        "value": null,
        "text": "从牌库抽 4 张牌，选留 2 张加入手牌，弃掉其余 2 张。"
      }
    ],
    "appeal": 3,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "514",
    "type": "animal",
    "name": "鸸鹋",
    "latinName": "Dromaius novaehollandiae",
    "cost": 22,
    "size": 5,
    "standardSize": 5,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "bird",
      "australia"
    ],
    "continents": [
      "australia"
    ],
    "requirements": [
      "australia",
      "australia"
    ],
    "abilities": [
      {
        "keyword": "PEACOCKING",
        "name": "开屏",
        "value": null,
        "text": "免费建造 1 座大型鸟舍（无需建造 II）。"
      }
    ],
    "appeal": 7,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "515",
    "type": "animal",
    "name": "澳大利亚鹈鹕",
    "latinName": "Pelecanus conspicillatus",
    "cost": 13,
    "size": 4,
    "standardSize": 4,
    "rock": 0,
    "water": 2,
    "specialEnclosures": [],
    "tags": [
      "bird",
      "australia"
    ],
    "continents": [
      "australia"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "ACTION_BUILDING",
        "name": "行动·建造",
        "value": null,
        "text": "行动结束后，立即执行 1 次「建造」行动。"
      }
    ],
    "appeal": 5,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "516",
    "type": "animal",
    "name": "单垂鹤鸵",
    "latinName": "Casuarius unappendiculatus",
    "cost": 12,
    "size": 3,
    "standardSize": 3,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "bird",
      "australia"
    ],
    "continents": [
      "australia"
    ],
    "requirements": [
      "Partner Zoo"
    ],
    "abilities": [
      {
        "keyword": "MULTIPLIER_BUILDING",
        "name": "倍增·建造",
        "value": null,
        "text": "在「建造」行动牌上放置 1 枚倍增标记。"
      }
    ],
    "appeal": 6,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "517",
    "type": "animal",
    "name": "笑翠鸟",
    "latinName": "Dacelo novaeguineae",
    "cost": 9,
    "size": 2,
    "standardSize": 2,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "bird",
      "australia"
    ],
    "continents": [
      "australia"
    ],
    "requirements": [
      "australia"
    ],
    "abilities": [
      {
        "keyword": "ICONIC_ANIMAL",
        "name": "标志性动物",
        "value": "australia",
        "text": "所有动物园每有 1 个 澳洲 图标，获得 1 点魅力（最多 8 点）。"
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "518",
    "type": "animal",
    "name": "小极乐鸟",
    "latinName": "Paradisaea minor",
    "cost": 15,
    "size": 1,
    "standardSize": 1,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [],
    "tags": [
      "bird",
      "australia"
    ],
    "continents": [
      "australia"
    ],
    "requirements": [],
    "abilities": [
      {
        "keyword": "POSTURING",
        "name": "炫耀",
        "value": 1,
        "text": "免费建造 1 座售货亭或休憩亭。"
      }
    ],
    "appeal": 5,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "519",
    "type": "animal",
    "name": "家山羊",
    "latinName": "Capra aegagrus hircus",
    "cost": 7,
    "size": 1,
    "standardSize": null,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "petting_zoo",
        "size": 1
      }
    ],
    "tags": [
      "pet"
    ],
    "continents": [],
    "requirements": [],
    "abilities": [
      {
        "keyword": "PETTING_ZOO_ANIMAL",
        "name": "宠物动物",
        "value": null,
        "text": "自家园区每有 1 个宠物图标（包含本牌），获得 3 点魅力。"
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "520",
    "type": "animal",
    "name": "绵羊",
    "latinName": "Ovis gmelini aries",
    "cost": 7,
    "size": 1,
    "standardSize": null,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "petting_zoo",
        "size": 1
      }
    ],
    "tags": [
      "pet"
    ],
    "continents": [],
    "requirements": [],
    "abilities": [
      {
        "keyword": "PETTING_ZOO_ANIMAL",
        "name": "宠物动物",
        "value": null,
        "text": "自家园区每有 1 个宠物图标（包含本牌），获得 3 点魅力。"
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "521",
    "type": "animal",
    "name": "马",
    "latinName": "Equus caballus",
    "cost": 7,
    "size": 1,
    "standardSize": null,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "petting_zoo",
        "size": 1
      }
    ],
    "tags": [
      "pet"
    ],
    "continents": [],
    "requirements": [],
    "abilities": [
      {
        "keyword": "PETTING_ZOO_ANIMAL",
        "name": "宠物动物",
        "value": null,
        "text": "自家园区每有 1 个宠物图标（包含本牌），获得 3 点魅力。"
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 1
  },
  {
    "id": "522",
    "type": "animal",
    "name": "驴",
    "latinName": "Equus asinus asinus",
    "cost": 7,
    "size": 1,
    "standardSize": null,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "petting_zoo",
        "size": 1
      }
    ],
    "tags": [
      "pet"
    ],
    "continents": [],
    "requirements": [],
    "abilities": [
      {
        "keyword": "INVENTIVE",
        "name": "创意",
        "value": null,
        "text": "获得 1 枚 X 标记。"
      },
      {
        "keyword": "PETTING_ZOO_ANIMAL",
        "name": "宠物动物",
        "value": null,
        "text": "自家园区每有 1 个宠物图标（包含本牌），获得 3 点魅力。"
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "523",
    "type": "animal",
    "name": "家兔",
    "latinName": "Oryctolagus cuniculus",
    "cost": 7,
    "size": 1,
    "standardSize": null,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "petting_zoo",
        "size": 1
      }
    ],
    "tags": [
      "pet"
    ],
    "continents": [],
    "requirements": [],
    "abilities": [
      {
        "keyword": "PETTING_ZOO_ANIMAL",
        "name": "宠物动物",
        "value": null,
        "text": "自家园区每有 1 个宠物图标（包含本牌），获得 3 点魅力。"
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "524",
    "type": "animal",
    "name": "曼加利察猪",
    "latinName": "Sus scrofa form. domestica",
    "cost": 7,
    "size": 1,
    "standardSize": null,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "petting_zoo",
        "size": 1
      }
    ],
    "tags": [
      "pet"
    ],
    "continents": [],
    "requirements": [],
    "abilities": [
      {
        "keyword": "DIGGING",
        "name": "挖掘",
        "value": 1,
        "text": "执行最多 1 次：弃掉展示区 1 张牌并补牌，或弃 1 张手牌抽 1 张牌。"
      },
      {
        "keyword": "PETTING_ZOO_ANIMAL",
        "name": "宠物动物",
        "value": null,
        "text": "自家园区每有 1 个宠物图标（包含本牌），获得 3 点魅力。"
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "525",
    "type": "animal",
    "name": "豚鼠",
    "latinName": "Cavia porcellus form. domestica",
    "cost": 7,
    "size": 1,
    "standardSize": null,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "petting_zoo",
        "size": 1
      }
    ],
    "tags": [
      "pet"
    ],
    "continents": [],
    "requirements": [],
    "abilities": [
      {
        "keyword": "PETTING_ZOO_ANIMAL",
        "name": "宠物动物",
        "value": null,
        "text": "自家园区每有 1 个宠物图标（包含本牌），获得 3 点魅力。"
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "526",
    "type": "animal",
    "name": "羊驼",
    "latinName": "Vicugna pacos",
    "cost": 7,
    "size": 1,
    "standardSize": null,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "petting_zoo",
        "size": 1
      }
    ],
    "tags": [
      "pet"
    ],
    "continents": [],
    "requirements": [],
    "abilities": [
      {
        "keyword": "PETTING_ZOO_ANIMAL",
        "name": "宠物动物",
        "value": null,
        "text": "自家园区每有 1 个宠物图标（包含本牌），获得 3 点魅力。"
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "527",
    "type": "animal",
    "name": "虹彩吸蜜鹦鹉",
    "latinName": "Trichoglossus haematodus",
    "cost": 7,
    "size": 1,
    "standardSize": null,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "petting_zoo",
        "size": 1
      }
    ],
    "tags": [
      "pet"
    ],
    "continents": [],
    "requirements": [],
    "abilities": [
      {
        "keyword": "PETTING_ZOO_ANIMAL",
        "name": "宠物动物",
        "value": null,
        "text": "自家园区每有 1 个宠物图标（包含本牌），获得 3 点魅力。"
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "528",
    "type": "animal",
    "name": "红颈袋鼠",
    "latinName": "Macropus rufogriseus",
    "cost": 7,
    "size": 1,
    "standardSize": null,
    "rock": 0,
    "water": 0,
    "specialEnclosures": [
      {
        "type": "petting_zoo",
        "size": 1
      }
    ],
    "tags": [
      "pet"
    ],
    "continents": [],
    "requirements": [],
    "abilities": [
      {
        "keyword": "POUCH",
        "name": "育儿袋",
        "value": 1,
        "text": "可将最多 1 张手牌压到本牌下方，每张获得 2 点魅力。"
      },
      {
        "keyword": "PETTING_ZOO_ANIMAL",
        "name": "宠物动物",
        "value": null,
        "text": "自家园区每有 1 个宠物图标（包含本牌），获得 3 点魅力。"
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  }
];

export const ARK_SPONSORS: ArkSponsorCardDef[] = [
  {
    "id": "201",
    "type": "sponsor",
    "name": "科学实验室",
    "level": 5,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [
      "science"
    ],
    "continents": [],
    "requirements": [
      "sponsorsII"
    ],
    "effects": [
      {
        "timing": "income",
        "text": "收入： 从牌库或声望范围内拿取 1 张卡牌。",
        "iconOnly": false
      },
      {
        "timing": "immediate",
        "text": "从牌库抽一张牌或者从声望范围内获得一张牌。",
        "iconOnly": true
      },
      {
        "timing": "endgame",
        "text": "3/6 个研究图标，获得 1 保护点 / 2 保护点 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "202",
    "type": "sponsor",
    "name": "发言人",
    "level": 5,
    "human": true,
    "rock": 0,
    "water": 0,
    "tags": [
      "science"
    ],
    "continents": [],
    "requirements": [
      "science"
    ],
    "effects": [
      {
        "timing": "passive",
        "text": "每次你在 你的动物园 中打出研究图标时，获得 1 声望 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "203",
    "type": "sponsor",
    "name": "兽医",
    "level": 4,
    "human": true,
    "rock": 0,
    "water": 0,
    "tags": [
      "science"
    ],
    "continents": [],
    "requirements": [],
    "effects": [
      {
        "timing": "passive",
        "text": "支持保护项目，仅需 强度 4 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "204",
    "type": "sponsor",
    "name": "科学博物馆",
    "level": 4,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [
      "science"
    ],
    "continents": [],
    "requirements": [
      "science",
      "science",
      "science",
      "science"
    ],
    "effects": [
      {
        "timing": "passive",
        "text": "每次你在 你的动物园 中打出研究图标时，获得 1 保护点 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "205",
    "type": "sponsor",
    "name": "大猩猩野外研究",
    "level": 3,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [
      "science"
    ],
    "continents": [],
    "requirements": [
      "science",
      "science",
      "science"
    ],
    "effects": [],
    "appeal": 0,
    "conservation": 1,
    "reputation": 2
  },
  {
    "id": "206",
    "type": "sponsor",
    "name": "医学突破",
    "level": 5,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [
      "science"
    ],
    "continents": [],
    "requirements": [
      "science",
      "science",
      "science",
      "science"
    ],
    "effects": [
      {
        "timing": "income",
        "text": "收入： 获得 1 保护点 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "207",
    "type": "sponsor",
    "name": "基础研究",
    "level": 4,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [
      "science"
    ],
    "continents": [],
    "requirements": [
      "sponsorsII",
      "appeal"
    ],
    "effects": [
      {
        "timing": "immediate",
        "text": "每有 2 个不同的大洲和/或动物类目图标，获得 1 保护点 。你以此方式每获得 1 保护点 , 每位其对方玩家获得 2 金 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0,
    "maxAppeal": 25
  },
  {
    "id": "208",
    "type": "sponsor",
    "name": "科学图书馆",
    "level": 4,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [
      "science"
    ],
    "continents": [],
    "requirements": [],
    "effects": [
      {
        "timing": "passive",
        "text": "每次 任何动物园 中打出研究图标时， 获得 2 金 。",
        "iconOnly": false
      },
      {
        "timing": "immediate",
        "text": "每有 1 个科研图标（含本牌）获得 1 点魅力。",
        "iconOnly": true
      },
      {
        "timing": "endgame",
        "text": "5 个不同的动物类目图标，获得 1 保护点 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "209",
    "type": "sponsor",
    "name": "技术研究所",
    "level": 5,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [
      "science"
    ],
    "continents": [],
    "requirements": [],
    "effects": [
      {
        "timing": "income",
        "text": "收入： 获得 1 枚 X 标记 标记。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "210",
    "type": "sponsor",
    "name": "美洲专家",
    "level": 4,
    "human": true,
    "rock": 0,
    "water": 0,
    "tags": [
      "americas"
    ],
    "continents": [
      "americas"
    ],
    "requirements": [],
    "effects": [
      {
        "timing": "passive",
        "text": "每次你在 你的动物园 中打出美洲图标时，你可以免费建造一个贩售亭。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "211",
    "type": "sponsor",
    "name": "欧洲专家",
    "level": 5,
    "human": true,
    "rock": 0,
    "water": 0,
    "tags": [
      "europe"
    ],
    "continents": [
      "europe"
    ],
    "requirements": [],
    "effects": [
      {
        "timing": "passive",
        "text": "每次你在 你的动物园 中打出欧洲图标时，你可以免费建造 1 个 1 格饲养区。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "212",
    "type": "sponsor",
    "name": "澳洲专家",
    "level": 5,
    "human": true,
    "rock": 0,
    "water": 0,
    "tags": [
      "australia"
    ],
    "continents": [
      "australia"
    ],
    "requirements": [],
    "effects": [
      {
        "timing": "passive",
        "text": "每次你在 你的动物园 中打出澳洲图标时，你可以从你的手牌中放置 1 张卡牌到本卡牌下方，以获得 2 魅力 (育儿袋 1)。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "213",
    "type": "sponsor",
    "name": "亚洲专家",
    "level": 5,
    "human": true,
    "rock": 0,
    "water": 0,
    "tags": [
      "asia"
    ],
    "continents": [
      "asia"
    ],
    "requirements": [],
    "effects": [
      {
        "timing": "passive",
        "text": "每次你在 你的动物园 中打出亚洲图标时，你可以免费建造 1 个休憩亭。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "214",
    "type": "sponsor",
    "name": "非洲专家",
    "level": 4,
    "human": true,
    "rock": 0,
    "water": 0,
    "tags": [
      "africa"
    ],
    "continents": [
      "africa"
    ],
    "requirements": [],
    "effects": [
      {
        "timing": "passive",
        "text": "每次你在 你的动物园 中打出非洲图标时，在你当前行动完成后，你可以将任意一张行动卡牌放置到 强度 1 (机灵)。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "215",
    "type": "sponsor",
    "name": "全球繁育计划",
    "level": 4,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [],
    "continents": [],
    "requirements": [
      "Partner Zoo",
      "Partner Zoo"
    ],
    "effects": [
      {
        "timing": "passive",
        "text": "打出本卡牌时，在本卡牌上放置 2 个玩家标记。当支持 基础 保护项目时，你可以弃除本卡牌上的 1 个标记(仅限 1 个)以代表任一图标。",
        "iconOnly": false
      },
      {
        "timing": "endgame",
        "text": "支持了 5 个保护项目，获得 1 保护点 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "216",
    "type": "sponsor",
    "name": "优秀的协调员",
    "level": 5,
    "human": true,
    "rock": 0,
    "water": 0,
    "tags": [],
    "continents": [],
    "requirements": [
      "sponsorsII"
    ],
    "effects": [
      {
        "timing": "immediate",
        "text": "雇佣 1 个协会事务员(呼唤)。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "217",
    "type": "sponsor",
    "name": "工程师",
    "level": 4,
    "human": true,
    "rock": 0,
    "water": 0,
    "tags": [],
    "continents": [],
    "requirements": [],
    "effects": [
      {
        "timing": "passive",
        "text": "每当你使用“建造”行动 建造卡 建造至少 1 个建筑时，你可以多建造 1 个相同类型 的建筑(特殊饲养区除外)，按正常费用支付。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "218",
    "type": "sponsor",
    "name": "育种计划",
    "level": 4,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [],
    "continents": [],
    "requirements": [
      "science",
      "science"
    ],
    "effects": [
      {
        "timing": "passive",
        "text": "打出本卡牌时，在本卡牌上放置 2 个玩家标记。当支持 基础 保护项目时，你可以弃除本卡牌上的 1 个标记(仅限 1 个)以代表任一图标。",
        "iconOnly": false
      },
      {
        "timing": "endgame",
        "text": "支持 5 个保护项目，获得 1 保护点 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "219",
    "type": "sponsor",
    "name": "综合研究员",
    "level": 5,
    "human": true,
    "rock": 0,
    "water": 0,
    "tags": [
      "science"
    ],
    "continents": [],
    "requirements": [
      "sponsorsII"
    ],
    "effects": [
      {
        "timing": "passive",
        "text": "你可以覆盖水域和岩石格。忽略所有水域和岩石的需求。",
        "iconOnly": false
      },
      {
        "timing": "immediate",
        "text": "每个水域和岩石的需求，获得 2 金 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "220",
    "type": "sponsor",
    "name": "联邦资助金",
    "level": 4,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [
      "science"
    ],
    "continents": [],
    "requirements": [],
    "effects": [
      {
        "timing": "income",
        "text": "收入： 获得 3 金 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "221",
    "type": "sponsor",
    "name": "考古学家",
    "level": 4,
    "human": true,
    "rock": 0,
    "water": 0,
    "tags": [
      "science"
    ],
    "continents": [],
    "requirements": [
      "science"
    ],
    "effects": [
      {
        "timing": "passive",
        "text": "每次你获得你动物园边界格的放置奖励时，你免费获得你动物园中另一个未覆盖的放置奖励。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "222",
    "type": "sponsor",
    "name": "发布专利",
    "level": 5,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [],
    "continents": [],
    "requirements": [
      "appeal"
    ],
    "effects": [
      {
        "timing": "immediate",
        "text": "你的动物园里每个研究图标，获得 1 保护点 (最多 3)。你以此方式每获得 1 保护点 ，每位其对方玩家获得 2 金 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0,
    "maxAppeal": 25
  },
  {
    "id": "223",
    "type": "sponsor",
    "name": "科研机构",
    "level": 3,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [
      "science",
      "science"
    ],
    "continents": [],
    "requirements": [],
    "effects": [],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "224",
    "type": "sponsor",
    "name": "迁徙记录",
    "level": 4,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [
      "science"
    ],
    "continents": [],
    "requirements": [
      "science"
    ],
    "effects": [
      {
        "timing": "passive",
        "text": "每当你支持 放归野外 的保护项目时，额外获得 1 保护点 。 你可以多次支持每一个 放归野外 的保护项目。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "225",
    "type": "sponsor",
    "name": "检疫实验室",
    "level": 3,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [
      "science"
    ],
    "continents": [],
    "requirements": [],
    "effects": [
      {
        "timing": "passive",
        "text": "毒液、缠绕、催眠 和 偷窃 的效果，对你无效。",
        "iconOnly": false
      },
      {
        "timing": "endgame",
        "text": "5 个不同的大洲图标，获得 1 保护点 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "226",
    "type": "sponsor",
    "name": "海外研究所",
    "level": 6,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [
      "science"
    ],
    "continents": [],
    "requirements": [],
    "effects": [
      {
        "timing": "endgame",
        "text": "5 个不同的大洲图标，获得 1 保护点 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 2
  },
  {
    "id": "227",
    "type": "sponsor",
    "name": "世界动物园协会特别任务",
    "level": 6,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [],
    "continents": [],
    "requirements": [
      "reputation"
    ],
    "effects": [
      {
        "timing": "immediate",
        "text": "选择并标记本卡牌上的 体型 2 或 体型 4 。从牌库中逐一展示卡牌，将第一张所选择类型的动物卡牌加入你的手牌，然后将其余的卡牌塞入牌库 底部 。",
        "iconOnly": false
      },
      {
        "timing": "passive",
        "text": "你不能再打出未放标记的类型。每当你打出小型或大型动物时，你获得 2 魅力 或 4 魅力 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0,
    "minReputation": 6
  },
  {
    "id": "228",
    "type": "sponsor",
    "name": "世界动物园协会小型动物计划",
    "level": 5,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [],
    "continents": [],
    "requirements": [
      "reputation"
    ],
    "effects": [
      {
        "timing": "passive",
        "text": "每次你在“动物”行动 动物卡 中， 仅仅 打出 小型动物 时，你可以从你的手牌中按正常费用再打出 1 个小型动物。随后，从展示区拿取 1 个小型动物(如果有)。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0,
    "minReputation": 3
  },
  {
    "id": "229",
    "type": "sponsor",
    "name": "小型动物专家",
    "level": 5,
    "human": true,
    "rock": 0,
    "water": 0,
    "tags": [],
    "continents": [],
    "requirements": [],
    "effects": [
      {
        "timing": "passive",
        "text": "你打出小型动物的费用减 3 金 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "230",
    "type": "sponsor",
    "name": "大型动物专家",
    "level": 4,
    "human": true,
    "rock": 0,
    "water": 0,
    "tags": [],
    "continents": [],
    "requirements": [],
    "effects": [
      {
        "timing": "passive",
        "text": "你打出大型动物的费用减 4 金 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "231",
    "type": "sponsor",
    "name": "灵长类资助计划",
    "level": 3,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [],
    "continents": [],
    "requirements": [
      "primate"
    ],
    "effects": [
      {
        "timing": "income",
        "text": "收入： 你的动物园里有 1/3/5 个灵长类图标，获得 3 金 / 6 金 / 9 金 。",
        "iconOnly": false
      },
      {
        "timing": "immediate",
        "text": "自家每有 1 个灵长类图标获得 1 点魅力。",
        "iconOnly": true
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "232",
    "type": "sponsor",
    "name": "爬行类资助计划",
    "level": 3,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [],
    "continents": [],
    "requirements": [
      "reptile"
    ],
    "effects": [
      {
        "timing": "income",
        "text": "收入： 你的动物园里有 1/3/5 个爬行类图标，获得 3 金 / 6 金 / 9 金 。",
        "iconOnly": false
      },
      {
        "timing": "immediate",
        "text": "自家每有 1 个爬行类图标获得 1 点魅力。",
        "iconOnly": true
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "233",
    "type": "sponsor",
    "name": "秃鹫资助计划",
    "level": 3,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [],
    "continents": [],
    "requirements": [
      "bird"
    ],
    "effects": [
      {
        "timing": "income",
        "text": "收入： 你的动物园里有 1/3/5 个鸟类图标，获得 3 金 / 6 金 / 9 金 。",
        "iconOnly": false
      },
      {
        "timing": "immediate",
        "text": "自家每有 1 个鸟类图标获得 1 点魅力。",
        "iconOnly": true
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "234",
    "type": "sponsor",
    "name": "狮子资助计划",
    "level": 3,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [],
    "continents": [],
    "requirements": [
      "predator"
    ],
    "effects": [
      {
        "timing": "income",
        "text": "收入： 你的动物园里有 1/3/5 个食肉类图标，获得 3 金 / 6 金 / 9 金 。",
        "iconOnly": false
      },
      {
        "timing": "immediate",
        "text": "自家每有 1 个食肉类图标获得 1 点魅力。",
        "iconOnly": true
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "235",
    "type": "sponsor",
    "name": "大象资助计划",
    "level": 3,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [],
    "continents": [],
    "requirements": [
      "herbivore"
    ],
    "effects": [
      {
        "timing": "income",
        "text": "收入： 你的动物园里有 1/3/5 个食草类图标，获得 3 金 / 6 金 / 9 金 。",
        "iconOnly": false
      },
      {
        "timing": "immediate",
        "text": "自家每有 1 个食草类图标获得 1 点魅力。",
        "iconOnly": true
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "236",
    "type": "sponsor",
    "name": "灵长类动物学家",
    "level": 4,
    "human": true,
    "rock": 0,
    "water": 0,
    "tags": [
      "primate"
    ],
    "continents": [],
    "requirements": [],
    "effects": [
      {
        "timing": "passive",
        "text": "每次 任何动物园 中打出灵长类图标时，获得 3 金 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "237",
    "type": "sponsor",
    "name": "爬行类动物学家",
    "level": 4,
    "human": true,
    "rock": 0,
    "water": 0,
    "tags": [
      "reptile"
    ],
    "continents": [],
    "requirements": [],
    "effects": [
      {
        "timing": "passive",
        "text": "每次 任何动物园 中打出爬行类图标时，获得 3 金 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "238",
    "type": "sponsor",
    "name": "鸟类学家",
    "level": 4,
    "human": true,
    "rock": 0,
    "water": 0,
    "tags": [
      "bird"
    ],
    "continents": [],
    "requirements": [],
    "effects": [
      {
        "timing": "passive",
        "text": "每次 任何动物园 中打出鸟类图标时，获得 3 金 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "239",
    "type": "sponsor",
    "name": "食肉动物专家",
    "level": 4,
    "human": true,
    "rock": 0,
    "water": 0,
    "tags": [
      "predator"
    ],
    "continents": [],
    "requirements": [],
    "effects": [
      {
        "timing": "passive",
        "text": "每次 任何动物园 中打出食肉类图标时，获得 3 金 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "240",
    "type": "sponsor",
    "name": "食草动物专家",
    "level": 4,
    "human": true,
    "rock": 0,
    "water": 0,
    "tags": [
      "herbivore"
    ],
    "continents": [],
    "requirements": [],
    "effects": [
      {
        "timing": "passive",
        "text": "每次 任何动物园 中打出食草类图标时，获得 3 金 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "241",
    "type": "sponsor",
    "name": "水文学家",
    "level": 5,
    "human": true,
    "rock": 0,
    "water": 1,
    "tags": [
      "water"
    ],
    "continents": [],
    "requirements": [],
    "effects": [
      {
        "timing": "passive",
        "text": "你每覆盖一个与水域相邻的六角格， 获得 1 金 。",
        "iconOnly": false
      },
      {
        "timing": "immediate",
        "text": "自家每有 1 个水域图标获得 1 点魅力。",
        "iconOnly": true
      },
      {
        "timing": "endgame",
        "text": "如果所有的水域格都已相连，获得 1 保护点 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "242",
    "type": "sponsor",
    "name": "地质学家",
    "level": 5,
    "human": true,
    "rock": 1,
    "water": 0,
    "tags": [
      "rock"
    ],
    "continents": [],
    "requirements": [],
    "effects": [
      {
        "timing": "passive",
        "text": "你每覆盖一个与岩石相邻的六角格， 获得 1 金 。",
        "iconOnly": false
      },
      {
        "timing": "immediate",
        "text": "自家每有 2 个岩石图标获得 3 点魅力。",
        "iconOnly": true
      },
      {
        "timing": "endgame",
        "text": "如果所有的岩石格都已相连，获得 1 保护点 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "243",
    "type": "sponsor",
    "name": "狐獴窝",
    "level": 5,
    "human": false,
    "rock": 1,
    "water": 0,
    "tags": [
      "herbivore"
    ],
    "continents": [],
    "requirements": [
      "reputation"
    ],
    "effects": [
      {
        "timing": "passive",
        "text": "每次你在 你的动物园 中打出食草类图标时，获得 2 魅力 。",
        "iconOnly": false
      },
      {
        "timing": "endgame",
        "text": "终局计分：若共有至少 6 个食草图标，获得 1 保护点。",
        "iconOnly": true
      },
      {
        "timing": "immediate",
        "text": "放置到至少相邻 1 个岩石格的位置。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0,
    "minReputation": 3,
    "building": {
      "size": 3,
      "rock": 1,
      "water": 0,
      "minBorder": 0,
      "needsAdjacency": true,
      "shape": [
        [
          0,
          0
        ],
        [
          1,
          -1
        ],
        [
          2,
          -1
        ]
      ]
    }
  },
  {
    "id": "244",
    "type": "sponsor",
    "name": "企鹅馆",
    "level": 5,
    "human": false,
    "rock": 0,
    "water": 1,
    "tags": [
      "bird"
    ],
    "continents": [],
    "requirements": [
      "reputation"
    ],
    "effects": [
      {
        "timing": "passive",
        "text": "每次你在 你的动物园 中打出鸟类图标时，获得 2 魅力 。",
        "iconOnly": false
      },
      {
        "timing": "endgame",
        "text": "终局计分：若共有至少 6 个鸟类图标，获得 1 保护点。",
        "iconOnly": true
      },
      {
        "timing": "immediate",
        "text": "放置到至少相邻 1 个水域格的位置。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0,
    "minReputation": 3,
    "building": {
      "size": 4,
      "rock": 0,
      "water": 1,
      "minBorder": 0,
      "needsAdjacency": true,
      "shape": [
        [
          0,
          0
        ],
        [
          -1,
          0
        ],
        [
          1,
          -1
        ],
        [
          1,
          0
        ]
      ]
    }
  },
  {
    "id": "245",
    "type": "sponsor",
    "name": "水族馆",
    "level": 5,
    "human": false,
    "rock": 0,
    "water": 2,
    "tags": [],
    "continents": [],
    "requirements": [
      "reputation"
    ],
    "effects": [
      {
        "timing": "passive",
        "text": "每次你在 你的动物园 中打出水域图标时，获得 2 魅力 。",
        "iconOnly": false
      },
      {
        "timing": "endgame",
        "text": "终局计分：若共有至少 6 个水域图标，获得 1 保护点。",
        "iconOnly": true
      },
      {
        "timing": "immediate",
        "text": "放置到至少相邻 2 个水域格的位置。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0,
    "minReputation": 3,
    "building": {
      "size": 4,
      "rock": 0,
      "water": 2,
      "minBorder": 0,
      "needsAdjacency": true,
      "shape": [
        [
          0,
          0
        ],
        [
          -1,
          1
        ],
        [
          1,
          0
        ],
        [
          1,
          1
        ]
      ]
    }
  },
  {
    "id": "246",
    "type": "sponsor",
    "name": "空中索道",
    "level": 6,
    "human": false,
    "rock": 2,
    "water": 0,
    "tags": [],
    "continents": [],
    "requirements": [],
    "effects": [
      {
        "timing": "passive",
        "text": "每次你在 你的动物园 中打出岩石图标时，获得 2 魅力 。",
        "iconOnly": false
      },
      {
        "timing": "endgame",
        "text": "终局计分：若共有至少 6 个岩石图标，获得 1 保护点。",
        "iconOnly": true
      },
      {
        "timing": "immediate",
        "text": "放置到至少相邻 2 个岩石格的位置。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0,
    "building": {
      "size": 4,
      "rock": 2,
      "water": 0,
      "minBorder": 0,
      "needsAdjacency": true,
      "shape": [
        [
          0,
          0
        ],
        [
          1,
          -1
        ],
        [
          2,
          -2
        ],
        [
          3,
          -3
        ]
      ]
    }
  },
  {
    "id": "247",
    "type": "sponsor",
    "name": "狒狒栖息岩",
    "level": 6,
    "human": false,
    "rock": 1,
    "water": 0,
    "tags": [
      "primate"
    ],
    "continents": [],
    "requirements": [],
    "effects": [
      {
        "timing": "passive",
        "text": "每次你在 你的动物园 中打出灵长类图标时，获得 2 魅力 。",
        "iconOnly": false
      },
      {
        "timing": "endgame",
        "text": "终局计分：若共有至少 6 个灵长图标，获得 1 保护点。",
        "iconOnly": true
      },
      {
        "timing": "immediate",
        "text": "放置到至少相邻 1 个岩石格的位置。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0,
    "building": {
      "size": 4,
      "rock": 1,
      "water": 0,
      "minBorder": 0,
      "needsAdjacency": true,
      "shape": [
        [
          0,
          0
        ],
        [
          -1,
          0
        ],
        [
          1,
          0
        ],
        [
          0,
          1
        ]
      ]
    }
  },
  {
    "id": "248",
    "type": "sponsor",
    "name": "猕猴园",
    "level": 5,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [
      "primate"
    ],
    "continents": [],
    "requirements": [],
    "effects": [
      {
        "timing": "passive",
        "text": "每次你在 你的动物园 中打出灵长类图标时，获得 1 个 X 标记 标记。",
        "iconOnly": false
      },
      {
        "timing": "immediate",
        "text": "立即在地图放置这座 4 格独特建筑。",
        "iconOnly": true
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0,
    "building": {
      "size": 4,
      "rock": 0,
      "water": 0,
      "minBorder": 0,
      "needsAdjacency": true,
      "shape": [
        [
          0,
          0
        ],
        [
          -1,
          0
        ],
        [
          -2,
          1
        ],
        [
          1,
          0
        ]
      ]
    }
  },
  {
    "id": "249",
    "type": "sponsor",
    "name": "猫头鹰棚屋",
    "level": 6,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [
      "bird"
    ],
    "continents": [],
    "requirements": [],
    "effects": [
      {
        "timing": "passive",
        "text": "每次你在 你的动物园 中打出鸟类图标时，从牌库中抓取 2 张卡牌。保留 1 张并弃除另一张(洞察力 2)。",
        "iconOnly": false
      },
      {
        "timing": "immediate",
        "text": "立即在地图放置这座 3 格独特建筑。",
        "iconOnly": true
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0,
    "building": {
      "size": 3,
      "rock": 0,
      "water": 0,
      "minBorder": 0,
      "needsAdjacency": true,
      "shape": [
        [
          0,
          0
        ],
        [
          -1,
          0
        ],
        [
          1,
          0
        ]
      ]
    }
  },
  {
    "id": "250",
    "type": "sponsor",
    "name": "海龟水族箱",
    "level": 5,
    "human": false,
    "rock": 0,
    "water": 1,
    "tags": [
      "reptile"
    ],
    "continents": [],
    "requirements": [],
    "effects": [
      {
        "timing": "passive",
        "text": "每次你在 你的动物园 中打出爬行类图标时，你可以从你的手牌中卖出最多 2 张卡牌，每张卡牌 4 金 (日光浴 2)。",
        "iconOnly": false
      },
      {
        "timing": "immediate",
        "text": "立即在地图放置这座 4 格独特建筑。",
        "iconOnly": true
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0,
    "building": {
      "size": 4,
      "rock": 0,
      "water": 1,
      "minBorder": 0,
      "needsAdjacency": true,
      "shape": [
        [
          0,
          0
        ],
        [
          -1,
          0
        ],
        [
          1,
          -1
        ],
        [
          0,
          1
        ]
      ]
    }
  },
  {
    "id": "251",
    "type": "sponsor",
    "name": "北极熊展",
    "level": 5,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [
      "bear",
      "predator"
    ],
    "continents": [],
    "requirements": [],
    "effects": [
      {
        "timing": "passive",
        "text": "每次 任何动物园 中打出熊类图标时，获得 2 魅力 。",
        "iconOnly": false
      },
      {
        "timing": "immediate",
        "text": "放置到至少相邻 1 个水域格的位置。",
        "iconOnly": true
      },
      {
        "timing": "endgame",
        "text": "终局计分：若共有 3 / 6 个熊类图标，获得 1 / 2 保护点。",
        "iconOnly": true
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0,
    "building": {
      "size": 4,
      "rock": 0,
      "water": 0,
      "minBorder": 0,
      "needsAdjacency": true,
      "shape": [
        [
          0,
          0
        ],
        [
          -1,
          1
        ],
        [
          1,
          0
        ],
        [
          2,
          -1
        ]
      ]
    }
  },
  {
    "id": "252",
    "type": "sponsor",
    "name": "斑鬣狗围场",
    "level": 5,
    "human": false,
    "rock": 1,
    "water": 0,
    "tags": [
      "predator"
    ],
    "continents": [],
    "requirements": [],
    "effects": [
      {
        "timing": "passive",
        "text": "每次你在 你的动物园 中打出食肉类图标时，展示牌库顶端的X张卡牌。将 1 张动物卡牌加入你的手牌。弃除其余的卡牌。(X=你动物园里食肉类图标的数量)(狩猎X)。",
        "iconOnly": false
      },
      {
        "timing": "immediate",
        "text": "立即在地图放置这座 4 格独特建筑。",
        "iconOnly": true
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0,
    "building": {
      "size": 4,
      "rock": 1,
      "water": 0,
      "minBorder": 0,
      "needsAdjacency": true,
      "shape": [
        [
          0,
          0
        ],
        [
          -1,
          0
        ],
        [
          1,
          -1
        ],
        [
          2,
          -2
        ]
      ]
    }
  },
  {
    "id": "253",
    "type": "sponsor",
    "name": "霍加狓棚厩",
    "level": 6,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [
      "herbivore"
    ],
    "continents": [],
    "requirements": [],
    "effects": [
      {
        "timing": "passive",
        "text": "打出本卡牌时，在本卡牌上放置 3 个玩家标记 。每次你在 你的动物园 中打出食草类图标时，你可以移除本卡牌上的 1 个标记并支付 X 金 ，以打出一张赞助商卡牌( X 金 = 强度 X )。",
        "iconOnly": false
      },
      {
        "timing": "immediate",
        "text": "立即在地图放置这座 4 格独特建筑。",
        "iconOnly": true
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0,
    "building": {
      "size": 4,
      "rock": 0,
      "water": 0,
      "minBorder": 0,
      "needsAdjacency": true,
      "shape": [
        [
          0,
          0
        ],
        [
          -1,
          1
        ],
        [
          -2,
          1
        ],
        [
          1,
          0
        ]
      ]
    }
  },
  {
    "id": "254",
    "type": "sponsor",
    "name": "动物园课外学校",
    "level": 5,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [],
    "continents": [],
    "requirements": [],
    "effects": [
      {
        "timing": "immediate",
        "text": "放置到至少 2 个边界格的位置。从牌库或声望范围内拿取 1 张卡牌。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 1,
    "reputation": 1,
    "building": {
      "size": 3,
      "rock": 0,
      "water": 0,
      "minBorder": 2,
      "needsAdjacency": true,
      "shape": [
        [
          0,
          0
        ],
        [
          -1,
          0
        ],
        [
          1,
          -1
        ]
      ]
    }
  },
  {
    "id": "255",
    "type": "sponsor",
    "name": "儿童游乐园",
    "level": 3,
    "human": false,
    "rock": 1,
    "water": 0,
    "tags": [],
    "continents": [],
    "requirements": [],
    "effects": [
      {
        "timing": "immediate",
        "text": "放置到至少相邻 1 个岩石格的位置。",
        "iconOnly": false
      }
    ],
    "appeal": 4,
    "conservation": 0,
    "reputation": 0,
    "building": {
      "size": 2,
      "rock": 1,
      "water": 0,
      "minBorder": 0,
      "needsAdjacency": true,
      "shape": [
        [
          0,
          0
        ],
        [
          1,
          0
        ]
      ]
    }
  },
  {
    "id": "256",
    "type": "sponsor",
    "name": "水上乐园",
    "level": 3,
    "human": false,
    "rock": 0,
    "water": 1,
    "tags": [],
    "continents": [],
    "requirements": [],
    "effects": [
      {
        "timing": "immediate",
        "text": "放置到至少相邻 1 个水域格的位置。",
        "iconOnly": false
      }
    ],
    "appeal": 4,
    "conservation": 0,
    "reputation": 0,
    "building": {
      "size": 2,
      "rock": 0,
      "water": 1,
      "minBorder": 0,
      "needsAdjacency": true,
      "shape": [
        [
          0,
          0
        ],
        [
          1,
          0
        ]
      ]
    }
  },
  {
    "id": "257",
    "type": "sponsor",
    "name": "园区边门",
    "level": 3,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [],
    "continents": [],
    "requirements": [],
    "effects": [
      {
        "timing": "immediate",
        "text": "放置到 2 个边界格的位置。不必与其对方建筑相邻。",
        "iconOnly": false
      },
      {
        "timing": "income",
        "text": "收入： 每个相邻“园区边门”的建筑(闲置的标准饲养区除外)，获得 2 金 。",
        "iconOnly": false
      },
      {
        "timing": "endgame",
        "text": "如果地图被全部覆盖，则获得 5 魅力 。",
        "iconOnly": true
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0,
    "building": {
      "size": 2,
      "rock": 0,
      "water": 0,
      "minBorder": 2,
      "needsAdjacency": false,
      "shape": [
        [
          0,
          0
        ],
        [
          1,
          0
        ]
      ]
    }
  },
  {
    "id": "258",
    "type": "sponsor",
    "name": "本地海鸟",
    "level": 5,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [
      "bird"
    ],
    "continents": [],
    "requirements": [
      "appeal"
    ],
    "effects": [
      {
        "timing": "immediate",
        "text": "每个相连的水域格，获得 1 魅力 。",
        "iconOnly": false
      },
      {
        "timing": "endgame",
        "text": "每 2 个孤立的水域格，获得 1 保护点 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0,
    "maxAppeal": 25
  },
  {
    "id": "259",
    "type": "sponsor",
    "name": "本地蜥蜴",
    "level": 5,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [
      "reptile"
    ],
    "continents": [],
    "requirements": [
      "appeal"
    ],
    "effects": [
      {
        "timing": "immediate",
        "text": "每个相连的岩石格，获得 1 魅力 。",
        "iconOnly": false
      },
      {
        "timing": "endgame",
        "text": "每 2 个孤立的岩石格，获得 1 保护点 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0,
    "maxAppeal": 25
  },
  {
    "id": "260",
    "type": "sponsor",
    "name": "本地农牧动物",
    "level": 5,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [
      "herbivore"
    ],
    "continents": [],
    "requirements": [
      "appeal"
    ],
    "effects": [
      {
        "timing": "immediate",
        "text": "每个相连的没有建筑的边界格，获得 1 魅力 。",
        "iconOnly": false
      },
      {
        "timing": "endgame",
        "text": "每一组由 6 个没有建筑的可建造六角格连成的区域，获得 1 保护点 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0,
    "maxAppeal": 25
  },
  {
    "id": "261",
    "type": "sponsor",
    "name": "导游学校参观",
    "level": 3,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [],
    "continents": [],
    "requirements": [],
    "effects": [
      {
        "timing": "endgame",
        "text": "5 个不同的动物类目图标，获得 1 保护点 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "262",
    "type": "sponsor",
    "name": "探险家",
    "level": 5,
    "human": true,
    "rock": 0,
    "water": 0,
    "tags": [],
    "continents": [],
    "requirements": [
      "sponsorsII"
    ],
    "effects": [
      {
        "timing": "passive",
        "text": "每次你获得还未在 你动物园 里出现的大洲或动物类目图标时，获得 1 魅力 和 2 金 。",
        "iconOnly": false
      },
      {
        "timing": "immediate",
        "text": "你的动物园里每个不同的大洲和动物类目图标，获得 2 金 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0
  },
  {
    "id": "263",
    "type": "sponsor",
    "name": "世界动物园协会大型动物计划",
    "level": 5,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [],
    "continents": [],
    "requirements": [
      "sponsorsII",
      "reputation"
    ],
    "effects": [
      {
        "timing": "passive",
        "text": "如果你打出大型动物，你可以忽略 1 个由你选择的条件。",
        "iconOnly": false
      },
      {
        "timing": "immediate",
        "text": "你可以免费放置 1 个 5 格饲养区。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0,
    "minReputation": 6
  },
  {
    "id": "264",
    "type": "sponsor",
    "name": "自由放养的新世界猴",
    "level": 5,
    "human": false,
    "rock": 0,
    "water": 0,
    "tags": [
      "primate"
    ],
    "continents": [],
    "requirements": [
      "appeal"
    ],
    "effects": [
      {
        "timing": "immediate",
        "text": "每个相连的具有放置奖励的六角格， 获得 1 魅力 。",
        "iconOnly": false
      },
      {
        "timing": "endgame",
        "text": "每 2 个孤立的具有放置奖励的六角格， 获得 1 保护点 。",
        "iconOnly": false
      }
    ],
    "appeal": 0,
    "conservation": 0,
    "reputation": 0,
    "maxAppeal": 25
  }
];

export const ARK_PROJECTS: ArkProjectCardDef[] = [
  {
    "id": "101",
    "type": "project",
    "name": "物种多元化",
    "category": "base",
    "icon": "all-animals",
    "slots": [
      {
        "position": 1,
        "required": 5,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 5
          }
        ]
      },
      {
        "position": 2,
        "required": 4,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 3
          }
        ]
      },
      {
        "position": 3,
        "required": 3,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 2
          }
        ]
      }
    ],
    "playBonus": [],
    "text": "按园区内不同种类的动物类目图标数量支持（最高需 5 种）。"
  },
  {
    "id": "102",
    "type": "project",
    "name": "起源地多元化",
    "category": "base",
    "icon": "all-continents",
    "slots": [
      {
        "position": 1,
        "required": 5,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 5
          }
        ]
      },
      {
        "position": 2,
        "required": 4,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 3
          }
        ]
      },
      {
        "position": 3,
        "required": 3,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 2
          }
        ]
      }
    ],
    "playBonus": [],
    "text": "按园区内不同大洲的来源图标数量支持（最高需 5 大洲）。"
  },
  {
    "id": "103",
    "type": "project",
    "name": "非洲",
    "category": "base",
    "icon": "africa",
    "slots": [
      {
        "position": 1,
        "required": 5,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 5
          }
        ]
      },
      {
        "position": 2,
        "required": 4,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 3
          }
        ]
      },
      {
        "position": 3,
        "required": 2,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 2
          }
        ]
      }
    ],
    "playBonus": [],
    "text": "按园区内 非洲 图标的总数量支持。"
  },
  {
    "id": "104",
    "type": "project",
    "name": "美洲",
    "category": "base",
    "icon": "americas",
    "slots": [
      {
        "position": 1,
        "required": 5,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 5
          }
        ]
      },
      {
        "position": 2,
        "required": 4,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 3
          }
        ]
      },
      {
        "position": 3,
        "required": 2,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 2
          }
        ]
      }
    ],
    "playBonus": [],
    "text": "按园区内 美洲 图标的总数量支持。"
  },
  {
    "id": "105",
    "type": "project",
    "name": "澳洲",
    "category": "base",
    "icon": "australia",
    "slots": [
      {
        "position": 1,
        "required": 5,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 5
          }
        ]
      },
      {
        "position": 2,
        "required": 4,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 4
          }
        ]
      },
      {
        "position": 3,
        "required": 2,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 2
          }
        ]
      }
    ],
    "playBonus": [],
    "text": "按园区内 澳洲 图标的总数量支持。"
  },
  {
    "id": "106",
    "type": "project",
    "name": "亚洲",
    "category": "base",
    "icon": "asia",
    "slots": [
      {
        "position": 1,
        "required": 5,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 5
          }
        ]
      },
      {
        "position": 2,
        "required": 4,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 3
          }
        ]
      },
      {
        "position": 3,
        "required": 2,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 2
          }
        ]
      }
    ],
    "playBonus": [],
    "text": "按园区内 亚洲 图标的总数量支持。"
  },
  {
    "id": "107",
    "type": "project",
    "name": "欧洲",
    "category": "base",
    "icon": "europe",
    "slots": [
      {
        "position": 1,
        "required": 5,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 5
          }
        ]
      },
      {
        "position": 2,
        "required": 4,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 4
          }
        ]
      },
      {
        "position": 3,
        "required": 2,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 2
          }
        ]
      }
    ],
    "playBonus": [],
    "text": "按园区内 欧洲 图标的总数量支持。"
  },
  {
    "id": "108",
    "type": "project",
    "name": "灵长类",
    "category": "base",
    "icon": "primate",
    "slots": [
      {
        "position": 1,
        "required": 5,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 5
          }
        ]
      },
      {
        "position": 2,
        "required": 4,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 4
          }
        ]
      },
      {
        "position": 3,
        "required": 2,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 2
          }
        ]
      }
    ],
    "playBonus": [],
    "text": "按园区内 灵长 图标的总数量支持。"
  },
  {
    "id": "109",
    "type": "project",
    "name": "爬行类",
    "category": "base",
    "icon": "reptile",
    "slots": [
      {
        "position": 1,
        "required": 5,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 5
          }
        ]
      },
      {
        "position": 2,
        "required": 4,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 4
          }
        ]
      },
      {
        "position": 3,
        "required": 2,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 2
          }
        ]
      }
    ],
    "playBonus": [],
    "text": "按园区内 爬行 图标的总数量支持。"
  },
  {
    "id": "110",
    "type": "project",
    "name": "食肉类",
    "category": "base",
    "icon": "predator",
    "slots": [
      {
        "position": 1,
        "required": 5,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 5
          }
        ]
      },
      {
        "position": 2,
        "required": 4,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 4
          }
        ]
      },
      {
        "position": 3,
        "required": 2,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 2
          }
        ]
      }
    ],
    "playBonus": [],
    "text": "按园区内 食肉 图标的总数量支持。"
  },
  {
    "id": "111",
    "type": "project",
    "name": "食草类",
    "category": "base",
    "icon": "herbivore",
    "slots": [
      {
        "position": 1,
        "required": 5,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 5
          }
        ]
      },
      {
        "position": 2,
        "required": 4,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 4
          }
        ]
      },
      {
        "position": 3,
        "required": 2,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 2
          }
        ]
      }
    ],
    "playBonus": [],
    "text": "按园区内 草食 图标的总数量支持。"
  },
  {
    "id": "112",
    "type": "project",
    "name": "鸟类",
    "category": "base",
    "icon": "bird",
    "slots": [
      {
        "position": 1,
        "required": 5,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 5
          }
        ]
      },
      {
        "position": 2,
        "required": 4,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 4
          }
        ]
      },
      {
        "position": 3,
        "required": 2,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 2
          }
        ]
      }
    ],
    "playBonus": [],
    "text": "按园区内 鸟类 图标的总数量支持。"
  },
  {
    "id": "113",
    "type": "project",
    "name": "巴伐利亚森林国家公园",
    "category": "release",
    "icon": "europe",
    "slots": [
      {
        "position": 1,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 5
          }
        ],
        "animalSize": {
          "min": 4
        }
      },
      {
        "position": 2,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 4
          }
        ],
        "animalSize": {
          "min": 3,
          "max": 3
        }
      },
      {
        "position": 3,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 3
          }
        ],
        "animalSize": {
          "max": 2
        }
      }
    ],
    "playBonus": [],
    "text": "将自家 1 只满足体型的 欧洲 动物放归野外（立即获得 1 点声望，移除该动物魅力与图标并腾空围栏）。"
  },
  {
    "id": "114",
    "type": "project",
    "name": "优胜美地国家公园",
    "category": "release",
    "icon": "americas",
    "slots": [
      {
        "position": 1,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 5
          }
        ],
        "animalSize": {
          "min": 4
        }
      },
      {
        "position": 2,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 4
          }
        ],
        "animalSize": {
          "min": 3,
          "max": 3
        }
      },
      {
        "position": 3,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 3
          }
        ],
        "animalSize": {
          "max": 2
        }
      }
    ],
    "playBonus": [],
    "text": "将自家 1 只满足体型的 美洲 动物放归野外（立即获得 1 点声望，移除该动物魅力与图标并腾空围栏）。"
  },
  {
    "id": "115",
    "type": "project",
    "name": "安通国家公园",
    "category": "release",
    "icon": "asia",
    "slots": [
      {
        "position": 1,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 5
          }
        ],
        "animalSize": {
          "min": 4
        }
      },
      {
        "position": 2,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 4
          }
        ],
        "animalSize": {
          "min": 3,
          "max": 3
        }
      },
      {
        "position": 3,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 3
          }
        ],
        "animalSize": {
          "max": 2
        }
      }
    ],
    "playBonus": [],
    "text": "将自家 1 只满足体型的 亚洲 动物放归野外（立即获得 1 点声望，移除该动物魅力与图标并腾空围栏）。"
  },
  {
    "id": "116",
    "type": "project",
    "name": "塞伦盖蒂国家公园",
    "category": "release",
    "icon": "africa",
    "slots": [
      {
        "position": 1,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 5
          }
        ],
        "animalSize": {
          "min": 4
        }
      },
      {
        "position": 2,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 4
          }
        ],
        "animalSize": {
          "min": 3,
          "max": 3
        }
      },
      {
        "position": 3,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 3
          }
        ],
        "animalSize": {
          "max": 2
        }
      }
    ],
    "playBonus": [],
    "text": "将自家 1 只满足体型的 非洲 动物放归野外（立即获得 1 点声望，移除该动物魅力与图标并腾空围栏）。"
  },
  {
    "id": "117",
    "type": "project",
    "name": "蓝山国家公园",
    "category": "release",
    "icon": "australia",
    "slots": [
      {
        "position": 1,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 5
          }
        ],
        "animalSize": {
          "min": 4
        }
      },
      {
        "position": 2,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 4
          }
        ],
        "animalSize": {
          "min": 3,
          "max": 3
        }
      },
      {
        "position": 3,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 3
          }
        ],
        "animalSize": {
          "max": 2
        }
      }
    ],
    "playBonus": [],
    "text": "将自家 1 只满足体型的 澳洲 动物放归野外（立即获得 1 点声望，移除该动物魅力与图标并腾空围栏）。"
  },
  {
    "id": "118",
    "type": "project",
    "name": "热带大草原",
    "category": "release",
    "icon": "predator",
    "slots": [
      {
        "position": 1,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 5
          }
        ],
        "animalSize": {
          "min": 4
        }
      },
      {
        "position": 2,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 4
          }
        ],
        "animalSize": {
          "min": 3,
          "max": 3
        }
      },
      {
        "position": 3,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 3
          }
        ],
        "animalSize": {
          "max": 2
        }
      }
    ],
    "playBonus": [],
    "text": "将自家 1 只满足体型的 食肉 动物放归野外（立即获得 1 点声望，移除该动物魅力与图标并腾空围栏）。"
  },
  {
    "id": "119",
    "type": "project",
    "name": "低矮山脉",
    "category": "release",
    "icon": "bird",
    "slots": [
      {
        "position": 1,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 5
          }
        ],
        "animalSize": {
          "min": 4
        }
      },
      {
        "position": 2,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 4
          }
        ],
        "animalSize": {
          "min": 3,
          "max": 3
        }
      },
      {
        "position": 3,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 3
          }
        ],
        "animalSize": {
          "max": 2
        }
      }
    ],
    "playBonus": [],
    "text": "将自家 1 只满足体型的 鸟类 动物放归野外（立即获得 1 点声望，移除该动物魅力与图标并腾空围栏）。"
  },
  {
    "id": "120",
    "type": "project",
    "name": "竹林",
    "category": "release",
    "icon": "herbivore",
    "slots": [
      {
        "position": 1,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 5
          }
        ],
        "animalSize": {
          "min": 4
        }
      },
      {
        "position": 2,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 4
          }
        ],
        "animalSize": {
          "min": 3,
          "max": 3
        }
      },
      {
        "position": 3,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 3
          }
        ],
        "animalSize": {
          "max": 2
        }
      }
    ],
    "playBonus": [],
    "text": "将自家 1 只满足体型的 草食 动物放归野外（立即获得 1 点声望，移除该动物魅力与图标并腾空围栏）。"
  },
  {
    "id": "121",
    "type": "project",
    "name": "海蚀洞",
    "category": "release",
    "icon": "reptile",
    "slots": [
      {
        "position": 1,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 5
          }
        ],
        "animalSize": {
          "min": 4
        }
      },
      {
        "position": 2,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 4
          }
        ],
        "animalSize": {
          "min": 3,
          "max": 3
        }
      },
      {
        "position": 3,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 3
          }
        ],
        "animalSize": {
          "max": 2
        }
      }
    ],
    "playBonus": [],
    "text": "将自家 1 只满足体型的 爬行 动物放归野外（立即获得 1 点声望，移除该动物魅力与图标并腾空围栏）。"
  },
  {
    "id": "122",
    "type": "project",
    "name": "丛林",
    "category": "release",
    "icon": "primate",
    "slots": [
      {
        "position": 1,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 5
          }
        ],
        "animalSize": {
          "min": 4
        }
      },
      {
        "position": 2,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 4
          }
        ],
        "animalSize": {
          "min": 3,
          "max": 3
        }
      },
      {
        "position": 3,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 3
          }
        ],
        "animalSize": {
          "max": 2
        }
      }
    ],
    "playBonus": [],
    "text": "将自家 1 只满足体型的 灵长 动物放归野外（立即获得 1 点声望，移除该动物魅力与图标并腾空围栏）。"
  },
  {
    "id": "123",
    "type": "project",
    "name": "鸟类动物繁育计划",
    "category": "breed",
    "icon": "bird",
    "slots": [
      {
        "position": 1,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 2
          },
          {
            "reward": "reputation",
            "amount": 2
          }
        ]
      },
      {
        "position": 2,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 1
          },
          {
            "reward": "reputation",
            "amount": 2
          }
        ]
      },
      {
        "position": 3,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 2
          }
        ]
      }
    ],
    "playBonus": [],
    "text": "需在园区拥有至少 1 只含 鸟类 图标的动物，且已结交该动物大洲的友好动物园。"
  },
  {
    "id": "124",
    "type": "project",
    "name": "食肉类动物繁育计划",
    "category": "breed",
    "icon": "predator",
    "slots": [
      {
        "position": 1,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 2
          },
          {
            "reward": "reputation",
            "amount": 2
          }
        ]
      },
      {
        "position": 2,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 1
          },
          {
            "reward": "reputation",
            "amount": 2
          }
        ]
      },
      {
        "position": 3,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 2
          }
        ]
      }
    ],
    "playBonus": [],
    "text": "需在园区拥有至少 1 只含 食肉 图标的动物，且已结交该动物大洲的友好动物园。"
  },
  {
    "id": "125",
    "type": "project",
    "name": "爬行类动物繁育计划",
    "category": "breed",
    "icon": "reptile",
    "slots": [
      {
        "position": 1,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 2
          },
          {
            "reward": "reputation",
            "amount": 2
          }
        ]
      },
      {
        "position": 2,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 1
          },
          {
            "reward": "reputation",
            "amount": 2
          }
        ]
      },
      {
        "position": 3,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 2
          }
        ]
      }
    ],
    "playBonus": [],
    "text": "需在园区拥有至少 1 只含 爬行 图标的动物，且已结交该动物大洲的友好动物园。"
  },
  {
    "id": "126",
    "type": "project",
    "name": "食草类动物繁育计划",
    "category": "breed",
    "icon": "herbivore",
    "slots": [
      {
        "position": 1,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 2
          },
          {
            "reward": "reputation",
            "amount": 2
          }
        ]
      },
      {
        "position": 2,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 1
          },
          {
            "reward": "reputation",
            "amount": 2
          }
        ]
      },
      {
        "position": 3,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 2
          }
        ]
      }
    ],
    "playBonus": [],
    "text": "需在园区拥有至少 1 只含 草食 图标的动物，且已结交该动物大洲的友好动物园。"
  },
  {
    "id": "127",
    "type": "project",
    "name": "灵长类动物繁育计划",
    "category": "breed",
    "icon": "primate",
    "slots": [
      {
        "position": 1,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 2
          },
          {
            "reward": "reputation",
            "amount": 2
          }
        ]
      },
      {
        "position": 2,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 1
          },
          {
            "reward": "reputation",
            "amount": 2
          }
        ]
      },
      {
        "position": 3,
        "required": null,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 2
          }
        ]
      }
    ],
    "playBonus": [],
    "text": "需在园区拥有至少 1 只含 灵长 图标的动物，且已结交该动物大洲的友好动物园。"
  },
  {
    "id": "128",
    "type": "project",
    "name": "水生态",
    "category": "normal",
    "icon": "water",
    "slots": [
      {
        "position": 1,
        "required": 5,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 4
          }
        ]
      },
      {
        "position": 2,
        "required": 4,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 3
          }
        ]
      },
      {
        "position": 3,
        "required": 2,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 2
          }
        ]
      }
    ],
    "playBonus": [],
    "text": "按园区内 水域 图标的总数量支持。"
  },
  {
    "id": "129",
    "type": "project",
    "name": "地质学",
    "category": "normal",
    "icon": "rock",
    "slots": [
      {
        "position": 1,
        "required": 5,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 4
          }
        ]
      },
      {
        "position": 2,
        "required": 4,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 3
          }
        ]
      },
      {
        "position": 3,
        "required": 2,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 2
          }
        ]
      }
    ],
    "playBonus": [],
    "text": "按园区内 岩石 图标的总数量支持。"
  },
  {
    "id": "130",
    "type": "project",
    "name": "小型动物",
    "category": "normal",
    "icon": "animal-size-2",
    "slots": [
      {
        "position": 1,
        "required": 8,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 4
          }
        ]
      },
      {
        "position": 2,
        "required": 5,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 3
          }
        ]
      },
      {
        "position": 3,
        "required": 2,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 2
          }
        ]
      }
    ],
    "playBonus": [],
    "text": "按园区内小型动物（体型 ≤2）的数量支持。"
  },
  {
    "id": "131",
    "type": "project",
    "name": "大型动物",
    "category": "normal",
    "icon": "animal-size-4",
    "slots": [
      {
        "position": 1,
        "required": 4,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 4
          }
        ]
      },
      {
        "position": 2,
        "required": 3,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 3
          }
        ]
      },
      {
        "position": 3,
        "required": 2,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 2
          }
        ]
      }
    ],
    "playBonus": [],
    "text": "按园区内大型动物（体型 ≥4）的数量支持。"
  },
  {
    "id": "132",
    "type": "project",
    "name": "科研",
    "category": "normal",
    "icon": "science",
    "slots": [
      {
        "position": 1,
        "required": 5,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 4
          }
        ]
      },
      {
        "position": 2,
        "required": 4,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 3
          }
        ]
      },
      {
        "position": 3,
        "required": 2,
        "rewards": [
          {
            "reward": "conservation",
            "amount": 2
          }
        ]
      }
    ],
    "playBonus": [],
    "text": "按园区内 科研 图标的总数量支持。"
  }
];

export const ARK_ENDGAMES: ArkEndgameCardDef[] = [
  {
    "id": "001",
    "type": "endgame",
    "name": "大型动物公园",
    "text": "根据你动物园里的 大型动物 ， 获得 保护点数 。",
    "scoring": [
      {
        "threshold": 1,
        "conservation": 1
      },
      {
        "threshold": 2,
        "conservation": 2
      },
      {
        "threshold": 4,
        "conservation": 3
      },
      {
        "threshold": 5,
        "conservation": 4
      }
    ]
  },
  {
    "id": "002",
    "type": "endgame",
    "name": "小型动物公园",
    "text": "根据你动物园里的 小型动物 ， 获得 保护点数 。",
    "scoring": [
      {
        "threshold": 3,
        "conservation": 1
      },
      {
        "threshold": 6,
        "conservation": 2
      },
      {
        "threshold": 8,
        "conservation": 3
      },
      {
        "threshold": 10,
        "conservation": 4
      }
    ]
  },
  {
    "id": "003",
    "type": "endgame",
    "name": "科研动物园",
    "text": "根据你动物园里的 研究 图标， 获得 保护点数 。",
    "scoring": [
      {
        "threshold": 3,
        "conservation": 1
      },
      {
        "threshold": 4,
        "conservation": 2
      },
      {
        "threshold": 5,
        "conservation": 3
      },
      {
        "threshold": 6,
        "conservation": 4
      }
    ]
  },
  {
    "id": "004",
    "type": "endgame",
    "name": "主题建筑动物园",
    "text": "根据你动物园里的 建筑物 ， 获得 保护点数 。",
    "scoring": [],
    "rules": [
      "连接全部水域格：1 保护点",
      "连接全部岩石格：1 保护点",
      "连接或覆盖全部边界格：1 保护点",
      "完全覆盖整张地图：1 保护点"
    ]
  },
  {
    "id": "005",
    "type": "endgame",
    "name": "公益保护动物园",
    "text": "根据你 支持的保护项目 ， 获得 保护点数 。",
    "scoring": [
      {
        "threshold": 3,
        "conservation": 1
      },
      {
        "threshold": 4,
        "conservation": 2
      },
      {
        "threshold": 5,
        "conservation": 3
      },
      {
        "threshold": 6,
        "conservation": 4
      }
    ]
  },
  {
    "id": "006",
    "type": "endgame",
    "name": "自然动物园",
    "text": "根据你动物园里 空置的可建造 六角格 ，获得 保护点数 。",
    "scoring": [
      {
        "threshold": 6,
        "conservation": 1
      },
      {
        "threshold": 12,
        "conservation": 2
      },
      {
        "threshold": 18,
        "conservation": 3
      },
      {
        "threshold": 24,
        "conservation": 4
      }
    ]
  },
  {
    "id": "007",
    "type": "endgame",
    "name": "人气动物园",
    "text": "根据你动物园的 声望 ， 获得 保护点数 。",
    "scoring": [
      {
        "threshold": 6,
        "conservation": 1
      },
      {
        "threshold": 9,
        "conservation": 2
      },
      {
        "threshold": 12,
        "conservation": 3
      },
      {
        "threshold": 15,
        "conservation": 4
      }
    ]
  },
  {
    "id": "008",
    "type": "endgame",
    "name": "慈善动物园",
    "text": "根据你动物园的 赞助商卡牌 ， 获得 保护点数 。",
    "scoring": [
      {
        "threshold": 3,
        "conservation": 1
      },
      {
        "threshold": 6,
        "conservation": 2
      },
      {
        "threshold": 8,
        "conservation": 3
      },
      {
        "threshold": 10,
        "conservation": 4
      }
    ]
  },
  {
    "id": "009",
    "type": "endgame",
    "name": "综合物种动物园",
    "text": "每种你拥有的数量严格多于右手边玩家的动物类目，获得 1 保护点（上限 4 点）。",
    "scoring": [],
    "rules": [
      "对比鸟类、食草、食肉、灵长、爬行、熊类、宠物 7 项中严格领先项数"
    ]
  },
  {
    "id": "010",
    "type": "endgame",
    "name": "岩石公园",
    "text": "根据你动物园的 岩石 图标， 获得 保护点数 。",
    "scoring": [
      {
        "threshold": 1,
        "conservation": 1
      },
      {
        "threshold": 3,
        "conservation": 2
      },
      {
        "threshold": 5,
        "conservation": 3
      },
      {
        "threshold": 7,
        "conservation": 4
      }
    ]
  },
  {
    "id": "011",
    "type": "endgame",
    "name": "水生态公园",
    "text": "根据你动物园的 水域 图标， 获得 保护点数 。",
    "scoring": [
      {
        "threshold": 2,
        "conservation": 1
      },
      {
        "threshold": 4,
        "conservation": 2
      },
      {
        "threshold": 6,
        "conservation": 3
      },
      {
        "threshold": 8,
        "conservation": 4
      }
    ]
  }
];
