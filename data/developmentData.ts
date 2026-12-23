import { MonthChecklistData } from '../types';

export const DEVELOPMENT_DATA: MonthChecklistData[] = [
  {
    month: 0,
    title: '剛出生 (0 個月)',
    description: '恭喜寶寶誕生！這個月主要是適應外在環境，學習吸吮和建立依附關係。',
    abilities: [
      { id: 'm0-a-1', category: 'ability', title: '尋乳反射', description: '當輕觸寶寶臉頰時，他會轉頭尋找乳頭。' },
      { id: 'm0-a-2', category: 'ability', title: '驚嚇反射 (Moro Reflex)', description: '聽到巨大聲音或突然下墜感時，手臂會向外張開再抱緊。' },
      { id: 'm0-a-3', category: 'ability', title: '抓握反射', description: '手指輕觸寶寶手掌，他會緊緊抓握。' },
      { id: 'm0-a-4', category: 'ability', title: '視力模糊', description: '視力大約只有 20-30 公分，只能看清抱著他的人的臉。' },
      { id: 'm0-a-warn-1', category: 'ability', title: '頻繁哭泣', description: '哭泣是他們唯一的溝通方式，可能因為肚餓、尿濕、太冷、太熱或需要安撫。' },
      { id: 'm0-a-warn-2', category: 'ability', title: '睡眠極度不規律', description: '日夜顛倒很常見，通常一次睡 2-4 小時就需要喝奶。' },
      { id: 'm0-a-warn-3', category: 'ability', title: '黃疸 (Jaundice)', description: '出生後幾天皮膚和眼白可能發黃，需密切注意是否需要照燈。' }
    ],
    exercises: [
      { id: 'm0-e-1', category: 'exercise', title: 'Tummy Time (俯臥時間)', description: '每天在寶寶清醒且有人看管時，讓他趴在大人胸口或平坦的床上 1-2 分鐘，訓練頸部肌肉。' },
      { id: 'm0-e-2', category: 'exercise', title: '黑白卡視覺刺激', description: '在寶寶視線 20-30 公分處展示高對比的黑白圖案卡片，慢慢移動訓練追視。' },
      { id: 'm0-e-3', category: 'exercise', title: '肌膚相親 (Kangaroo Care)', description: '讓寶寶光著上身趴在父母裸露的胸口，有助穩定寶寶心跳和體溫，建立安全感。' },
      { id: 'm0-e-4', category: 'exercise', title: '輕柔按摩', description: '洗澡後用嬰兒乳液輕輕按摩四肢和背部，幫助放鬆和減少腸絞痛。' }
    ],
    careTasks: [
      { id: 'm0-c-1', category: 'care', title: '臍帶護理', description: '保持臍帶乾燥清潔，洗澡後用棉花棒輕輕印乾，留意是否有紅腫或分泌物，通常在 1-2 週內脫落。' },
      { id: 'm0-c-2', category: 'care', title: '溫水抹身/洗澡', description: '臍帶脫落前建議用溫水抹身；脫落後可進行盆浴。水溫保持在 37-38 度，室溫要溫暖，洗澡時間不宜超過 10 分鐘。' },
      { id: 'm0-c-3', category: 'care', title: '換尿片頻率', description: '每 2-3 小時或便便後立即更換，預防尿布疹。每日應有 6 片以上重重的濕尿片。' },
      { id: 'm0-c-4', category: 'care', title: '安全睡眠', description: '必須仰睡！嬰兒床上不要放任何鬆軟物品（被子、枕頭、毛公仔），避免嬰兒猝死症 (SIDS)。' },
      { id: 'm0-c-5', category: 'care', title: '拍嗝 (Burping)', description: '每次餵奶中途及餵完後必須拍嗝，以減少吐奶及腸絞痛。' }
    ]
  },
  {
    month: 1,
    title: '第 1 個月',
    description: '寶寶開始適應生活，清醒時間漸漸變長，頸部稍微有力。',
    abilities: [
      { id: 'm1-a-1', category: 'ability', title: '短暫抬頭', description: '趴著時能短暫將頭抬起離開床面。' },
      { id: 'm1-a-2', category: 'ability', title: '注視人臉', description: '喜歡看人的臉多過看死物。' },
      { id: 'm1-a-3', category: 'ability', title: '眼淚出現', description: '哭泣時開始會有眼淚。' },
      { id: 'm1-a-warn-1', category: 'ability', title: '猛長期 (Growth Spurt)', description: '可能出現連續幾天頻繁討奶、非常易煩躁哭鬧的猛長期（大約在第3週或第6週）。' },
      { id: 'm1-a-warn-2', category: 'ability', title: '腸絞痛 (Colic) 高峰', description: '常在傍晚或半夜發生無法安撫的劇烈哭鬧，可能與消化系統未成熟有關。' }
    ],
    exercises: [
      { id: 'm1-e-1', category: 'exercise', title: '增加 Tummy Time', description: '拉長 Tummy Time 的時間至每次 3-5 分鐘，每日多次。可以在他面前放黑白卡或發聲玩具。' },
      { id: 'm1-e-2', category: 'exercise', title: '跟寶寶說話', description: '用高音調的「嬰兒語」跟他說話，回應他的任何聲音。' },
      { id: 'm1-e-3', category: 'exercise', title: '追視訓練', description: '拿著紅球或對比度高的玩具，在他眼前約 30 公分處由左至右慢慢移動，讓他眼睛跟隨。' }
    ],
    careTasks: [
      { id: 'm1-c-1', category: 'care', title: '頭泥 / 脂溢性皮炎處理', description: '如頭皮出現帶黃色的鱗屑，可用嬰兒油輕敷軟化，洗頭時用軟毛刷輕輕梳去，切勿硬摳。' },
      { id: 'm1-c-2', category: 'care', title: '修剪指甲', description: '寶寶指甲長得很快容易抓傷自己，趁他熟睡時用嬰兒專用指甲鉗修剪。' },
      { id: 'm1-c-3', category: 'care', title: '建立晝夜規律', description: '白天時拉開窗簾、保持正常居家聲浪；夜晚睡覺時保持昏暗安靜，幫助他分辨日夜。' }
    ]
  },
  {
    month: 2,
    title: '第 2 個月',
    description: '迷人的笑容開始出現，寶寶開始對周遭變得更有反應。',
    abilities: [
      { id: 'm2-a-1', category: 'ability', title: '社會性微笑 (Social Smile)', description: '真正有意識地對著人笑，不再只是神經反射。' },
      { id: 'm2-a-2', category: 'ability', title: '發出聲音', description: '會發出類似「咕枯」、「啊」的母音。' },
      { id: 'm2-a-3', category: 'ability', title: '頸部更穩定', description: '趴著時頭部可以抬起約 45 度。' },
      { id: 'm2-a-warn-1', category: 'ability', title: '需要大量互動', description: '清醒時不想被放下來，需要大人陪伴說話，否則容易鬧脾氣。' }
    ],
    exercises: [
      { id: 'm2-e-1', category: 'exercise', title: '引導發聲對話', description: '當寶寶發出聲音時，模仿他的聲音回應，建立對話輪替的概念。' },
      { id: 'm2-e-2', category: 'exercise', title: '踢踢琴', description: '讓寶寶躺在健力架下踢腳發出聲音或觸碰懸掛玩具，訓練手眼協調和下肢力量。' },
      { id: 'm2-e-3', category: 'exercise', title: '幫助抓握', description: '將搖鈴放進他的手中，觀察他是否能短暫握住。' }
    ],
    careTasks: [
      { id: 'm2-c-1', category: 'care', title: '打疫苗注意', description: '2個月大需接種多種疫苗，注射後可能會有輕微發燒或局部紅腫、疲倦煩躁。' },
      { id: 'm2-c-2', category: 'care', title: '建立睡眠儀式 (Sleep Routine)', description: '開始每晚睡前進行固定流程，如：洗澡 -> 按摩 -> 喝奶 -> 唱歌 -> 關燈睡覺。' }
    ]
  },
  {
    month: 3,
    title: '第 3 個月',
    description: '寶寶的控制能力越來越好，開始能自主觀察雙手。',
    abilities: [
      { id: 'm3-a-1', category: 'ability', title: '抬頭 90 度', description: '趴著時能用前臂支撐，將頭部及胸部抬高。' },
      { id: 'm3-a-2', category: 'ability', title: '觀察雙手', description: '視力大幅進步，會舉起雙手放在眼前專心觀察，並開始吃手。' },
      { id: 'm3-a-3', category: 'ability', title: '大笑出聲', description: '被逗弄時可能會咯咯笑出聲。' },
      { id: 'm3-a-warn-1', category: 'ability', title: '口慾期旺盛', description: '會狂流口水並把所有抓到的東西放進嘴巴，這很正常，是他們探索世界的方式。' }
    ],
    exercises: [
      { id: 'm3-e-1', category: 'exercise', title: '翻身練習前置', description: '引導寶寶側躺，或者用玩具在側邊吸引他，鼓勵他嘗試翻轉身體。' },
      { id: 'm3-e-2', category: 'exercise', title: '引入不同材質玩具', description: '提供有聲響、不同布料材質的安全玩具，刺激觸覺和聽覺。' },
      { id: 'm3-e-3', category: 'exercise', title: '唱兒歌', description: '加入動作唱兒歌給寶寶聽，有助於情緒發展。' }
    ],
    careTasks: [
      { id: 'm3-c-1', category: 'care', title: '口水疹護理', description: '口水大增，要勤用口水肩並用按壓方式擦拭下巴，可塗抹凡士林隔絕口水以防紅疹。' },
      { id: 'm3-c-2', category: 'care', title: '環境安全檢查', description: '視力變好加上快會翻身，確保嬰兒床附近沒有可以抓扯的繩索或小物件。' }
    ]
  },
  {
    month: 4,
    title: '第 4 個月',
    description: '大動作發展的重要分水嶺，睡眠模式也會發生重大變化。',
    abilities: [
      { id: 'm4-a-1', category: 'ability', title: '翻身 (Roll Over)', description: '開始會從趴著翻正，或者從仰躺翻轉成趴姿。' },
      { id: 'm4-a-2', category: 'ability', title: '伸手抓物', description: '能準確地伸手抓住眼前的玩具。' },
      { id: 'm4-a-3', category: 'ability', title: '看全彩', description: '視神經發展成熟，能看到所有顏色。' },
      { id: 'm4-a-warn-1', category: 'ability', title: '四個月睡眠退化 (4-Month Sleep Regression)', description: '【重要預警】寶寶的睡眠週期從嬰兒模式轉變成成人模式，原本睡得好的寶寶可能突然半夜頻繁醒來，抗拒入睡！這可能持續 2-6 週。' },
      { id: 'm4-a-warn-2', category: 'ability', title: '厭奶期', description: '對周遭環境充滿好奇，喝奶時極度容易分心，甚至抗拒喝奶。' }
    ],
    exercises: [
      { id: 'm4-e-1', category: 'exercise', title: '翻身特訓', description: '多讓他在地墊上活動，用玩具在稍遠處吸引他翻過來，不要一直把他困在搖椅或床上。' },
      { id: 'm4-e-2', category: 'exercise', title: '跨中線練習', description: '讓寶寶的右手去拿左邊的玩具，反之亦然，幫助左右腦連結。' },
      { id: 'm4-e-3', category: 'exercise', title: '飛高高', description: '輕緩地將寶寶舉高，增加前庭覺刺激。' }
    ],
    careTasks: [
      { id: 'm4-c-1', category: 'care', title: '戒包巾', description: '一旦寶寶出現翻身跡象，【絕對必須】停止使用會包住雙手的包巾（如防驚跳包巾），改穿睡袋，以免翻身後雙手被困引發窒息。' },
      { id: 'm4-c-2', category: 'care', title: '降下嬰兒床位', description: '寶寶活動力增加，應把嬰兒床板降低一格以保安全。' },
      { id: 'm4-c-3', category: 'care', title: '應對厭奶', description: '在安靜、燈光昏暗的房間餵奶，減少干擾；只要生長曲線正常，不用強迫餵食。' }
    ]
  },
  {
    month: 6,
    title: '第 6 個月',
    description: '半歲大關！開始接觸固體食物，有些寶寶已經可以坐得穩了。',
    abilities: [
      { id: 'm6-a-1', category: 'ability', title: '無扶持坐穩', description: '不需要靠著東西也能自己坐一陣子（部分寶寶可能要到 7 個月）。' },
      { id: 'm6-a-2', category: 'ability', title: '雙手交替拿物', description: '能把玩具從一手換到另一手。' },
      { id: 'm6-a-3', category: 'ability', title: '發出輔音', description: '開始發出 "ba-ba", "ma-ma", "da-da" 等重複音節。' },
      { id: 'm6-a-warn-1', category: 'ability', title: '分離焦慮萌芽', description: '開始認人，看到陌生人可能會哭（陌生人焦慮），照顧者離開視線時會焦躁。' },
      { id: 'm6-a-warn-2', category: 'ability', title: '出牙發脾氣', description: '第一顆乳齒通常在 6-10 個月間長出，出牙前夕會煩躁、半夜醒來、牙肉紅腫、輕微發燒。' }
    ],
    exercises: [
      { id: 'm6-e-1', category: 'exercise', title: '共讀繪本', description: '給寶寶看顏色鮮豔、有聲響或觸感的布書/硬頁書，建立閱讀習慣。' },
      { id: 'm6-e-2', category: 'exercise', title: '玩躲貓貓 (Peek-a-boo)', description: '學習「物體恆存」概念，知道東西被遮住不代表消失了。' },
      { id: 'm6-e-3', category: 'exercise', title: '爬行前置準備', description: '趴著時寶寶可能會嘗試用手臂撐起上半身，甚至原地打轉或腹部貼地往後退。' }
    ],
    careTasks: [
      { id: 'm6-c-1', category: 'care', title: '引入加固 (Solid Foods)', description: '【重要】6個月必須開始加固以補充鐵質。提供鐵質豐富的米糊或肉蓉，每次引入一種新食材，觀察 3 天有無過敏反應。' },
      { id: 'm6-c-2', category: 'care', title: '口腔清潔', description: '出牙後，每天早晚要用紗布巾或嬰兒柔軟牙刷（不需牙膏或用極微量含氟牙膏）幫寶寶清潔牙齒和牙肉。' },
      { id: 'm6-c-3', category: 'care', title: '水杯練習', description: '可以開始讓寶寶嘗試用吸管杯或鴨嘴杯喝極少量的清水。' }
    ]
  },
  {
    month: 9,
    title: '第 9 個月',
    description: '行動力倍增的探索期！家裡需要做好全面的防護措施。',
    abilities: [
      { id: 'm9-a-1', category: 'ability', title: '四肢爬行', description: '大部分寶寶能靈活地用雙手雙膝爬行。' },
      { id: 'm9-a-2', category: 'ability', title: '扶站', description: '能抓著家具或圍欄自己站起來，甚至扶著走幾步。' },
      { id: 'm9-a-3', category: 'ability', title: '鉗式抓握 (Pincer Grasp)', description: '能用大拇指和食指精準地把小物件（如星星餅）捏起來。' },
      { id: 'm9-a-4', category: 'ability', title: '理解「不行」', description: '開始聽得懂簡單的指令和「不」。' },
      { id: 'm9-a-warn-1', category: 'ability', title: '分離焦慮高峰', description: '非常黏主要照顧者，照顧者一離開房間就崩潰大哭。' },
      { id: 'm9-a-warn-2', category: 'ability', title: '睡眠退化 (9個月)', description: '因為大腦忙著整合「爬」和「站」的技能，半夜可能會在嬰兒床裡站起來不想睡。' }
    ],
    exercises: [
      { id: 'm9-e-1', category: 'exercise', title: '手指食物 (Finger Foods)', description: '提供煮軟的紅蘿蔔條、西蘭花、香蕉等，讓寶寶自己抓著吃（BLW），訓練手眼協調。' },
      { id: 'm9-e-2', category: 'exercise', title: '教導手勢', description: '教導寶寶揮手「Bye-bye」、拍手或者搖頭。' },
      { id: 'm9-e-3', category: 'exercise', title: '放入與拿出演習', description: '給寶寶一個空盒和幾個積木，教他將積木放入盒中再倒出來。' }
    ],
    careTasks: [
      { id: 'm9-c-1', category: 'care', title: '全面居家安全防護', description: '鎖好所有危險櫃子、封住低處插座、加裝樓梯閘門、把易碎品移高、桌角貼防撞膠。' },
      { id: 'm9-c-2', category: 'care', title: '降低嬰兒床到最低', description: '寶寶會站了，必須把嬰兒床板降到最低，防止翻越跌落。' },
      { id: 'm9-c-3', category: 'care', title: '處理危險行為', description: '當他做危險動作時，用堅定平靜的語氣說「不行」，然後帶離現場。' }
    ]
  },
  // Sources for month 10: CDC "Milestones by 9 months / 1 year" and HealthLink BC files 69c, 69h.
  {
    month: 10,
    title: '第 10–11 個月',
    description: '準備行、準備講！寶寶周圍爬、扶住企，食嘢亦由糊仔慢慢轉做切碎嘅家常飯菜。以下「1 歲前」嘅項目仲有時間，未識係正常。',
    abilities: [
      { id: 'm10-a-1', category: 'ability', title: '自己坐起身', description: '唔使人扶，可以自己由瞓或者趴轉做坐，而且坐得穩。' },
      { id: 'm10-a-2', category: 'ability', title: '扶住企、扶傢俬行（1 歲前）', description: '捉住梳化或圍欄自己企起身，再打橫行幾步。' },
      { id: 'm10-a-3', category: 'ability', title: '用拇指同食指執嘢（1 歲前）', description: '可以捏起細細粒嘅食物。' },
      { id: 'm10-a-4', category: 'ability', title: '搵返收埋咗嘅嘢（1 歲前）', description: '見住你將玩具放喺毛巾下面，會識得揭開搵。' },
      { id: 'm10-a-5', category: 'ability', title: '揮手 bye-bye、聽得明「唔好」（1 歲前）', description: '聽到「唔好」會停一停；亦可能開始有意思咁叫「爸爸」「媽媽」。' },
      { id: 'm10-a-warn-1', category: 'ability', title: '怕陌生人、好黏身', description: '見到陌生人會怕，你行開會喊，係呢個年紀常見嘅反應。離開時簡短講聲 bye-bye，唔好偷偷走。' },
      { id: 'm10-a-warn-2', category: 'ability', title: '幾時要問醫生', description: '如果仲未坐得穩、叫名冇反應、唔會發出「mamama」「bababa」呢類聲音，或者以前識做嘅嘢而家唔識，唔好等，早啲同醫生傾。' }
    ],
    exercises: [
      { id: 'm10-e-1', category: 'exercise', title: '拍手歌同 bye-bye', description: '一齊唱歌拍手，出門時揮手講 bye-bye，等寶寶跟住做。' },
      { id: 'm10-e-2', category: 'exercise', title: '收埋玩具搵返', description: '用毛巾蓋住玩具，問「去咗邊呀？」，等寶寶自己揭開。' },
      { id: 'm10-e-3', category: 'exercise', title: '放入、倒出', description: '用杯或盒裝積木，放入去再倒出嚟，練手眼協調。' },
      { id: 'm10-e-4', category: 'exercise', title: '練企練行', description: '將玩具放喺穩陣嘅梳化上面，引寶寶扶住企同打橫行。唔好用坐入去嗰種學行車（baby walker）。' },
      { id: 'm10-e-5', category: 'exercise', title: '睇書講名', description: '指住圖畫講名，寶寶指邊樣就講邊樣；寶寶出聲，你就跟住佢嘅聲音回應。' }
    ],
    careTasks: [
      { id: 'm10-c-1', category: 'care', title: '每日 2–3 餐，加 1–2 次小食', description: '慢慢加到 1 歲時 3 餐加 2–3 次小食。食幾多由寶寶話事：擰開頭、合埋口就係飽。' },
      { id: 'm10-c-2', category: 'care', title: '每日最少兩次含鐵食物', description: '例如碎肉、魚、熟透嘅蛋、豆腐、豆類、加鐵米糊。' },
      { id: 'm10-c-3', category: 'care', title: '由糊狀轉做有粒、切碎', description: '9 個月或之前就要開始有粒嘅質感，跟住可以試切碎嘅軟飯、麵、肉同蔬菜。' },
      { id: 'm10-c-4', category: 'care', title: '致敏食物要繼續食', description: '花生、蛋、奶、魚、麥、芝麻等，未試過嘅逐樣試；試過冇事就定期食，有助減低敏感機會。' },
      { id: 'm10-c-5', category: 'care', title: '預防哽塞；1 歲前唔好食蜜糖', description: '提子、車厘茄切做 4 份；唔好俾原粒果仁、爆谷、提子乾、硬糖。蜜糖（煮熟都唔得）要等到 1 歲之後。' },
      { id: 'm10-c-6', category: 'care', title: '轉飲全脂牛奶同用開口杯', description: '9–12 個月，如果已經食到多款含鐵食物，可以用開口杯飲全脂（3.25%）牛奶；牛奶每日唔好多過 750ml。轉之前可以問下醫生。' },
      { id: 'm10-c-7', category: 'care', title: '每日瞓 12–16 個鐘', description: '計埋日間小睡。每晚用同一套流程：沖涼、刷牙、睇書、熄燈。' },
      { id: 'm10-c-8', category: 'care', title: '預約 1 歲疫苗', description: '12 個月有 MMR、水痘、肺炎球菌同腦膜炎 C 疫苗，可以預先約時間。日期喺「健康」→「疫苗」。' },
      { id: 'm10-c-9', category: 'care', title: '再檢查一次家居安全', description: '寶寶企得起就掂到枱面：熱水、電線、藥物同清潔劑全部移高鎖好，床板降到最低。' }
    ]
  },
  {
    month: 12,
    title: '1 歲大關 (第 12 個月)',
    description: '恭喜！從嬰兒 (Infant) 正式邁入幼兒 (Toddler) 階段。',
    abilities: [
      { id: 'm12-a-1', category: 'ability', title: '獨立行走', description: '有些能放手走幾步，或牽著單手走（15個月內學會行都算正常）。' },
      { id: 'm12-a-2', category: 'ability', title: '開口說話', description: '能有意義地叫「爸爸」、「媽媽」，並可能會有 1-2 個帶有意思的單字。' },
      { id: 'm12-a-3', category: 'ability', title: '模仿大人', description: '非常喜歡模仿大人的動作，好似打電話、抹枱等。' },
      { id: 'm12-a-warn-1', category: 'ability', title: '脾氣硬起來', description: '開始有強烈的自我意識，得不到想要的東西時可能會發脾氣扔東西。' },
      { id: 'm12-a-warn-2', category: 'ability', title: '食慾變差', description: '一歲後生長速度放緩，所需熱量隨之減少，可能會變得揀飲擇食。' }
    ],
    exercises: [
      { id: 'm12-e-1', category: 'exercise', title: '推車練習', description: '給他一張重一點的凳仔或學步推車，讓他推著在屋內走。' },
      { id: 'm12-e-2', category: 'exercise', title: '塗鴉', description: '提供粗蠟筆和大畫紙，讓他隨意塗鴉。' },
      { id: 'm12-e-3', category: 'exercise', title: '形狀配對', description: '玩簡單的形狀配對玩具（如將圓形放入圓洞）。' }
    ],
    careTasks: [
      { id: 'm12-c-1', category: 'care', title: '轉飲全脂牛奶', description: '配方奶可以轉做全脂（3.25%）鮮奶，每日約 500ml，唔好多過 750ml；母乳可以繼續。詳細睇「1 歲過渡」。' },
      { id: 'm12-c-2', category: 'care', title: '戒奶樽', description: '慢慢由奶樽轉用開口杯，目標係 12–18 個月之間唔再用奶樽同鴨嘴杯，預防蛀牙。' },
      { id: 'm12-c-3', category: 'care', title: '溫和管教', description: '設立清楚的界線。生氣時可以抱他離開現場令他冷靜，但不要大聲責罵。' }
    ]
  },
  {
    month: 18,
    title: '歲半 (第 18 個月)',
    description: '活動力驚人，進入語言爆發期前夕，但也迎來「不要不要」期。',
    abilities: [
      { id: 'm18-a-1', category: 'ability', title: '走得穩且會跑', description: '走路很穩，甚至開始小跑，會自己爬上沙發。' },
      { id: 'm18-a-2', category: 'ability', title: '詞彙增加', description: '大概會說 10-20 個單字，能指認身體部位。' },
      { id: 'm18-a-3', category: 'ability', title: '學用工具', description: '會嘗試自己用匙羹吃飯，雖然會跌到周圍都是。' },
      { id: 'm18-a-warn-1', category: 'ability', title: 'Trouble Two 預演', description: '口頭禪變成「No! / 不要！」，自主意識極強，容易在公眾場所崩潰。' },
      { id: 'm18-a-warn-2', category: 'ability', title: '睡眠退化 (18個月)', description: '可能因為分離焦慮、長臼齒或自主意識增強而抗拒睡覺。' }
    ],
    exercises: [
      { id: 'm18-e-1', category: 'exercise', title: '拼圖遊戲', description: '玩簡單的兩三塊拼圖。' },
      { id: 'm18-e-2', category: 'exercise', title: '做家務', description: '讓他幫忙做些簡單「家務」，例如把玩具丟進箱子、拿尿片給你，增強成就感。' },
      { id: 'm18-e-3', category: 'exercise', title: '追蹤指令', description: '給他兩步驟的指令，例如：「去拿鞋鞋，然後過來這裡」。' }
    ],
    careTasks: [
      { id: 'm18-c-1', category: 'care', title: '面對崩潰 (Tantrums)', description: '幼兒大哭大鬧時，確保環境安全後，在一旁靜靜陪伴不作反應（Time-in），等他冷靜後再講道理。' },
      { id: 'm18-c-2', category: 'care', title: '給予有限選擇', description: '不要問「你要不要吃飯？」，改問「你想用藍色匙羹還是紅色匙羹吃飯？」，滿足他的控制欲。' },
      { id: 'm18-c-3', category: 'care', title: '戒奶嘴準備', description: '如果有食奶嘴，要開始計畫戒除，白天盡量不給，只在睡前安撫用。' }
    ]
  },
  {
    month: 24,
    title: '兩歲 (第 24 個月)',
    description: '語言爆發！想像力起飛，但情緒管理仍需大量引導。',
    abilities: [
      { id: 'm24-a-1', category: 'ability', title: '雙詞句子', description: '能把兩個字連在一起講，例如「食餅」、「去街街」。也會講 50 個詞語以上。' },
      { id: 'm24-a-2', category: 'ability', title: '雙腳跳', description: '能雙腳同時離地跳躍，會踢球，也可以扶著欄杆上下樓梯。' },
      { id: 'm24-a-3', category: 'ability', title: '角色扮演', description: '會玩扮家家酒，例如餵公仔吃東西，顯示想像力發展。' },
      { id: 'm24-a-warn-1', category: 'ability', title: '物權觀念極強', description: '「這都是我的！」很難與人分享玩具，這年紀不懂分享是正常的。' },
      { id: 'm24-a-warn-2', category: 'ability', title: '害怕特定事物', description: '可能突然害怕黑、吸塵機的聲音或大型動物。' }
    ],
    exercises: [
      { id: 'm24-e-1', category: 'exercise', title: '共讀對話', description: '讀繪本時問他問題：「你猜狗狗在哪裡？」「貓貓在做什麼？」' },
      { id: 'm24-e-2', category: 'exercise', title: '大型積木/泥膠', description: '玩得高積木打好建構能力，玩泥膠訓練小肌肉。' },
      { id: 'm24-e-3', category: 'exercise', title: '認識情緒', description: '用繪本或表情卡教導他辨識「開心」、「生氣」、「傷心」，幫他表達情緒而非只會哭鬧。' }
    ],
    careTasks: [
      { id: 'm24-c-1', category: 'care', title: '如廁訓練 (Potty Training) 評估', description: '如果他開始對去廁所有興趣、尿布可以乾上 2 小時、大便有規律，可以考慮開始進行白天的如廁訓練。' },
      { id: 'm24-c-2', category: 'care', title: '自行進食', description: '放手讓他自己吃飯，適應他會吃得好污糟，這是必經過程。' },
      { id: 'm24-c-3', category: 'care', title: '螢幕時間限制', description: '如果必須要看，建議每天優質電視/平版時間不超過 1 小時，且大人應陪同觀看並解釋內容。' }
    ]
  }
];
