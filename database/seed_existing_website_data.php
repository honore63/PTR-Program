<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    fwrite(STDERR, "This seeder can only be run from the command line.\n");
    exit(1);
}

$configPath = dirname(__DIR__) . '/config.php';
if (!is_file($configPath)) {
    $configPath = dirname(__DIR__) . '/config.php.example';
}
if (!is_file($configPath)) {
    fwrite(STDERR, "Configuration file missing.\n");
    exit(1);
}

$settings = require $configPath;
$dsn = sprintf(
    'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
    trim((string) ($settings['db_host'] ?? '127.0.0.1')),
    (int) ($settings['db_port'] ?? 3306),
    trim((string) ($settings['db_name'] ?? 'ptrp'))
);

$options = [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES => false,
];
if (!empty($settings['db_ssl_ca']) && is_file($settings['db_ssl_ca'])) {
    $options[PDO::MYSQL_ATTR_SSL_CA] = $settings['db_ssl_ca'];
    $options[PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT] = true;
}

$pdo = new PDO($dsn, (string) $settings['db_user'], (string) ($settings['db_password'] ?? ''), $options);

// Apply migration SQL file first (strip SQL line comments before splitting statements)
$migrationSql = file_get_contents(__DIR__ . '/migrations/20261207_cms_crud_and_resident_portal.sql');
if ($migrationSql !== false) {
    $migrationSql = preg_replace('/^\s*--.*$/m', '', $migrationSql) ?? $migrationSql;
    foreach (array_filter(array_map('trim', explode(';', $migrationSql))) as $statement) {
        if ($statement !== '') {
            $pdo->exec($statement);
        }
    }
}

// Idempotent column upgrades for pre-existing tables
$ensureColumn = static function (PDO $pdo, string $table, string $col, string $ddl): void {
    $cols = $pdo->query("SHOW COLUMNS FROM `$table`")->fetchAll(PDO::FETCH_COLUMN);
    if (!in_array($col, $cols, true)) {
        $pdo->exec($ddl);
    }
};

$ensureColumn($pdo, 'schools', 'sector', "ALTER TABLE `schools` ADD COLUMN `sector` varchar(120) DEFAULT NULL AFTER `district`");
$ensureColumn($pdo, 'schools', 'ttc', "ALTER TABLE `schools` ADD COLUMN `ttc` varchar(120) DEFAULT NULL AFTER `sector`");
$ensureColumn($pdo, 'schools', 'contactInfo', "ALTER TABLE `schools` ADD COLUMN `contactInfo` varchar(255) DEFAULT NULL AFTER `ttc`");
$ensureColumn($pdo, 'schools', 'galleryImagesJson', "ALTER TABLE `schools` ADD COLUMN `galleryImagesJson` text DEFAULT NULL AFTER `imageUrl`");
$ensureColumn($pdo, 'schools', 'archivedAt', "ALTER TABLE `schools` ADD COLUMN `archivedAt` timestamp NULL DEFAULT NULL AFTER `status`");
$schoolStatusCol = $pdo->query("SHOW COLUMNS FROM `schools` LIKE 'status'")->fetch();
if ($schoolStatusCol && !str_contains(strtolower((string) $schoolStatusCol['Type']), "'archived'")) {
    $pdo->exec("ALTER TABLE `schools` MODIFY COLUMN `status` enum('draft','published','archived') NOT NULL DEFAULT 'published'");
}

$ensureColumn($pdo, 'newsArticles', 'sourceName', "ALTER TABLE `newsArticles` ADD COLUMN `sourceName` varchar(160) DEFAULT NULL AFTER `imageUrl`");
$ensureColumn($pdo, 'newsArticles', 'sourceUrl', "ALTER TABLE `newsArticles` ADD COLUMN `sourceUrl` varchar(700) DEFAULT NULL AFTER `sourceName`");
$ensureColumn($pdo, 'newsArticles', 'archivedAt', "ALTER TABLE `newsArticles` ADD COLUMN `archivedAt` timestamp NULL DEFAULT NULL AFTER `publishedAt`");
$newsStatusCol = $pdo->query("SHOW COLUMNS FROM `newsArticles` LIKE 'status'")->fetch();
if ($newsStatusCol && !str_contains(strtolower((string) $newsStatusCol['Type']), "'archived'")) {
    $pdo->exec("ALTER TABLE `newsArticles` MODIFY COLUMN `status` enum('draft','published','archived') NOT NULL DEFAULT 'draft'");
}
$pdo->exec("ALTER TABLE `newsArticles` MODIFY COLUMN `body` mediumtext NOT NULL");

$ensureColumn($pdo, 'galleryItems', 'albumSlug', "ALTER TABLE `galleryItems` ADD COLUMN `albumSlug` varchar(120) DEFAULT NULL AFTER `category`");
$ensureColumn($pdo, 'galleryItems', 'displayOrder', "ALTER TABLE `galleryItems` ADD COLUMN `displayOrder` int NOT NULL DEFAULT 0 AFTER `albumSlug`");
$ensureColumn($pdo, 'galleryItems', 'archivedAt', "ALTER TABLE `galleryItems` ADD COLUMN `archivedAt` timestamp NULL DEFAULT NULL AFTER `status`");

$ensureColumn($pdo, 'alumni', 'cohort', "ALTER TABLE `alumni` ADD COLUMN `cohort` varchar(80) DEFAULT NULL AFTER `graduationYear`");
$ensureColumn($pdo, 'alumni', 'position', "ALTER TABLE `alumni` ADD COLUMN `position` varchar(255) DEFAULT NULL AFTER `cohort`");
$ensureColumn($pdo, 'alumni', 'photoUrl', "ALTER TABLE `alumni` ADD COLUMN `photoUrl` varchar(700) DEFAULT NULL AFTER `bio`");
$ensureColumn($pdo, 'alumni', 'archivedAt', "ALTER TABLE `alumni` ADD COLUMN `archivedAt` timestamp NULL DEFAULT NULL AFTER `status`");
$alumniStatusCol = $pdo->query("SHOW COLUMNS FROM `alumni` LIKE 'status'")->fetch();
if ($alumniStatusCol && !str_contains(strtolower((string) $alumniStatusCol['Type']), "'archived'")) {
    $pdo->exec("ALTER TABLE `alumni` MODIFY COLUMN `status` enum('pending','approved','rejected','archived') NOT NULL DEFAULT 'pending'");
}

