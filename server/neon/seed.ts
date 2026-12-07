import "dotenv/config";
import bcrypt from "bcryptjs";
import { ensureNeonSchema, getPool, query, queryOne, withTransaction } from "./db.js";

async function provisionSuperAdmin(): Promise<number> {
  const email = (process.env.PTRP_INITIAL_ADMIN_EMAIL ?? "").trim().toLowerCase();
  const password = process.env.PTRP_INITIAL_ADMIN_PASSWORD ?? "";
  const updatePassword = process.env.PTRP_UPDATE_ADMIN_PASSWORD === "1";
  const name = (process.env.PTRP_INITIAL_ADMIN_NAME ?? "").trim() || "PTRP Super Administrator";
  const username = (process.env.PTRP_INITIAL_ADMIN_USERNAME ?? "").trim() || "Resistant";

  delete process.env.PTRP_INITIAL_ADMIN_PASSWORD;
  delete process.env.PTRP_UPDATE_ADMIN_PASSWORD;

  if (email) {
    return withTransaction(async (client) => {
      const existing = await queryOne<{ id: number; username: string | null }>(
        "SELECT id, username FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1 FOR UPDATE",
        [email],
        client,
      );
      if (existing) {
        if (updatePassword && password) {
          if (password.length < 8) {
            throw new Error("Admin password must be at least 8 characters long.");
          }
          const hash = await bcrypt.hash(password, 12);
          await query(
            `UPDATE users
             SET name = $1, "passwordHash" = $2, role = 'super_admin', account_type = 'admin', account_status = 'active', "loginMethod" = 'local', "updatedAt" = NOW()
             WHERE id = $3`,
            [name, hash, existing.id],
            client,
          );
          console.log("Updated existing super_admin account and password hash securely.");
        } else {
          await query(
            `UPDATE users
             SET role = 'super_admin', account_type = 'admin', account_status = 'active', "loginMethod" = 'local', "updatedAt" = NOW()
             WHERE id = $1`,
            [existing.id],
            client,
          );
          console.log("Ensured existing super_admin account is active.");
        }
        if (!existing.username && username) {
          const taken = await queryOne<{ id: number }>(
            "SELECT id FROM users WHERE LOWER(username) = LOWER($1) AND id <> $2 LIMIT 1",
            [username, existing.id],
            client,
          );
          if (!taken) {
            await query('UPDATE users SET username = $1, "updatedAt" = NOW() WHERE id = $2', [username, existing.id], client);
          }
        }
        return existing.id;
      }

      if (!password || password.length < 8) {
        throw new Error("Set PTRP_INITIAL_ADMIN_PASSWORD (>= 8 chars) to create the initial super_admin account.");
      }
      const hash = await bcrypt.hash(password, 12);
      const usernameTaken = await queryOne<{ id: number }>(
        "SELECT id FROM users WHERE LOWER(username) = LOWER($1) LIMIT 1",
        [username],
        client,
      );
      const assignedUsername = usernameTaken ? null : username;
      const inserted = await queryOne<{ id: number }>(
        `INSERT INTO users (name, email, username, "passwordHash", role, account_type, account_status, "loginMethod")
         VALUES ($1, $2, $3, $4, 'super_admin', 'admin', 'active', 'local')
         RETURNING id`,
        [name, email, assignedUsername, hash],
        client,
      );
      console.log("Created active super_admin account.");
      return inserted!.id;
    });
  }

  const existingAdmin = await queryOne<{ id: number }>(
    "SELECT id FROM users WHERE role IN ('super_admin', 'admin') ORDER BY id ASC LIMIT 1",
  );
  if (existingAdmin) {
    return existingAdmin.id;
  }
  throw new Error(
    "No admin account exists yet. Set PTRP_INITIAL_ADMIN_EMAIL and PTRP_INITIAL_ADMIN_PASSWORD in environment before seeding.",
  );
}

