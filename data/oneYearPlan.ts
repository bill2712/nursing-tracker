import { ChecklistItem } from '../types';

// Moving from baby to toddler food and habits. Sources: HealthLink BC files 69c
// (first foods), 69h (sample meals), the lacto-ovo vegetarian file (milk
// amounts), "Feeding your infant" and "Toddler's First Steps".
// Ticks are saved by id, so never change or reuse one.
export const ONE_YEAR_FROM_MONTH = 11;
export const ONE_YEAR_UNTIL_MONTH = 18;

export const ONE_YEAR_PLAN: { title: string; icon: string; items: ChecklistItem[] }[] = [
  {
    title: '飲奶', icon: '🥛', items: [
      { id: 'y1-milk-1', category: 'care', title: '試全脂牛奶（9–12 個月起）', description: '寶寶食到多款含鐵食物之後，就可以用開口杯飲消毒全脂（homogenized 3.25%）牛奶。先少少試，再慢慢代替配方奶。' },
      { id: 'y1-milk-2', category: 'care', title: '配方奶飲到 9–12 個月', description: '轉到全脂牛奶、食得好就可以停。飲母乳嘅可以繼續到 2 歲或以上。' },
      { id: 'y1-milk-3', category: 'care', title: '1 歲後每日約 500ml，唔好多過 750ml', description: '冇飲母乳嘅話，每日約 2 杯（500ml），跟正餐同小食一齊飲。飲多過 3 杯會食唔落飯，亦影響吸收鐵。' },
      { id: 'y1-milk-4', category: 'care', title: '2 歲前唔好用其他奶代替', description: '低脂奶、脫脂奶、豆奶、杏仁奶、燕麥奶、米奶嘅脂肪同營養唔夠。' }
    ]
  },
  {
    title: '奶樽轉開口杯', icon: '🥤', items: [
      { id: 'y1-cup-1', category: 'care', title: '每日用開口杯飲幾啖水', description: '揀啱佢手同嘴嘅細杯，由少少水開始，扶住佢送到嘴邊。倒瀉係正常。' },
      { id: 'y1-cup-2', category: 'care', title: '由奶樽慢慢轉去杯', description: '1 歲左右開始轉，一次減一樽。目標係 12–18 個月之間唔再用奶樽同鴨嘴杯。' },
      { id: 'y1-cup-3', category: 'care', title: '唔好含住奶樽瞓', description: '奶留喺口容易蛀牙。瞓前飲完奶先刷牙。' }
    ]
  },
  {
    title: '食家常飯', icon: '🍚', items: [
      { id: 'y1-food-1', category: 'care', title: '每日 3 餐，加 2–3 次小食', description: '定時食，餐同餐之間只飲水。食幾多由寶寶話事。' },
      { id: 'y1-food-2', category: 'care', title: '同屋企人食一樣嘅餸', description: '切碎、煮軟，少鹽少糖。每日最少兩次含鐵食物，例如肉、魚、蛋、豆腐。' },
      { id: 'y1-food-3', category: 'care', title: '俾佢自己用手同匙羹食', description: '用手執、學用匙羹，會整污糟，但係必經階段。' },
      { id: 'y1-food-4', category: 'care', title: '試過冇事嘅致敏食物繼續食', description: '每星期食幾次。邊樣試過、邊樣未試，喺「健康」→「食物」睇。' },
      { id: 'y1-food-5', category: 'care', title: '滿 1 歲先可以食蜜糖', description: '1 歲前煮熟嘅蜜糖都唔得。原粒果仁要等到大約 4 歲，提子同車厘茄繼續切做 4 份。' }
    ]
  },
  {
    title: '健康同安全', icon: '🩺', items: [
      { id: 'y1-health-1', category: 'care', title: '打 12 個月疫苗', description: 'MMR、水痘、肺炎球菌同腦膜炎 C。日期喺「健康」→「疫苗」。' },
      { id: 'y1-health-2', category: 'care', title: '第一次睇牙醫', description: '1 歲前，或者出第一隻牙之後 6 個月內。' },
      { id: 'y1-health-3', category: 'care', title: '問清楚要唔要食維他命 D', description: '視乎飲母乳定牛奶、飲幾多。可以問醫生，或者打 8-1-1 搵營養師。' },
      { id: 'y1-health-4', category: 'care', title: '汽車座椅繼續向後坐', description: '最少要滿 1 歲兼且夠 9kg（20 磅）；之後都建議繼續向後，直到超過座椅嘅高度或體重上限。' }
    ]
  }
];
