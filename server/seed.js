require('dotenv').config();
const bcrypt = require('bcryptjs');
const { db, createNotification, logActivity } = require('./db');
const { runSlaScan } = require('./services/slaService');

function hoursFromNow(hours) {
  return new Date(Date.now() + hours * 3600000).toISOString();
}

function seed() {
  console.log('Resetting and seeding AgencyFlow (ADsys) database...');

  db.exec(`
    PRAGMA foreign_keys = OFF;
    DELETE FROM activity_logs;
    DELETE FROM notifications;
    DELETE FROM comments;
    DELETE FROM revisions;
    DELETE FROM tasks;
    DELETE FROM campaigns;
    DELETE FROM clients;
    DELETE FROM users;
    DELETE FROM departments;
    DELETE FROM sqlite_sequence;
    PRAGMA foreign_keys = ON;
  `);

  // 1. Departments
  const insertDept = db.prepare(`
    INSERT INTO departments (code, name_ar, name_en, color) VALUES (?, ?, ?, ?)
  `);

  const deptContent = Number(insertDept.run('CNT', 'المحتوى والإبداع', 'Content & Copywriting', '#0ea5e9').lastInsertRowid);
  const deptDesign = Number(insertDept.run('GRF', 'التصميم الجرافيكي', 'Graphic Design', '#6366f1').lastInsertRowid);
  const deptVideo = Number(insertDept.run('VID', 'المونتاج والموشن', 'Video & Motion', '#ec4899').lastInsertRowid);
  const deptMedia = Number(insertDept.run('MED', 'الميديا باينج', 'Media Buying', '#10b981').lastInsertRowid);
  const deptMod = Number(insertDept.run('MOD', 'الموديريشن', 'Moderation', '#f59e0b').lastInsertRowid);

  // 2. Users (password for all demo accounts: 123456)
  const hash = bcrypt.hashSync('123456', 10);
  const insertUser = db.prepare(`
    INSERT INTO users (name, email, password_hash, role, department_id, daily_capacity_points, title_ar, title_en, preferred_lang)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const adminId = Number(
    insertUser.run('طارق منصور', 'admin@adsys.agency', hash, 'admin', null, 10, 'مدير العمليات', 'Operations Director', 'ar').lastInsertRowid
  );
  const am1Id = Number(
    insertUser.run('سارة العلي', 'sara.am@adsys.agency', hash, 'account_manager', null, 10, 'Account Manager أول', 'Senior Account Manager', 'ar').lastInsertRowid
  );
  const am2Id = Number(
    insertUser.run('كريم نبيل', 'karim.am@adsys.agency', hash, 'account_manager', null, 10, 'Account Manager', 'Account Manager', 'en').lastInsertRowid
  );

  // Team Leaders
  const tlDesignId = Number(
    insertUser.run('مريم حسام', 'mariam.tl@adsys.agency', hash, 'team_leader', deptDesign, 8, 'قائد فريق الجرافيك', 'Graphic Design TL', 'ar').lastInsertRowid
  );
  const tlContentId = Number(
    insertUser.run('أحمد شريف', 'ahmed.tl@adsys.agency', hash, 'team_leader', deptContent, 8, 'قائد فريق المحتوى', 'Content TL', 'ar').lastInsertRowid
  );
  const tlVideoId = Number(
    insertUser.run('يوسف خالد', 'youssef.tl@adsys.agency', hash, 'team_leader', deptVideo, 8, 'قائد فريق المونتاج', 'Video & Motion TL', 'ar').lastInsertRowid
  );
  const tlMediaId = Number(
    insertUser.run('ندى فؤاد', 'nada.tl@adsys.agency', hash, 'team_leader', deptMedia, 8, 'قائد فريق الميديا باينج', 'Media Buying TL', 'en').lastInsertRowid
  );

  // Execution Team Members
  const des1Id = Number(
    insertUser.run('عمر وائل', 'omar.des@adsys.agency', hash, 'member', deptDesign, 10, 'مصمم جرافيك أول', 'Senior Graphic Designer', 'ar').lastInsertRowid
  );
  const des2Id = Number(
    insertUser.run('هبة سمير', 'heba.des@adsys.agency', hash, 'member', deptDesign, 10, 'مصممة جرافيك', 'Graphic Designer', 'ar').lastInsertRowid
  );
  const cnt1Id = Number(
    insertUser.run('رنا مجدي', 'rana.cnt@adsys.agency', hash, 'member', deptContent, 10, 'كاتبة محتوى إبداعي', 'Creative Copywriter', 'ar').lastInsertRowid
  );
  const vid1Id = Number(
    insertUser.run('زياد عماد', 'ziad.vid@adsys.agency', hash, 'member', deptVideo, 10, 'مونتير وموشن جرافيك', 'Video Editor & Motion', 'ar').lastInsertRowid
  );
  const mod1Id = Number(
    insertUser.run('نور طارق', 'nour.mod@adsys.agency', hash, 'member', deptMod, 10, 'أخصائية موديريشن', 'Community Moderator', 'ar').lastInsertRowid
  );

  // Link department leaders
  const setLeader = db.prepare('UPDATE departments SET leader_id = ? WHERE id = ?');
  setLeader.run(tlContentId, deptContent);
  setLeader.run(tlDesignId, deptDesign);
  setLeader.run(tlVideoId, deptVideo);
  setLeader.run(tlMediaId, deptMedia);
  setLeader.run(adminId, deptMod);

  // 3. Clients & Campaigns
  const insertClient = db.prepare(`
    INSERT INTO clients (name, industry, brand_kit_url, account_manager_id, notes)
    VALUES (?, ?, ?, ?, ?)
  `);
  const cNile = Number(
    insertClient.run('Nile Roasters Coffee', 'F&B / Specialty Coffee', 'https://drive.google.com/drive/folders/nile-roasters-brandkit', am1Id, 'عميل شهري: 12 بوست + 4 ريلز + حملة إعلانية').lastInsertRowid
  );
  const cAura = Number(
    insertClient.run('Aura Dermatology Clinics', 'Healthcare & Aesthetics', 'https://drive.google.com/drive/folders/aura-clinics-brandkit', am1Id, 'حساسية عالية للغة الطبية والموافقة المسبقة').lastInsertRowid
  );
  const cUrban = Number(
    insertClient.run('UrbanFit Activewear', 'Fashion & E-Commerce', 'https://drive.google.com/drive/folders/urbanfit-brandkit', am2Id, 'إطلاق كولكشن الشتاء - حملة مبيعات مباشرة').lastInsertRowid
  );
  const cCairoTech = Number(
    insertClient.run('CairoTech Summit 2026', 'Events & Technology', 'https://drive.google.com/drive/folders/cairotech-brandkit', am2Id, 'مواعيد تسليم حرجة مرتبطة بموعد المؤتمر').lastInsertRowid
  );

  const insertCampaign = db.prepare(`
    INSERT INTO campaigns (client_id, title, start_date, end_date, status)
    VALUES (?, ?, ?, ?, ?)
  `);
  const cpNileWinter = Number(insertCampaign.run(cNile, 'حملة مشروبات الشتاء 2026', '2026-12-01', '2026-12-31', 'active').lastInsertRowid);
  const cpAuraOffers = Number(insertCampaign.run(cAura, 'عروض نهاية العام للبشرة', '2026-12-05', '2026-12-30', 'active').lastInsertRowid);
  const cpUrbanDrop = Number(insertCampaign.run(cUrban, 'Winter Activewear Drop', '2026-12-10', '2027-01-10', 'active').lastInsertRowid);
  const cpSummit = Number(insertCampaign.run(cCairoTech, 'حملة حجز التذاكر المبكرة', '2026-12-01', '2026-12-25', 'active').lastInsertRowid);

  // 4. Tasks (covering full workflow, overloaded vs available designer, revisions, SLA alerts, cross-dept handoffs)
  const insertTask = db.prepare(`
    INSERT INTO tasks (
      code, client_id, campaign_id, department_id, assignee_id, created_by,
      depends_on_task_id, title, task_type, brief_json, status, priority,
      effort_points, revision_count, internal_deadline, client_deadline,
      started_at, delivered_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // --- Chain 1: Cross-Department Handoff (Content [Delivered] -> Graphic Design [In Progress] -> Media Buying [Assigned/Waiting]) ---
  const t101 = Number(
    insertTask.run(
      'AD-101', cNile, cpNileWinter, deptContent, cnt1Id, am1Id, null,
      'كتابة كوبي حملة القهوة الشتوية (6 بوستات)', 'copywriting',
      JSON.stringify({
        objective: 'إبراز نكهات القهوة الشتوية الجديدة (كراميل وموكا) بأسلوب دافئ ومختصر.',
        channels: 'Instagram, Facebook',
        dimensions: 'Captions + Visual Headline',
        referenceUrl: 'https://www.instagram.com/nileroasters',
        tone: 'دافئ، عصري، مصري راقي',
      }),
      'delivered', 'high', 3, 1,
      hoursFromNow(-48), hoursFromNow(-24),
      hoursFromNow(-90), hoursFromNow(-30), hoursFromNow(-100)
    ).lastInsertRowid
  );

  const t102 = Number(
    insertTask.run(
      'AD-102', cNile, cpNileWinter, deptDesign, des1Id, am1Id, t101,
      'تصميم Key Visual + 3 بوستات حملة الشتاء', 'design_post',
      JSON.stringify({
        objective: 'تحويل كوبي AD-101 لتصاميم جذابة بألوان دافئة تبرز بخار القهوة والكوب الجديد.',
        channels: 'Instagram Feed + Story',
        dimensions: '1080x1350 + 1080x1920',
        referenceUrl: 'https://behance.net/gallery/coffee-winter-ref',
        tone: 'Premium & Cozy',
      }),
      'in_progress', 'urgent', 4, 0,
      hoursFromNow(14), hoursFromNow(38),
      hoursFromNow(-10), null, hoursFromNow(-40)
    ).lastInsertRowid
  );

  const t103 = Number(
    insertTask.run(
      'AD-103', cNile, cpNileWinter, deptMedia, tlMediaId, am1Id, t102,
      'إطلاق حملة إعلانات ممولة لمشروبات الشتاء', 'media_buying',
      JSON.stringify({
        objective: 'استهداف القاهرة والجيزة (22-40 سنة) بميزانية 25,000 جنيه بعد استلام تصاميم AD-102.',
        channels: 'Meta Ads (IG + FB)',
        dimensions: 'Campaign Setup + A/B Test',
        referenceUrl: '',
        tone: 'Conversion Focused',
      }),
      'assigned', 'high', 3, 0,
      hoursFromNow(46), hoursFromNow(70),
      null, null, hoursFromNow(-38)
    ).lastInsertRowid
  );

  // --- Overloaded Designer (Omar = des1Id has 4 + 3 + 4 = 11 / 10 pts -> 110% Overloaded!) ---
  const t104 = Number(
    insertTask.run(
      'AD-104', cAura, cpAuraOffers, deptDesign, des1Id, am1Id, null,
      'تصميم كاروسيل عروض الليزر والعناية بالبشرة', 'design_post',
      JSON.stringify({
        objective: 'كاروسيل من 5 سلايدز يشرح الباقة الشتوية بوضوح بدون مبالغة بصرية.',
        channels: 'Instagram Carousel',
        dimensions: '1080x1350 (5 Slides)',
        referenceUrl: 'https://drive.google.com/aura-ref-carousel',
        tone: 'طبي، نظيف، موثوق',
      }),
      'revision_requested', 'urgent', 4, 2,
      hoursFromNow(-6), hoursFromNow(16),
      hoursFromNow(-50), null, hoursFromNow(-72)
    ).lastInsertRowid
  );

  const t105 = Number(
    insertTask.run(
      'AD-105', cUrban, cpUrbanDrop, deptDesign, des1Id, am2Id, null,
      'تصميم بنرات الموقع والمتجر الإلكتروني (Winter Drop)', 'design_post',
      JSON.stringify({
        objective: 'بنر رئيسي للموقع + بنر موبايل يوضح خصم الإطلاق 20%.',
        channels: 'Website Hero + Mobile Banner',
        dimensions: '1920x700 + 800x1000',
        referenceUrl: 'https://urbanfit.example/winter-moodboard',
        tone: 'Bold & Athletic',
      }),
      'internal_review', 'high', 3, 1,
      hoursFromNow(8), hoursFromNow(32),
      hoursFromNow(-30), null, hoursFromNow(-48)
    ).lastInsertRowid
  );

  // --- Available Designer (Heba = des2Id has only 3 / 10 pts -> 30% Available!) ---
  const t106 = Number(
    insertTask.run(
      'AD-106', cCairoTech, cpSummit, deptDesign, des2Id, am2Id, null,
      'تصميم بطاقات المتحدثين الرئيسيين (Speakers Cards)', 'design_post',
      JSON.stringify({
        objective: 'قالب موحد لـ 4 متحدثين بألوان الهوية الجديدة للمؤتمر.',
        channels: 'LinkedIn + X',
        dimensions: '1200x1200',
        referenceUrl: 'https://drive.google.com/cairotech-speakers',
        tone: 'Tech & Modern',
      }),
      'in_progress', 'medium', 3, 0,
      hoursFromNow(52), hoursFromNow(76),
      hoursFromNow(-6), null, hoursFromNow(-24)
    ).lastInsertRowid
  );

  // --- Video & Motion Tasks ---
  const t107 = Number(
    insertTask.run(
      'AD-107', cUrban, cpUrbanDrop, deptVideo, vid1Id, am2Id, null,
      'مونتاج ريل إطلاق كولكشن الشتاء (30 ثانية)', 'reel_video',
      JSON.stringify({
        objective: 'ريل سريع الإيقاع يعرض 4 إطلالات رياضية مع نصوص حركية و CTA واضح.',
        channels: 'Instagram Reels + TikTok',
        dimensions: '1080x1920 (9:16) - 30s',
        referenceUrl: 'https://drive.google.com/urbanfit-raw-footage',
        tone: 'High Energy',
      }),
      'am_review', 'urgent', 5, 1,
      hoursFromNow(5), hoursFromNow(20),
      hoursFromNow(-40), null, hoursFromNow(-65)
    ).lastInsertRowid
  );

  const t108 = Number(
    insertTask.run(
      'AD-108', cCairoTech, cpSummit, deptVideo, vid1Id, am2Id, null,
      'فيديو برومو موشن جرافيك للعد التنازلي للمؤتمر', 'motion_graphic',
      JSON.stringify({
        objective: 'موشن جرافيك 20 ثانية يعلن فتح باب التذاكر المبكرة بخصم 30%.',
        channels: 'LinkedIn + Instagram Reels',
        dimensions: '1080x1920 + 1920x1080',
        referenceUrl: 'https://drive.google.com/cairotech-logo-ai',
        tone: 'Futuristic & Crisp',
      }),
      'in_progress', 'high', 4, 0,
      hoursFromNow(18), hoursFromNow(42),
      hoursFromNow(-12), null, hoursFromNow(-30)
    ).lastInsertRowid
  );

  // --- Content Tasks (including Unassigned Triage task & Overdue Revision) ---
  const t109 = Number(
    insertTask.run(
      'AD-109', cAura, cpAuraOffers, deptContent, cnt1Id, am1Id, null,
      'كتابة سكريبت ريل توعوي مع د. نيرة (العناية الشتوية)', 'copywriting',
      JSON.stringify({
        objective: 'سكريبت 45 ثانية يبدأ بـ Hook قوي عن جفاف البشرة في الشتاء وينتهي بدعوة للحجز.',
        channels: 'Instagram Reels',
        dimensions: 'Script 45s + Captions',
        referenceUrl: '',
        tone: 'ودي وطبي مبسّط',
      }),
      'internal_review', 'medium', 3, 1,
      hoursFromNow(22), hoursFromNow(46),
      hoursFromNow(-18), null, hoursFromNow(-36)
    ).lastInsertRowid
  );

  const t110 = Number(
    insertTask.run(
      'AD-110', cCairoTech, cpSummit, deptDesign, null, am2Id, null,
      'تصميم بوست تذكير بآخر 48 ساعة للحجز المبكر', 'design_post',
      JSON.stringify({
        objective: 'تصميم يبرز الاستعجال (Urgency) مع QR Code لصفحة الحجز.',
        channels: 'LinkedIn + Facebook + Story',
        dimensions: '1080x1080 + 1080x1920',
        referenceUrl: 'https://cairotech.example/tickets',
        tone: 'Urgent & Bold',
      }),
      'triage', 'high', 2, 0,
      hoursFromNow(20), hoursFromNow(44),
      null, null, hoursFromNow(-14)
    ).lastInsertRowid
  );

  const t111 = Number(
    insertTask.run(
      'AD-111', cNile, cpNileWinter, deptMod, mod1Id, am1Id, null,
      'تجهيز ملف الردود السريعة لأسعار وفروع حملة الشتاء', 'campaign_strategy',
      JSON.stringify({
        objective: 'تحديث جميع ردود الرسائل والتعليقات بالأسعار الجديدة ومواعيد الفروع.',
        channels: 'Meta Inbox + WhatsApp',
        dimensions: 'FAQ Sheet',
        referenceUrl: '',
        tone: 'ودود وسريع',
      }),
      'assigned', 'medium', 2, 0,
      hoursFromNow(36), hoursFromNow(60),
      null, null, hoursFromNow(-10)
    ).lastInsertRowid
  );

  // --- Delivered Historical Tasks (for realistic On-Time Delivery KPIs!) ---
  const t112 = Number(
    insertTask.run(
      'AD-112', cAura, cpAuraOffers, deptDesign, des2Id, am1Id, null,
      'تصميم هوية عروض ديسمبر (Key Visual)', 'design_post',
      JSON.stringify({
        objective: 'التصميم الرئيسي المعتمد لباقي منشورات الشهر.',
        channels: 'All Social Channels',
        dimensions: '1080x1350',
        referenceUrl: '',
        tone: 'Clean Clinical Luxury',
      }),
      'delivered', 'high', 4, 1,
      hoursFromNow(-72), hoursFromNow(-48),
      hoursFromNow(-120), hoursFromNow(-54), hoursFromNow(-130)
    ).lastInsertRowid
  );

  const t113 = Number(
    insertTask.run(
      'AD-113', cUrban, cpUrbanDrop, deptMedia, tlMediaId, am2Id, null,
      'إعداد البكسل والجمهور المخصص لحملة الإطلاق', 'media_buying',
      JSON.stringify({
        objective: 'التأكد من تتبع Meta Pixel + Lookalike Audiences من مشتري الصيف.',
        channels: 'Meta Business Suite',
        dimensions: 'Tracking & Audiences',
        referenceUrl: '',
        tone: 'Technical Setup',
      }),
      'delivered', 'medium', 3, 0,
      hoursFromNow(-60), hoursFromNow(-36),
      hoursFromNow(-96), hoursFromNow(-42), hoursFromNow(-100)
    ).lastInsertRowid
  );

  const t114 = Number(
    insertTask.run(
      'AD-114', cCairoTech, cpSummit, deptVideo, vid1Id, am2Id, null,
      'تيزر تشويقي لإعلان تاريخ المؤتمر (15 ثانية)', 'reel_video',
      JSON.stringify({
        objective: 'فيديو تشويقي سريع للإعلان عن موعد ومكان المؤتمر.',
        channels: 'Instagram + LinkedIn',
        dimensions: '1080x1920',
        referenceUrl: '',
        tone: 'Exciting',
      }),
      'delivered', 'urgent', 4, 2,
      hoursFromNow(-96), hoursFromNow(-72),
      hoursFromNow(-140), hoursFromNow(-64), hoursFromNow(-150) // Delivered slightly late for realistic KPI (~75% on-time)
    ).lastInsertRowid
  );

  // 5. Seed Versioned Revisions (with realistic reasons & checklists!)
  const insertRev = db.prepare(`
    INSERT INTO revisions (task_id, version_number, action_type, reason_type, notes, checklist_json, deliverable_url, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // AD-104 (2 revisions: internal QA + client change)
  insertRev.run(t104, 1, 'submission', 'none', 'تم رفع النسخة الأولى للكاروسيل (5 سلايدز).', '[]', 'https://www.figma.com/file/aura-carousel-v1', des1Id, hoursFromNow(-36));
  insertRev.run(
    t104, 1, 'revision_request', 'internal_qa',
    'تعديل محاذاة النصوص في سلايد 2 و 4 وتكبير اللوجو قليلاً.',
    JSON.stringify(['محاذاة الهوامش في سلايد 2', 'تكبير اللوجو بنسبة 15%', 'تصحيح الرقم في سلايد 4']),
    '', tlDesignId, hoursFromNow(-30)
  );
  insertRev.run(t104, 2, 'submission', 'none', 'تم تنفيذ تعديلات الـ TL ورفع النسخة الثانية.', '[]', 'https://www.figma.com/file/aura-carousel-v2', des1Id, hoursFromNow(-20));
  insertRev.run(
    t104, 2, 'revision_request', 'client_change',
    'العميل طلب تغيير نسبة الخصم من 20% إلى 25% وإضافة فرع الشيخ زايد في آخر سلايد.',
    JSON.stringify(['تعديل الخصم إلى 25%', 'إضافة عنوان فرع الشيخ زايد في السلايد الأخيرة']),
    '', am1Id, hoursFromNow(-10)
  );

  // AD-105 (1 revision due to unclear brief -> ready for internal review v2)
  insertRev.run(t105, 1, 'submission', 'none', 'رفع النسخة الأولى من بنرات الموقع.', '[]', 'https://www.figma.com/file/urbanfit-banners-v1', des1Id, hoursFromNow(-22));
  insertRev.run(
    t105, 1, 'revision_request', 'unclear_brief',
    'كود الخصم لم يكن مذكوراً في البريف الأول — تمت إضافته الآن: WINTER20.',
    JSON.stringify(['إضافة كود الخصم WINTER20', 'توضيح زر Shop Now بلون متباين']),
    '', am2Id, hoursFromNow(-16)
  );
  insertRev.run(t105, 2, 'submission', 'none', 'تمت إضافة كود الخصم وتعديل التباين - جاهز للمراجعة.', '[]', 'https://www.figma.com/file/urbanfit-banners-v2', des1Id, hoursFromNow(-5));

  // AD-107 (submitted & approved internally, waiting AM review)
  insertRev.run(t107, 1, 'submission', 'none', 'نسخة أولى من ريل كولكشن الشتاء بموسيقى سريعة.', '[]', 'https://frame.io/urbanfit-reel-v1', vid1Id, hoursFromNow(-24));
  insertRev.run(
    t107, 1, 'revision_request', 'execution_error',
    'الترجمة العربية في الثانية 14 فيها خطأ إملائي والصوت يحتاج موازنة.',
    JSON.stringify(['تصحيح كلمة "الأناقة" في الثانية 14', 'خفض الموسيقى 3dB أثناء التعليق الصوتي']),
    '', tlVideoId, hoursFromNow(-18)
  );
  insertRev.run(t107, 2, 'submission', 'none', 'تم تصحيح الترجمة وموازنة الصوت بالكامل.', '[]', 'https://frame.io/urbanfit-reel-v2', vid1Id, hoursFromNow(-10));
  insertRev.run(t107, 2, 'approval', 'none', 'ممتاز جداً ومعتمد داخلياً، جاهز لمراجعة الـ Account Manager.', '[]', '', tlVideoId, hoursFromNow(-8));

  // AD-109 (submitted)
  insertRev.run(t109, 1, 'submission', 'none', 'تمت كتابة السكريبت مع بديلين للـ Hook الافتتاحي.', '[]', 'https://docs.google.com/aura-reel-script-v1', cnt1Id, hoursFromNow(-6));

  // AD-101 & AD-112 & AD-114 historical revisions
  insertRev.run(t101, 1, 'revision_request', 'client_change', 'العميل طلب إضافة نكهة البندق ضمن البوست الثالث.', '["إضافة بوست نكهة البندق"]', '', am1Id, hoursFromNow(-65));
  insertRev.run(t101, 2, 'approval', 'none', 'موافقة نهائية من العميل وتم تسليم الملف لفريق الجرافيك.', '[]', 'https://docs.google.com/nile-winter-copy-final', am1Id, hoursFromNow(-30));
  insertRev.run(t112, 1, 'revision_request', 'internal_qa', 'تعديل درجة اللون الأزرق لتطابق Brand Guidelines.', '["مطابقة HEX #1E3A8A"]', '', tlDesignId, hoursFromNow(-80));
  insertRev.run(t114, 1, 'revision_request', 'unclear_brief', 'تعديل موعد المؤتمر بعد تأكيد القاعة الجديدة.', '["تحديث التاريخ إلى 25 ديسمبر"]', '', am2Id, hoursFromNow(-105));
  insertRev.run(t114, 2, 'revision_request', 'execution_error', 'إزالة اللوجو القديم من آخر إطار.', '["استبدال لوجو الرعاة"]', '', tlVideoId, hoursFromNow(-85));

  // 6. Seed Comments & Activity Logs
  const insertComment = db.prepare(`INSERT INTO comments (task_id, user_id, body, created_at) VALUES (?, ?, ?, ?)`);
  insertComment.run(t104, am1Id, 'يا عمر العميل مستعجل على التعديل ده عشان الحملة هتطلع بكرة الصبح، لو مضغوط يا مريم ممكن ننقله لهبة.', hoursFromNow(-9));
  insertComment.run(t104, tlDesignId, 'تمام يا سارة، شايفة إن ضغط عمر وصل 110%، هراجعه وأشوف نعيد توزيع AD-102 أو AD-104 فوراً.', hoursFromNow(-7));
  insertComment.run(t102, cnt1Id, 'ملف الكوبي النهائي المعتمد مرفق في تاسك AD-101 بالتوفيق يا شباب!', hoursFromNow(-29));

  logActivity({ taskId: t102, userId: am1Id, action: 'handoff_unlocked', details: { fromTaskCode: 'AD-101' } });
  logActivity({ taskId: t104, userId: am1Id, action: 'revision_requested', details: { reasonType: 'client_change' } });
  logActivity({ taskId: t107, userId: tlVideoId, action: 'approved_internally', details: { version: 2 } });

  // 7. Seed a handoff notification + run live SLA scanner
  createNotification({
    userId: tlDesignId,
    taskId: t110,
    type: 'assignment',
    titleAr: 'تاسك جديد في انتظار التوزيع (AD-110)',
    titleEn: 'New Task in Triage (AD-110)',
    messageAr: 'أضاف كريم نبيل تاسك جديد لقسم التصميم الجرافيكي بدون موظف مسند بعد.',
    messageEn: 'Karim Nabil added a new Graphic Design task awaiting assignment.',
  });

  createNotification({
    userId: des1Id,
    taskId: t102,
    type: 'handoff',
    titleAr: 'استلام مرحلي جاهز (AD-102)',
    titleEn: 'Handoff Unlocked (AD-102)',
    messageAr: 'تم اعتماد كوبي AD-101 ويمكنك البدء في التصاميم فوراً.',
    messageEn: 'Copywriting task AD-101 is delivered. You can proceed with designs.',
  });

  const slaResult = runSlaScan();

  console.log(`Seed complete! Created 5 departments, 12 users, 4 clients, 14 tasks, and ran SLA scan (${slaResult.scanned} active tasks checked).`);
}

seed();