$ensureColumn($pdo, 'contactMessages', 'workflowStatus', "ALTER TABLE `contactMessages` ADD COLUMN `workflowStatus` enum('new','read','responded','archived') NOT NULL DEFAULT 'new' AFTER `readAt`");
$ensureColumn($pdo, 'contactMessages', 'responseNote', "ALTER TABLE `contactMessages` ADD COLUMN `responseNote` text DEFAULT NULL AFTER `workflowStatus`");
$ensureColumn($pdo, 'contactMessages', 'respondedAt', "ALTER TABLE `contactMessages` ADD COLUMN `respondedAt` datetime DEFAULT NULL AFTER `responseNote`");

$ensureColumn($pdo, 'resident_teachers', 'userId', "ALTER TABLE `resident_teachers` ADD COLUMN `userId` int DEFAULT NULL AFTER `id`");
$ensureColumn($pdo, 'resident_teachers', 'dateOfBirth', "ALTER TABLE `resident_teachers` ADD COLUMN `dateOfBirth` date DEFAULT NULL AFTER `gender`");
$ensureColumn($pdo, 'resident_teachers', 'district', "ALTER TABLE `resident_teachers` ADD COLUMN `district` varchar(120) DEFAULT NULL AFTER `dateOfBirth`");
$ensureColumn($pdo, 'resident_teachers', 'sector', "ALTER TABLE `resident_teachers` ADD COLUMN `sector` varchar(120) DEFAULT NULL AFTER `district`");
$ensureColumn($pdo, 'resident_teachers', 'hostTtc', "ALTER TABLE `resident_teachers` ADD COLUMN `hostTtc` varchar(160) DEFAULT NULL AFTER `modelSchool`");
$ensureColumn($pdo, 'resident_teachers', 'cohort', "ALTER TABLE `resident_teachers` ADD COLUMN `cohort` varchar(80) DEFAULT NULL AFTER `hostTtc`");
$ensureColumn($pdo, 'resident_teachers', 'participationYear', "ALTER TABLE `resident_teachers` ADD COLUMN `participationYear` varchar(40) DEFAULT NULL AFTER `cohort`");
$ensureColumn($pdo, 'resident_teachers', 'teachingExperience', "ALTER TABLE `resident_teachers` ADD COLUMN `teachingExperience` varchar(120) DEFAULT NULL AFTER `participationYear`");
$ensureColumn($pdo, 'resident_teachers', 'qualifications', "ALTER TABLE `resident_teachers` ADD COLUMN `qualifications` text DEFAULT NULL AFTER `teachingExperience`");
$ensureColumn($pdo, 'resident_teachers', 'supportingDocsJson', "ALTER TABLE `resident_teachers` ADD COLUMN `supportingDocsJson` longtext DEFAULT NULL AFTER `photoUrl`");
$ensureColumn($pdo, 'resident_teachers', 'pendingProfileChangesJson', "ALTER TABLE `resident_teachers` ADD COLUMN `pendingProfileChangesJson` longtext DEFAULT NULL AFTER `supportingDocsJson`");
$ensureColumn($pdo, 'resident_teachers', 'rejectionReason', "ALTER TABLE `resident_teachers` ADD COLUMN `rejectionReason` text DEFAULT NULL AFTER `pendingProfileChangesJson`");
$ensureColumn($pdo, 'resident_teachers', 'infoRequestNote', "ALTER TABLE `resident_teachers` ADD COLUMN `infoRequestNote` text DEFAULT NULL AFTER `rejectionReason`");
$ensureColumn($pdo, 'resident_teachers', 'publicConsent', "ALTER TABLE `resident_teachers` ADD COLUMN `publicConsent` tinyint(1) NOT NULL DEFAULT 1 AFTER `infoRequestNote`");
$ensureColumn($pdo, 'resident_teachers', 'publicFieldsJson', "ALTER TABLE `resident_teachers` ADD COLUMN `publicFieldsJson` text DEFAULT NULL AFTER `publicConsent`");
$rtStatusCol = $pdo->query("SHOW COLUMNS FROM `resident_teachers` LIKE 'status'")->fetch();
if ($rtStatusCol && (!str_contains(strtolower((string) $rtStatusCol['Type']), "'under_review'") || !str_contains(strtolower((string) $rtStatusCol['Type']), "'suspended'"))) {
    $pdo->exec("ALTER TABLE `resident_teachers` MODIFY COLUMN `status` enum('draft','pending','under_review','approved','published','rejected','suspended','unpublished') NOT NULL DEFAULT 'pending'");
}

$ensureColumn($pdo, 'resident_best_practices', 'userId', "ALTER TABLE `resident_best_practices` ADD COLUMN `userId` int DEFAULT NULL AFTER `teacherId`");
$ensureColumn($pdo, 'resident_best_practices', 'modelSchool', "ALTER TABLE `resident_best_practices` ADD COLUMN `modelSchool` varchar(255) DEFAULT NULL AFTER `category`");
$ensureColumn($pdo, 'resident_best_practices', 'subject', "ALTER TABLE `resident_best_practices` ADD COLUMN `subject` varchar(160) DEFAULT NULL AFTER `modelSchool`");
$ensureColumn($pdo, 'resident_best_practices', 'educationLevel', "ALTER TABLE `resident_best_practices` ADD COLUMN `educationLevel` varchar(120) DEFAULT NULL AFTER `subject`");
$ensureColumn($pdo, 'resident_best_practices', 'cohort', "ALTER TABLE `resident_best_practices` ADD COLUMN `cohort` varchar(80) DEFAULT NULL AFTER `educationLevel`");
$ensureColumn($pdo, 'resident_best_practices', 'teachingChallenge', "ALTER TABLE `resident_best_practices` ADD COLUMN `teachingChallenge` text DEFAULT NULL AFTER `description`");
$ensureColumn($pdo, 'resident_best_practices', 'strategy', "ALTER TABLE `resident_best_practices` ADD COLUMN `strategy` varchar(255) DEFAULT NULL AFTER `teachingChallenge`");
$ensureColumn($pdo, 'resident_best_practices', 'implementationSteps', "ALTER TABLE `resident_best_practices` ADD COLUMN `implementationSteps` longtext DEFAULT NULL AFTER `strategy`");
$ensureColumn($pdo, 'resident_best_practices', 'learningOutcomes', "ALTER TABLE `resident_best_practices` ADD COLUMN `learningOutcomes` text DEFAULT NULL AFTER `implementationSteps`");
$ensureColumn($pdo, 'resident_best_practices', 'lessonsLearned', "ALTER TABLE `resident_best_practices` ADD COLUMN `lessonsLearned` text DEFAULT NULL AFTER `learningOutcomes`");
$ensureColumn($pdo, 'resident_best_practices', 'recommendations', "ALTER TABLE `resident_best_practices` ADD COLUMN `recommendations` text DEFAULT NULL AFTER `lessonsLearned`");
$ensureColumn($pdo, 'resident_best_practices', 'status', "ALTER TABLE `resident_best_practices` ADD COLUMN `status` enum('draft','pending_review','changes_requested','approved','published','rejected','archived') NOT NULL DEFAULT 'published' AFTER `mediaType`");
$ensureColumn($pdo, 'resident_best_practices', 'reviewFeedback', "ALTER TABLE `resident_best_practices` ADD COLUMN `reviewFeedback` text DEFAULT NULL AFTER `status`");
$ensureColumn($pdo, 'resident_best_practices', 'reviewedBy', "ALTER TABLE `resident_best_practices` ADD COLUMN `reviewedBy` int DEFAULT NULL AFTER `reviewFeedback`");
$ensureColumn($pdo, 'resident_best_practices', 'reviewedAt', "ALTER TABLE `resident_best_practices` ADD COLUMN `reviewedAt` timestamp NULL DEFAULT NULL AFTER `reviewedBy`");
$ensureColumn($pdo, 'resident_best_practices', 'isFeatured', "ALTER TABLE `resident_best_practices` ADD COLUMN `isFeatured` tinyint(1) NOT NULL DEFAULT 0 AFTER `reviewedAt`");
$ensureColumn($pdo, 'resident_best_practices', 'displayOrder', "ALTER TABLE `resident_best_practices` ADD COLUMN `displayOrder` int NOT NULL DEFAULT 0 AFTER `isFeatured`");

