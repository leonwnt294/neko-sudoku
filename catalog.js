/**
 * Neko Sudoku - Cat Companions, Themes & Cozy Nest Toy Catalog
 */

const CAT_CATALOG = {
  silver: {
    id: 'silver',
    name: '银渐层喵酱',
    desc: '清新奶油主题 · 祖母绿大眼',
    price: 0,
    theme: 'silver',
    themeColor: '#fff2f5',
    furMain: '#ffffff',
    furEdge: '#cbd5e1',
    earFill: '#e2e8f0',
    earStroke: '#475569',
    eyeMain: '#10b981',
    eyeDeep: '#047857',
    stripes: '#94a3b8',
    patchLeft: null,
    patchRight: null,
    quotes: [
      '喵呜~ 银渐层软乎乎的圆脸给你蹭蹭！🐾',
      '呼噜呼噜...最喜欢被摸发腮的大圆脸啦喵~ (ฅ\'ω\'ฅ)',
      '祖母绿大眼睛为你眨呀眨！今天手气最棒喵~ ✨',
      '给本银渐层多挣几条小鱼干吧~ 🐟'
    ],
    feverQuote: '🌿 吸到猫薄荷啦！！小鱼干 ×2 冲呀喵~ (☆ω☆)'
  },
  orange: {
    id: 'orange',
    name: '橘猫大王',
    desc: '暖阳蜂蜜黄主题 · 大橘为重',
    price: 150,
    theme: 'orange',
    themeColor: '#fffbeb',
    furMain: '#fde68a',
    furEdge: '#f59e0b',
    earFill: '#fcd34d',
    earStroke: '#b45309',
    eyeMain: '#f59e0b',
    eyeDeep: '#b45309',
    stripes: '#d97706',
    patchLeft: null,
    patchRight: null,
    quotes: [
      '大橘为重喵！把整盘数独都吃光光~ 🍊',
      '呼噜呼噜...橘猫大王赐你满满小鱼干运气！🐟',
      '只要十只橘猫九只胖，还有一只特别棒喵！✨',
      '多填对几个就能加餐小鱼干啦喵~ (ฅ^ω^ฅ)'
    ],
    feverQuote: '🌿 大橘吸饱猫薄荷！干饭速度 ×2 冲呀喵~！'
  },
  black: {
    id: 'black',
    name: '煤球黑猫',
    desc: '护眼暗夜深色模式 · 金瞳月光',
    price: 200,
    theme: 'black',
    themeColor: '#0b1120',
    furMain: '#334155',
    furEdge: '#0f172a',
    earFill: '#1e293b',
    earStroke: '#0f172a',
    eyeMain: '#fde047',
    eyeDeep: '#ca8a04',
    stripes: '#475569',
    patchLeft: null,
    patchRight: null,
    quotes: [
      '暗夜护眼模式启动！晚上熬夜玩也不刺眼喵~ 🌙',
      '别看本煤球黑乎乎的，金眼睛超亮堂喵！✨',
      '夜晚才是小黑猫的主场，冷静推理吧喵~ 🐾',
      '呼噜呼噜... 在黑夜里偷吃小鱼干最香啦！🐟'
    ],
    feverQuote: '🌿 暗夜猫薄荷爆发！！金色流光 ×2 护体喵~！'
  },
  ragdoll: {
    id: 'ragdoll',
    name: '布偶仙女',
    desc: '柔和冰蓝治愈主题 · 蓝宝石瞳',
    price: 250,
    theme: 'ragdoll',
    themeColor: '#f0f9ff',
    furMain: '#ffffff',
    furEdge: '#e2e8f0',
    earFill: '#94a3b8',
    earStroke: '#64748b',
    eyeMain: '#38bdf8',
    eyeDeep: '#0284c7',
    stripes: '#cbd5e1',
    patchLeft: '#94a3b8',
    patchRight: '#94a3b8',
    quotes: [
      '布偶仙女优雅登场~ 请用温柔的节奏解题吧喵 ❄️',
      '呼噜呼噜...蓝宝石眼睛一直在为你加油哦~ 💙',
      '每填对一个数字，就像飘落一片小雪花呢 ✨',
      '慢一点也没关系，本仙女陪着你呢喵~ 🐾'
    ],
    feverQuote: '🌿 仙女吸到猫薄荷了！梦幻冰蓝双倍快乐 ×2~ ✨'
  },
  calico: {
    id: 'calico',
    name: '三花甜心',
    desc: '樱花粉嫩主题 · 招财小三花',
    price: 300,
    theme: 'calico',
    themeColor: '#fff0f6',
    furMain: '#ffffff',
    furEdge: '#f9a8d4',
    earFill: '#fb923c',
    earStroke: '#7c2d12',
    eyeMain: '#ec4899',
    eyeDeep: '#be185d',
    stripes: '#fb923c',
    patchLeft: '#fb923c',
    patchRight: '#334155',
    quotes: [
      '三花小甜心报道！据说三花猫最能招来好运喵~ 🌸',
      '樱花味的小鱼干是不是特别甜呀喵？🐟',
      '粉粉嫩嫩的心情最好了，连击一定不停歇！💖',
      '摸摸三花甜心，难题统统迎刃而解喵~ 🐾'
    ],
    feverQuote: '🌿 樱花猫薄荷漫天飞舞！！双倍甜蜜小鱼干 ×2~ 🌸'
  }
};

