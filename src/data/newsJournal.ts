export type JournalCategory =
  | 'Company News'
  | 'Event Coverage'
  | 'Digital Innovation'
  | 'Service Expansion'
  | 'Brand Collaboration'
  | 'Corporate Structure'
  | 'Technology & Transformation'
  | 'Operational Methodology'
  | 'Creative Media & Branding'
  | 'Recruitment & HR';

export interface JournalMediaAsset {
  src: string;
  alt: string;
  caption?: string;
  focalPointClass?: string;
}

export interface JournalArticle {
  id: string;
  slug: string;
  title: string;
  category: JournalCategory;
  divisionName: string;
  brandId: string;
  publishedAt: string;
  publishedLabel: string;
  readTime: string;
  isSampleEntry: boolean;
  coverImage: JournalMediaAsset;
  shortIntro: string;
  subtitle?: string;
  content: string[];
  keyHighlights?: string[];
  highlightsHeading?: string;
  closingNote?: string;
  gallery: JournalMediaAsset[];
  relatedSlugs?: string[];
}

export const JOURNAL_CATEGORIES: JournalCategory[] = [
  'Company News',
  'Event Coverage',
  'Digital Innovation',
  'Service Expansion',
  'Brand Collaboration',
  'Corporate Structure',
  'Technology & Transformation',
  'Operational Methodology',
  'Creative Media & Branding',
  'Recruitment & HR',
];

/**
 * Corporate News & Editorial Dispatches for 360 Management.
 * Top 5 articles match the 360 News UI Design V1 & uploaded press imagery;
 * subsequent articles populate the "More News" auto-sliding journal showcase.
 */