$adminId = (int) ($pdo->query("SELECT id FROM users WHERE role IN ('super_admin','admin') ORDER BY id ASC LIMIT 1")->fetchColumn() ?: 1);

// 1. Seed 17 Model Schools (real coordinates & districts from ptrp.ts)
$schools = [
    ['GS Matimba', 'Nyagatare', 'Matimba', 'TTC de la Salle Byumba', 'Matimba, Nyagatare', -1.1192116, 30.4293638],
    ['GS Jean de la Mennais Kirambo', 'Burera', 'Kirambo', 'TTC de la Salle Byumba', 'FRRV+V78, Kirambo', -1.5078282, 29.8432030],
    ['GS Byumba Catholique', 'Gicumbi', 'Byumba', 'TTC de la Salle Byumba', 'EPA Byumba, Byumba', -1.5739545, 30.0547538],
    ['GS Bihinga', 'Gatsibo', 'Kabarore', 'TTC de la Salle Byumba', '99QJ+6WG, Kabarore', -1.6119493, 30.3823329],
    ['GS Akanzu', 'Rwamagana', 'Rwamagana', 'TTC de la Salle Byumba', 'Akanzu, Rwamagana', -2.0310475, 30.3336315],
    ['Rukara Model School', 'Kayonza', 'Rukara', 'TTC de la Salle Byumba', 'Rukara, Kayonza', -1.8007845, 30.5034396],
    ['GS Zaza A', 'Ngoma', 'Zaza', 'TTC Save', 'Zaza, Ngoma', -2.1547942, 30.4303954],
    ['GS Mayange A', 'Bugesera', 'Mayange', 'TTC Save', 'Mayange, Bugesera', -2.1857909, 30.0958743],
    ['GS St Jean Paul II', 'Gisagara', 'Save', 'TTC Save', 'Save, Gisagara (formerly ES Save)', -2.6529852, 29.8352303],
    ['GS St Laurent Cyahinda', 'Nyaruguru', 'Nyakizu', 'TTC Save', '7J47+X35, Nyakizu', -2.7426028, 29.6127451],
    ['GS Mururu', 'Rusizi', 'Mururu', 'TTC Save', 'Mururu, Rusizi', -2.5067736, 28.8952211],
    ['GS Uwinkomo', 'Nyamagabe', 'Uwinkomo', 'TTC Save', 'Winkomo, Nyamagabe', -2.5028998, 29.4770416],
    ['GS Rubengera I', 'Karongi', 'Rubengera', 'TTC Save', 'Rubengera, Karongi', -2.0424556, 29.4126085],
    ['GS Muramba B', 'Ngororero', 'Muramba', 'TTC Save', 'Muramba, Ngororero', -1.7638062, 29.6151639],
    ['GS St Etienne', 'Muhanga', 'Shyogwe', 'TTC Save', 'Shyogwe, Muhanga', -2.1299460, 29.7774184],
    ['G.S Umubano I', 'Rubavu', 'Gisenyi', 'TTC de la Salle Byumba', 'Umubano I, Rubavu', -1.6819550, 29.2537440],
    ['GS Nyarusange', 'Rwamagana', 'Nyarusange', 'TTC de la Salle Byumba', '3F83+H5X, Rwamagana', -1.9335036, 30.4529740],
];
$schoolStmt = $pdo->prepare(
    "INSERT IGNORE INTO schools (name, district, sector, ttc, description, imageUrl, latitude, longitude, status)
     VALUES (?, ?, ?, ?, ?, '/storage/ptrp-residents-3.jpg', ?, ?, 'published')"
);
foreach ($schools as $s) {
    $schoolStmt->execute([$s[0], $s[1], $s[2], $s[3], $s[4], $s[5], $s[6]]);
}

// 2. Seed 6 Official Partners (from ptrp.ts)
$partners = [
    ['Ministry of Education', 'MINEDUC', 'Launched the pilot with partners', 'Government Ministry', 'Provided national leadership and coordination for the PTRP pilot.', '/partners/mineduc.png', 'https://www.mineduc.gov.rw', 1],
    ['Rwanda Basic Education Board', 'REB', 'National education partner and co-launcher of the pilot', 'National Education Board', 'Supported curriculum alignment, school coordination, and quality assurance.', '/partners/reb.png', 'https://www.reb.gov.rw', 2],
    ['Florida State University, Learning Systems Institute', 'FSU · LSI', 'Academic and technical partner', 'Academic Partner', 'Contributed academic expertise, research, and technical support for the residency model.', '/partners/fsu.png', 'https://lsi.fsu.edu', 3],
    ['Inspire, Educate and Empower Rwanda', 'IEE', 'Implementing partner', 'Implementing Partner', 'Supported implementation, training, and school-level delivery of the program.', '/partners/iee.png', 'https://ieerwanda.org', 4],
    ['Bridge2Rwanda', 'B2R', 'Program partner', 'Program Partner', 'Contributed program development and partnership support.', '/partners/bridge2rwanda.png', 'https://bridge2rwanda.org', 5],
    ['RAINWATER Foundation', 'RAINWATER', 'Supporting partner', 'Philanthropic Partner', 'Provided supporting funding and partnership for the pilot.', '/partners/rainwater.png', 'https://rainwatercharitablefoundation.org', 6],
];
$partnerStmt = $pdo->prepare(
    "INSERT IGNORE INTO partners (name, shortName, role, category, description, logoUrl, websiteUrl, displayOrder, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'published')"
);
foreach ($partners as $p) {
    $partnerStmt->execute($p);
}