const TOY_CATALOG = {
  wand: {
    id: 'wand',
    name: '羽毛逗猫棒',
    desc: '飘逸小羽毛，喵酱最爱扑着玩',
    icon: '🪶',
    price: 80,
    quote: '呜哇~ 羽毛飘起来啦！扑住它！🪶✨'
  },
  yarn: {
    id: 'yarn',
    name: '彩虹毛线球',
    desc: '滚来滚去超解压，手气跟着转起来',
    icon: '🧶',
    price: 100,
    quote: '滚呀滚~ 毛线球缠住好多小鱼干啦喵！🧶'
  },
  cushion: {
    id: 'cushion',
    name: '咸鱼小抱枕',
    desc: '抱着软软的抱枕思考难题最惬意',
    icon: '🐟',
    price: 120,
    quote: '抱住大咸鱼睡个午觉... 不行，还得陪你玩数独喵！🐟'
  },
  box: {
    id: 'box',
    name: '快递纸箱窝',
    desc: '没有一只小猫能拒绝神秘纸箱的诱惑',
    icon: '📦',
    price: 150,
    quote: '钻进纸箱窝偷偷观察你填数独，超安心喵~ 📦'
  }
};

function renderCatAvatarSVG(catId = 'silver', mood = 'normal') {
  const cat = CAT_CATALOG[catId] || CAT_CATALOG.silver;
  const isRagdoll = catId === 'ragdoll';
  const isCalico = catId === 'calico';

  let eyesMarkup = '';
  let mouthD = 'M 53 74 Q 57 77 60 74 Q 63 77 67 74';

  if (mood === 'happy') {
    eyesMarkup = `
      <path d="M 28 60 Q 40 48 52 60" stroke="#1e293b" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M 68 60 Q 80 48 92 60" stroke="#1e293b" stroke-width="3" fill="none" stroke-linecap="round"/>
    `;
    mouthD = 'M 53 74 Q 57 78 60 74 Q 63 78 67 74';
  } else if (mood === 'excited') {
    eyesMarkup = `
      <g transform="translate(40, 58)">
        <path d="M 0,-11 L 3,-3 L 11,0 L 3,3 L 0,11 L -3,3 L -11,0 L -3,-3 Z" fill="#ffd166" stroke="#1e293b" stroke-width="1.5"/>
        <circle cx="-2" cy="-2" r="2" fill="#ffffff"/>
      </g>
      <g transform="translate(80, 58)">
        <path d="M 0,-11 L 3,-3 L 11,0 L 3,3 L 0,11 L -3,3 L -11,0 L -3,-3 Z" fill="#ffd166" stroke="#1e293b" stroke-width="1.5"/>
        <circle cx="-2" cy="-2" r="2" fill="#ffffff"/>
      </g>
    `;
    mouthD = 'M 55 73 Q 60 82 65 73 Z';
  } else if (mood === 'sad') {
    eyesMarkup = `
      <g transform="translate(40, 58)">
        <ellipse cx="0" cy="0" rx="10" ry="11" fill="#1e293b"/>
        <ellipse cx="0" cy="0" rx="8" ry="9" fill="${cat.eyeDeep}"/>
        <circle cx="-3" cy="-3" r="3.5" fill="#ffffff"/>
        <path d="M -5 10 Q -4 16 -8 18 Q -2 15 -2 10 Z" fill="#60a5fa" opacity="0.85"/>
      </g>
      <g transform="translate(80, 58)">
        <ellipse cx="0" cy="0" rx="10" ry="11" fill="#1e293b"/>
        <ellipse cx="0" cy="0" rx="8" ry="9" fill="${cat.eyeDeep}"/>
        <circle cx="-3" cy="-3" r="3.5" fill="#ffffff"/>
        <path d="M 5 10 Q 4 16 8 18 Q 2 15 2 10 Z" fill="#60a5fa" opacity="0.85"/>
      </g>
    `;
    mouthD = 'M 54 77 Q 60 72 66 77';
  } else {
    eyesMarkup = `
      <g>
        <ellipse cx="40" cy="58" rx="12" ry="13" fill="#1e293b"/>
        <ellipse cx="40" cy="58" rx="10.5" ry="11.5" fill="url(#eyeGrad-${cat.id})"/>
        <ellipse cx="40" cy="58" rx="4.5" ry="7.5" fill="#0f172a" opacity="0.65"/>
        <circle cx="36" cy="53" r="4.2" fill="#ffffff"/>
        <circle cx="44" cy="63" r="2" fill="#ffffff"/>
      </g>
      <g>
        <ellipse cx="80" cy="58" rx="12" ry="13" fill="#1e293b"/>
        <ellipse cx="80" cy="58" rx="10.5" ry="11.5" fill="url(#eyeGrad-${cat.id})"/>
        <ellipse cx="80" cy="58" rx="4.5" ry="7.5" fill="#0f172a" opacity="0.65"/>
        <circle cx="76" cy="53" r="4.2" fill="#ffffff"/>
        <circle cx="84" cy="63" r="2" fill="#ffffff"/>
      </g>
    `;
  }

  const patches = isCalico
    ? `<ellipse cx="30" cy="40" rx="16" ry="12" fill="${cat.patchLeft}" opacity="0.85"/>
       <ellipse cx="88" cy="44" rx="14" ry="12" fill="${cat.patchRight}" opacity="0.82"/>`
    : isRagdoll
    ? `<ellipse cx="60" cy="58" rx="28" ry="18" fill="${cat.patchLeft}" opacity="0.28"/>`
    : '';

  return `
    <svg class="silver-cat-svg" viewBox="0 0 120 120" width="100%" height="100%">
      <defs>
        <radialGradient id="furGrad-${cat.id}" cx="50%" cy="45%" r="55%">
          <stop offset="60%" stop-color="${cat.furMain}"/>
          <stop offset="100%" stop-color="${cat.furEdge}"/>
        </radialGradient>
        <radialGradient id="eyeGrad-${cat.id}" cx="42%" cy="38%" r="60%">
          <stop offset="0%" stop-color="${cat.eyeMain}"/>
          <stop offset="100%" stop-color="${cat.eyeDeep}"/>
        </radialGradient>
      </defs>

      <!-- Ears -->
      <path d="M 22 46 C 14 26 26 8 42 18 C 45 28 42 42 36 50 Z" fill="${cat.earFill}" stroke="${cat.earStroke}" stroke-width="2"/>
      <path d="M 25 40 C 20 28 28 15 37 20 C 39 28 38 35 34 41 Z" fill="#fecdd3"/>
      <path d="M 98 46 C 106 26 94 8 78 18 C 75 28 78 42 84 50 Z" fill="${isCalico ? '#334155' : cat.earFill}" stroke="${cat.earStroke}" stroke-width="2"/>
      <path d="M 95 40 C 100 28 92 15 83 20 C 81 28 82 35 86 41 Z" fill="#fecdd3"/>

      <!-- Head -->
      <ellipse cx="60" cy="65" rx="46" ry="38" fill="url(#furGrad-${cat.id})" stroke="${cat.earStroke}" stroke-width="2"/>
      ${patches}

      <!-- Forehead Stripes -->
      <path d="M 54 30 Q 60 26 66 30 M 50 36 Q 60 32 70 36" stroke="${cat.stripes}" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.65"/>

      <!-- Blush -->
      <ellipse cx="26" cy="72" rx="9" ry="5" fill="#ff7e67" opacity="0.45"/>
      <ellipse cx="94" cy="72" rx="9" ry="5" fill="#ff7e67" opacity="0.45"/>

      <!-- Eyes -->
      <g id="svg-neko-eyes">${eyesMarkup}</g>

      <!-- Muzzle & Mouth -->
      <ellipse cx="60" cy="74" rx="14" ry="9" fill="#ffffff" opacity="0.92"/>
      <path d="M 56 68 L 64 68 Q 60 73 56 68 Z" fill="#fb7185" stroke="#1e293b" stroke-width="1.5" stroke-linejoin="round"/>
      <path id="svg-neko-mouth" d="${mouthD}" fill="none" stroke="#334155" stroke-width="2" stroke-linecap="round"/>

      <!-- Whiskers -->
      <path d="M 24 70 L 10 68 M 24 74 L 8 75 M 24 78 L 11 81" stroke="#94a3b8" stroke-width="1.5" stroke-linecap="round" opacity="0.75"/>
      <path d="M 96 70 L 110 68 M 96 74 L 112 75 M 96 78 L 109 81" stroke="#94a3b8" stroke-width="1.5" stroke-linecap="round" opacity="0.75"/>

      <!-- Paws -->
      <g transform="translate(42, 92)">
        <ellipse cx="0" cy="4" rx="9" ry="6.5" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>
        <ellipse cx="0" cy="4" rx="4.5" ry="3.5" fill="#fda4af"/>
      </g>
      <g transform="translate(78, 92)">
        <ellipse cx="0" cy="4" rx="9" ry="6.5" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>
        <ellipse cx="0" cy="4" rx="4.5" ry="3.5" fill="#fda4af"/>
      </g>
    </svg>
  `;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { CAT_CATALOG, TOY_CATALOG, renderCatAvatarSVG };
}
