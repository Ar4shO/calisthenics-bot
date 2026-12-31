/* ==========================================================================
   exercises.js — Calisthenics exercise library (40 movements)
   Each entry:
   id, fa (Persian name), en (English name), category, level (1..4 unlock tier),
   equipment_fa, muscles_fa, cues_fa (3 form tips), mistake_fa, tempo (seconds),
   rest_s, is_hold, stress (body zones), calf_sensitive, calf_alt_id, anim, roles (used by program.js)
   ========================================================================== */
(function () {
  'use strict';

  var EXERCISES = [
    /* ------------------------------ WARM-UP / MOBILITY ------------------------------ */
    {
      id: 'shoulder_circles',
      fa: 'چرخش شانه',
      en: 'Shoulder Circles',
      category: 'warmup',
      level: 1,
      equipment_fa: 'بدون وسیله',
      muscles_fa: 'دلتوئید، عضلات چرخانندهٔ شانه',
      cues_fa: [
        'قفسهٔ سینه باز و شانه‌ها عقب؛ بازوها صاف',
        'چرخش آرام و کامل در دایرهٔ بزرگ، بدون تاب دادن تنه',
        'به هر دو جهت (جلو و عقب) مساوی بچرخ'
      ],
      mistake_fa: 'تاب دادن کمر به‌جای چرخیدن واقعی از مفصل شانه',
      tempo: { up: 0.8, hold: 0.1, down: 0.8 },
      rest_s: 20,
      is_hold: false,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['shoulder'],
      anim: 'shoulder_circles',
      roles: ['warmup']
    },
    {
      id: 'wrist_rocks',
      fa: 'آماده‌سازی مچ دست',
      en: 'Wrist Prep Rocks',
      category: 'warmup',
      level: 1,
      equipment_fa: 'زمین (مت)',
      muscles_fa: 'ساعد، مچ دست',
      cues_fa: [
        'کف دست کامل روی زمین و انگشت‌ها باز',
        'وزن را آرام جلو و عقب ببر تا مچ گرم شود',
        'دامنه بدون درد باشد؛ اگر تیر کشید زاویه را کم کن'
      ],
      mistake_fa: 'قفل کردن آرنج و ریختن ناگهانی تمام وزن روی مچ',
      tempo: { up: 1.0, hold: 0.4, down: 1.0 },
      rest_s: 20,
      is_hold: false,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['wrist'],
      anim: 'wrist_rocks',
      roles: ['warmup']
    },
    {
      id: 'cat_cow',
      fa: 'گربه–گاو',
      en: 'Cat-Cow',
      category: 'warmup',
      level: 1,
      equipment_fa: 'زمین (مت)',
      muscles_fa: 'ستون فقرات، شکم، کمر',
      cues_fa: [
        'دم: شکم را پایین بده و سینه را باز کن',
        'بازدم: کمر را گرد کن و چانه را جمع کن',
        'حرکت آرام از ستون فقرات، نه از گردن'
      ],
      mistake_fa: 'حرکت تند و ضربه‌ای یا فشار آوردن به گردن',
      tempo: { up: 1.4, hold: 0.3, down: 1.4 },
      rest_s: 20,
      is_hold: false,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['back'],
      anim: 'cat_cow',
      roles: ['warmup']
    },
    {
      id: 'deep_squat',
      fa: 'اسکات عمیق راه‌انداز',
      en: 'Deep Squat Mobility',
      category: 'warmup',
      level: 1,
      equipment_fa: 'بدون وسیله',
      muscles_fa: 'لگن، ران، مچ پا',
      cues_fa: [
        'پاشنه‌ها روی زمین بماند؛ اگر بلند شد پاها را کمی بازتر کن',
        'سینه بالا و کمر صاف در پایین‌ترین نقطه',
        'زانوها هم‌جهت پنجه باز شوند'
      ],
      mistake_fa: 'بلند شدن پاشنه یا گرد شدن کمر در انتهای حرکت',
      tempo: { up: 1.2, hold: 1.4, down: 1.2 },
      rest_s: 20,
      is_hold: true,
      calf_sensitive: true,
      calf_alt_id: 'hip_hinge',
      stress: ['knee', 'calf'],
      anim: 'deep_squat',
      roles: ['warmup']
    },

    /* ------------------------------------ PULL ------------------------------------ */
    {
      id: 'dead_hang',
      fa: 'آویزان کامل',
      en: 'Dead Hang',
      category: 'pull',
      level: 1,
      equipment_fa: 'میلهٔ بارفیکس',
      muscles_fa: 'ساعد، لت، شانه',
      cues_fa: [
        'شانه‌ها را کمی از گوش‌ها دور کن و آرنج‌ها صاف',
        'بدن آرام آویزان؛ بدون تاب و تکان تند',
        'نفس منظم و شکم کمی سفت'
      ],
      mistake_fa: 'رها کردن کامل شانه‌ها بدون کنترل یا تاب دادن تند',
      tempo: { up: 1.0, hold: 2.2, down: 1.0 },
      rest_s: 60,
      is_hold: true,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['shoulder', 'wrist'],
      anim: 'dead_hang',
      roles: ['pull_hold', 'pull_acc', 'skill_pull']
    },
    {
      id: 'scap_pullup',
      fa: 'بارفیکس کتفی',
      en: 'Scapular Pull-up',
      category: 'pull',
      level: 1,
      equipment_fa: 'میلهٔ بارفیکس',
      muscles_fa: 'ذوزنقهٔ تحتانی، لت، پشت شانه',
      cues_fa: [
        'بدون خم کردن آرنج، شانه‌ها را پایین بکش',
        'سینه را کمی بالا بیاور و کتف‌ها را به هم نزدیک کن',
        'پایین آمدن آهسته و کنترل‌شده تا آویزان کامل'
      ],
      mistake_fa: 'خم کردن آرنج و تبدیل شدن به بارفیکس کوچک',
      tempo: { up: 1.2, hold: 0.5, down: 1.4 },
      rest_s: 60,
      is_hold: false,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['shoulder', 'wrist', 'elbow'],
      anim: 'scap_pullup',
      roles: ['pull_acc', 'skill_pull']
    },
    {
      id: 'inv_row',
      fa: 'رو کشیدهٔ معکوس',
      en: 'Inverted Row',
      category: 'pull',
      level: 1,
      equipment_fa: 'میلهٔ کوتاه یا میز محکم',
      muscles_fa: 'لت، وسط پشت، جلو بازو، هسته',
      cues_fa: [
        'بدن یک خط صاف از سر تا پاشنه',
        'سینه را به میله برسان و کتف‌ها را جمع کن',
        'کنترل‌شده پایین بیا تا آرنج‌ها کامل صاف شوند'
      ],
      mistake_fa: 'افتادن لگن یا بالا بردن باسن به سمت سقف',
      tempo: { up: 1.1, hold: 0.3, down: 1.5 },
      rest_s: 75,
      is_hold: false,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['shoulder', 'elbow', 'wrist'],
      anim: 'inv_row',
      roles: ['pull_main', 'pull_acc']
    },
    {
      id: 'neg_pullup',
      fa: 'بارفیکس منفی',
      en: 'Negative Pull-up',
      category: 'pull',
      level: 1,
      equipment_fa: 'میلهٔ بارفیکس',
      muscles_fa: 'لت، جلو بازو، ساعد',
      cues_fa: [
        'با پرش به بالای میله برو و آهسته پایین بیا',
        'حدود ۴ ثانیه پایین آمدن؛ سینه به میله نزدیک بماند',
        'در پایین کامل آویزان شو و دوباره پرش کن'
      ],
      mistake_fa: 'رها کردن یک‌بارهٔ بدن در انتهای حرکت',
      tempo: { up: 0.5, hold: 0.4, down: 3.0 },
      rest_s: 75,
      is_hold: false,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['shoulder', 'elbow', 'wrist'],
      anim: 'neg_pullup',
      roles: ['pull_main', 'pull_acc']
    },
    {
      id: 'pullup',
      fa: 'بارفیکس کامل',
      en: 'Full Pull-up',
      category: 'pull',
      level: 2,
      equipment_fa: 'میلهٔ بارفیکس',
      muscles_fa: 'لت، دلتوئید پشتی، جلو بازو، ساعد',
      cues_fa: [
        'از آویزان کامل شروع کن، بدون تاب دادن بدن',
        'سینه را بالا ببر و آرنج‌ها را به سمت پایین و عقب بکش',
        'چانه بالای میله؛ سپس آهسته تا صاف شدن کامل آرنج پایین بیا'
      ],
      mistake_fa: 'تاب دادن پاها یا نصفه بالا کشیدن',
      tempo: { up: 1.4, hold: 0.4, down: 1.8 },
      rest_s: 90,
      is_hold: false,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['shoulder', 'elbow', 'wrist'],
      anim: 'pullup',
      roles: ['pull_main']
    },
    {
      id: 'explosive_pullup',
      fa: 'بارفیکس انفجاری',
      en: 'Explosive Chest-to-Bar Pull-up',
      category: 'pull',
      level: 4,
      equipment_fa: 'میلهٔ بارفیکس',
      muscles_fa: 'لت، جلو بازو، هسته',
      cues_fa: [
        'با تمام قدرت بالا بکش تا قفسهٔ سینه به میله برسد',
        'بالا آمدن انفجاری، پایین آمدن کنترل‌شده',
        'از تاب دادن افراطی پرهیز کن؛ شکم را سفت نگه دار'
      ],
      mistake_fa: 'فرود آوردن ناگهانی بدن یا صاف نکردن کامل آرنج در پایین',
      tempo: { up: 0.5, hold: 0.15, down: 1.2 },
      rest_s: 120,
      is_hold: false,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['shoulder', 'elbow', 'wrist'],
      anim: 'explosive_pullup',
      roles: ['pull_main']
    },
    {
      id: 'archer_pullup',
      fa: 'بارفیکس کمانی',
      en: 'Archer Pull-up',
      category: 'pull',
      level: 3,
      equipment_fa: 'میلهٔ بارفیکس',
      muscles_fa: 'لت، جلو بازو، چرخانندهٔ شانه',
      cues_fa: [
        'دست‌ها بازتر از عرض شانه روی میله',
        'بدن را به سمت یک دست ببر و همان آرنج را خم کن؛ دست دیگر صاف بماند',
        'هر دو طرف را مساوی و کنترل‌شده انجام بده'
      ],
      mistake_fa: 'خم کردن هم‌زمان هر دو آرنج و تبدیل شدن به بارفیکس معمولی',
      tempo: { up: 1.5, hold: 0.4, down: 1.5 },
      rest_s: 105,
      is_hold: false,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['shoulder', 'elbow', 'wrist'],
      anim: 'archer_pullup',
      roles: ['pull_main']
    },
    {
      id: 'muscleup',
      fa: 'ماسل‌آپ',
      en: 'Muscle-up',
      category: 'skill',
      level: 4,
      equipment_fa: 'میلهٔ بارفیکس',
      muscles_fa: 'لت، سینه، سه‌سر بازو، هسته',
      cues_fa: [
        'بارفیکس را انفجاری تا قفسهٔ سینه بکش',
        'چرخش سریع مچ‌ها و آوردن آرنج‌ها به عقب و بالا',
        'در بالا آرنج‌ها کامل صاف و شانه‌ها بالای میله'
      ],
      mistake_fa: 'فرود ناگهانی به پایین یا جدا کردن حرکت از پول‌آپ قوی',
      tempo: { up: 0.45, hold: 0.35, down: 1.0 },
      rest_s: 120,
      is_hold: false,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['shoulder', 'elbow', 'wrist'],
      anim: 'muscleup',
      roles: ['skill_pull', 'pull_main']
    },
    {
      id: 'tuck_front_lever',
      fa: 'فرانت لور جمع',
      en: 'Tuck Front Lever',
      category: 'skill',
      level: 3,
      equipment_fa: 'میلهٔ بارفیکس',
      muscles_fa: 'لت، هسته، کتف، پشت',
      cues_fa: [
        'از آویزان، بدن را تا افقی بچرخان و زانوها را جمع کن',
        'کتف‌ها را پایین و باز نگه دار؛ کمر گرد نشود',
        'بدن یک‌تکه حرکت کند و آرنج‌ها صاف بمانند'
      ],
      mistake_fa: 'افتادن باسن یا باز شدن بی‌کنترل زانوها',
      tempo: { up: 1.4, hold: 2.0, down: 1.4 },
      rest_s: 120,
      is_hold: true,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['shoulder', 'elbow', 'wrist', 'back'],
      anim: 'tuck_front_lever',
      roles: ['skill_pull']
    },

    /* ------------------------------------ PUSH ------------------------------------ */
    {
      id: 'incline_pushup',
      fa: 'شنا سوئدی شیب‌دار',
      en: 'Incline Push-up',
      category: 'push',
      level: 1,
      equipment_fa: 'میز یا نیمکت محکم',
      muscles_fa: 'سینه، سه‌سر بازو، دلتوئید قدامی',
      cues_fa: [
        'دست‌ها کمی بازتر از شانه روی لبهٔ محکم',
        'بدن صاف از سر تا پاشنه؛ لگن نیفتد',
        'سینه را به لبه نزدیک کن و آرنج‌ها را ۴۵ درجه باز کن'
      ],
      mistake_fa: 'افتادن لگن یا خم کردن زانوها',
      tempo: { up: 1.0, hold: 0.2, down: 1.2 },
      rest_s: 60,
      is_hold: false,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['shoulder', 'elbow', 'wrist'],
      anim: 'incline_pushup',
      roles: ['push_main', 'push_acc']
    },
    {
      id: 'knee_pushup',
      fa: 'شنا سوئدی زانو',
      en: 'Knee Push-up',
      category: 'push',
      level: 1,
      equipment_fa: 'زمین (مت)',
      muscles_fa: 'سینه، سه‌سر بازو، هسته',
      cues_fa: [
        'زانوها روی زمین؛ بدن یک خط صاف از سر تا زانو',
        'سینه را بین دست‌ها پایین ببر',
        'کف دست‌ها زیر شانه و کمی پهن‌تر از عرض شانه'
      ],
      mistake_fa: 'بالا بردن باسن یا جلو افتادن سینه از دست‌ها',
      tempo: { up: 1.0, hold: 0.2, down: 1.2 },
      rest_s: 60,
      is_hold: false,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['shoulder', 'elbow', 'wrist'],
      anim: 'knee_pushup',
      roles: ['push_main', 'push_acc']
    },
    {
      id: 'pushup',
      fa: 'شنا سوئدی کامل',
      en: 'Full Push-up',
      category: 'push',
      level: 2,
      equipment_fa: 'زمین (مت)',
      muscles_fa: 'سینه، سه‌سر بازو، دلتوئید قدامی، هسته',
      cues_fa: [
        'بدن یک خط صاف؛ شکم و باسن سفت',
        'آرنج‌ها ۴۵ درجه به عقب باز شوند، نه کاملاً کنار تنه',
        'سینه نزدیک زمین؛ سپس با قدرت بالا بیا'
      ],
      mistake_fa: 'افتادن کمر یا جلو آوردن گردن',
      tempo: { up: 1.0, hold: 0.2, down: 1.4 },
      rest_s: 75,
      is_hold: false,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['shoulder', 'elbow', 'wrist'],
      anim: 'pushup',
      roles: ['push_main', 'push_acc']
    },
    {
      id: 'diamond_pushup',
      fa: 'شنا سوئدی لوزی',
      en: 'Diamond Push-up',
      category: 'push',
      level: 2,
      equipment_fa: 'زمین (مت)',
      muscles_fa: 'سه‌سر بازو، سینهٔ داخلی، دلتوئید قدامی',
      cues_fa: [
        'شست و انگشت‌های اشاره کنار هم؛ شکل لوزی',
        'آرنج‌ها نزدیک تنه بمانند',
        'بدن صاف و هسته سفت'
      ],
      mistake_fa: 'باز کردن آرنج‌ها به بیرون یا جلو رفتن دست‌ها',
      tempo: { up: 0.9, hold: 0.2, down: 1.2 },
      rest_s: 75,
      is_hold: false,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['shoulder', 'elbow', 'wrist'],
      anim: 'diamond_pushup',
      roles: ['push_acc']
    },
    {
      id: 'archer_pushup',
      fa: 'شنا سوئدی کمانی',
      en: 'Archer Push-up',
      category: 'push',
      level: 3,
      equipment_fa: 'زمین (مت)',
      muscles_fa: 'سینه، سه‌سر بازو، هسته',
      cues_fa: [
        'دست‌ها پهن؛ بدن به سمت دست خم‌شده حرکت کند',
        'دست دیگر صاف و کشیده بماند',
        'لگن صاف بماند و به یک طرف نچرخد'
      ],
      mistake_fa: 'خم شدن هر دو آرنج یا فرو ریختن لگن به یک سمت',
      tempo: { up: 1.1, hold: 0.2, down: 1.3 },
      rest_s: 90,
      is_hold: false,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['shoulder', 'elbow', 'wrist'],
      anim: 'archer_pushup',
      roles: ['push_acc']
    },
    {
      id: 'pseudo_planche',
      fa: 'شنا سوئدی پلانچ',
      en: 'Pseudo Planche Push-up',
      category: 'push',
      level: 3,
      equipment_fa: 'زمین (مت)',
      muscles_fa: 'دلتوئید قدامی، سینه، سه‌سر بازو، هسته',
      cues_fa: [
        'دست‌ها کنار کمر و انگشت‌ها به سمت عقب',
        'بدن را جلوتر از دست‌ها ببر؛ آرنج‌ها چسبیده به پهلو',
        'لگن نیفتد؛ بدن یک خط صاف'
      ],
      mistake_fa: 'از دست دادن صافی بدن یا جمع کردن پاها زیر تنه',
      tempo: { up: 1.1, hold: 0.2, down: 1.3 },
      rest_s: 90,
      is_hold: false,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['shoulder', 'elbow', 'wrist'],
      anim: 'pseudo_planche',
      roles: ['push_acc']
    },
    {
      id: 'planche_lean',
      fa: 'لین پلانچ',
      en: 'Planche Lean',
      category: 'skill',
      level: 2,
      equipment_fa: 'زمین (مت)',
      muscles_fa: 'دلتوئید قدامی، سینه، هسته، مچ',
      cues_fa: [
        'آرنج‌ها صاف؛ شانه‌ها را جلوتر از دست‌ها ببر',
        'بدن یک خط صاف، باسن جمع و شکم سفت',
        'آرام جلو برو؛ فقط تا جایی که کنترل داری'
      ],
      mistake_fa: 'خم کردن آرنج‌ها یا افتادن لگن',
      tempo: { up: 1.2, hold: 2.0, down: 1.2 },
      rest_s: 90,
      is_hold: true,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['shoulder', 'elbow', 'wrist'],
      anim: 'planche_lean',
      roles: ['skill_push']
    },
    {
      id: 'bench_dip',
      fa: 'دیپ نیمکت',
      en: 'Bench Dip',
      category: 'push',
      level: 1,
      equipment_fa: 'نیمکت یا لبهٔ محکم',
      muscles_fa: 'سه‌سر بازو، سینهٔ تحتانی، دلتوئید قدامی',
      cues_fa: [
        'دست‌ها روی لبه، آرنج‌ها رو به عقب',
        'آرنج‌ها تا ۹۰ درجه خم شوند؛ باسن نزدیک نیمکت',
        'شانه‌ها را از گوش دور و پایین نگه دار'
      ],
      mistake_fa: 'فاصله انداختن باسن از نیمکت و فشار روی شانه',
      tempo: { up: 1.1, hold: 0.2, down: 1.3 },
      rest_s: 75,
      is_hold: false,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['shoulder', 'elbow', 'wrist'],
      anim: 'bench_dip',
      roles: ['push_main', 'push_acc']
    },
    {
      id: 'dip',
      fa: 'دیپ پارالل',
      en: 'Parallel Bar Dip',
      category: 'push',
      level: 2,
      equipment_fa: 'پارالل',
      muscles_fa: 'سه‌سر بازو، سینه، دلتوئید قدامی',
      cues_fa: [
        'در بالا آرنج‌ها کامل صاف و شانه‌ها پایین',
        'آرنج‌ها را به عقب خم کن تا بازوها موازی زمین شوند',
        'تنه کمی جلو؛ بدون تاب دادن پاها'
      ],
      mistake_fa: 'بالا رفتن شانه‌ها به سمت گوش‌ها یا نصفه دیپ',
      tempo: { up: 1.2, hold: 0.2, down: 1.4 },
      rest_s: 90,
      is_hold: false,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['shoulder', 'elbow', 'wrist'],
      anim: 'dip',
      roles: ['push_main']
    },
    {
      id: 'pike_pushup',
      fa: 'شنا سوئدی پایک',
      en: 'Pike Push-up',
      category: 'push',
      level: 2,
      equipment_fa: 'زمین (مت)',
      muscles_fa: 'دلتوئید قدامی، سه‌سر بازو، بالای سینه',
      cues_fa: [
        'باسن بالا به شکل هفت؛ سر بین دست‌ها',
        'تاج سر را آرام به زمین نزدیک کن',
        'آرنج‌ها ۴۵ درجه به بیرون باز شوند'
      ],
      mistake_fa: 'قوس دادن کمر یا جلو بردن آرنج‌ها به‌جای فشار عمودی',
      tempo: { up: 1.0, hold: 0.2, down: 1.2 },
      rest_s: 75,
      is_hold: false,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['shoulder', 'elbow', 'wrist'],
      anim: 'pike_pushup',
      roles: ['push_main', 'push_acc']
    },
    {
      id: 'handstand',
      fa: 'ایستادن روی دست (دیوار)',
      en: 'Wall Handstand Hold',
      category: 'skill',
      level: 2,
      equipment_fa: 'دیوار',
      muscles_fa: 'شانه‌ها، سه‌سر بازو، هسته، مچ',
      cues_fa: [
        'شکم سفت و بدن یک خط صاف رو به دیوار',
        'انگشت‌ها باز؛ وزن روی پایهٔ انگشتان',
        'آرنج‌ها صاف و شانه‌ها را به سمت گوش بالا بفرست'
      ],
      mistake_fa: 'قوس دادن کمر و باز کردن دنده‌ها',
      tempo: { up: 1.0, hold: 2.4, down: 1.0 },
      rest_s: 90,
      is_hold: true,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['shoulder', 'elbow', 'wrist'],
      anim: 'handstand',
      roles: ['skill_push']
    },
    {
      id: 'hspu',
      fa: 'شنا سوئدی روی دست',
      en: 'Handstand Push-up (HSPU)',
      category: 'skill',
      level: 4,
      equipment_fa: 'دیوار',
      muscles_fa: 'شانه‌ها، سه‌سر بازو، ذوزنقه، هسته',
      cues_fa: [
        'از هندستند شروع کن؛ تاج سر را آرام به زمین نزدیک کن',
        'آرنج‌ها ۴۵ درجه به بیرون و پایین',
        'با فشار شانه‌ها بالا بیا و بدن را یک خط صاف نگه دار'
      ],
      mistake_fa: 'قوس دادن کمر یا فرود آوردن سر بدون کنترل',
      tempo: { up: 1.0, hold: 0.2, down: 1.2 },
      rest_s: 105,
      is_hold: false,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['shoulder', 'elbow', 'wrist'],
      anim: 'hspu',
      roles: ['skill_push', 'push_main']
    },

    /* ------------------------------------ CORE ------------------------------------ */
    {
      id: 'plank',
      fa: 'پلانک',
      en: 'Plank',
      category: 'core',
      level: 1,
      equipment_fa: 'زمین (مت)',
      muscles_fa: 'شکم، هسته، شانه‌ها، باسن',
      cues_fa: [
        'آرنج زیر شانه؛ ساعد روی زمین',
        'بدن یک خط صاف از سر تا پاشنه',
        'شکم و باسن را سفت کن و نفس بکش'
      ],
      mistake_fa: 'افتادن کمر یا بالا بردن زیاد باسن',
      tempo: { up: 0.8, hold: 2.4, down: 0.8 },
      rest_s: 45,
      is_hold: true,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['shoulder'],
      anim: 'plank',
      roles: ['core_a']
    },
    {
      id: 'side_plank',
      fa: 'پلانک پهلو',
      en: 'Side Plank',
      category: 'core',
      level: 1,
      equipment_fa: 'زمین (مت)',
      muscles_fa: 'عضلات مورب شکم، هسته، شانه',
      cues_fa: [
        'آرنج زیر شانه؛ ساعد روی زمین',
        'بدن یک خط صاف از سر تا پاشنه',
        'لگن را بالا نگه دار؛ دست آزاد را بالا ببر'
      ],
      mistake_fa: 'افتادن لگن به سمت زمین یا چرخش تنه',
      tempo: { up: 0.8, hold: 2.4, down: 0.8 },
      rest_s: 45,
      is_hold: true,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['shoulder'],
      anim: 'side_plank',
      roles: ['core_b']
    },
    {
      id: 'hollow_hold',
      fa: 'هالو هولد',
      en: 'Hollow Body Hold',
      category: 'core',
      level: 2,
      equipment_fa: 'زمین (مت)',
      muscles_fa: 'شکم، هسته، خم‌کننده‌های لگن',
      cues_fa: [
        'کمر را به زمین بچسبان',
        'سر، شانه‌ها و پاها کمی بالا؛ بدن شکل موز',
        'دست‌ها کنار گوش و کشیده'
      ],
      mistake_fa: 'فاصله انداختن کمر از زمین یا پایین آوردن بیش‌ازحد پاها',
      tempo: { up: 1.0, hold: 2.2, down: 1.0 },
      rest_s: 60,
      is_hold: true,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['shoulder'],
      anim: 'hollow_hold',
      roles: ['core_a']
    },
    {
      id: 'arch_hold',
      fa: 'سوپرمن (قوس پشت)',
      en: 'Arch Hold (Superman)',
      category: 'core',
      level: 1,
      equipment_fa: 'زمین (مت)',
      muscles_fa: 'کمر، باسن، پشت شانه',
      cues_fa: [
        'دست‌ها جلو کشیده، شکم روی زمین',
        'سینه و پاها را هم‌زمان از زمین جدا کن',
        'گردن در امتداد ستون فقرات؛ نگاه رو به زمین'
      ],
      mistake_fa: 'فشار بیش‌ازحد به گردن یا بلند کردن ناگهانی پاها',
      tempo: { up: 1.0, hold: 2.0, down: 1.0 },
      rest_s: 45,
      is_hold: true,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['back'],
      anim: 'arch_hold',
      roles: ['core_c']
    },
    {
      id: 'hanging_knee_raise',
      fa: 'بالا آوردن زانو از بارفیکس',
      en: 'Hanging Knee Raise',
      category: 'core',
      level: 2,
      equipment_fa: 'میلهٔ بارفیکس',
      muscles_fa: 'شکم، خم‌کننده‌های لگن',
      cues_fa: [
        'از آویزان کامل شروع کن؛ بدون تاب',
        'زانوها را تا بالای باسن بالا بیاور',
        'آرام پایین بیا و تنه را ثابت نگه دار'
      ],
      mistake_fa: 'تاب دادن بدن یا استفاده از شتاب برای بالا آوردن زانو',
      tempo: { up: 0.9, hold: 0.3, down: 1.4 },
      rest_s: 60,
      is_hold: false,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['shoulder', 'wrist', 'elbow'],
      anim: 'hanging_knee_raise',
      roles: ['core_b']
    },
    {
      id: 'tuck_lsit',
      fa: 'ال‌سیت جمع',
      en: 'Tuck L-sit',
      category: 'core',
      level: 2,
      equipment_fa: 'پارالل یا زمین (مت)',
      muscles_fa: 'شکم، خم‌کننده‌های لگن، سه‌سر بازو، شانه',
      cues_fa: [
        'دست‌ها کنار باسن؛ آرنج صاف و شانه‌ها رو به پایین',
        'زانوها را به سمت سینه جمع کن و پاها را از زمین بلند کن',
        'بدن را جمع و کنترل‌شده نگه دار'
      ],
      mistake_fa: 'جمع کردن شانه‌ها به سمت گوش یا فشار زیاد روی گردن',
      tempo: { up: 1.2, hold: 2.0, down: 1.2 },
      rest_s: 75,
      is_hold: true,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['shoulder', 'elbow', 'wrist'],
      anim: 'tuck_lsit',
      roles: ['core_c']
    },
    {
      id: 'lsit',
      fa: 'ال‌سیت کامل',
      en: 'Full L-sit',
      category: 'core',
      level: 3,
      equipment_fa: 'پارالل یا زمین (مت)',
      muscles_fa: 'شکم، خم‌کننده‌های لگن، چهارسر، سه‌سر بازو',
      cues_fa: [
        'دست‌ها کنار باسن و آرنج‌ها کامل صاف',
        'پاها را صاف جلو بکش تا با تنه زاویهٔ ۹۰ درجه بسازند',
        'شانه‌ها را پایین نگه دار و سینه را کمی جلو بده'
      ],
      mistake_fa: 'خم کردن زانوها یا بالا آمدن شانه‌ها به سمت گوش',
      tempo: { up: 1.3, hold: 2.0, down: 1.3 },
      rest_s: 90,
      is_hold: true,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['shoulder', 'elbow', 'wrist'],
      anim: 'lsit',
      roles: ['core_c']
    },

    /* ------------------------------------ LEGS ------------------------------------ */
    {
      id: 'assisted_squat',
      fa: 'اسکات کمکی (با تکیه)',
      en: 'Assisted Squat',
      category: 'legs',
      level: 1,
      equipment_fa: 'میله یا دستگیرهٔ محکم',
      muscles_fa: 'چهارسر ران، باسن، همسترینگ',
      cues_fa: [
        'دست‌ها را روی تکیه بگذار تا کمی از وزن کم شود',
        'پاها به عرض شانه؛ زانوها هم‌جهت پنجه',
        'باسن را عقب و پایین ببر؛ سینه بالا'
      ],
      mistake_fa: 'جمع کردن زانو به داخل یا بلند کردن پاشنه',
      tempo: { up: 1.2, hold: 0.4, down: 1.4 },
      rest_s: 60,
      is_hold: false,
      calf_sensitive: true,
      calf_alt_id: 'hip_hinge',
      stress: ['knee', 'calf'],
      anim: 'assisted_squat',
      roles: ['legs_main']
    },
    {
      id: 'squat',
      fa: 'اسکات وزن بدن',
      en: 'Bodyweight Squat',
      category: 'legs',
      level: 1,
      equipment_fa: 'بدون وسیله',
      muscles_fa: 'چهارسر ران، باسن، مرکز بدن',
      cues_fa: [
        'پاها به عرض شانه؛ پنجه‌ها کمی باز',
        'باسن را عقب و پایین ببر تا ران موازی زمین شود',
        'سینه بالا، پاشنه روی زمین و زانو هم‌جهت پنجه'
      ],
      mistake_fa: 'گرد شدن کمر یا جمع شدن زانوها به داخل',
      tempo: { up: 1.2, hold: 0.3, down: 1.4 },
      rest_s: 75,
      is_hold: false,
      calf_sensitive: true,
      calf_alt_id: 'hip_hinge',
      stress: ['knee', 'calf'],
      anim: 'squat',
      roles: ['legs_main']
    },
    {
      id: 'reverse_lunge',
      fa: 'لانج معکوس',
      en: 'Reverse Lunge',
      category: 'legs',
      level: 1,
      equipment_fa: 'بدون وسیله',
      muscles_fa: 'چهارسر، باسن، همسترینگ، تعادل',
      cues_fa: [
        'یک پا را صاف به عقب ببر و زانوی عقب را نزدیک زمین کن',
        'زانوی جلو روی مچ پا؛ تنه صاف',
        'با فشار پای جلو برگرد بالا'
      ],
      mistake_fa: 'گذاشتن وزن روی زانوی عقب یا خم شدن تنه به جلو',
      tempo: { up: 1.2, hold: 0.3, down: 1.4 },
      rest_s: 75,
      is_hold: false,
      calf_sensitive: true,
      calf_alt_id: 'side_leg_raise',
      stress: ['knee', 'calf'],
      anim: 'reverse_lunge',
      roles: ['legs_acc']
    },
    {
      id: 'bulgarian_split_squat',
      fa: 'اسکات بلغاری',
      en: 'Bulgarian Split Squat',
      category: 'legs',
      level: 3,
      equipment_fa: 'نیمکت یا صندلی محکم',
      muscles_fa: 'چهارسر، باسن، تعادل',
      cues_fa: [
        'پای عقب روی نیمکت؛ پای جلو یک قدم جلوتر',
        'تنه صاف و کمی جلو متمایل؛ باسن پایین',
        'زانوی جلو هم‌جهت پنجه؛ وزن روی پای جلو'
      ],
      mistake_fa: 'جمع شدن زانوی جلو به داخل یا کوتاه بودن دامنه',
      tempo: { up: 1.2, hold: 0.3, down: 1.4 },
      rest_s: 90,
      is_hold: false,
      calf_sensitive: true,
      calf_alt_id: 'glute_bridge',
      stress: ['knee', 'calf'],
      anim: 'bulgarian_split_squat',
      roles: ['legs_main']
    },
    {
      id: 'glute_bridge',
      fa: 'گلوت بریج',
      en: 'Glute Bridge',
      category: 'legs',
      level: 1,
      equipment_fa: 'زمین (مت)',
      muscles_fa: 'باسن، همسترینگ، هسته',
      cues_fa: [
        'کف پا روی زمین و زانوها خم',
        'باسن را با فشار گلوت بالا ببر و در بالا نگه دار',
        'دنده‌ها پایین؛ کمر قوس اضافه نگیرد'
      ],
      mistake_fa: 'بلند کردن باسن با فشار کمر به‌جای عضلهٔ باسن',
      tempo: { up: 1.0, hold: 0.5, down: 1.2 },
      rest_s: 45,
      is_hold: false,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: [],
      anim: 'glute_bridge',
      roles: ['legs_glute']
    },
    {
      id: 'hip_hinge',
      fa: 'لولای لگن',
      en: 'Hip Hinge',
      category: 'legs',
      level: 1,
      equipment_fa: 'بدون وسیله',
      muscles_fa: 'همسترینگ، باسن، کمر',
      cues_fa: [
        'زانوها کمی خم و ثابت',
        'باسن را به عقب بفرست و تنه را خم کن؛ کمر صاف',
        'با فشار باسن برگرد بالا و باسن را جمع کن'
      ],
      mistake_fa: 'گرد کردن کمر یا خم کردن زانوها مثل اسکات',
      tempo: { up: 1.2, hold: 0.4, down: 1.4 },
      rest_s: 45,
      is_hold: false,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: ['back'],
      anim: 'hip_hinge',
      roles: ['legs_acc2']
    },
    {
      id: 'side_leg_raise',
      fa: 'بالا آوردن پا از پهلو',
      en: 'Side-Lying Leg Raise',
      category: 'legs',
      level: 1,
      equipment_fa: 'زمین (مت)',
      muscles_fa: 'باسن (بخش میانی)، عضلات کنار لگن',
      cues_fa: [
        'به پهلو دراز بکش و بدن را صاف نگه دار',
        'پای بالایی را صاف و بدون چرخش لگن بالا ببر',
        'آرام پایین بیا و تنه را تاب نده'
      ],
      mistake_fa: 'چرخاندن لگن به عقب یا استفاده از شتاب',
      tempo: { up: 1.0, hold: 0.3, down: 1.2 },
      rest_s: 45,
      is_hold: false,
      calf_sensitive: false,
      calf_alt_id: null,
      stress: [],
      anim: 'side_leg_raise',
      roles: ['legs_acc2']
    },
    {
      id: 'calf_raise',
      fa: 'پنجه بلند روی ساق',
      en: 'Standing Calf Raise',
      category: 'legs',
      level: 1,
      equipment_fa: 'زمین (مت) یا لبهٔ پله',
      muscles_fa: 'ساق، دوقلو، نعلی',
      cues_fa: [
        'پاشنه‌ها را تا آخرین حد بالا بیاور',
        'در بالا یک ثانیه نگه دار و تعادل را حفظ کن',
        'آرام پایین بیا تا ساق کشش بگیرد'
      ],
      mistake_fa: 'پریدن و استفاده از شتاب به‌جای انقباض ساق',
      tempo: { up: 0.5, hold: 0.6, down: 0.9 },
      rest_s: 45,
      is_hold: false,
      calf_sensitive: true,
      calf_alt_id: 'glute_bridge',
      stress: ['calf'],
      anim: 'calf_raise',
      roles: ['legs_acc']
    }
  ];

  /* -------------------------- v1.3 equipment audit -------------------------- */
  /* Tags: 'bar' = میلهٔ بارفیکس, 'dip' = پارالل / میلهٔ دیپ.
     Everything else (floor, wall, sturdy table/bench/chair) is assumed available at home.
     altEquip: alternative equipment that can satisfy the requirement (rings → ring dips). */
  var EQUIPMENT = {
    shoulder_circles: [], wrist_rocks: [], cat_cow: [], deep_squat: [],
    dead_hang: ['bar'], scap_pullup: ['bar'], inv_row: [], neg_pullup: ['bar'],
    pullup: ['bar'], explosive_pullup: ['bar'], archer_pullup: ['bar'], muscleup: ['bar'],
    tuck_front_lever: ['bar'],
    incline_pushup: [], knee_pushup: [], pushup: [], diamond_pushup: [], archer_pushup: [],
    pseudo_planche: [], planche_lean: [], bench_dip: [], dip: ['dip'], pike_pushup: [],
    handstand: [], hspu: [],
    plank: [], side_plank: [], hollow_hold: [], arch_hold: [], hanging_knee_raise: ['bar'],
    tuck_lsit: [], lsit: [],
    assisted_squat: [], squat: [], reverse_lunge: [], bulgarian_split_squat: [],
    glute_bridge: [], hip_hinge: [], side_leg_raise: [], calf_raise: []
  };
  var ALT_EQUIPMENT = { dip: ['rings'] };
  for (var ei = 0; ei < EXERCISES.length; ei++) {
    var exItem = EXERCISES[ei];
    exItem.equipment = EQUIPMENT[exItem.id] ? EQUIPMENT[exItem.id].slice() : [];
    exItem.altEquip = ALT_EQUIPMENT[exItem.id] ? ALT_EQUIPMENT[exItem.id].slice() : [];
  }

  var BY_ID = {};
  for (var i = 0; i < EXERCISES.length; i++) BY_ID[EXERCISES[i].id] = EXERCISES[i];

  window.CAL_EXERCISES = EXERCISES;
  window.CAL_EX_BY_ID = BY_ID;
  window.CAL_CATEGORIES = {
    warmup: { fa: 'گرم‌کردن', en: 'Warm-up' },
    pull: { fa: 'کشش', en: 'Pull' },
    push: { fa: 'فشار', en: 'Push' },
    core: { fa: 'مرکز بدن', en: 'Core' },
    legs: { fa: 'پا', en: 'Legs' },
    skill: { fa: 'مهارت', en: 'Skill' }
  };
})();