// 3. Seed 8 Classroom Resources (from ptrp.ts)
$resources = [
    ['Learner-Centred Lesson Plan Template', 'Lesson plans and teaching materials', 'Lesson Plan', 'Competency-based lesson planning template structured around active learner engagement.', 'TXT · planning template', '/resources/lesson-plan-template.txt', 1],
    ['Competency-Based Curriculum Quick Guide', 'Program documents and reports', 'Guide', 'Concise classroom reference for aligning daily primary instruction with Rwanda CBC competencies.', 'TXT · quick guide', '/resources/cbc-quick-guide.txt', 2],
    ['English Language in the Primary Classroom', 'English language and digital literacy', 'Guide', 'Practical strategies for building English fluency across primary subjects.', 'TXT · classroom guide', '/resources/english-in-the-classroom.txt', 3],
    ['ICT Integration Quick Start Guide', 'English language and digital literacy', 'Guide', 'Low-barrier steps for bringing laptops and digital resources into primary lessons.', 'TXT · quick start', '/resources/ict-quick-start.txt', 4],
    ['Inquiry-Based Teaching Toolkit', 'Student-centred and inquiry-based teaching', 'Toolkit', 'Classroom prompts and structured activities that encourage questioning and exploration.', 'TXT · practical toolkit', '/resources/inquiry-based-teaching.txt', 5],
    ['Inclusive Education Strategies', 'Student-centred and inquiry-based teaching', 'Guide', 'Differentiated instructional strategies supporting diverse learners in primary classrooms.', 'TXT · inclusion guide', '/resources/inclusive-education.txt', 6],
    ['Mentor Teacher Handbook', 'Program documents and reports', 'Handbook', 'Guidance for mentor teachers supporting residents during the 60% school practicum.', 'TXT · mentor handbook', '/resources/mentor-handbook.txt', 7],
    ['PTR Alumni Network Newsletter · Issue 1', 'Alumni newsletters', 'Newsletter', 'First official issue highlighting PTRP cohort commissioning and network goals.', 'TXT · network newsletter', '/resources/alumni-newsletter-1.txt', 8],
];
$resStmt = $pdo->prepare(
    "INSERT IGNORE INTO resources (title, category, fileType, description, fileLabel, fileUrl, accessLevel, displayOrder, status, uploadedBy)
     VALUES (?, ?, ?, ?, ?, ?, 'public', ?, 'published', ?)"
);
foreach ($resources as $r) {
    $resStmt->execute([$r[0], $r[1], $r[2], $r[3], $r[4], $r[5], $r[6], $adminId]);
}

// 4. Seed Impact & Achievement Records (verified milestones from ptrp.ts & socialArchive.ts)
$impacts = [
    ['100 Primary Teacher Residents Commissioned', 'Cohort Milestone', '100', 'Teacher Residents Graduated', 'On 5 August 2024, 100 Primary Teacher Residents successfully completed the 12-month post-TTC residency and were commissioned into Rwanda primary schools.', '2023 – 2024', 'MINEDUC & REB Commissioning Record (5 August 2024)', '/gallery/gallery-01.jpg', 1],
    ['17 Model Primary Schools Nationwide', 'School Network', '17', 'Model Demonstration Schools', 'Residents completed 60% guided teaching practicum in 17 model primary schools across multiple districts alongside experienced school mentors.', '2023 – 2024', 'PTRP Implementation Documentation', '/storage/ptrp-residents-3.jpg', 2],
    ['2 Host Teacher Training Colleges', 'Institutional Delivery', '2', 'Host TTCs (Save & Byumba)', 'TTC Save (Gisagara District) and TTC de la Salle Byumba (Gicumbi District) each hosted 50 student teachers during the pilot residency year.', '2023 – 2024', 'MINEDUC Pilot Launch Record (4 October 2023)', '/storage/ptrp-pilot-launch.jpg', 3],
    ['English Proficiency Growth (CEFR B1+)', 'Language Competency', '99 / 100', 'Residents Reached CEFR B1+', 'Isomo reported that Primary Teacher Residents advanced an average of four grade levels in English proficiency during the pilot year.', '2023 – 2024', 'Isomo Year-1 Completion Report (2 August 2024)', '/gallery/gallery-06.jpg', 4],
    ['Observed Classroom Instruction Excellence', 'Pedagogical Practice', '80+', 'Meets or Exceeds Expectations', 'Florida State University Learning Systems Institute reported strong lesson observation ratings in literacy, mathematics, science, and ICT use.', '2024', 'FSU LSI Report (27 June 2024)', '/gallery/gallery-04.jpg', 5],
];
$impStmt = $pdo->prepare(
    "INSERT IGNORE INTO impactRecords (title, category, metricValue, metricLabel, description, period, sourceNote, imageUrl, displayOrder, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'published')"
);
foreach ($impacts as $i) {
    $impStmt->execute($i);
}