async function seedWebsiteData(): Promise<void> {
  await ensureNeonSchema();
  const adminId = await provisionSuperAdmin();

  // 1. Seed 17 Model Schools (real coordinates & districts from ptrp.ts)
  const schools: Array<[string, string, string, string, string, number, number]> = [
    ["GS Matimba", "Nyagatare", "Matimba", "TTC de la Salle Byumba", "Matimba, Nyagatare", -1.1192116, 30.4293638],
    ["GS Jean de la Mennais Kirambo", "Burera", "Kirambo", "TTC de la Salle Byumba", "FRRV+V78, Kirambo", -1.5078282, 29.843203],
    ["GS Byumba Catholique", "Gicumbi", "Byumba", "TTC de la Salle Byumba", "EPA Byumba, Byumba", -1.5739545, 30.0547538],
    ["GS Bihinga", "Gatsibo", "Kabarore", "TTC de la Salle Byumba", "99QJ+6WG, Kabarore", -1.6119493, 30.3823329],
    ["GS Akanzu", "Rwamagana", "Rwamagana", "TTC de la Salle Byumba", "Akanzu, Rwamagana", -2.0310475, 30.3336315],
    ["Rukara Model School", "Kayonza", "Rukara", "TTC de la Salle Byumba", "Rukara, Kayonza", -1.8007845, 30.5034396],
    ["GS Zaza A", "Ngoma", "Zaza", "TTC Save", "Zaza, Ngoma", -2.1547942, 30.4303954],
    ["GS Mayange A", "Bugesera", "Mayange", "TTC Save", "Mayange, Bugesera", -2.1857909, 30.0958743],
    ["GS St Jean Paul II", "Gisagara", "Save", "TTC Save", "Save, Gisagara (formerly ES Save)", -2.6529852, 29.8352303],
    ["GS St Laurent Cyahinda", "Nyaruguru", "Nyakizu", "TTC Save", "7J47+X35, Nyakizu", -2.7426028, 29.6127451],
    ["GS Mururu", "Rusizi", "Mururu", "TTC Save", "Mururu, Rusizi", -2.5067736, 28.8952211],
    ["GS Uwinkomo", "Nyamagabe", "Uwinkomo", "TTC Save", "Winkomo, Nyamagabe", -2.5028998, 29.4770416],
    ["GS Rubengera I", "Karongi", "Rubengera", "TTC Save", "Rubengera, Karongi", -2.0424556, 29.4126085],
    ["GS Muramba B", "Ngororero", "Muramba", "TTC Save", "Muramba, Ngororero", -1.7638062, 29.6151639],
    ["GS St Etienne", "Muhanga", "Shyogwe", "TTC Save", "Shyogwe, Muhanga", -2.129946, 29.7774184],
    ["G.S Umubano I", "Rubavu", "Gisenyi", "TTC de la Salle Byumba", "Umubano I, Rubavu", -1.681955, 29.253744],
    ["GS Nyarusange", "Rwamagana", "Nyarusange", "TTC de la Salle Byumba", "3F83+H5X, Rwamagana", -1.9335036, 30.452974],
  ];
  for (const s of schools) {
    await query(
      `INSERT INTO schools (name, district, sector, ttc, description, "imageUrl", latitude, longitude, status)
       VALUES ($1, $2, $3, $4, $5, '/storage/ptrp-residents-3.jpg', $6, $7, 'published')
       ON CONFLICT (name) DO NOTHING`,
      s,
    );
  }

  // 2. Seed 6 Official Partners
  const partners: Array<[string, string, string, string, string, string, string, number]> = [
    ["Ministry of Education", "MINEDUC", "Launched the pilot with partners", "Government Ministry", "Provided national leadership and coordination for the PTRP pilot.", "/partners/mineduc.png", "https://www.mineduc.gov.rw", 1],
    ["Rwanda Basic Education Board", "REB", "National education partner and co-launcher of the pilot", "National Education Board", "Supported curriculum alignment, school coordination, and quality assurance.", "/partners/reb.png", "https://www.reb.gov.rw", 2],
    ["Florida State University, Learning Systems Institute", "FSU · LSI", "Academic and technical partner", "Academic Partner", "Contributed academic expertise, research, and technical support for the residency model.", "/partners/fsu.png", "https://lsi.fsu.edu", 3],
    ["Inspire, Educate and Empower Rwanda", "IEE", "Implementing partner", "Implementing Partner", "Supported implementation, training, and school-level delivery of the program.", "/partners/iee.png", "https://ieerwanda.org", 4],
    ["Bridge2Rwanda", "B2R", "Program partner", "Program Partner", "Contributed program development and partnership support.", "/partners/bridge2rwanda.png", "https://bridge2rwanda.org", 5],
    ["RAINWATER Foundation", "RAINWATER", "Supporting partner", "Philanthropic Partner", "Provided supporting funding and partnership for the pilot.", "/partners/rainwater.png", "https://rainwatercharitablefoundation.org", 6],
  ];
  for (const p of partners) {
    await query(
      `INSERT INTO partners (name, "shortName", role, category, description, "logoUrl", "websiteUrl", "displayOrder", status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'published')
       ON CONFLICT (name) DO NOTHING`,
      p,
    );
  }

  // 3. Seed 8 Classroom Resources
  const resources: Array<[string, string, string, string, string, string, number]> = [
    ["Learner-Centred Lesson Plan Template", "Lesson plans and teaching materials", "Lesson Plan", "Competency-based lesson planning template structured around active learner engagement.", "TXT · planning template", "/resources/lesson-plan-template.txt", 1],
    ["Competency-Based Curriculum Quick Guide", "Program documents and reports", "Guide", "Concise classroom reference for aligning daily primary instruction with Rwanda CBC competencies.", "TXT · quick guide", "/resources/cbc-quick-guide.txt", 2],
    ["English Language in the Primary Classroom", "English language and digital literacy", "Guide", "Practical strategies for building English fluency across primary subjects.", "TXT · classroom guide", "/resources/english-in-the-classroom.txt", 3],
    ["ICT Integration Quick Start Guide", "English language and digital literacy", "Guide", "Low-barrier steps for bringing laptops and digital resources into primary lessons.", "TXT · quick start", "/resources/ict-quick-start.txt", 4],
    ["Inquiry-Based Teaching Toolkit", "Student-centred and inquiry-based teaching", "Toolkit", "Classroom prompts and structured activities that encourage questioning and exploration.", "TXT · practical toolkit", "/resources/inquiry-based-teaching.txt", 5],
    ["Inclusive Education Strategies", "Student-centred and inquiry-based teaching", "Guide", "Differentiated instructional strategies supporting diverse learners in primary classrooms.", "TXT · inclusion guide", "/resources/inclusive-education.txt", 6],
    ["Mentor Teacher Handbook", "Program documents and reports", "Handbook", "Guidance for mentor teachers supporting residents during the 60% school practicum.", "TXT · mentor handbook", "/resources/mentor-handbook.txt", 7],
    ["PTR Alumni Network Newsletter · Issue 1", "Alumni newsletters", "Newsletter", "First official issue highlighting PTRP cohort commissioning and network goals.", "TXT · network newsletter", "/resources/alumni-newsletter-1.txt", 8],
  ];
  for (const r of resources) {
    await query(
      `INSERT INTO resources (title, category, "fileType", description, "fileLabel", "fileUrl", "accessLevel", "displayOrder", status, "uploadedBy")
       VALUES ($1, $2, $3, $4, $5, $6, 'public', $7, 'published', $8)
       ON CONFLICT (title) DO NOTHING`,
      [r[0], r[1], r[2], r[3], r[4], r[5], r[6], adminId],
    );
  }

  // 4. Seed 5 Impact & Achievement Records
  const impacts: Array<[string, string, string, string, string, string, string, string, number]> = [
    ["100 Primary Teacher Residents Commissioned", "Cohort Milestone", "100", "Teacher Residents Graduated", "On 5 August 2024, 100 Primary Teacher Residents successfully completed the 12-month post-TTC residency and were commissioned into Rwanda primary schools.", "2023 – 2024", "MINEDUC & REB Commissioning Record (5 August 2024)", "/gallery/gallery-01.jpg", 1],
    ["17 Model Primary Schools Nationwide", "School Network", "17", "Model Demonstration Schools", "Residents completed 60% guided teaching practicum in 17 model primary schools across multiple districts alongside experienced school mentors.", "2023 – 2024", "PTRP Implementation Documentation", "/storage/ptrp-residents-3.jpg", 2],
    ["2 Host Teacher Training Colleges", "Institutional Delivery", "2", "Host TTCs (Save & Byumba)", "TTC Save (Gisagara District) and TTC de la Salle Byumba (Gicumbi District) each hosted 50 student teachers during the pilot residency year.", "2023 – 2024", "MINEDUC Pilot Launch Record (4 October 2023)", "/storage/ptrp-pilot-launch.jpg", 3],
    ["English Proficiency Growth (CEFR B1+)", "Language Competency", "99 / 100", "Residents Reached CEFR B1+", "Isomo reported that Primary Teacher Residents advanced an average of four grade levels in English proficiency during the pilot year.", "2023 – 2024", "Isomo Year-1 Completion Report (2 August 2024)", "/gallery/gallery-06.jpg", 4],
    ["Observed Classroom Instruction Excellence", "Pedagogical Practice", "80+", "Meets or Exceeds Expectations", "Florida State University Learning Systems Institute reported strong lesson observation ratings in literacy, mathematics, science, and ICT use.", "2024", "FSU LSI Report (27 June 2024)", "/gallery/gallery-04.jpg", 5],
  ];
  for (const imp of impacts) {
    await query(
      `INSERT INTO "impactRecords" (title, category, "metricValue", "metricLabel", description, period, "sourceNote", "imageUrl", "displayOrder", status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'published')
       ON CONFLICT (title) DO NOTHING`,
      imp,
    );
  }

  // 5. Seed 6 Verified News & Publications
  const news: Array<[string, string, string, string, string, string, string, string, string]> = [
    [
      "celebrating-excellence-in-teacher-education",
      "Celebrating Excellence in Teacher Education: The Success of the Primary Teacher Residency Program (PTRP)",
      "Success Stories",
      "On 5 August 2024, a remarkable milestone was celebrated in Rwanda's education sector as 100 Primary Teacher Residents graduated from the one-year Primary Teacher Residency Program.",
      "On 5 August 2024, a remarkable milestone was celebrated in Rwanda's education sector as 100 Primary Teacher Residents graduated from the one-year Primary Teacher Residency Program.\n\nThe commissioning ceremony was more than a celebration of graduation. It was a recognition of dedication, resilience, professional growth, and the collective commitment to transforming the quality of primary education in Rwanda.\n\nBehind this achievement was a strong partnership involving the RAINWATER Foundation, Rwanda Basic Education Board (REB), Inspire, Educate and Empower Rwanda (IEE), Bridge2Rwanda, and Florida State University.",
      "/gallery/gallery-01.jpg",
      "PTR Alumni Network & REB",
      "https://www.youtube.com/watch?v=lC02vVJrMiE",
      "2024-08-05T10:00:00Z",
    ],
    [
      "lsi-encouraging-results",
      "LSI reports encouraging results from the Primary Teacher Residency Program",
      "Announcements",
      "Florida State University's Learning Systems Institute reported positive outcomes from the PTRP pilot, including strong performance in observed lessons and growth in literacy, mathematics, and science.",
      "Florida State University's Learning Systems Institute reported encouraging results from the Primary Teacher Residency Program in Rwanda.\n\nMore than 80 teacher residents received a performance rating of meets or exceeds expectations in all three observed lessons during term two.\n\nResidents continued to grow in literacy, mathematics, and science knowledge, skills, and attitudes, with increased confidence in teaching, English literacy, and ICT use.",
      "/gallery/gallery-04.jpg",
      "FSU Learning Systems Institute",
      "https://lsi.fsu.edu/article/lsi-reports-encouraging-results-primary-teaching-residency-program-rwanda",
      "2024-06-27T10:00:00Z",
    ],
    [
      "commissioning-ceremony-in-pictures",
      "Commissioning ceremony in pictures and video",
      "Videos",
      "Watch the official commissioning ceremony highlights as 100 Teacher Residents mark the end of their residency year and the beginning of their journey as PTRP alumni.",
      "The commissioning ceremony brought together residents, tutors, mentors, partners, and education leaders to celebrate the first PTRP cohort.\n\nOfficial video coverage from Rwanda Basic Education Board and verified cohort photography are featured across the Videos and Gallery sections.",
      "/gallery/gallery-03.jpg",
      "Rwanda Basic Education Board (REB)",
      "https://www.youtube.com/watch?v=lC02vVJrMiE",
      "2024-08-06T10:00:00Z",
    ],
    [
      "isomo-completes-first-year-ptrp-pilot",
      "Isomo Completes the First Year of Primary Teacher Residency Program Pilot",
      "Success Stories",
      "Isomo reported that Primary Teacher Residents advanced an average of four grade levels in English over the pilot year, with 99 of the 100 residents reaching CEFR B1 proficiency or higher.",
      "Ahead of the August 2024 commissioning ceremony, Isomo concluded its first-year partnership in the Primary Teacher Residency (PTR) Pilot Program alongside the Ministry of Education.\n\nPublished program reporting documented measurable growth in English language proficiency and digital literacy across the 100 resident teachers.",
      "/gallery/gallery-06.jpg",
      "Isomo Academy",
      "https://www.isomo-rw.com/teacher-training/isomo-completes-1-year-primary-teacher-residency-program-pilot/",
      "2024-08-02T10:00:00Z",
    ],
    [
      "mineduc-primary-teacher-residency-pilot-launched",
      "Primary Teacher Residency Pilot Program for TTCs Launched",
      "Events",
      "Kigali, 4 October 2023: The Ministry of Education and Rwanda Basic Education Board officially launched the 12-month post-TTC Primary Teacher Residency pilot for 100 graduates.",
      "On 4 October 2023 in Kigali, the Ministry of Education and REB, joined by implementing partners, officially launched the Primary Teacher Residency Program pilot.\n\nHosted at TTC Save in Gisagara District and TTC de la Salle Byumba in Gicumbi District (50 student teachers at each host college), the pilot structured 40% classroom instruction alongside 60% guided teaching practice in primary demonstration schools.",
      "/storage/ptrp-pilot-launch.jpg",
      "Ministry of Education (MINEDUC)",
      "https://www.mineduc.gov.rw/news-detail/primary-teacher-residency-pilot-program-for-ttcs-launched",
      "2023-10-04T10:00:00Z",
    ],
    [
      "reb-launch-of-primary-teacher-residency-programs",
      "Launch of Primary Teacher Residency Programs Across Host Colleges",
      "Training",
      "REB detailed the 40% instructional / 60% guided practicum model supporting 100 TTC graduates equipped with laptops and mentorship across 17 demonstration schools.",
      "Held at REB headquarters on 4 October 2023, the launch established residency cohorts selected from Rwanda's Teacher Training Colleges.\n\nEach resident teacher received dedicated mentorship from TTC tutors and model school mentors as well as laptops to strengthen digital literacy and Competency-Based Curriculum lesson preparation.",
      "/storage/ptrp-residents-1.jpg",
      "Rwanda Basic Education Board (REB)",
      "https://www.reb.gov.rw/news-detail/launch-of-primary-teacher-residency-programs",
      "2023-10-04T12:00:00Z",
    ],
  ];
  for (const n of news) {
    await query(
      `INSERT INTO "newsArticles" (slug, title, category, excerpt, body, "imageUrl", "sourceName", "sourceUrl", status, "publishedAt", "createdBy")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'published', $9, $10)
       ON CONFLICT (slug) DO NOTHING`,
      [...n, adminId],
    );
  }

  // 6. Seed 7 Gallery Albums & 15 Gallery Items
  const albums: Array<[string, string, string, string, string, string, string, string | null, string, number]> = [
    ["graduation-commissioning", "Graduation and Commissioning", "Events and Celebrations", "Kigali", "5 August 2024", "The first PTRP cohort celebrates the completion of the 12-month residency year alongside MINEDUC, REB, and partners.", "/gallery/gallery-01.jpg", "https://www.youtube.com/watch?v=lC02vVJrMiE", "Photo: MINEDUC / REB Video", 1],
    ["official-pilot-launch", "Official Pilot Launch", "Program Announcements", "Kigali · REB Headquarters", "4 October 2023", "Launch of the post-TTC residency program led by MINEDUC and REB with national and international partners.", "/storage/ptrp-pilot-launch.jpg", "https://www.youtube.com/watch?v=NtoXkfmJCzo", "Photo: MINEDUC", 2],
    ["residency-ttc-save", "Residency at TTC Save", "Teacher Residency Experiences", "TTC Save · Gisagara District", "2023 – 2024", "Classroom learning, English proficiency development, and guided practice hosted at TTC Save for 50 resident teachers.", "/storage/ptrp-residents-1.jpg", null, "Photo: MINEDUC", 3],
    ["residency-ttc-byumba", "Residency at TTC de la Salle Byumba", "Teacher Residency Experiences", "TTC de la Salle Byumba · Gicumbi District", "2023 – 2024", "Residents learn and teach alongside TTC tutors and mentors in Gicumbi District.", "/storage/ptrp-residents-2.jpg", null, "Photo: MINEDUC", 4],
    ["model-school-practice", "Model School Practice", "Model Schools", "17 Model Primary Schools", "2023 – 2024", "60% guided teaching practicum across primary demonstration classrooms with mentor coaching.", "/storage/ptrp-residents-3.jpg", "https://www.youtube.com/watch?v=EeTA_WE6Vvs", "Photo: MINEDUC / Isomo", 5],
    ["training-and-workshops", "Training and Workshops", "Professional Development", "TTC Save & TTC Byumba", "Residency Year", "Two-week tutor trainings and continuous workshops in pedagogy, English literacy, digital skills, and CBC delivery.", "/gallery/gallery-10.jpg", null, "Photo: PTRP / IEE Archive", 6],
    ["official-video-stories", "Official Video Stories", "Community Engagement", "YouTube · @resident_teachers", "2023 – 2026", "Verified cohort celebrations, commissioning remarks, and partner documentaries hosted on official YouTube channels.", "/gallery/gallery-11.jpg", "https://youtu.be/kDFHWe75e-I", "Video: @resident_teachers · REB · Isomo · LSIFSU", 7],
  ];
  for (const a of albums) {
    await query(
      `INSERT INTO "galleryAlbums" (slug, title, category, location, "eventDate", description, "coverImageUrl", "videoUrl", credit, "displayOrder", status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'published')
       ON CONFLICT (slug) DO NOTHING`,
      a,
    );
  }

  const existingGalleryUrls = new Set(
    (await query<{ url: string }>('SELECT url FROM "galleryItems"')).map((r) => r.url),
  );
  const galleryPhotos: Array<[string, string, string, string, string, number]> = [
    ["Commissioned PTRP Cohort in Kigali", "Commissioned cohort of 100 PTRP resident teachers with institutional partners in Kigali", "/gallery/gallery-01.jpg", "Events and Celebrations", "graduation-commissioning", 1],
    ["PTRP Graduates in Academic Regalia", "Graduates of the Primary Teacher Residency Program in academic regalia", "/gallery/gallery-02.jpg", "Events and Celebrations", "graduation-commissioning", 2],
    ["Commissioning Ceremony Keynote Remarks", "Education leader delivering remarks during the PTRP commissioning ceremony", "/gallery/gallery-03.jpg", "Events and Celebrations", "graduation-commissioning", 3],
    ["PTRP Resident Teachers Pedagogical Collaboration", "PTRP resident teachers collaborating over teaching and learning materials", "/gallery/gallery-04.jpg", "Teacher Residency Experiences", "residency-ttc-byumba", 4],
    ["Programme Coordinators, Mentors & Educators", "Programme coordinators, mentors, and PTRP educators gathered together", "/gallery/gallery-05.jpg", "Teacher Residency Experiences", "residency-ttc-save", 5],
    ["Receiving Official PTRP Completion Certificate", "Resident teacher receiving an official PTRP completion certificate", "/gallery/gallery-06.jpg", "Events and Celebrations", "graduation-commissioning", 6],
    ["PTRP Graduate Displaying Completion Certificate", "PTRP graduate proudly displaying completion certification", "/gallery/gallery-07.jpg", "Events and Celebrations", "graduation-commissioning", 7],
    ["Graduates Celebrating After Commissioning", "Graduates of the Primary Teacher Residency Program smiling after commissioning", "/gallery/gallery-08.jpg", "Events and Celebrations", "graduation-commissioning", 8],
    ["Cohort Educators Across Demonstration Schools", "PTRP cohort educators collaborating across demonstration schools", "/gallery/gallery-09.jpg", "Model Schools", "model-school-practice", 9],
    ["Interactive Professional Development Workshop", "Resident educators engaged in collaborative workshop activities", "/gallery/gallery-10.jpg", "Professional Development", "training-and-workshops", 10],
    ["PTRP Network Briefing & Celebration", "Educators participating in a PTRP network briefing and celebration", "/gallery/gallery-11.jpg", "Community Engagement", "official-video-stories", 11],
    ["Official PTRP Pilot Launch Assembly", "Official PTRP pilot launch assembly in Kigali (4 October 2023) · Photo: MINEDUC", "/storage/ptrp-pilot-launch.jpg", "Program Announcements", "official-pilot-launch", 12],
    ["Institutional Launch Panel", "Institutional partners from MINEDUC, REB, FSU, IEE, Bridge2Rwanda, and Rainwater at launch · Photo: MINEDUC", "/storage/ptrp-residents-1.jpg", "Program Announcements", "official-pilot-launch", 13],
    ["Resident Teacher Workshop Address", "Resident teacher speaking during a PTRP workshop · Photo: MINEDUC", "/storage/ptrp-residents-2.jpg", "Teacher Residency Experiences", "residency-ttc-byumba", 14],
    ["Collaborative Practicum Session", "PTRP cohort collaborative learning workshop · Photo: MINEDUC", "/storage/ptrp-residents-3.jpg", "Model Schools", "model-school-practice", 15],
  ];
  for (const g of galleryPhotos) {
    if (!existingGalleryUrls.has(g[2])) {
      await query(
        `INSERT INTO "galleryItems" (title, caption, url, "mediaType", category, "albumSlug", "displayOrder", status, "createdBy")
         VALUES ($1, $2, $3, 'image', $4, $5, $6, 'approved', $7)`,
        [...g, adminId],
      );
    }
  }

  // 7. Seed 6 Verified YouTube Videos & Social Posts
  const socialPosts = [
    ["youtube", "kDFHWe75e-I", "PTRP Alumni Network", "Muri Convention Center-Resident Teachers binjiranye ibyishimo", "Published on the official PTRP Alumni Network YouTube channel capturing Primary Teacher Residency Program participants celebrating inside Kigali Convention Center.", "https://youtu.be/kDFHWe75e-I", "video", "https://i.ytimg.com/vi/kDFHWe75e-I/hqdefault.jpg", "https://www.youtube.com/embed/kDFHWe75e-I?rel=0", "https://youtu.be/kDFHWe75e-I", "Events and Celebrations", "#PTRP,#ResidentTeachers,#KigaliConventionCenter", "Official YouTube: @resident_teachers", null, "2026-11-02T10:00:00Z", "videos", 1, 1],
    ["youtube", "lC02vVJrMiE", "Rwanda Basic Education Board (REB)", "PRIMARY TEACHER RESIDENTS' COMMISSIONING CEREMONY", "Official Rwanda Basic Education Board (REB) coverage celebrating the graduation and commissioning of the first cohort of 100 Primary Teacher Residents.", "https://www.youtube.com/watch?v=lC02vVJrMiE", "video", "https://i.ytimg.com/vi/lC02vVJrMiE/hqdefault.jpg", "https://www.youtube.com/embed/lC02vVJrMiE?rel=0", "https://www.youtube.com/watch?v=lC02vVJrMiE", "Events and Celebrations", "#REB,#PTRP,#CommissioningCeremony,#RwandaEducation", "Official YouTube: Rwanda Basic Education Board", null, "2024-08-06T10:00:00Z", "videos", 2, 1],
    ["youtube", "EeTA_WE6Vvs", "Isomo", "Rwanda's Primary Teacher Residency Program", "Documentation by partner organization Isomo showcasing the Primary Teacher Residency Program focus on English language proficiency, digital literacy, and 21st-century instruction.", "https://www.youtube.com/watch?v=EeTA_WE6Vvs", "video", "https://i.ytimg.com/vi/EeTA_WE6Vvs/hqdefault.jpg", "https://www.youtube.com/embed/EeTA_WE6Vvs?rel=0", "https://www.youtube.com/watch?v=EeTA_WE6Vvs", "Teacher Residency Experiences", "#Isomo,#PTRP,#EnglishProficiency,#DigitalLiteracy", "Official Partner YouTube: Isomo", null, "2024-02-08T10:00:00Z", "videos", 3, 1],
    ["youtube", "NtoXkfmJCzo", "FSU Learning Systems Institute (LSIFSU)", "Rwanda Primary Teaching Residency Pilot Program", "100 Teacher Training Colleges tutors & primary school teachers attended a two-week training delivered by LSI & the Rwandan NGO Inspire, Educate, and Empower.", "https://www.youtube.com/watch?v=NtoXkfmJCzo", "video", "https://i.ytimg.com/vi/NtoXkfmJCzo/hqdefault.jpg", "https://www.youtube.com/embed/NtoXkfmJCzo?rel=0", "https://www.youtube.com/watch?v=NtoXkfmJCzo", "Professional Development", "#LSIFSU,#IEE,#TTC,#TeacherTraining", "Official Partner YouTube: FSU Learning Systems Institute", "TTC Save", "2023-10-19T10:00:00Z", "videos", 4, 0],
    ["x", "2117248052180500696", "PTR Alumni Network (@teacheresidents)", "First Cohort of PTRP Working Together for Rwanda Education", "The first cohort of Primary Teacher Resident Program @NESA_Rwanda @REBRwanda, we are pleasured to build our education system together with everyone", null, "text", "/gallery/gallery-02.jpg", null, "https://x.com/teacheresidents/status/2117248052180500696", "Community Engagement", "#PTRP,#NESA,#REB,#RwandaEducation", "Official X: @teacheresidents", null, "2026-11-02T12:00:00Z", "homepage", 5, 1],
    ["tiktok", "ptrp-tiktok-profile", "PTR Alumni Network (@resident_teachers)", "100 Resident Teachers · 12-Months Journey", "Founded in 2023 · Led by @rwanda_edu · 100 Resident Teachers · 12-months journey", null, "text", "/gallery/gallery-08.jpg", null, "https://www.tiktok.com/@resident_teachers", "Community Engagement", "#PTRP,#ResidentTeachers,#TeachersMatter", "Official TikTok: @resident_teachers", null, "2026-11-01T10:00:00Z", "homepage", 6, 0],
  ];
  for (const sp of socialPosts) {
    await query(
      `INSERT INTO social_posts
       ("accountId", platform, "platformPostId", "authorName", title, message, "mediaUrl", "mediaType", "thumbnailUrl", "embedUrl", "postUrl", category, tags, attribution, "schoolName", "publishedAt", "websiteStatus", "websiteSection", "displayOrder", "isFeatured", "approvedBy", "approvedAt")
       VALUES (NULL, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 'published', $16, $17, $18, $19, NOW())
       ON CONFLICT (platform, "platformPostId") DO NOTHING`,
      [...sp, adminId],
    );
  }

  // 8. Seed 2 Coordinators
  const existingCoords = new Set(
    (await query<{ fullName: string }>('SELECT "fullName" FROM coordinators')).map((r) => r.fullName),
  );
  const coords: Array<[string, string, string | null, string, string, number]> = [
    ["Br. BIZIYAREMYE Ferdinand", "TTC De La Salle Byumba", null, "+250 789 139 618", "Coordinator of PTRP", 1],
    ["Br. Elias Nshimiyimana", "SAVE", "nshimiyimanaelias52@gmail.com", "+250 781 418 869", "Coordinator of PTRP", 2],
  ];
  for (const c of coords) {
    if (!existingCoords.has(c[0])) {
      await query(
        `INSERT INTO coordinators ("fullName", organization, email, phone, responsibilities, "displayOrder", "isVisible", status)
         VALUES ($1, $2, $3, $4, $5, $6, 1, 'published')`,
        c,
      );
    }
  }

  // 9. Seed Featured Resident Teacher Honore Tuyishime + Baseline Best Practice
  let honore = await queryOne<{ id: number }>(
    "SELECT id FROM resident_teachers WHERE LOWER(email) = LOWER($1) LIMIT 1",
    ["tuyishimehonore63@gmail.com"],
  );
  if (!honore) {
    honore = await queryOne<{ id: number }>(
      `INSERT INTO resident_teachers
       ("fullName", email, phone, district, "modelSchool", "hostTtc", cohort, "participationYear", position, "bestPractice", "bestPracticeDescription", subjects, skills, contributions, bio, "photoUrl", status, "isFeatured", "isAlumni", "displayOrder", "publishedAt")
       VALUES ($1, $2, $3, 'Kayonza', 'Rukara Model School', 'TTC de la Salle Byumba', 'Cohort 1 (2023–2024)', '2023–2024', $4, $5, $6, $7, $8, $9, $10, 'honore-tuyishime.png', 'published', 1, 1, -100, NOW())
       RETURNING id`,
      [
        "Honore Tuyishime",
        "tuyishimehonore63@gmail.com",
        "0791684429",
        "Program Designer, ICT Integration in Education Practitioner, and Website Manager",
        "ICT Integration in Education",
        "Designed and developed the 21st Century Lesson Plan Generator, a digital platform supporting teachers in creating competency-based, learner-centred lesson plans.",
        "ICT Integration in Education, Competency-Based Education, Learner-Centred Lesson Planning",
        "Program Design, Educational Technology, Website Management, Digital Learning",
        "Designed and developed the 21st Century Lesson Plan Generator, a digital platform supporting teachers in creating competency-based, learner-centred lesson plans.",
        "Honore Tuyishime is a Resident Teacher at Rukara Model School and a PTRP Alumni Network member. As a program designer, ICT integration practitioner, and website manager, he brings technology and practical digital tools into teacher development.",
      ],
    );
  }

  const bpExists = await queryOne<{ id: number }>(
    "SELECT id FROM resident_best_practices WHERE title = $1 LIMIT 1",
    ["21st Century Competency-Based Lesson Plan Generator"],
  );
  if (!bpExists && honore) {
    await query(
      `INSERT INTO resident_best_practices
       ("teacherId", title, category, "modelSchool", subject, "educationLevel", cohort, description, "teachingChallenge", strategy, "implementationSteps", "learningOutcomes", "lessonsLearned", recommendations, status, "isFeatured", "displayOrder", "reviewedBy", "reviewedAt", "publishedAt")
       VALUES ($1, $2, 'ICT Integration in Education', 'Rukara Model School', 'ICT & Cross-Curricular Lesson Planning', 'Upper Primary (P4–P6)', 'Cohort 1 (2023–2024)', $3, $4, $5, $6, $7, $8, $9, 'published', 1, 1, $10, NOW(), NOW())`,
      [
        honore.id,
        "21st Century Competency-Based Lesson Plan Generator",
        "Designed and developed the 21st Century Lesson Plan Generator, a digital platform supporting primary school teachers in creating competency-based, learner-centred lesson plans aligned with Rwanda's CBC.",
        "Teachers needed a faster, consistent way to align daily lesson objectives, learner-centred activities, generic competencies, and formative assessment within Rwanda's Competency-Based Curriculum.",
        "Educational Technology & Structured Lesson Design",
        "1. Map Rwanda Basic Education Board CBC lesson components into structured digital prompts.\n2. Guide teachers through setting clear instructional objectives, crosscutting issues, and learner activities.\n3. Export ready-to-use classroom lesson plans for low-bandwidth school settings.",
        "Reduced lesson planning preparation time while increasing consistency of learner-centred activities and formative checks across classroom sessions.",
        "Simple digital templates designed around actual primary classroom workflows are readily adopted by resident and mentor teachers alike.",
        "Pair digital planning tools with brief peer-coaching sessions at demonstration schools so every teacher builds confidence.",
        adminId,
      ],
    );
  }

  // 10. Seed baseline siteContent records
  const siteContentSeed: Array<[string, string, string, string]> = [
    ["home", "Celebrating Excellence in Teacher Education", "The alumni network of the Primary Teacher Residency Program (PTRP), working together for quality primary education in Rwanda.", "The Primary Teacher Residency Program (PTRP) prepared 100 graduates of Teacher Training Colleges through a 12-month residency of classroom learning and guided practice in model schools.\n\nToday, these teachers are part of a growing alumni network that shares experience, supports one another, and shows the impact of investing in teachers."],
    ["about", "About the Primary Teacher Residency Program (PTRP)", "A 12-month post-TTC residency preparing 100 teachers through 40% classroom instruction and 60% guided teaching practicum.", "PTRP is a 12-month program for graduates of Teacher Training Colleges (TTCs). It strengthens practical classroom skills and the implementation of Rwanda's Competency-Based Curriculum (CBC).\n\nHosted at TTC Save (Gisagara) and TTC de la Salle Byumba (Gicumbi) alongside 17 demonstration model schools."],
    ["impact", "From Residents to Education Leaders", "Verified outcomes and milestones from the first cohort of 100 Primary Teacher Residents.", "On 5 August 2024, 100 Primary Teacher Residents graduated from PTRP. The pilot demonstrated that combining evidence-based pedagogy, English proficiency, digital literacy, and 60% mentored classroom practice equips teachers to transform primary learning outcomes."],
    ["network", "Our 17 Model Demonstration Schools", "Primary demonstration schools where residents teach alongside experienced mentor teachers.", "Across 12 districts in Rwanda, 17 model primary schools opened their classrooms to host resident teachers during the 60% guided teaching practicum."],
  ];
  for (const sc of siteContentSeed) {
    await query(
      `INSERT INTO "siteContent" (slug, title, summary, body, status, "updatedBy")
       VALUES ($1, $2, $3, $4, 'published', $5)
       ON CONFLICT (slug) DO NOTHING`,
      [...sc, adminId],
    );
  }

  const countTables = [
    "users",
    "schools",
    "partners",
    "resources",
    '"impactRecords"',
    '"newsArticles"',
    '"galleryAlbums"',
    '"galleryItems"',
    "social_posts",
    "coordinators",
    "resident_teachers",
    "resident_best_practices",
    '"siteContent"',
  ];
  const counts: Record<string, number> = {};
  for (const table of countTables) {
    const row = await queryOne<{ cnt: string }>(`SELECT COUNT(*)::int AS cnt FROM ${table}`);
    counts[table.replace(/"/g, "")] = Number(row?.cnt ?? 0);
  }
  console.log("Seeded Neon PostgreSQL database counts:", JSON.stringify(counts, null, 2));
}

seedWebsiteData()
  .then(async () => {
    await getPool().end();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error("Neon seed failed:", err);
    await getPool().end().catch(() => undefined);
    process.exit(1);
  });