export const DEFAULT_JOURNAL_ARTICLES: JournalArticle[] = [
  {
    id: 'news-one-company-four-solutions',
    slug: 'one-company-four-integrated-management-solutions',
    title: 'One Company, Four Integrated Management Solutions',
    category: 'Company News',
    divisionName: '360 Management',
    brandId: '360',
    publishedAt: '2026-11-21',
    publishedLabel: '2026 November 21',
    readTime: '3 min read',
    isSampleEntry: false,
    coverImage: {
      src: '/assets/images/journal-corporate-overview.jpg',
      alt: '360 Management — Solutions Beyond Boundaries corporate brand plaque',
      focalPointClass: 'object-center',
    },
    subtitle: '360 Management Strengthens Its Position with Four Specialized Business Brands',
    shortIntro:
      '360 Management (Pvt) Ltd is a registered management solutions company bringing together four specialized brands under one corporate identity: Rewave Studio, Nexcen, BizFin Corporate, and Hire Now Lanka.',
    content: [
      '360 Management Strengthens Its Position with Four Specialized Business Brands',
      '360 Management (Pvt) Ltd is a registered management solutions company bringing together four specialized brands under one corporate identity: Rewave Studio, Nexcen, BizFin Corporate, and Hire Now Lanka.',
      'Covering four essential business functions, Marketing, Administration, Finance, and Human Resource Management – 360 Management provides integrated solutions to support businesses at every stage of their growth.',
      'Through its specialized brands, the company aims to simplify business operations, strengthen organizational capabilities, and transform business potential into measurable performance.',
    ],
    gallery: [
      {
        src: '/assets/images/journal-corporate-overview.jpg',
        alt: '360 Management corporate presentation plaque',
        caption: '360 Management — Solutions Beyond Boundaries',
        focalPointClass: 'object-center',
      },
      {
        src: '/assets/images/journal-corporate-overview.jpg',
        alt: '360 Management modern corporate headquarters atrium',
        caption: 'Integrated group architecture uniting four specialized business brands',
        focalPointClass: 'object-center',
      },
      {
        src: '/assets/images/banner-360-leadership.jpg',
        alt: '360 Management leadership and cross-functional strategy session',
        caption: 'Unified management alignment across marketing, technology, finance, and HR',
        focalPointClass: 'object-center',
      },
    ],
    relatedSlugs: [
      'rewave-studio-goldsmiths-bcas-campus-partnership',
      'nexcen-expands-digital-solutions-three-industries',
    ],
  },
  {
    id: 'news-rewave-goldsmiths-bcas',
    slug: 'rewave-studio-goldsmiths-bcas-campus-partnership',
    title: "Rewave Studio Covers Goldsmiths' New Partnership Signing with BCAS Campus",
    category: 'Event Coverage',
    divisionName: 'Rewave Studio',
    brandId: 'rewave-studio',
    publishedAt: '2026-08-27',
    publishedLabel: '2026 August 27',
    readTime: '3 min read',
    isSampleEntry: false,
    coverImage: {
      src: '/assets/images/rewave-events-experience.jpg',
      alt: 'BCAS Campus and Goldsmiths University of London official partnership signing ceremony covered by Rewave Studio',
      focalPointClass: 'object-center',
    },
    subtitle: 'Capturing a New Milestone in Education Through Professional Event Coverage.',
    shortIntro:
      'Rewave Studio had the opportunity to cover the official partnership signing ceremony between Goldsmiths and BCAS Campus, marking an important milestone in their educational collaboration.',
    content: [
      'Capturing a New Milestone in Education Through Professional Event Coverage.',
      'Rewave Studio had the opportunity to cover the official partnership signing ceremony between Goldsmiths and BCAS Campus, marking an important milestone in their educational collaboration.',
      'Through professional event photography and videography, Rewave Studio captured the key moments, highlights, and atmosphere of this significant occasion, documenting the beginning of a new partnership.',
      "This project highlights Rewave Studio's expertise in corporate event coverage and its commitment to capturing important business milestones through creative visual storytelling.",
      'Suggested image caption: Capturing the moments of a new partnership between Goldsmiths and BCAS Campus.',
    ],
    gallery: [
      {
        src: '/assets/images/rewave-events-experience.jpg',
        alt: 'Goldsmiths University of London and BCAS Campus panel discussion and signing ceremony',
        caption: 'Capturing the moments of a new partnership between Goldsmiths and BCAS Campus.',
        focalPointClass: 'object-center',
      },
      {
        src: '/assets/images/rewave-events-experience.jpg',
        alt: 'Rewave Studio live event photography and broadcast stage production',
        caption: 'Live event coverage, stage lighting, and multi-camera documentation',
        focalPointClass: 'object-center',
      },
      {
        src: '/assets/images/rewave-studio-creative.jpg',
        alt: 'Rewave Studio post-production suite editing event photography and video highlights',
        caption: 'Post-production media editing and institutional highlight reel delivery',
        focalPointClass: 'object-center',
      },
    ],
    relatedSlugs: [
      'rewave-studio-collaborates-with-foxita-2025-brand-launch',
      'one-company-four-integrated-management-solutions',
    ],
  },
  {
    id: 'news-nexcen-three-industries',
    slug: 'nexcen-expands-digital-solutions-three-industries',
    title: 'Nexcen Expands Its Digital Solutions Across Three Leading Industries in Sri Lanka',
    category: 'Digital Innovation',
    divisionName: 'NEXCEN',
    brandId: 'nexcen',
    publishedAt: '2026-07-09',
    publishedLabel: '2026 July 09',
    readTime: '3 min read',
    isSampleEntry: false,
    coverImage: {
      src: '/assets/images/nexcen-digital-solutions.jpg',
      alt: 'NEXCEN Build Beyond Limits digital growth and enterprise systems across Sri Lanka',
      focalPointClass: 'object-center',
    },
    subtitle: 'Delivering ERP Systems and Website Solutions for Diverse Business Sectors.',
    shortIntro:
      'NEXCEN continues to expand its digital capabilities by supporting businesses across three distinct industries in Sri Lanka through ERP system development and professional website solutions.',
    content: [
      'Delivering ERP Systems and Website Solutions for Diverse Business Sectors.',
      'Nexcen continues to expand its digital capabilities by supporting businesses across three distinct industries in Sri Lanka through ERP system development and professional website solutions.',
    ],
    highlightsHeading: 'The company has worked with:',
    keyHighlights: [
      'Advanties – Logistics Industry: Supporting business operations through digital and ERP solutions.',
      'CASMURA – Interior and Exterior Solutions: Developing digital platforms to strengthen its online presence and business operations.',
      'AKRICH – Management Services: Supporting the brand through website development and digital business solutions.',
    ],
    closingNote:
      "These projects demonstrate Nexcen's ability to understand different industry requirements and develop technology-driven solutions that improve operational efficiency, digital visibility, and business performance.",
    gallery: [
      {
        src: '/assets/images/nexcen-digital-solutions.jpg',
        alt: 'NEXCEN digital expansion across Sri Lankan industries',
        caption: 'Delivering ERP Systems and Website Solutions for Diverse Business Sectors.',
        focalPointClass: 'object-center',
      },
      {
        src: '/assets/images/nexcen-digital-solutions.jpg',
        alt: 'NEXCEN software engineering and enterprise systems consulting team',
        caption: 'Custom ERP engineering and workflow automation tailored to Sri Lankan industries',
        focalPointClass: 'object-[center_35%]',
      },
      {
        src: '/assets/images/journal-tech-transformation.jpg',
        alt: 'Enterprise cloud architecture and real-time analytics dashboards on studio workstation',
        caption: 'Scalable web platforms and centralized enterprise reporting dashboards',
        focalPointClass: 'object-center',
      },
    ],
    relatedSlugs: [
      'bizfin-corporate-expands-services-beyond-accounting',
      'one-company-four-integrated-management-solutions',
    ],
  },
  {
    id: 'news-bizfin-service-expansion',
    slug: 'bizfin-corporate-expands-services-beyond-accounting',
    title: 'BizFin Corporate Expands Its Services Beyond Accounting and Finance',
    category: 'Service Expansion',
    divisionName: 'BizFin Corporate',
    brandId: 'bizfin-corporate',
    publishedAt: '2026-04-07',
    publishedLabel: '2026 April 07',
    readTime: '3 min read',
    isSampleEntry: false,
    coverImage: {
      src: '/assets/images/bizfin-corporate-finance.jpg',
      alt: 'BizFin Corporate Expands Its Services Beyond Accounting and Finance',
      focalPointClass: 'object-center',
    },
    subtitle:
      'Introducing More Business Support Solutions to Empower Entrepreneurs and Organizations.',
    shortIntro:
      'BizFin Corporate is expanding its service portfolio to provide businesses with a wider range of professional corporate support solutions.',
    content: [
      'Introducing More Business Support Solutions to Empower Entrepreneurs and Organizations.',
      'BizFin Corporate is expanding its service portfolio to provide businesses with a wider range of professional corporate support solutions.',
      'Initially focused on accounting and finance services, BizFin Corporate now offers additional services designed to simplify business establishment, compliance, and administration.',
    ],
    highlightsHeading: 'The expanded service portfolio includes:',
    keyHighlights: [
      'Accounting and Financial Management.',
      'Business Registration Services.',
      'Brand and Trademark Registration Services.',
      'EPF and ETF Services.',
    ],
    closingNote:
      "This expansion reflects BizFin Corporate's commitment to becoming a comprehensive business support partner, helping entrepreneurs, startups, and established organizations manage essential corporate requirements under one roof.",
    gallery: [
      {
        src: '/assets/images/bizfin-corporate-finance.jpg',
        alt: 'BizFin Corporate expanded corporate support portfolio',
        caption: 'Comprehensive business establishment, compliance, and financial management.',
        focalPointClass: 'object-center',
      },
      {
        src: '/assets/images/bizfin-corporate-finance.jpg',
        alt: 'BizFin Corporate accounting, financial advisory, and statutory audit desk',
        caption: 'Management accounting, tax structuring, and EPF/ETF governance support',
        focalPointClass: 'object-center',
      },
      {
        src: '/assets/images/banner-services-consulting.jpg',
        alt: 'Corporate registration and strategic business compliance advisory meeting',
        caption: 'Dedicated guidance for company registrations, trademarks, and corporate compliance',
        focalPointClass: 'object-center',
      },
    ],
    relatedSlugs: [
      'nexcen-expands-digital-solutions-three-industries',
      'one-company-four-integrated-management-solutions',
    ],
  },
  {
    id: 'news-rewave-foxita-collaboration',
    slug: 'rewave-studio-collaborates-with-foxita-2025-brand-launch',
    title: 'Rewave Studio Collaborates with Foxita for Its 2025 Brand Launch',
    category: 'Brand Collaboration',
    divisionName: 'Rewave Studio',
    brandId: 'rewave-studio',
    publishedAt: '2025-10-29',
    publishedLabel: '2025 October 29',
    readTime: '3 min read',
    isSampleEntry: false,
    coverImage: {
      src: '/assets/images/arvid-fashion-lifestyle.jpg',
      alt: 'Foxita apparel brand launch campaign produced by Rewave Studio',
      focalPointClass: 'object-[center_20%]',
    },
    subtitle: 'Bringing a New Fashion Identity to Life Through Creative Visual Storytelling.',
    shortIntro:
      'Rewave Studio collaborated with the emerging clothing brand Foxita in 2025 to support its brand introduction through creative promotional reel production.',
    content: [
      'Bringing a New Fashion Identity to Life Through Creative Visual Storytelling.',
      'Rewave Studio collaborated with the emerging clothing brand Foxita in 2025 to support its brand introduction through creative promotional reel production.',
      'Foxita, a clothing manufacturer specialising in modern fashion and sportswear, partnered with Rewave Studio to create engaging visual content that captures its brand identity, fashion collections, and unique style.',
      "Through creative direction, professional video production, and dynamic storytelling, Rewave Studio helped bring Foxita's brand vision to life, creating an exciting introduction to the market.",
      "This collaboration reflects Rewave Studio's commitment to helping businesses build strong brand identities through impactful creative marketing solutions.",
    ],
    gallery: [
      {
        src: '/assets/images/arvid-fashion-lifestyle.jpg',
        alt: 'Foxita brand launch lookbook and promotional visual campaign',
        caption: 'Foxita 2025 brand launch creative production by Rewave Studio',
        focalPointClass: 'object-[center_20%]',
      },
      {
        src: '/assets/images/arvid-fashion-lifestyle.jpg',
        alt: 'Commercial fashion editorial photography and apparel lifestyle direction',
        caption: 'Fashion campaign visual direction and apparel editorial photography',
        focalPointClass: 'object-center',
      },
      {
        src: '/assets/images/journal-brand-production.jpg',
        alt: 'Rewave Studio brand identity color calibration and reel post-production suite',
        caption: 'Promotional reel production and brand identity moodboard curation',
        focalPointClass: 'object-center',
      },
    ],
    relatedSlugs: [
      'rewave-studio-goldsmiths-bcas-campus-partnership',
      'one-company-four-integrated-management-solutions',
    ],
  },

  /* ------------------------------------------------------------------------ */
  /* ARCHIVAL & MORE NEWS JOURNAL DISPATCHES                                  */
  /* ------------------------------------------------------------------------ */
  {
    id: 'news-ecosystem-architecture',
    slug: 'integrated-brand-ecosystem',
    title: 'Unifying Four Specialized Disciplines Under One Management Framework',
    category: 'Corporate Structure',
    divisionName: '360 Management',
    brandId: '360',
    publishedAt: '2025-09-18',
    publishedLabel: '2025 September 18',
    readTime: '3 min read',
    isSampleEntry: false,
    coverImage: {
      src: '/assets/images/journal-corporate-overview.jpg',
      alt: 'Modern corporate headquarters atrium featuring dark basalt stone and illuminated crimson glass wall',
      focalPointClass: 'object-center',
    },
    shortIntro:
      'How 360 Management aligns marketing, technology, finance, and human resources under cohesive corporate governance.',
    content: [
      'Modern organizations frequently face fragmentation when engaging disconnected vendors across marketing, technology, finance, and talent acquisition.',
      '360 Management (Pvt) Ltd. structures specialized operating brands within a single coordinated management group based in Kelaniya, Sri Lanka—bringing together Rewave Studio, NEXCEN, BizFin Corporate, and Hire Now Lanka.',
      'Through shared strategic oversight and specialized execution teams, clients gain direct access to domain depth without sacrificing cross-functional alignment.',
    ],
    keyHighlights: [
      'Unified corporate oversight across marketing, technology, finance, and human resources',
      'Direct specialist delivery teams without fragmented vendor handoffs',
      'Headquartered in Kelaniya, Colombo, Sri Lanka',
    ],
    gallery: [
      {
        src: '/assets/images/journal-corporate-overview.jpg',
        alt: 'Architectural corporate atrium with dark stone and crimson accent lighting',
        caption: 'Unified corporate group architecture and executive environment',
        focalPointClass: 'object-center',
      },
      {
        src: '/assets/images/banner-360-leadership.jpg',
        alt: '360 Management multi-disciplinary leadership alignment meeting',
        caption: 'Coordinated executive oversight across all four operating divisions',
        focalPointClass: 'object-center',
      },
    ],
    relatedSlugs: [
      'aligning-technology-and-financial-governance',
      'discover-plan-execute-grow',
    ],
  },
  {
    id: 'news-digital-finance-synergy',
    slug: 'aligning-technology-and-financial-governance',
    title: 'Bridging Digital Transformation and Financial Governance for Emerging Enterprises',
    category: 'Technology & Transformation',
    divisionName: 'NEXCEN · BizFin Corporate',
    brandId: 'nexcen',
    publishedAt: '2025-08-14',
    publishedLabel: '2025 August 14',
    readTime: '3 min read',
    isSampleEntry: false,
    coverImage: {
      src: '/assets/images/journal-tech-transformation.jpg',
      alt: 'Enterprise software architecture topology and cloud dashboards displayed on ultrawide monitor in dark studio',
      focalPointClass: 'object-center',
    },
    shortIntro:
      'Why pairing NEXCEN systems engineering with BizFin Corporate advisory creates resilient operational visibility.',
    content: [
      'Technology investments deliver lasting value only when anchored to sound financial controls and clear operational workflows.',
      'NEXCEN architects custom web platforms, enterprise resource planning tools, and workflow automation systems, while BizFin Corporate structures bookkeeping, management accounting, budgeting, and statutory compliance.',
      'By coordinating digital architecture alongside financial governance disciplines, enterprises achieve cleaner reporting cycles and faster executive decision-making.',
    ],
    keyHighlights: [
      'Custom web engineering, ERP integration, and workflow automation via NEXCEN',
      'Monthly management accounts, ledger governance, and cashflow structuring via BizFin Corporate',
      'Centralized operational visibility across teams and finance functions',
    ],
    gallery: [
      {
        src: '/assets/images/journal-tech-transformation.jpg',
        alt: 'Ultrawide studio display showing enterprise system architecture',
        caption: 'NEXCEN digital infrastructure & systems architecture workspace',
        focalPointClass: 'object-center',
      },
      {
        src: '/assets/images/bizfin-corporate-finance.jpg',
        alt: 'Corporate financial governance and analytical reporting workspace',
        caption: 'Integrated financial control and reporting led by BizFin Corporate',
        focalPointClass: 'object-center',
      },
    ],
    relatedSlugs: [
      'integrated-brand-ecosystem',
      'discover-plan-execute-grow',
    ],
  },
  {
    id: 'news-workflow-methodology',
    slug: 'discover-plan-execute-grow',
    title: 'Inside Our Four-Stage Delivery Model: Discover, Plan, Execute, Grow',
    category: 'Operational Methodology',
    divisionName: '360 Management',
    brandId: '360',
    publishedAt: '2025-07-10',
    publishedLabel: '2025 July 10',
    readTime: '3 min read',
    isSampleEntry: false,
    coverImage: {
      src: '/assets/images/nexcen-digital-solutions.jpg',
      alt: 'Corporate engineering and strategy specialists reviewing structured operational analytics on dark studio screens',
      focalPointClass: 'object-[center_35%]',
    },
    shortIntro:
      'An overview of the structured operational discipline guiding every cross-brand engagement at 360 Management.',
    content: [
      'Sustainable organizational growth depends on disciplined execution rather than isolated tactical initiatives.',
      'Our four-stage methodology—Discover, Plan, Execute, and Grow—establishes clear accountability from initial operational diagnostics through measurable scaling.',
      'Dedicated division leads map cross-brand roadmaps, execute deliverables with quality assurance checkpoints, and continuously refine performance post-launch.',
    ],
    keyHighlights: [
      'Discover: Examine operational bottlenecks, positioning, and commercial priorities',
      'Plan: Map cross-brand roadmaps, resources, and governance milestones',
      'Execute & Grow: Deliver systems, campaigns, and workforce solutions with ongoing optimization',
    ],
    gallery: [
      {
        src: '/assets/images/nexcen-digital-solutions.jpg',
        alt: 'Cross-functional strategy team reviewing workflow dashboards',
        caption: 'Structured discovery and execution workspace',
        focalPointClass: 'object-[center_35%]',
      },
      {
        src: '/assets/images/banner-services-consulting.jpg',
        alt: '360 Management operational planning and client growth consultation',
        caption: 'Cross-brand execution roadmap and milestone review session',
        focalPointClass: 'object-center',
      },
    ],
    relatedSlugs: [
      'integrated-brand-ecosystem',
      'aligning-technology-and-financial-governance',
    ],
  },
  {
    id: 'news-rewave-studio-capabilities',
    slug: 'brand-storytelling-and-commercial-media',
    title: 'Strategic Brand Storytelling & Commercial Media at Rewave Studio',
    category: 'Creative Media & Branding',
    divisionName: 'Rewave Studio',
    brandId: 'rewave-studio',
    publishedAt: '2025-06-05',
    publishedLabel: '2025 June 05',
    readTime: '3 min read',
    isSampleEntry: false,
    coverImage: {
      src: '/assets/images/journal-brand-production.jpg',
      alt: 'Creative director studio desk with cinema lenses, color calibration monitor, and tactile brand layout boards',
      focalPointClass: 'object-center',
    },
    shortIntro:
      'How Rewave Studio translates corporate ambition into cohesive brand identity systems, commercial film production, and multi-channel campaigns.',
    content: [
      'Rewave Studio serves as the creative, marketing, and digital content powerhouse within 360 Management—building recognizable corporate identities and consistent market communication.',
      'Our production scope spans logo architecture and brand guidelines, corporate documentary and commercial video production, strategic social media calendars, and executive communications.',
      'Every creative engagement is structured around cohesive presentation and clear commercial messaging.',
    ],
    keyHighlights: [
      'Brand identity systems, collateral suites, and visual guidelines',
      'Commercial film direction, color grading, and motion storytelling',
      'Strategic digital marketing and corporate communications',
    ],
    gallery: [
      {
        src: '/assets/images/journal-brand-production.jpg',
        alt: 'Minimalist branding studio desk with calibrated monitor and studio optics',
        caption: 'Brand identity curation & visual direction suite',
        focalPointClass: 'object-center',
      },
      {
        src: '/assets/images/rewave-studio-creative.jpg',
        alt: 'Commercial video post-production and color grading suite at Rewave Studio',
        caption: 'Commercial video post-production and color grading studio',
        focalPointClass: 'object-center',
      },
    ],
    relatedSlugs: [
      'talent-acquisition-and-workforce-governance',
      'integrated-brand-ecosystem',
    ],
  },
  {
    id: 'news-hire-now-lanka-workforce',
    slug: 'talent-acquisition-and-workforce-governance',
    title: 'Connecting Capable Talent With Growing Organizations via Hire Now Lanka',
    category: 'Recruitment & HR',
    divisionName: 'Hire Now Lanka',
    brandId: 'hire-now-lanka',
    publishedAt: '2025-05-01',
    publishedLabel: '2025 May 01',
    readTime: '3 min read',
    isSampleEntry: false,
    coverImage: {
      src: '/assets/images/hire-now-lanka-hr.jpg',
      alt: 'Corporate HR specialists conducting an executive candidate interview inside a sleek glass conference room',
      focalPointClass: 'object-[center_30%]',
    },
    shortIntro:
      'Structured candidate screening, compliant HR documentation frameworks, and responsive manpower coordination tailored to enterprise expansion.',
    content: [
      'Hire Now Lanka specializes in recruitment, HR advisory, and workforce solutions across Sri Lanka—helping organizations build dependable teams matched to operational requirements.',
      'Capabilities span targeted executive and specialist recruitment, operational staffing coordination, employee handbook and onboarding frameworks, and strategic workforce planning.',
      'Organizations scaling new departments benefit from higher role-to-candidate alignment and consistent HR governance.',
    ],
    keyHighlights: [
      'Competency screening and structured candidate interviews',
      'Employee handbooks, role definitions, and onboarding workflows',
      'Responsive manpower coordination aligned to expansion phases',
    ],
    gallery: [
      {
        src: '/assets/images/hire-now-lanka-hr.jpg',
        alt: 'Leadership team conducting candidate assessment in architectural glass room',
        caption: 'Executive talent acquisition and structured assessment',
        focalPointClass: 'object-[center_30%]',
      },
      {
        src: '/assets/images/banner-services-consulting.jpg',
        alt: 'HR advisory and workforce governance alignment session',
        caption: 'Compliant HR onboarding frameworks and manpower coordination',
        focalPointClass: 'object-center',
      },
    ],
    relatedSlugs: [
      'brand-storytelling-and-commercial-media',
      'integrated-brand-ecosystem',
    ],
  },
];