// 5. Seed News & Verified Publications (from ptrp.ts + socialArchive.ts)
$news = [
    [
        'celebrating-excellence-in-teacher-education',
        'Celebrating Excellence in Teacher Education: The Success of the Primary Teacher Residency Program (PTRP)',
        'Success Stories',
        'On 5 August 2024, a remarkable milestone was celebrated in Rwanda\'s education sector as 100 Primary Teacher Residents graduated from the one-year Primary Teacher Residency Program.',
        "On 5 August 2024, a remarkable milestone was celebrated in Rwanda's education sector as 100 Primary Teacher Residents graduated from the one-year Primary Teacher Residency Program.\n\nThe commissioning ceremony was more than a celebration of graduation. It was a recognition of dedication, resilience, professional growth, and the collective commitment to transforming the quality of primary education in Rwanda.\n\nBehind this achievement was a strong partnership involving the RAINWATER Foundation, Rwanda Basic Education Board (REB), Inspire, Educate and Empower Rwanda (IEE), Bridge2Rwanda, and Florida State University.",
        '/gallery/gallery-01.jpg',
        'PTR Alumni Network & REB',
        'https://www.youtube.com/watch?v=lC02vVJrMiE',
        '2024-08-05 10:00:00',
    ],
    [
        'lsi-encouraging-results',
        'LSI reports encouraging results from the Primary Teacher Residency Program',
        'Announcements',
        'Florida State University\'s Learning Systems Institute reported positive outcomes from the PTRP pilot, including strong performance in observed lessons and growth in literacy, mathematics, and science.',
        "Florida State University's Learning Systems Institute reported encouraging results from the Primary Teacher Residency Program in Rwanda.\n\nMore than 80 teacher residents received a performance rating of meets or exceeds expectations in all three observed lessons during term two.\n\nResidents continued to grow in literacy, mathematics, and science knowledge, skills, and attitudes, with increased confidence in teaching, English literacy, and ICT use.",
        '/gallery/gallery-04.jpg',
        'FSU Learning Systems Institute',
        'https://lsi.fsu.edu/article/lsi-reports-encouraging-results-primary-teaching-residency-program-rwanda',
        '2024-06-27 10:00:00',
    ],
    [
        'commissioning-ceremony-in-pictures',
        'Commissioning ceremony in pictures and video',
        'Videos',
        'Watch the official commissioning ceremony highlights as 100 Teacher Residents mark the end of their residency year and the beginning of their journey as PTRP alumni.',
        "The commissioning ceremony brought together residents, tutors, mentors, partners, and education leaders to celebrate the first PTRP cohort.\n\nOfficial video coverage from Rwanda Basic Education Board and verified cohort photography are featured across the Videos and Gallery sections.",
        '/gallery/gallery-03.jpg',
        'Rwanda Basic Education Board (REB)',
        'https://www.youtube.com/watch?v=lC02vVJrMiE',
        '2024-08-06 10:00:00',
    ],
    [
        'isomo-completes-first-year-ptrp-pilot',
        'Isomo Completes the First Year of Primary Teacher Residency Program Pilot',
        'Success Stories',
        'Isomo reported that Primary Teacher Residents advanced an average of four grade levels in English over the pilot year, with 99 of the 100 residents reaching CEFR B1 proficiency or higher.',
        "Ahead of the August 2024 commissioning ceremony, Isomo concluded its first-year partnership in the Primary Teacher Residency (PTR) Pilot Program alongside the Ministry of Education.\n\nPublished program reporting documented measurable growth in English language proficiency and digital literacy across the 100 resident teachers.",
        '/gallery/gallery-06.jpg',
        'Isomo Academy',
        'https://www.isomo-rw.com/teacher-training/isomo-completes-1-year-primary-teacher-residency-program-pilot/',
        '2024-08-02 10:00:00',
    ],
    [
        'mineduc-primary-teacher-residency-pilot-launched',
        'Primary Teacher Residency Pilot Program for TTCs Launched',
        'Events',
        'Kigali, 4 October 2023: The Ministry of Education and Rwanda Basic Education Board officially launched the 12-month post-TTC Primary Teacher Residency pilot for 100 graduates.',
        "On 4 October 2023 in Kigali, the Ministry of Education and REB, joined by implementing partners, officially launched the Primary Teacher Residency Program pilot.\n\nHosted at TTC Save in Gisagara District and TTC de la Salle Byumba in Gicumbi District (50 student teachers at each host college), the pilot structured 40% classroom instruction alongside 60% guided teaching practice in primary demonstration schools.",
        '/storage/ptrp-pilot-launch.jpg',
        'Ministry of Education (MINEDUC)',
        'https://www.mineduc.gov.rw/news-detail/primary-teacher-residency-pilot-program-for-ttcs-launched',
        '2023-10-04 10:00:00',
    ],
    [
        'reb-launch-of-primary-teacher-residency-programs',
        'Launch of Primary Teacher Residency Programs Across Host Colleges',
        'Training',
        'REB detailed the 40% instructional / 60% guided practicum model supporting 100 TTC graduates equipped with laptops and mentorship across 17 demonstration schools.',
        "Held at REB headquarters on 4 October 2023, the launch established residency cohorts selected from Rwanda's Teacher Training Colleges.\n\nEach resident teacher received dedicated mentorship from TTC tutors and model school mentors as well as laptops to strengthen digital literacy and Competency-Based Curriculum lesson preparation.",
        '/storage/ptrp-residents-1.jpg',
        'Rwanda Basic Education Board (REB)',
        'https://www.reb.gov.rw/news-detail/launch-of-primary-teacher-residency-programs',
        '2023-10-04 12:00:00',
    ],
];
$newsStmt = $pdo->prepare(
    "INSERT IGNORE INTO newsArticles (slug, title, category, excerpt, body, imageUrl, sourceName, sourceUrl, status, publishedAt, createdBy)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?)"
);
foreach ($news as $n) {
    $newsStmt->execute([$n[0], $n[1], $n[2], $n[3], $n[4], $n[5], $n[6], $n[7], $n[8], $adminId]);
}

// 6. Seed 7 Gallery Albums & 15 Gallery Items (from ptrp.ts)
$albums = [
    ['graduation-commissioning', 'Graduation and Commissioning', 'Events and Celebrations', 'Kigali', '5 August 2024', 'The first PTRP cohort celebrates the completion of the 12-month residency year alongside MINEDUC, REB, and partners.', '/gallery/gallery-01.jpg', 'https://www.youtube.com/watch?v=lC02vVJrMiE', 'Photo: MINEDUC / REB Video', 1],
    ['official-pilot-launch', 'Official Pilot Launch', 'Program Announcements', 'Kigali · REB Headquarters', '4 October 2023', 'Launch of the post-TTC residency program led by MINEDUC and REB with national and international partners.', '/storage/ptrp-pilot-launch.jpg', 'https://www.youtube.com/watch?v=NtoXkfmJCzo', 'Photo: MINEDUC', 2],
    ['residency-ttc-save', 'Residency at TTC Save', 'Teacher Residency Experiences', 'TTC Save · Gisagara District', '2023 – 2024', 'Classroom learning, English proficiency development, and guided practice hosted at TTC Save for 50 resident teachers.', '/storage/ptrp-residents-1.jpg', null, 'Photo: MINEDUC', 3],
    ['residency-ttc-byumba', 'Residency at TTC de la Salle Byumba', 'Teacher Residency Experiences', 'TTC de la Salle Byumba · Gicumbi District', '2023 – 2024', 'Residents learn and teach alongside TTC tutors and mentors in Gicumbi District.', '/storage/ptrp-residents-2.jpg', null, 'Photo: MINEDUC', 4],
    ['model-school-practice', 'Model School Practice', 'Model Schools', '17 Model Primary Schools', '2023 – 2024', '60% guided teaching practicum across primary demonstration classrooms with mentor coaching.', '/storage/ptrp-residents-3.jpg', 'https://www.youtube.com/watch?v=EeTA_WE6Vvs', 'Photo: MINEDUC / Isomo', 5],
    ['training-and-workshops', 'Training and Workshops', 'Professional Development', 'TTC Save & TTC Byumba', 'Residency Year', 'Two-week tutor trainings and continuous workshops in pedagogy, English literacy, digital skills, and CBC delivery.', '/gallery/gallery-10.jpg', null, 'Photo: PTRP / IEE Archive', 6],
    ['official-video-stories', 'Official Video Stories', 'Community Engagement', 'YouTube · @resident_teachers', '2023 – 2026', 'Verified cohort celebrations, commissioning remarks, and partner documentaries hosted on official YouTube channels.', '/gallery/gallery-11.jpg', 'https://youtu.be/kDFHWe75e-I', 'Video: @resident_teachers · REB · Isomo · LSIFSU', 7],
];
$albumStmt = $pdo->prepare(
    "INSERT IGNORE INTO galleryAlbums (slug, title, category, location, eventDate, description, coverImageUrl, videoUrl, credit, displayOrder, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published')"
);
foreach ($albums as $a) {
    $albumStmt->execute($a);
}

$galleryPhotos = [
    ['Commissioned PTRP Cohort in Kigali', 'Commissioned cohort of 100 PTRP resident teachers with institutional partners in Kigali', '/gallery/gallery-01.jpg', 'Events and Celebrations', 'graduation-commissioning', 1],
    ['PTRP Graduates in Academic Regalia', 'Graduates of the Primary Teacher Residency Program in academic regalia', '/gallery/gallery-02.jpg', 'Events and Celebrations', 'graduation-commissioning', 2],
    ['Commissioning Ceremony Keynote Remarks', 'Education leader delivering remarks during the PTRP commissioning ceremony', '/gallery/gallery-03.jpg', 'Events and Celebrations', 'graduation-commissioning', 3],
    ['PTRP Resident Teachers Pedagogical Collaboration', 'PTRP resident teachers collaborating over teaching and learning materials', '/gallery/gallery-04.jpg', 'Teacher Residency Experiences', 'residency-ttc-byumba', 4],
    ['Programme Coordinators, Mentors & Educators', 'Programme coordinators, mentors, and PTRP educators gathered together', '/gallery/gallery-05.jpg', 'Teacher Residency Experiences', 'residency-ttc-save', 5],
    ['Receiving Official PTRP Completion Certificate', 'Resident teacher receiving an official PTRP completion certificate', '/gallery/gallery-06.jpg', 'Events and Celebrations', 'graduation-commissioning', 6],
    ['PTRP Graduate Displaying Completion Certificate', 'PTRP graduate proudly displaying completion certification', '/gallery/gallery-07.jpg', 'Events and Celebrations', 'graduation-commissioning', 7],
    ['Graduates Celebrating After Commissioning', 'Graduates of the Primary Teacher Residency Program smiling after commissioning', '/gallery/gallery-08.jpg', 'Events and Celebrations', 'graduation-commissioning', 8],
    ['Cohort Educators Across Demonstration Schools', 'PTRP cohort educators collaborating across demonstration schools', '/gallery/gallery-09.jpg', 'Model Schools', 'model-school-practice', 9],
    ['Interactive Professional Development Workshop', 'Resident educators engaged in collaborative workshop activities', '/gallery/gallery-10.jpg', 'Professional Development', 'training-and-workshops', 10],
    ['PTRP Network Briefing & Celebration', 'Educators participating in a PTRP network briefing and celebration', '/gallery/gallery-11.jpg', 'Community Engagement', 'official-video-stories', 11],
    ['Official PTRP Pilot Launch Assembly', 'Official PTRP pilot launch assembly in Kigali (4 October 2023) · Photo: MINEDUC', '/storage/ptrp-pilot-launch.jpg', 'Program Announcements', 'official-pilot-launch', 12],
    ['Institutional Launch Panel', 'Institutional partners from MINEDUC, REB, FSU, IEE, Bridge2Rwanda, and Rainwater at launch · Photo: MINEDUC', '/storage/ptrp-residents-1.jpg', 'Program Announcements', 'official-pilot-launch', 13],
    ['Resident Teacher Workshop Address', 'Resident teacher speaking during a PTRP workshop · Photo: MINEDUC', '/storage/ptrp-residents-2.jpg', 'Teacher Residency Experiences', 'residency-ttc-byumba', 14],
    ['Collaborative Practicum Session', 'PTRP cohort collaborative learning workshop · Photo: MINEDUC', '/storage/ptrp-residents-3.jpg', 'Model Schools', 'model-school-practice', 15],
];
$existingUrls = $pdo->query("SELECT url FROM galleryItems")->fetchAll(PDO::FETCH_COLUMN);
$galleryStmt = $pdo->prepare(
    "INSERT INTO galleryItems (title, caption, url, mediaType, category, albumSlug, displayOrder, status, createdBy)
     VALUES (?, ?, ?, 'image', ?, ?, ?, 'approved', ?)"
);
foreach ($galleryPhotos as $g) {
    if (!in_array($g[2], $existingUrls, true)) {
        $galleryStmt->execute([$g[0], $g[1], $g[2], $g[3], $g[4], $g[5], $adminId]);
    }
}

// 7. Seed Verified YouTube Videos & Social Posts into social_posts (from socialArchive.ts)
$socialStmt = $pdo->prepare(
    "INSERT IGNORE INTO social_posts
     (accountId, platform, platformPostId, authorName, title, message, mediaUrl, mediaType, thumbnailUrl, embedUrl, postUrl, category, tags, attribution, schoolName, publishedAt, websiteStatus, websiteSection, displayOrder, isFeatured, approvedBy, approvedAt)
     VALUES (NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?, ?, ?, NOW())"
);
$socialPosts = [
    ['youtube', 'kDFHWe75e-I', 'PTRP Alumni Network', 'Muri Convention Center-Resident Teachers binjiranye ibyishimo', 'Published on the official PTRP Alumni Network YouTube channel capturing Primary Teacher Residency Program participants celebrating inside Kigali Convention Center.', 'https://youtu.be/kDFHWe75e-I', 'video', 'https://i.ytimg.com/vi/kDFHWe75e-I/hqdefault.jpg', 'https://www.youtube.com/embed/kDFHWe75e-I?rel=0', 'https://youtu.be/kDFHWe75e-I', 'Events and Celebrations', '#PTRP,#ResidentTeachers,#KigaliConventionCenter', 'Official YouTube: @resident_teachers', null, '2026-11-02 10:00:00', 'videos', 1, 1],
    ['youtube', 'lC02vVJrMiE', 'Rwanda Basic Education Board (REB)', "PRIMARY TEACHER RESIDENTS' COMMISSIONING CEREMONY", 'Official Rwanda Basic Education Board (REB) coverage celebrating the graduation and commissioning of the first cohort of 100 Primary Teacher Residents.', 'https://www.youtube.com/watch?v=lC02vVJrMiE', 'video', 'https://i.ytimg.com/vi/lC02vVJrMiE/hqdefault.jpg', 'https://www.youtube.com/embed/lC02vVJrMiE?rel=0', 'https://www.youtube.com/watch?v=lC02vVJrMiE', 'Events and Celebrations', '#REB,#PTRP,#CommissioningCeremony,#RwandaEducation', 'Official YouTube: Rwanda Basic Education Board', null, '2024-08-06 10:00:00', 'videos', 2, 1],
    ['youtube', 'EeTA_WE6Vvs', 'Isomo', 'Rwanda\'s Primary Teacher Residency Program', 'Documentation by partner organization Isomo showcasing the Primary Teacher Residency Program focus on English language proficiency, digital literacy, and 21st-century instruction.', 'https://www.youtube.com/watch?v=EeTA_WE6Vvs', 'video', 'https://i.ytimg.com/vi/EeTA_WE6Vvs/hqdefault.jpg', 'https://www.youtube.com/embed/EeTA_WE6Vvs?rel=0', 'https://www.youtube.com/watch?v=EeTA_WE6Vvs', 'Teacher Residency Experiences', '#Isomo,#PTRP,#EnglishProficiency,#DigitalLiteracy', 'Official Partner YouTube: Isomo', null, '2024-02-08 10:00:00', 'videos', 3, 1],
    ['youtube', 'NtoXkfmJCzo', 'FSU Learning Systems Institute (LSIFSU)', 'Rwanda Primary Teaching Residency Pilot Program', '100 Teacher Training Colleges tutors & primary school teachers attended a two-week training delivered by LSI & the Rwandan NGO Inspire, Educate, and Empower.', 'https://www.youtube.com/watch?v=NtoXkfmJCzo', 'video', 'https://i.ytimg.com/vi/NtoXkfmJCzo/hqdefault.jpg', 'https://www.youtube.com/embed/NtoXkfmJCzo?rel=0', 'https://www.youtube.com/watch?v=NtoXkfmJCzo', 'Professional Development', '#LSIFSU,#IEE,#TTC,#TeacherTraining', 'Official Partner YouTube: FSU Learning Systems Institute', 'TTC Save', '2023-10-19 10:00:00', 'videos', 4, 0],
    ['x', '2117248052180500696', 'PTR Alumni Network (@teacheresidents)', 'First Cohort of PTRP Working Together for Rwanda Education', 'The first cohort of Primary Teacher Resident Program @NESA_Rwanda @REBRwanda, we are pleasured to build our education system together with everyone', null, 'text', '/gallery/gallery-02.jpg', null, 'https://x.com/teacheresidents/status/2117248052180500696', 'Community Engagement', '#PTRP,#NESA,#REB,#RwandaEducation', 'Official X: @teacheresidents', null, '2026-11-02 12:00:00', 'homepage', 5, 1],
    ['tiktok', 'ptrp-tiktok-profile', 'PTR Alumni Network (@resident_teachers)', '100 Resident Teachers · 12-Months Journey', 'Founded in 2023 · Led by @rwanda_edu · 100 Resident Teachers · 12-months journey', null, 'text', '/gallery/gallery-08.jpg', null, 'https://www.tiktok.com/@resident_teachers', 'Community Engagement', '#PTRP,#ResidentTeachers,#TeachersMatter', 'Official TikTok: @resident_teachers', null, '2026-11-01 10:00:00', 'homepage', 6, 0],
];
foreach ($socialPosts as $sp) {
    $socialStmt->execute(array_merge($sp, [$adminId]));
}

// 8. Seed Coordinators (from ptrp.ts)
$existingCoords = $pdo->query("SELECT fullName FROM coordinators")->fetchAll(PDO::FETCH_COLUMN);
$coordStmt = $pdo->prepare(
    "INSERT INTO coordinators (fullName, organization, email, phone, responsibilities, displayOrder, isVisible, status)
     VALUES (?, ?, ?, ?, ?, ?, 1, 'published')"
);
$coords = [
    ['Br. BIZIYAREMYE Ferdinand', 'TTC De La Salle Byumba', null, '+250 789 139 618', 'Coordinator of PTRP', 1],
    ['Br. Elias Nshimiyimana', 'SAVE', 'nshimiyimanaelias52@gmail.com', '+250 781 418 869', 'Coordinator of PTRP', 2],
];
foreach ($coords as $c) {
    if (!in_array($c[0], $existingCoords, true)) {
        $coordStmt->execute($c);
    }
}

// 9. Seed Featured Resident Teacher Honore Tuyishime + Baseline Best Practice (from ptrp.ts)
$rtCheck = $pdo->prepare("SELECT id FROM resident_teachers WHERE LOWER(email) = ? LIMIT 1");
$rtCheck->execute(['tuyishimehonore63@gmail.com']);
$honoreId = (int) ($rtCheck->fetchColumn() ?: 0);
if ($honoreId === 0) {
    $pdo->prepare(
        "INSERT INTO resident_teachers
         (fullName, email, phone, district, modelSchool, hostTtc, cohort, participationYear, position, bestPractice, bestPracticeDescription, subjects, skills, contributions, bio, photoUrl, status, isFeatured, isAlumni, displayOrder, publishedAt)
         VALUES (?, ?, ?, 'Kayonza', 'Rukara Model School', 'TTC de la Salle Byumba', 'Cohort 1 (2023–2024)', '2023–2024', ?, ?, ?, ?, ?, ?, ?, 'honore-tuyishime.png', 'published', 1, 1, -100, NOW())"
    )->execute([
        'Honore Tuyishime',
        'tuyishimehonore63@gmail.com',
        '0791684429',
        'Program Designer, ICT Integration in Education Practitioner, and Website Manager',
        'ICT Integration in Education',
        'Designed and developed the 21st Century Lesson Plan Generator, a digital platform supporting teachers in creating competency-based, learner-centred lesson plans.',
        'ICT Integration in Education, Competency-Based Education, Learner-Centred Lesson Planning',
        'Program Design, Educational Technology, Website Management, Digital Learning',
        'Designed and developed the 21st Century Lesson Plan Generator, a digital platform supporting teachers in creating competency-based, learner-centred lesson plans.',
        'Honore Tuyishime is a Resident Teacher at Rukara Model School and a PTRP Alumni Network member. As a program designer, ICT integration practitioner, and website manager, he brings technology and practical digital tools into teacher development.',
    ]);
    $honoreId = (int) $pdo->lastInsertId();
}

$bpCheck = $pdo->prepare("SELECT id FROM resident_best_practices WHERE title = ? LIMIT 1");
$bpCheck->execute(['21st Century Competency-Based Lesson Plan Generator']);
if (!$bpCheck->fetch() && $honoreId > 0) {
    $pdo->prepare(
        "INSERT INTO resident_best_practices
         (teacherId, title, category, modelSchool, subject, educationLevel, cohort, description, teachingChallenge, strategy, implementationSteps, learningOutcomes, lessonsLearned, recommendations, status, isFeatured, displayOrder, reviewedBy, reviewedAt, publishedAt)
         VALUES (?, ?, 'ICT Integration in Education', 'Rukara Model School', 'ICT & Cross-Curricular Lesson Planning', 'Upper Primary (P4–P6)', 'Cohort 1 (2023–2024)', ?, ?, ?, ?, ?, ?, ?, 'published', 1, 1, ?, NOW(), NOW())"
    )->execute([
        $honoreId,
        '21st Century Competency-Based Lesson Plan Generator',
        'Designed and developed the 21st Century Lesson Plan Generator, a digital platform supporting primary school teachers in creating competency-based, learner-centred lesson plans aligned with Rwanda\'s CBC.',
        'Teachers needed a faster, consistent way to align daily lesson objectives, learner-centred activities, generic competencies, and formative assessment within Rwanda\'s Competency-Based Curriculum.',
        'Educational Technology & Structured Lesson Design',
        "1. Map Rwanda Basic Education Board CBC lesson components into structured digital prompts.\n2. Guide teachers through setting clear instructional objectives, crosscutting issues, and learner activities.\n3. Export ready-to-use classroom lesson plans for low-bandwidth school settings.",
        'Reduced lesson planning preparation time while increasing consistency of learner-centred activities and formative checks across classroom sessions.',
        'Simple digital templates designed around actual primary classroom workflows are readily adopted by resident and mentor teachers alike.',
        'Pair digital planning tools with brief peer-coaching sessions at demonstration schools so every teacher builds confidence.',
        $adminId,
    ]);
}

// 10. Seed baseline siteContent records (home, about, impact, network) if missing
$siteContentSeed = [
    ['home', 'Celebrating Excellence in Teacher Education', 'The alumni network of the Primary Teacher Residency Program (PTRP), working together for quality primary education in Rwanda.', "The Primary Teacher Residency Program (PTRP) prepared 100 graduates of Teacher Training Colleges through a 12-month residency of classroom learning and guided practice in model schools.\n\nToday, these teachers are part of a growing alumni network that shares experience, supports one another, and shows the impact of investing in teachers."],
    ['about', 'About the Primary Teacher Residency Program (PTRP)', 'A 12-month post-TTC residency preparing 100 teachers through 40% classroom instruction and 60% guided teaching practicum.', "PTRP is a 12-month program for graduates of Teacher Training Colleges (TTCs). It strengthens practical classroom skills and the implementation of Rwanda's Competency-Based Curriculum (CBC).\n\nHosted at TTC Save (Gisagara) and TTC de la Salle Byumba (Gicumbi) alongside 17 demonstration model schools."],
    ['impact', 'From Residents to Education Leaders', 'Verified outcomes and milestones from the first cohort of 100 Primary Teacher Residents.', "On 5 August 2024, 100 Primary Teacher Residents graduated from PTRP. The pilot demonstrated that combining evidence-based pedagogy, English proficiency, digital literacy, and 60% mentored classroom practice equips teachers to transform primary learning outcomes."],
    ['network', 'Our 17 Model Demonstration Schools', 'Primary demonstration schools where residents teach alongside experienced mentor teachers.', "Across 12 districts in Rwanda, 17 model primary schools opened their classrooms to host resident teachers during the 60% guided teaching practicum."],
];
$scStmt = $pdo->prepare(
    "INSERT IGNORE INTO siteContent (slug, title, summary, body, status, updatedBy)
     VALUES (?, ?, ?, ?, 'published', ?)"
);
foreach ($siteContentSeed as $sc) {
    $scStmt->execute([$sc[0], $sc[1], $sc[2], $sc[3], $adminId]);
}

// Summary output
$counts = [
    'schools' => (int) $pdo->query("SELECT COUNT(*) FROM schools")->fetchColumn(),
    'partners' => (int) $pdo->query("SELECT COUNT(*) FROM partners")->fetchColumn(),
    'resources' => (int) $pdo->query("SELECT COUNT(*) FROM resources")->fetchColumn(),
    'impactRecords' => (int) $pdo->query("SELECT COUNT(*) FROM impactRecords")->fetchColumn(),
    'newsArticles' => (int) $pdo->query("SELECT COUNT(*) FROM newsArticles")->fetchColumn(),
    'galleryAlbums' => (int) $pdo->query("SELECT COUNT(*) FROM galleryAlbums")->fetchColumn(),
    'galleryItems' => (int) $pdo->query("SELECT COUNT(*) FROM galleryItems")->fetchColumn(),
    'social_posts' => (int) $pdo->query("SELECT COUNT(*) FROM social_posts")->fetchColumn(),
    'coordinators' => (int) $pdo->query("SELECT COUNT(*) FROM coordinators")->fetchColumn(),
    'resident_teachers' => (int) $pdo->query("SELECT COUNT(*) FROM resident_teachers")->fetchColumn(),
    'resident_best_practices' => (int) $pdo->query("SELECT COUNT(*) FROM resident_best_practices")->fetchColumn(),
    'siteContent' => (int) $pdo->query("SELECT COUNT(*) FROM siteContent")->fetchColumn(),
];
fwrite(STDOUT, "Seeded PTRP database counts: " . json_encode($counts, JSON_PRETTY_PRINT) . "\n");
